// Die Liste der Domain fuer Cloudflare (28.12.2026): eine Datei zum Einlesen
// statt zwanzig Zeilen zum Abtippen.
//
//   npm run zone:datei                          vorlaeufig, was von aussen sichtbar ist
//   npm run zone:datei -- <Text von Hetzner>    vollstaendig, das ist die endgueltige
//   … --nach <Datei>                            woanders ablegen als in tmp/
//
// Sie liest nur und aendert nirgends etwas. Den Text von Hetzner vergleicht sie
// mit dem, was heute wirklich gilt: Ein halb kopierter Text faellt auf, bevor
// er bei Cloudflare steht. Danach: npm run check:zone (Uebergabe, Etappe 6 B).
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { ALTER_DNS, ALTER_SERVER, BEKANNT, DOMAIN, frage, fuerCloudflare, leseZonentext, werte, werteImText } from './zonentext.mjs';

const angaben = process.argv.slice(2);
const stelle = angaben.indexOf('--nach');
const nach = stelle >= 0 ? angaben.splice(stelle, 2)[1] || '' : '';
const [quelle] = angaben;
// Die vorlaeufige heisst anders. Sonst laege sie noch am Platz der endgueltigen, wenn der zweite Lauf abbricht.
const ziel = resolve(nach || `tmp/${DOMAIN}-${quelle ? 'fuer-cloudflare' : 'VORLAEUFIG'}.txt`);
const abbruch = (...zeilen) => { console.error(['', ...zeilen, '', 'Es wurde keine Datei geschrieben.'].join('\n')); process.exit(1); };

// Was heute gilt, direkt bei Hetzner gefragt.
const heute = new Map();
for (const paar of BEKANNT) {
  const [name, art] = paar.split(' ');
  const antwort = await frage(ALTER_DNS, name, art).catch(() => null);
  const soll = antwort && werte(antwort, art);
  if (!soll) abbruch(`${ALTER_DNS} nennt ${name} (${art}) nicht. Ist das Internet da? Sonst hat jemand die Liste geändert.`);
  heute.set(paar, { name, art, soll, antwort });
}
const hauptadresse = heute.get('@ A').soll;
if (hauptadresse !== ALTER_SERVER) abbruch(`Die Hauptadresse zeigt nicht mehr auf ${ALTER_SERVER}, sondern auf ${hauptadresse}. Entweder ist der Umzug schon passiert, oder der alte Server hat eine neue Adresse.`);
// Heute antwortet jeder erfundene Name. Das macht der Eintrag mit dem Stern.
const stern = await frage(ALTER_DNS, `gibtsnicht-${Date.now().toString(36)}`, 'A').catch(() => null);
if (!stern?.antwortet) abbruch(`${ALTER_DNS} antwortet nicht. Bitte noch einmal versuchen.`);

let eintraege;
if (quelle) {
  const gelesen = leseZonentext(await readFile(quelle, 'utf8'));
  if (gelesen.unklar.length) abbruch('Diese Zeilen sind nicht zu verstehen, vermutlich beim Kopieren zerrissen:', ...gelesen.unklar.map(u => `  Zeile ${u.nr}: ${u.zeile.slice(0, 120)}`));
  eintraege = gelesen.eintraege;
  const anders = [...heute.values()].filter(({ name, art, soll }) => werteImText(eintraege, name, art) !== soll);
  if (anders.length) abbruch('Der Text passt nicht zu dem, was heute gilt. Er ist unvollständig oder alt, bitte neu kopieren:', ...anders.map(({ name, art, soll }) => `  ${name} ${art}: heute gilt ${soll.slice(0, 90)}, im Text steht ${werteImText(eintraege, name, art).slice(0, 90) || 'nichts'}`));
  if (stern.eintraege.length && !eintraege.some(e => e.name === '*')) abbruch('Im Text fehlt die Zeile mit dem Stern (*), über die heute jeder andere Name antwortet. Bitte neu kopieren.');
} else {
  eintraege = leseZonentext([...heute.values()].flatMap(({ name, art, antwort }) => antwort.eintraege.filter(e => e.sorte === art).map(e => `${name} IN ${art} ${e.wert}`)).join('\n')).eintraege;
  const umweg = werte(stern, 'CNAME');
  if (stern.eintraege.length) eintraege.push({ name: '*', art: umweg ? 'CNAME' : 'A', wert: [umweg || werte(stern, 'A')] });
}

const { zeilen, hinweise } = fuerCloudflare(eintraege);
await mkdir(dirname(ziel), { recursive: true });
await writeFile(ziel, `; ${DOMAIN} - ${quelle ? 'Liste zum Einlesen bei Cloudflare' : 'VORLAEUFIG, nicht einlesen'} (npm run zone:datei)\n${zeilen.join('\n')}\n`);

console.log(`${ziel}\n${zeilen.length} Einträge, alle mit grauer Wolke (DNS only). Genau so viele müssen danach bei Cloudflare stehen. Webseite und Post zeigen darin weiter auf ${ALTER_SERVER}.`);
if (hinweise.length) console.log(`\nAnders als bei Hetzner:\n${hinweise.map(h => `  - ${h}`).join('\n')}`);
console.log(quelle
  ? '\nVollständig: Der Text von Hetzner passt zu dem, was heute gilt.'
  : '\nVORLÄUFIG: Das ist nur, was man von außen sieht. Endgültig ist die Datei erst mit dem Text aus der Hetzner Console:\n  npm run zone:datei -- <Datei mit dem Text>');
