// Zonen-Pruefung (27.12.2026): Steht bei Cloudflare alles, was heute bei
// Hetzner steht - BEVOR die Nameserver umgestellt werden?
//
//   npm run check:zone -- <erster>.ns.cloudflare.com <zweiter>.ns.cloudflare.com
//   npm run check:zone -- <erster> <zweiter> --datei <Zonentext aus der Hetzner Console>
//
// Der Wechsel der Nameserver ist der eine Schritt des Umzugs, der die Post
// des Hauses treffen kann: Fehlt danach ein Eintrag, merkt es zuerst niemand.
// Cloudflare beantwortet Fragen nach der Domain aber schon vorher, sobald der
// Gratis-Tarif gewaehlt ist. Diese Pruefung fragt beide Seiten dasselbe und
// vergleicht. Sie liest nur und aendert nichts.
//
// Mit --datei kommt jeder Name aus dem Text von Hetzner dazu. Ohne sie prueft
// sie, was von aussen bekannt ist (Anhang in docs/uebergabe-wirtschaft.md).
//
// Was NUR bei Cloudflare steht, sieht sie nicht: Von aussen laesst sich eine
// Liste nicht durchblaettern. Dagegen hilft Zaehlen - zone:datei nennt die Zahl.
// Die ueblichen Namen fuer Postprogramme fragt sie trotzdem ab, denn die legt
// der Suchlauf von Cloudflare am ehesten von selbst an.
//
// Eine orange Wolke sieht sie erst NACH dem Wechsel: Solange die Domain bei
// Cloudflare wartet, antwortet auch ein Eintrag mit oranger Wolke mit der
// richtigen Adresse. Deshalb zweimal laufen lassen, vorher und nachher.
import { readFile } from 'node:fs/promises';
import { ALTER_DNS, ALTER_SERVER, BEKANNT, BLEIBT_DORT, DOMAIN, fehltImText, frage, leseZonentext, werte } from './zonentext.mjs';

const angaben = process.argv.slice(2);
const stelle = angaben.indexOf('--datei');
const datei = stelle >= 0 ? angaben.splice(stelle, 2)[1] : '';
if (!angaben.length || (stelle >= 0 && !datei)) {
  console.error('Aufruf: npm run check:zone -- <erster Nameserver> <zweiter Nameserver> [--datei <Zonentext>]');
  process.exit(1);
}

// Was gleich bleiben muss: Post, Mailversand und die alte Seite.
const GLEICH = new Set(BEKANNT);
// Was nicht mehr an www haengen darf (Etappe 6, Teil A). Der erfundene Name
// prueft den Platzhalter.
const DIREKT = new Set([...BLEIBT_DORT, `gibtsnicht-${Date.now().toString(36)}`]);
const UEBLICH = ['autoconfig', 'autodiscover', 'ftp', 'imap', 'pop', 'smtp', 'webmail'];

let fehler = 0;
const zeile = (ok, text, rat) => {
  if (!ok) fehler += 1;
  console.log(`  ${ok ? '✓' : '✗'} ${text}`);
  if (!ok && rat) console.log(`     → ${rat}`);
};

if (datei) {
  const { eintraege, unklar } = leseZonentext(await readFile(datei, 'utf8'));
  for (const u of unklar) zeile(false, `Zeile ${u.nr} im Text von Hetzner ist nicht zu verstehen: ${u.zeile.slice(0, 80)}`, 'Vermutlich beim Kopieren zerrissen. Den Text neu holen.');
  for (const paar of fehltImText(eintraege)) zeile(false, `Im Text von Hetzner fehlt ${paar}`, 'Er ist unvollständig oder gehört zu einer anderen Domain. Neu kopieren.');
  for (const { name, art, wert } of eintraege) {
    // Eine Unterdomain in fremder Hand. (news zaehlt nicht: Ihm fehlt der Punkt am Ende, es wirkt schon heute nicht.)
    if (art === 'NS' && name !== '@' && !wert[0].endsWith(`.${DOMAIN}`)) console.log(`  – ${name} NS ${wert[0]}: wird hier nicht verglichen, bitte bei Cloudflare von Hand nachsehen`);
    if (art === 'SOA' || art === 'NS' || name === '*') continue;
    // Ein eigener Eintrag auf den alten Server oder auf www ist eine Unterdomain.
    const unterdomain = ['A', 'CNAME'].includes(art) && !['@', 'www', 'mail'].includes(name) && !name.includes('_');
    if (unterdomain && [ALTER_SERVER, DOMAIN, `www.${DOMAIN}`].includes(wert[0])) DIREKT.add(name);
    else GLEICH.add(`${name} ${art}`);
  }
  for (const name of UEBLICH) if (!eintraege.some(e => e.name === name)) DIREKT.add(name);
}

console.log(`Zonen-Prüfung für ${DOMAIN}: ${ALTER_DNS} gegen ${angaben.join(' und ')}${datei ? '' : ' (ohne Zonentext von Hetzner)'}`);

// Mit DNSSEC waere die Domain nach dem Wechsel fuer viele nicht mehr erreichbar.
const ds = await frage('', '@', 'DS').catch(() => ({ antwortet: false, eintraege: [] }));
if (!ds.antwortet) zeile(false, 'DNSSEC: keine Antwort', 'Mit einem anderen Internetzugang noch einmal versuchen.');
else zeile(!werte(ds, 'DS'), `DNSSEC ist ${werte(ds, 'DS') ? 'an' : 'aus'}`, 'Zuerst bei Hetzner abschalten lassen und zwei Tage warten.');

for (const neu of angaben) {
  console.log(`\n${neu}`);
  const da = await frage(neu, '@', 'SOA').catch(() => ({ antwortet: false, eintraege: [] }));
  if (!da.antwortet || !da.eintraege.length) {
    zeile(false, 'antwortet nicht für diese Domain', 'In Cloudflare die Einrichtung abschließen (Tarif „Free“ wählen), bis „Pending Nameserver Update“ dasteht. Und den Namen des Nameservers vergleichen.');
    continue;
  }
  for (const paar of GLEICH) {
    const [name, art] = paar.split(' ');
    const [alt, jetzt] = await Promise.all([frage(ALTER_DNS, name, art), frage(neu, name, art)]);
    // Post, die an der Hauptadresse haengt, zoege am Umzugstag mit um. Dort muss mail stehen, wie zone:datei es sagt.
    if (['MX', 'SRV'].includes(art)) for (const e of alt.eintraege) e.wert = e.wert.toLowerCase().replace(new RegExp(` (www\\.)?${DOMAIN}\\.$`), ` mail.${DOMAIN}.`);
    const soll = werte(alt, art);
    const ist = werte(jetzt, art);
    // Ueber einen anderen Namen kommt heute dieselbe Adresse heraus. Am Umzugstag zoege die Post mit um.
    const umweg = art === 'A' && name !== 'www' && werte(jetzt, 'CNAME');
    zeile(soll !== '' && soll === ist && !umweg, `${name} ${art}: ${umweg ? `${umweg} → ` : ''}${ist || 'fehlt'}`,
      soll === '' ? 'Bei Hetzner steht dazu nichts mehr. Den Zonentext neu holen.'
        : umweg ? `Als A-Eintrag direkt auf ${soll} setzen, DNS only. Sonst zieht ${name} am Umzugstag mit um.`
        : `Richtig ist: ${soll}${art === 'A' && ist ? '. Steht die Wolke auf Orange? Sie muss grau sein (DNS only)' : ''}`);
    if (art === 'A' && ['@', 'www'].includes(name) && ist) {
      const ttl = Math.max(...jetzt.eintraege.map(e => e.ttl));
      zeile(ttl <= 300, `${name} wird ${ttl} Sekunden lang gemerkt`, 'TTL auf „Auto“ stellen, sonst dauern Umschalten und Rückweg so lange.');
    }
  }
  for (const name of DIREKT) {
    const [alt, jetzt] = await Promise.all([frage(ALTER_DNS, name, 'A'), frage(neu, name, 'A')]);
    const anWww = jetzt.eintraege.some(e => e.sorte === 'CNAME');
    // Antwortet Hetzner etwas anderes als den alten Server, steht dort eine Zeile, die im Text fehlt.
    const dort = werte(alt, 'CNAME') || werte(alt, 'A');
    const anders = dort && ![ALTER_SERVER, DOMAIN, `www.${DOMAIN}`, `mail.${DOMAIN}`].includes(dort);
    zeile(!anders && !anWww && werte(jetzt, 'A') === ALTER_SERVER, `${name.startsWith('gibtsnicht-') ? 'Platzhalter *' : name} → ${jetzt.eintraege.map(e => e.wert).join(' → ') || 'fehlt'}`,
      anders ? `Bei Hetzner steht: ${dort}. Im Text von dort fehlt diese Zeile. Neu kopieren.`
        : `Als A-Eintrag direkt auf ${ALTER_SERVER} setzen, DNS only. Sonst zieht die Adresse mit www um oder ist weg.`);
  }
}

console.log(fehler
  ? `\n${fehler} Abweichung(en). Die Nameserver noch NICHT umstellen.`
  : !datei
  ? '\nVORLÄUFIG gleich: Verglichen ist nur, was man von außen kennt. Vor dem Umstellen noch einmal mit --datei <Text von Hetzner>.'
  : '\nAlles gleich. Die Nameserver können umgestellt werden, wenn bei Cloudflare in der Liste überall „DNS only“ steht (graue Wolke) und genau so viele Einträge dastehen, wie zone:datei genannt hat.\nNach dem Wechsel, sobald dort „Active“ steht, denselben Befehl noch einmal laufen lassen: Erst dann zeigt er eine orange Wolke.');
if (fehler) process.exit(1);
