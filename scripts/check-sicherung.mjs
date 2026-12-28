// Prueft die Sicherung: Form, Strenge, Base64-Hin-und-Zurueck.
//
// Der Dienst selbst laeuft hier nicht (kein Durable Object ausserhalb von
// Cloudflare). Geprueft wird die reine Logik - das, was zwischen Datei und
// Datenbank steht. Ob GET und POST /api/sicherung wirklich funktionieren,
// zeigt der Durchlauf gegen die Probe (docs/uebergabe.md, Abschnitt Beleg).

import { readFile } from 'node:fs/promises';
import {
  SICHERUNG_VERSION, TABELLEN, alsBase64, ausBase64, leereSicherung,
  pruefeSicherung, pruefsummeVon, tabellenFuer, widerspruchIn, zeileNachAussen, zeileNachInnen
} from '../server/src/sicherung.mjs';

let fehler = 0;
const check = (was, bedingung, detail = '') => {
  if (!bedingung) { console.error(`  ✗ ${was}${detail ? ` - ${detail}` : ''}`); fehler += 1; }
};

// --- Form -------------------------------------------------------------------
const leer = leereSicherung('2026-09-30T10:00:00Z');
check('Leere Sicherung ist gueltig', pruefeSicherung(leer).ok === true);
check('Neun Tabellen', Object.keys(TABELLEN).length === 9);

// --- Vollstaendigkeit: jede Tabelle des Dienstes ist gesichert ----------------
//
// Genau das fehlte bis 22.12.2026: der Dienst hatte zwei Tabellen mehr, als
// die Sicherung kannte, und keine Pruefung merkte es. Deshalb wird hier der
// Dienst selbst gelesen. Wer eine Tabelle anlegt, muss sie entweder sichern
// oder hier ausdruecklich ausnehmen - mit Begruendung.
const BEWUSST_NICHT_GESICHERT = [
  'geheimnisse', // Schluessel gehoeren in keine Datei
  'postausgang' // nur im Testdienst: Mails zum Ansehen, kein Bestand des Hauses
];
const dienst = await readFile(new URL('../server/src/index.js', import.meta.url), 'utf8');
const imDienst = [...dienst.matchAll(/CREATE TABLE IF NOT EXISTS (\w+)/g)].map(treffer => treffer[1]);
check('Tabellen des Dienstes gefunden', imDienst.length >= 9, String(imDienst.length));
const ungesichert = imDienst.filter(name => !TABELLEN[name] && !BEWUSST_NICHT_GESICHERT.includes(name));
check('Jede Tabelle des Dienstes steht in der Sicherung', ungesichert.length === 0, ungesichert.join(', '));
const unbekannt = Object.keys(TABELLEN).filter(name => !imDienst.includes(name));
check('Die Sicherung nennt keine Tabelle, die es nicht gibt', unbekannt.length === 0, unbekannt.join(', '));
check('Geheimnisse bleiben draussen', !TABELLEN.geheimnisse && imDienst.includes('geheimnisse'));
for (const [name, spalten] of Object.entries(TABELLEN)) {
  const anlage = dienst.match(new RegExp(`CREATE TABLE IF NOT EXISTS ${name} \\(([\\s\\S]*?)\\n\\s*\\)\\s*\``))?.[1] || '';
  const angelegt = anlage.split('\n').map(zeile => zeile.trim().split(/\s+/)[0]).filter(wort => wort && wort !== 'PRIMARY');
  check(`Spalten von ${name} stimmen mit dem Dienst ueberein`, JSON.stringify(angelegt) === JSON.stringify(spalten), `${angelegt.join(',')} statt ${spalten.join(',')}`);
}
check('Version stimmt', leer.version === SICHERUNG_VERSION);

const voll = leereSicherung();
voll.tabellen.reservierungen.push({ id: 'r1', tag: '2026-10-01', daten: '{"id":"r1","date":"2026-10-01","name":"TEST"}' });
voll.tabellen.einstellungen.push({ schluessel: 'menueplan', wert: '{"montag":"2026-09-28"}' });
voll.tabellen.newsletter.push({ email: 'a@b.at', token: 't', daten: '{"email":"a@b.at","token":"t"}' });
voll.tabellen.takeaway.push({ id: 't1', tag: '2026-10-01', daten: '{"id":"t1","date":"2026-10-01"}' });
voll.tabellen.zahlen.push({ tag: '2026-09-30', art: 'takeaway', name: 'x', menge: 3 });
voll.tabellen.sperrliste.push({ fingerabdruck: 'f', seit: '2026-09-30' });
voll.tabellen.mittagskarte.push({ nr: 0, teil: alsBase64(new Uint8Array([1, 2, 3])) });
voll.tabellen.terminstopp.push({ fingerabdruck: 'a1', seit: '2026-10-02T08:00:00.000Z' });
voll.tabellen.gastprofile.push({ schluessel: 'b2', daten: '{"besuche":2}' });
const geprueft = pruefeSicherung(voll);
check('Gefuellte Sicherung ist gueltig', geprueft.ok === true, geprueft.grund);
check('Zaehler stimmen', geprueft.ok && geprueft.zaehler.reservierungen === 1 && geprueft.zaehler.zahlen === 1
  && geprueft.zaehler.terminstopp === 1 && geprueft.zaehler.gastprofile === 1);

// --- Aeltere Dateien bleiben brauchbar ---------------------------------------
//
// Version 1 kannte terminstopp und gastprofile noch nicht. Eine solche Datei
// muss sich weiter einspielen lassen - und darf dabei nur ersetzen, was sie
// traegt.
check('Version 2 ist die aktuelle', SICHERUNG_VERSION === 2);
check('Version 1 traegt sieben Tabellen', Object.keys(tabellenFuer(1)).length === 7
  && !tabellenFuer(1).terminstopp && !tabellenFuer(1).gastprofile);
check('Version 2 traegt alle neun', tabellenFuer(2) === TABELLEN);
check('Unbekannte Version: keine Tabellen', tabellenFuer(3) === null && tabellenFuer(undefined) === null && tabellenFuer('1') === null);
const alt = { version: 1, erstellt: '2026-09-30T10:00:00Z', tabellen: {} };
for (const name of Object.keys(tabellenFuer(1))) alt.tabellen[name] = [];
alt.tabellen.reservierungen.push({ id: 'r1', tag: '2026-10-01', daten: '{"id":"r1","date":"2026-10-01"}' });
const altGeprueft = pruefeSicherung(alt);
check('Datei der Version 1 ist gueltig', altGeprueft.ok === true, altGeprueft.grund);
check('Version 1 zaehlt nur ihre sieben Tabellen', altGeprueft.ok && Object.keys(altGeprueft.zaehler).length === 7
  && altGeprueft.zaehler.reservierungen === 1 && !('gastprofile' in altGeprueft.zaehler));
const neuOhne = leereSicherung(); delete neuOhne.tabellen.gastprofile;
check('Version 2 ohne gastprofile wird abgelehnt', pruefeSicherung(neuOhne).grund === 'tabelle_gastprofile');
const neuOhneStopp = leereSicherung(); delete neuOhneStopp.tabellen.terminstopp;
check('Version 2 ohne terminstopp wird abgelehnt', pruefeSicherung(neuOhneStopp).grund === 'tabelle_terminstopp');
const stoppKaputt = leereSicherung(); stoppKaputt.tabellen.terminstopp.push({ fingerabdruck: 'f' });
check('terminstopp ohne Datum wird abgelehnt', pruefeSicherung(stoppKaputt).grund === 'terminstopp_0_seit');

// --- Strenge: halb passend wird ganz abgelehnt ------------------------------
check('Falsche Version wird abgelehnt', pruefeSicherung({ ...leer, version: 99 }).grund === 'version');
check('Kein Objekt wird abgelehnt', pruefeSicherung('text').grund === 'kein_objekt');
const ohne = leereSicherung(); delete ohne.tabellen.takeaway;
check('Fehlende Tabelle wird abgelehnt', pruefeSicherung(ohne).grund === 'tabelle_takeaway');
const kaputt = leereSicherung(); kaputt.tabellen.reservierungen.push({ id: 'r', tag: '2026-10-01' });
check('Fehlende Spalte wird abgelehnt', pruefeSicherung(kaputt).grund === 'reservierungen_0_daten');
const zahl = leereSicherung(); zahl.tabellen.zahlen.push({ tag: 't', art: 'a', name: 'n', menge: '3' });
check('Menge muss Zahl sein', pruefeSicherung(zahl).grund === 'zahlen_0_menge');
const nr = leereSicherung(); nr.tabellen.mittagskarte.push({ nr: '0', teil: '' });
check('nr muss Zahl sein', pruefeSicherung(nr).grund === 'mittagskarte_0_nr');

// --- Die JSON-Spalten muessen lesbar sein ------------------------------------
//
// Der Dienst liest `daten` ohne Fangnetz. Eine Datei mit einer unlesbaren
// Zeile wurde bis 22.12.2026 eingespielt und festgeschrieben - danach scheiterte
// jeder Aufruf, der die Tabelle las (Gegenpruefung).
const INHALT = { id: 'x', date: '2026-10-01', email: 'a@b.at', token: 't', a: 1 };
const dateiMit = (tabelle, spalte, wert) => {
  const datei = leereSicherung();
  const zeile = { id: 'x', tag: '2026-10-01', schluessel: 'x', email: 'a@b.at', token: 't', daten: JSON.stringify(INHALT), wert: 'null' };
  datei.tabellen[tabelle].push(Object.fromEntries(TABELLEN[tabelle].map(name => [name, name === spalte ? wert : zeile[name]])));
  return datei;
};
const mitDaten = (tabelle, spalte, wert) => pruefeSicherung(dateiMit(tabelle, spalte, wert));
for (const tabelle of ['reservierungen', 'newsletter', 'takeaway', 'gastprofile']) {
  check(`${tabelle}: ein Objekt ist gueltig`, mitDaten(tabelle, 'daten', JSON.stringify(INHALT)).ok === true);
  for (const unlesbar of ['{"a":', '', 'null', '[]', '7', '"text"']) {
    check(`${tabelle}: daten = ${JSON.stringify(unlesbar)} wird abgelehnt`,
      mitDaten(tabelle, 'daten', unlesbar).grund === `${tabelle}_0_daten_json`, JSON.stringify(mitDaten(tabelle, 'daten', unlesbar)));
  }
}
for (const gueltig of ['null', 'true', '7', '"text"', '[]', '{"montag":"2026-09-28"}']) {
  check(`einstellungen: wert = ${gueltig} ist gueltig`, mitDaten('einstellungen', 'wert', gueltig).ok === true);
}
for (const unlesbar of ['{kaputt', '', 'undefined']) {
  check(`einstellungen: wert = ${JSON.stringify(unlesbar)} wird abgelehnt`,
    mitDaten('einstellungen', 'wert', unlesbar).grund === 'einstellungen_0_wert_json');
}
// --- Spalte und Inhalt sagen dasselbe ------------------------------------------
//
// Kennung und Tag stehen als Spalte und noch einmal im Inhalt. Zwei Zeilen,
// die im Inhalt dieselbe Kennung tragen, werden bei der naechsten Aenderung zu
// einer (vierte Gegenpruefung, 22.12.2026). Eine Frage der Form ist das nicht:
// pruefeSicherung() laesst sie durch, widerspruchIn() nennt sie - und wann das
// zaehlt, entscheidet der Dienst (check-generalprobe.mjs).
check('Eine Datei ohne Widerspruch: nichts zu nennen', widerspruchIn(voll) === '' && widerspruchIn(leer) === '');
for (const [tabelle, spalte, feld] of [
  ['reservierungen', 'id', 'id'], ['reservierungen', 'tag', 'date'],
  ['takeaway', 'id', 'id'], ['takeaway', 'tag', 'date'],
  ['newsletter', 'email', 'email'], ['newsletter', 'token', 'token']
]) {
  const { [feld]: ohneFeld, ...rest } = INHALT;
  for (const [was, inhalt] of [
    ['anders', { ...INHALT, [feld]: 'anders' }], ['nur anders geschrieben', { ...INHALT, [feld]: ` ${ohneFeld}` }],
    ['gar nicht', rest], ['als null', { ...INHALT, [feld]: null }], ['als Liste', { ...INHALT, [feld]: [ohneFeld] }]
  ]) {
    const datei = dateiMit(tabelle, 'daten', JSON.stringify(inhalt));
    check(`${tabelle}: ${feld} steht im Inhalt ${was} - die Zeile wird genannt`,
      pruefeSicherung(datei).ok === true && widerspruchIn(datei) === `${tabelle}_0_${spalte}_widerspruch`, widerspruchIn(datei));
  }
}
// Bei den Gastprofilen steht der Schluessel nur in der Spalte.
check('gastprofile: ein Schluessel im Inhalt ist kein Widerspruch',
  widerspruchIn(dateiMit('gastprofile', 'daten', '{"schluessel":"ein-anderer","besuche":1}')) === '');
// Genannt wird die Zeile, an der es liegt - nicht die erste.
const zweite = dateiMit('takeaway', 'daten', JSON.stringify(INHALT));
zweite.tabellen.takeaway.push({ id: 'y', tag: '2026-10-01', daten: JSON.stringify(INHALT) });
check('Von zwei Zeilen wird die genannt, die nicht stimmt', widerspruchIn(zweite) === 'takeaway_1_id_widerspruch', widerspruchIn(zweite));

// --- Die Pruefsumme an einem festen Beispiel ------------------------------------
//
// Ausserhalb des Dienstes gerechnet, damit sie nicht nur mit sich selbst
// uebereinstimmt (Python):
//   hashlib.sha256(json.dumps([version, [[tabelle, [[spalten ...], ...]], ...]],
//     ensure_ascii=False, separators=(',', ':')).encode('utf8')).hexdigest()
// Aendert sich hier etwas, passt keine frueher gezogene Sicherung mehr.
const FEST = {
  reservierungen: [{ id: 'r1', tag: '2026-10-01', daten: '{"id":"r1","date":"2026-10-01","name":"Jörg \\"Käse\\" Beispiel"}' }],
  einstellungen: [{ schluessel: 'menueplan', wert: 'null' }, { schluessel: 'hausHinweis', wert: '{"text":"Heute ab 11:30 – 12,50 €"}' }],
  newsletter: [{ email: 'a@example.org', token: 't1', daten: '{"email":"a@example.org","token":"t1"}' }],
  takeaway: [{ id: 't1', tag: '2026-10-01', daten: '{"id":"t1","date":"2026-10-01"}' }],
  zahlen: [{ tag: '2026-09-30', art: 'gericht', name: 'Käshörnle', menge: 3 }],
  sperrliste: [{ fingerabdruck: 'f1', seit: '2026-09-30' }],
  mittagskarte: [{ nr: 0, teil: 'AQID' }],
  terminstopp: [{ fingerabdruck: 'a1', seit: '2026-10-02T08:00:00.000Z' }],
  gastprofile: [{ schluessel: 'b2', daten: '{"besuche":2}' }]
};
for (const [version, erwartet] of [
  [1, '6ae0074b3fba10413798a74f49ab59b8e4b46e3ed282cfadab4a2794d070f650'],
  [2, '77b3f9d51d5be37189b22264eb0f460c9c14eba927dcb41f6f4018a0e176f2a5']
]) {
  const datei = { version, tabellen: FEST };
  check(`Pruefsumme: das feste Beispiel ist eine gueltige Datei der Version ${version}`, pruefeSicherung(datei).ok === true, JSON.stringify(pruefeSicherung(datei)));
  check(`Pruefsumme: das feste Beispiel der Version ${version} ergibt die Summe, die ausserhalb gerechnet wurde`,
    await pruefsummeVon(datei) === erwartet, String(await pruefsummeVon(datei)));
}

// Die anderen Textspalten sind kein JSON und bleiben frei.
const freierText = leereSicherung();
freierText.tabellen.sperrliste.push({ fingerabdruck: '{kein json', seit: 'irgendwann' });
freierText.tabellen.zahlen.push({ tag: '{', art: '[', name: 'null', menge: 1 });
check('Textspalten ohne JSON werden nicht als JSON geprueft', pruefeSicherung(freierText).ok === true);

// --- Base64 hin und zurueck, auch ueber die 32-KB-Stueckgrenze ---------------
const gross = new Uint8Array(70000).map((_, i) => i % 251);
const zurueck = ausBase64(alsBase64(gross));
check('Base64 verlustfrei (70 kB)', zurueck.length === gross.length && zurueck.every((b, i) => b === gross[i]));
check('Leere Bytes bleiben leer', ausBase64(alsBase64(new Uint8Array(0))).length === 0);

// --- Zeile nach aussen und nach innen ---------------------------------------
const row = { id: 'r1', tag: '2026-10-01', daten: '{"a":1}', extra: 'weg' };
const aussen = zeileNachAussen('reservierungen', row);
check('Nach aussen nur die Spalten', JSON.stringify(Object.keys(aussen)) === '["id","tag","daten"]');
check('Nach innen in Spaltenreihenfolge', JSON.stringify(zeileNachInnen('reservierungen', aussen)) === '["r1","2026-10-01","{\\"a\\":1}"]');
const blob = zeileNachAussen('mittagskarte', { nr: 2, teil: new Uint8Array([9, 8]) });
check('Blob geht als Base64 hinaus', typeof blob.teil === 'string' && blob.nr === 2);
const innen = zeileNachInnen('mittagskarte', blob);
check('Blob kommt als Bytes zurueck', innen[0] === 2 && innen[1] instanceof Uint8Array && innen[1][1] === 8);

if (fehler) {
  console.error(`Sicherungs-Prüfung FEHLGESCHLAGEN: ${fehler} Punkt(e).`);
  process.exit(1);
}
console.log('Sicherungs-Prüfung OK: Form, Strenge, lesbare JSON-Spalten, Spalte gegen Inhalt, Prüfsumme an einem festen Beispiel, Vollständigkeit gegen den Dienst, Base64 und Zeilenwandlung geprüft (9 Tabellen, Version 1 bleibt lesbar).');
