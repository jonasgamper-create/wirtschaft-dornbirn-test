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
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { promisify } from 'node:util';
const fuehreAus = promisify(execFile);

const DOMAIN = 'wirtschaft-dornbirn.at';
const ALTER_DNS = process.env.ALTER_DNS || 'hydrogen.ns.hetzner.com';
const ALTER_SERVER = '78.47.8.180';

const angaben = process.argv.slice(2);
const stelle = angaben.indexOf('--datei');
const datei = stelle >= 0 ? angaben.splice(stelle, 2)[1] : '';
if (!angaben.length || (stelle >= 0 && !datei)) {
  console.error('Aufruf: npm run check:zone -- <erster Nameserver> <zweiter Nameserver> [--datei <Zonentext>]');
  process.exit(1);
}

// Was gleich bleiben muss: Post, Mailversand und die alte Seite.
const GLEICH = new Set(['@ A', 'www A', 'mail A', '@ MX', '@ TXT', '_dmarc TXT', 'brevo1._domainkey CNAME', 'brevo2._domainkey CNAME']);
// Was nicht mehr an www haengen darf (Etappe 6, Teil A). Der erfundene Name
// prueft den Platzhalter.
const DIREKT = new Set(['gutscheine', 'lieferservice', 'tischreservierung', `gibtsnicht-${Date.now().toString(36)}`]);

/** Namen und Arten aus einem Zonentext im BIND-Format. */
function ausZonentext(text) {
  let name = '@';
  let klammer = 0;
  for (const roh of text.replace(/\r/g, '').split('\n')) {
    const zeile = roh.replace(/"[^"]*"/g, '""').replace(/;.*$/, '');
    const innen = klammer > 0;
    klammer += (zeile.match(/\(/g) || []).length - (zeile.match(/\)/g) || []).length;
    if (innen || !zeile.trim() || zeile.startsWith('$')) continue;
    const worte = zeile.trim().split(/\s+/);
    if (!/^\s/.test(zeile)) name = worte.shift().replace(new RegExp(`\\.?${DOMAIN.replace('.', '\\.')}\\.$`), '') || '@';
    while (worte.length && (/^\d+[smhdw]?$/i.test(worte[0]) || /^IN$/i.test(worte[0]))) worte.shift();
    const art = (worte[0] || '').toUpperCase();
    if (!art || art === 'SOA' || (art === 'NS' && name === '@') || name === '*') continue;
    // Ein eigener Eintrag auf den alten Server oder auf www ist eine Unterdomain.
    if (['A', 'CNAME'].includes(art) && !['@', 'www', 'mail'].includes(name) && !name.includes('_')) {
      if (worte[1] === ALTER_SERVER || /^www(\.|$)/.test(worte[1] || '')) { DIREKT.add(name); continue; }
    }
    GLEICH.add(`${name} ${art}`);
  }
}
if (datei) ausZonentext(await readFile(datei, 'utf8'));

async function frage(server, name, art) {
  const [host, port = '53'] = server.split(':');
  const voll = name === '@' ? DOMAIN : `${name}.${DOMAIN}`;
  const { stdout } = await fuehreAus('dig', ['+noall', '+answer', '+comments', '+time=5', '+tries=2', '-p', port, `@${host}`, voll, art]);
  const eintraege = stdout.split('\n').filter(z => z && !z.startsWith(';')).map(z => {
    const [, ttl, , sorte, ...wert] = z.split(/\s+/);
    return { ttl: Number(ttl), sorte, wert: sorte === 'TXT' ? wert.join(' ') : wert.join(' ').toLowerCase() };
  });
  return { antwortet: /status: (NOERROR|NXDOMAIN)/.test(stdout), eintraege };
}
const werte = (antwort, art) => antwort.eintraege.filter(e => e.sorte === art).map(e => e.wert).sort().join(' | ');

let fehler = 0;
const zeile = (ok, text, rat) => {
  if (!ok) fehler += 1;
  console.log(`  ${ok ? '✓' : '✗'} ${text}`);
  if (!ok && rat) console.log(`     → ${rat}`);
};

console.log(`Zonen-Prüfung für ${DOMAIN}: ${ALTER_DNS} gegen ${angaben.join(' und ')}${datei ? '' : ' (ohne Zonentext von Hetzner)'}`);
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
  : '\nAlles gleich. Die Nameserver können umgestellt werden.');
if (fehler) process.exit(1);
