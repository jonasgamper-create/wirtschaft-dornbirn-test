// Nach einem Umzug des Dienstes: Abmeldungen beim alten im neuen nachtragen.
//
// Die Links in schon verschickten Mails fuehren weiter zum alten Dienst. Wer
// sich dort abmeldet, liest "Abgemeldet" - der neue weiss davon nichts und
// schriebe weiter. Dieses Skript vergleicht eine Sicherung des alten mit einer
// des neuen und nennt fuer jede Person, die im alten widersprochen hat und im
// neuen noch steht, denselben Link beim neuen. Es ruft nichts auf und aendert
// nichts. Wann und wie: docs/betriebshandbuch.md, Abschnitt 6.
//
//   node scripts/abmeldungen-nachtragen.mjs alt.json neu.json https://<neuer Dienst>
import { readFileSync } from 'node:fs';
import { schluesselFuer } from '../server/src/gast.mjs';
import { sperrschluessel } from '../server/src/newsletter.mjs';

const [altDatei, neuDatei, dienst] = process.argv.slice(2);
if (!altDatei || !neuDatei || !/^https:\/\/[^/]+$/.test(dienst || '')) {
  console.error('Aufruf: node scripts/abmeldungen-nachtragen.mjs <Sicherung alt> <Sicherung neu> https://<neuer Dienst>');
  process.exit(2);
}
const [alt, neu] = [altDatei, neuDatei].map(datei => JSON.parse(readFileSync(datei, 'utf8')).tabellen);
const abdruecke = zeilen => new Set(zeilen.map(zeile => zeile.fingerabdruck));
const links = [];

// Newsletter: im alten abgemeldet, im neuen noch Abonnent.
const abgemeldet = abdruecke(alt.sperrliste);
for (const { email, token } of neu.newsletter) {
  if (abgemeldet.has(await sperrschluessel(email))) links.push(`${dienst}/newsletter/weg?t=${token}`);
}
// Terminhinweise in den Bestaetigungen: der Widerspruch haengt am Gast, der Link
// an einer seiner Reservierungen. Eine je Gast genuegt.
const [widersprochen, bekannt] = [alt, neu].map(bestand => abdruecke(bestand.terminstopp));
for (const { daten } of neu.reservierungen) {
  const { kontakt, token } = JSON.parse(daten);
  const abdruck = await schluesselFuer(kontakt);
  if (!token || !widersprochen.has(abdruck) || bekannt.has(abdruck)) continue;
  bekannt.add(abdruck);
  links.push(`${dienst}/termine/aus?t=${token}`);
}

console.log(links.length
  ? `${links.length} nachzutragen – jeden Link öffnen und bestätigen:\n${links.join('\n')}`
  : 'Nichts nachzutragen.');
