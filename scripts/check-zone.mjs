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
// Eine orange Wolke sieht sie erst NACH dem Wechsel: Solange die Domain bei
// Cloudflare wartet, antwortet auch ein Eintrag mit oranger Wolke mit der
// richtigen Adresse. Deshalb zweimal laufen lassen, vorher und nachher.
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { ALTER_DNS, ALTER_SERVER, BEKANNT, BLEIBT_DORT, DOMAIN, frage, leseZonentext, werte } from './zonentext.mjs';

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

let fehler = 0;
const zeile = (ok, text, rat) => {
  if (!ok) fehler += 1;
  console.log(`  ${ok ? '✓' : '✗'} ${text}`);
  if (!ok && rat) console.log(`     → ${rat}`);
};

if (datei) {
  const { eintraege, unklar } = leseZonentext(await readFile(datei, 'utf8'));
  for (const u of unklar) zeile(false, `Zeile ${u.nr} im Text von Hetzner ist nicht zu verstehen: ${u.zeile.slice(0, 80)}`, 'Vermutlich beim Kopieren zerrissen. Den Text neu holen.');
  for (const { name, art, wert } of eintraege) {
    if (art === 'SOA' || art === 'NS' || name === '*') continue;
    // Ein eigener Eintrag auf den alten Server oder auf www ist eine Unterdomain.
    const unterdomain = ['A', 'CNAME'].includes(art) && !['@', 'www', 'mail'].includes(name) && !name.includes('_');
    if (unterdomain && [ALTER_SERVER, DOMAIN, `www.${DOMAIN}`].includes(wert[0])) DIREKT.add(name);
    else GLEICH.add(`${name} ${art}`);
  }
}

console.log(`Zonen-Prüfung für ${DOMAIN}: ${ALTER_DNS} gegen ${angaben.join(' und ')}${datei ? '' : ' (ohne Zonentext von Hetzner)'}`);

// Mit DNSSEC waere die Domain nach dem Wechsel fuer viele nicht mehr erreichbar.
const { stdout: ds } = await promisify(execFile)('dig', ['+short', '+time=5', '+tries=2', DOMAIN, 'DS']).catch(() => ({ stdout: '' }));
zeile(!ds.trim(), `DNSSEC ist ${ds.trim() ? 'an' : 'aus'}`, 'Zuerst bei Hetzner abschalten lassen und zwei Tage warten.');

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
    const soll = werte(alt, art);
    const ist = werte(jetzt, art);
    zeile(soll !== '' && soll === ist, `${name} ${art}: ${ist || 'fehlt'}`,
      soll === '' ? 'Bei Hetzner steht dazu nichts mehr. Den Zonentext neu holen.'
        : `Bei Hetzner steht: ${soll}${art === 'A' && ist ? '. Steht die Wolke auf Orange? Sie muss grau sein (DNS only)' : ''}`);
    if (art === 'A' && ['@', 'www'].includes(name) && ist) {
      const ttl = Math.max(...jetzt.eintraege.map(e => e.ttl));
      zeile(ttl <= 300, `${name} wird ${ttl} Sekunden lang gemerkt`, 'TTL auf „Auto“ stellen, sonst dauern Umschalten und Rückweg so lange.');
    }
  }
  for (const name of DIREKT) {
    const jetzt = await frage(neu, name, 'A');
    const anWww = jetzt.eintraege.some(e => e.sorte === 'CNAME');
    zeile(!anWww && werte(jetzt, 'A') === ALTER_SERVER, `${name.startsWith('gibtsnicht-') ? 'Platzhalter *' : name} → ${jetzt.eintraege.map(e => e.wert).join(' → ') || 'fehlt'}`,
      `Als A-Eintrag direkt auf ${ALTER_SERVER} setzen, DNS only. Sonst zieht die Adresse mit www um oder ist weg.`);
  }
}

console.log(fehler
  ? `\n${fehler} Abweichung(en). Die Nameserver noch NICHT umstellen.`
  : '\nAlles gleich. Die Nameserver können umgestellt werden, wenn bei Cloudflare in der Liste überall „DNS only“ steht (graue Wolke).\nNach dem Wechsel, sobald dort „Active“ steht, denselben Befehl noch einmal laufen lassen: Erst dann zeigt er eine orange Wolke.');
if (fehler) process.exit(1);
