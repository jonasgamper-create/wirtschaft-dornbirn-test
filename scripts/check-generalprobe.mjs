// Pruefung zur Generalprobe (22.12.2026).
//
// Drei Dinge, alle ohne Netz:
//
//   1. Die Schranke der Generalprobe (scripts/generalprobe-schranke.mjs) laesst
//      nur einen Testdienst zu - feste Beispiele, damit das Skript nie gegen
//      den echten Dienst laeuft.
//   2. Was die Generalprobe am 22.12.2026 im Dienst gefunden hat, bleibt
//      behoben. Der Dienst selbst (Durable Object) laeuft dafuer mit einer
//      nachgebauten Datenbank (node:sqlite), wie in check-mailversand.mjs:
//        - eine doppelte Buchung verraet nichts ueber den ersten Gast
//        - nach einer Absage ist dieselbe Zeit wieder buchbar
//        - eine doppelte Vorbestellung legt keine zweite Bestellung an
//        - die Sicherung traegt alle Tabellen mit Bestand, eine aeltere
//          Datei bleibt einspielbar
//      Und was die unabhaengige Gegenpruefung am selben Tag dazu fand:
//        - das Gastprofil gibt oeffentlich nichts preis
//        - die Sicherung gibt es nur mit dem Schluessel, auch im offenen Betrieb
//        - eine Datei mit unlesbarer Zeile wird abgelehnt, bevor sie ersetzt
//        - zwei gleichzeitige Buchungen sehen einander
//        - ein anderes Gericht zum selben Preis ist eine neue Bestellung, und
//          der zweite Klick auf eine volle Viertelstunde bleibt ein Doppelklick
//        - auch nach dem Einspielen laeuft das Aufraeumen
//      Und die zweite Runde der Gegenpruefung:
//        - eine Buchung legt kein Gastprofil an und aendert keines; der
//          Schluessel eines Profils verlaesst den Dienst nicht
//        - im offenen Betrieb geht kein Profil hinaus
//        - eine lesbare Datei, mit der der Dienst nicht arbeiten kann, ersetzt
//          nichts
//        - eine Buchung ist gespeichert, bevor sie das erste Mal wartet
//        - dieselbe Bestellung bleibt eine: nach "dauert laenger" und in
//          anderer Reihenfolge der Gerichte
//        - die Probe wertet keine Weiterleitung und keinen halben Stand aus
//      Und die dritte Runde:
//        - eingespielt wird nur eine Datei, deren Pruefsumme stimmt - eine
//          veraenderte oder eine ohne Pruefsumme nur auf ausdruecklichen Wunsch
//        - scheitert die Meldung an die offenen Geraete, bleibt der alte
//          Bestand stehen, und kein Geraet hoert etwas
//        - das Gastprofil ist nie Teil der Reservierung: es wird nicht
//          mitgespeichert und geht aus keiner Zeile hinaus
//      Und die vierte Runde:
//        - sagen Spalte und Inhalt einer Zeile Verschiedenes, wird eine von
//          Hand bearbeitete Datei abgelehnt - die eigene, unveraenderte
//          Sicherung bleibt immer einspielbar
//        - steht das Einspielen fest, meldet es nie mehr einen Fehler
//        - der Wecker fuers Aufraeumen gehoert zum Dienst: keine Buchung
//          schiebt ihn hinaus, und jede zugesagte Frist wird wirklich geloescht
//      Und eine Bestandsaufnahme aller Personendaten im Dienst:
//        - wer sich abgemeldet oder widersprochen hat, bleibt es - auch nach
//          dem Einspielen einer aelteren Sicherung
//        - was waehrend einer Mail, SMS oder Meldung oder beim Nachlesen des
//          Programms geschieht, bleibt geschehen: niemand schreibt danach den
//          alten Stand zurueck
//        - die Kueche und der Bildschirm am Eingang bekommen nur, was sie zeigen
//        - ein Aufruf des Links allein nimmt niemanden von der Warteliste
//   3. Die Generalprobe selbst laeuft hier einmal ganz durch - gegen den
//      Dienst im Arbeitsspeicher (generalprobe-trocken.mjs), ohne Netz.
//
// Alle Namen, Adressen und Nummern hier sind erfunden.

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { mock } from 'node:test';
import { fileURLToPath } from 'node:url';
import { baueHaus, dienst } from './dienst-im-speicher.mjs';
import { istBestand, istTestdienst, istWeiterleitung, standAus, verschicktNie } from './generalprobe-schranke.mjs';
import { schluesselFuer, zaehleBesuch } from '../server/src/gast.mjs';
import { gleicherKontakt } from '../server/src/kontakt.mjs';
import { EINSTELLUNG_LISTEN, EINSTELLUNG_OBJEKTE, pruefsummeVon, widerspruchIn } from '../server/src/sicherung.mjs';

let fehler = 0;
const check = (was, ok, detail = '') => { if (!ok) { fehler += 1; console.error(`  ✗ ${was}${detail ? ` - ${detail}` : ''}`); } };

// ---- 1. Die Schranke ----------------------------------------------------------

const ECHT = 'https://wirtschaft-reservierung.jonas-gamper.workers.dev';
const SCHRANKE = [
  ['https://wirtschaft-reservierung-probe.jonas-gamper.workers.dev', true, 'der Testdienst'],
  ['https://wirtschaft-reservierung-probe.jonas-gamper.workers.dev/', true, 'der Testdienst mit Schraegstrich'],
  ['https://test-dienst.example.org', true, 'Testwort vorne'],
  ['https://dienst-staging.example.org', true, 'staging als eigenes Wort'],
  [ECHT, false, 'der echte Dienst'],
  [`${ECHT}/`, false, 'der echte Dienst mit Schraegstrich'],
  ['https://WIRTSCHAFT-RESERVIERUNG.jonas-gamper.workers.dev', false, 'der echte Dienst in Grossbuchstaben'],
  ['https://dienst.wirtschaft-dornbirn.at', false, 'eine eigene Adresse ohne Testwort'],
  ['https://wirtschaft-reservierung.probe.example.org', false, 'Testwort erst im zweiten Namensteil'],
  ['https://protest.example.org', false, '"protest" ist kein Testwort'],
  ['https://probezeit-dienst.example.org', false, '"probezeit" ist kein Testwort'],
  ['http://wirtschaft-reservierung-probe.jonas-gamper.workers.dev', false, 'ohne https'],
  ['https://probe:geheim@wirtschaft-reservierung-probe.jonas-gamper.workers.dev', false, 'mit Benutzername und Kennwort'],
  ['https://wirtschaft-reservierung.jonas-gamper.workers.dev@dienst-probe.example.org', false, 'der echte Name als Benutzername vor einer fremden Adresse'],
  ['https://wirtschaft-reservierung-probe.jonas-gamper.workers.dev/api', false, 'mit Pfad'],
  ['https://wirtschaft-reservierung-probe.jonas-gamper.workers.dev/?weiter=1', false, 'mit Abfrage'],
  ['https://wirtschaft-reservierung-probe.jonas-gamper.workers.dev/#stand', false, 'mit Sprungmarke'],
  ['wirtschaft-reservierung-probe', false, 'keine Adresse'],
  ['', false, 'leer'],
  [undefined, false, 'nichts']
];
for (const [adresse, erwartet, was] of SCHRANKE) {
  check(`Schranke: ${was}`, istTestdienst(adresse, ECHT) === erwartet, String(adresse));
}
// Selbst wenn der echte Dienst einmal ein Testwort im Namen truege: er bleibt gesperrt.
check('Schranke: der echte Dienst bleibt gesperrt, auch mit Testwort im Namen',
  istTestdienst('https://dienst-test.example.org', 'https://dienst-test.example.org') === false);

const skript = await readFile(new URL('./generalprobe.mjs', import.meta.url), 'utf8');
const haus_json = JSON.parse(await readFile(new URL('../site/data/haus.json', import.meta.url), 'utf8'));
check('haus.json: der eingetragene Testdienst besteht die Schranke', istTestdienst(haus_json.probe, haus_json.api) === true);
check('haus.json: der eingetragene echte Dienst besteht sie nicht', istTestdienst(haus_json.api, haus_json.api) === false);
// Der Ablauf des Skripts, von oben nach unten: Schranke 1, dann die
// Werkzeuge (nur Funktionen, kein Aufruf), dann die Frage an den Dienst
// (Schranke 2), erst danach der erste Aufruf, der etwas veraendert.
const schranke1 = skript.indexOf('if (!istTestdienst(DIENST, haus.api)) abbruch(');
const ersteNetzstelle = skript.indexOf('fetch(');
const ersteFrage = skript.indexOf("const gesund = await ruf('/api/gesundheit')");
const schranke2 = skript.indexOf('if (!verschicktNie(versand)) {');
const weiterleitungVerworfen = skript.indexOf('if (istWeiterleitung(antwort.status)) {');
const ersterEingriff = skript.indexOf('const vorher = await raeumeAuf();');
check('Skript: die Schranke steht vor jeder Stelle, die ins Netz geht', schranke1 > 0 && ersteNetzstelle > schranke1);
check('Skript: das Ziel steht in haus.json und laesst sich beim Aufruf nicht umstellen',
  /^const DIENST = String\(haus\.probe \|\| ''\)\.replace\(/m.test(skript) && !/process\.env\.DIENST\b/.test(skript)
  && (skript.match(/\bDIENST = /g) || []).length === 1);
check('Skript: einer Weiterleitung folgt es nicht (der Schluessel ginge sonst mit)',
  /await fetch\(`\$\{DIENST\}\$\{pfad\}`, \{[^}]*\bredirect: 'manual'/.test(skript));
check('Skript: eine Weiterleitung wird verworfen, bevor ihr Inhalt gelesen wird',
  weiterleitungVerworfen > ersteNetzstelle && weiterleitungVerworfen < skript.indexOf('await antwort.text()')
  && /if \(istWeiterleitung\(antwort\.status\)\) \{\n\s*throw new Error\(/.test(skript)
  && (skript.match(/await antwort\.text\(\)/g) || []).length === 1);
check('Skript: den Stand nimmt es nur geprueft entgegen (standAus) - sonst kein "alles sauber"',
  /async function stand\(\) \{\n\s*const antwort = await ruf\('\/api\/stand', \{ mitSchluessel: true \}\);\n\s*const bestand = standAus\(antwort\);\n\s*if \(!bestand\) \{\n\s*throw new Error\(/.test(skript)
  && (skript.match(/'\/api\/stand'/g) || []).length === 1 && !/\.daten\?*\.stand\b/.test(skript));
check('Skript: abbruch beendet den Lauf', /const abbruch = text => \{ console\.error\(.*\); process\.exit\(2\); \};/.test(skript));
check('Skript: es gibt genau eine Stelle, die ins Netz geht', (skript.match(/\bfetch\(/g) || []).length === 1
  && /await fetch\(`\$\{DIENST\}\$\{pfad\}`/.test(skript));
check('Skript: zwischen Schranke und erster Frage stehen nur Werkzeuge, kein Aufruf',
  ersteFrage > schranke1 && !/^(?:const|let|await|if|for)\b(?:(?!=>).)*\bawait (?:ruf|stand|raeumeAuf|reservierung|absageSchluessel)\(/m.test(skript.slice(schranke1, ersteFrage)));
check('Skript: vor dem ersten Eingriff fragt es, ob der Dienst Mails verschicken darf',
  schranke2 > ersteFrage && ersterEingriff > schranke2 && !/methode:/.test(skript.slice(ersteFrage, schranke2)));
check('Skript: sagt der Dienst nicht ausdruecklich nein, bricht es ab',
  /if \(!verschicktNie\(versand\)\) \{\n\s*abbruch\(/.test(skript));
check('Skript: die Sicherung wird nie auf die Platte geschrieben', !/writeFile|createWriteStream|appendFile/.test(skript));
check('Skript: der Schluessel wird nie ausgegeben', !/console\.(log|error)\([^)]*schluessel\b/.test(skript));

// ---- 1a. Die Probe laeuft einmal ganz durch - ohne Netz --------------------------
//
// Bis 22.12.2026 las diese Pruefung nur den Text des Skripts: steht das
// Zurueckspielen im richtigen Block? Ein leerer Block davor genuegte, um sie zu
// taeuschen (vierte Gegenpruefung). Jetzt laeuft das Skript wirklich, gegen den
// Dienst im Arbeitsspeicher, und gezaehlt wird, was es aufruft und was der
// Dienst darauf antwortet.
const trocken = (wahl, umgebung = {}) => {
  const lauf = spawnSync(process.execPath, ['--import', './scripts/generalprobe-trocken.mjs', 'scripts/generalprobe.mjs', ...wahl], {
    cwd: fileURLToPath(new URL('..', import.meta.url)), encoding: 'utf8', timeout: 60000,
    env: { ...process.env, HAUS_TOKEN: 'trockenlauf', HAUS_TOKEN_DATEI: '', DIENST_OHNE_PRUEFSUMME: '', ...umgebung }
  });
  const zeile = art => JSON.parse(lauf.stdout.split('\n').find(eine => eine.startsWith(`${art} `))?.slice(art.length + 1) || 'null');
  const aufrufe = zeile('AUFRUFE') || [];
  return {
    ende: lauf.status, text: lauf.stdout, aufrufe, bestand: JSON.stringify(zeile('BESTAND')),
    // Die Antworten auf jeden Aufruf, der den ganzen Bestand ersetzen koennte.
    ersetzen: aufrufe.filter(aufruf => aufruf.startsWith('POST ') && aufruf.includes('/api/sicherung?ersetzen=1')).map(aufruf => aufruf.split(' ').pop()).join(','),
    detail: `Ende ${lauf.status}: ${(lauf.stdout.match(/^ {2}✗ .*$/gm) || []).join(' | ')}${lauf.stderr.slice(0, 300)}`
  };
};
const LEER = '{"reservierungen":0,"bestellungen":0,"anfragen":0}';
const ohneWunsch = trocken([]);
check('Probe ohne Netz: besteht', ohneWunsch.ende === 0 && ohneWunsch.text.includes('Generalprobe bestanden.') && !ohneWunsch.text.includes('✗'), ohneWunsch.detail);
check('Probe ohne Netz: jeder Aufruf geht an den Testdienst aus haus.json',
  ohneWunsch.aufrufe.length > 50 && ohneWunsch.aufrufe.every(aufruf => aufruf.split(' ')[1].startsWith(`${haus_json.probe}/`)), String(ohneWunsch.aufrufe.length));
check('Probe ohne Netz: laesst nichts im Dienst zurueck', ohneWunsch.bestand === LEER, ohneWunsch.bestand);
check('Probe ohne den Wunsch: ersetzt nie etwas - der einzige Versuch ist die unpassende Datei, und die lehnt der Dienst ab',
  ohneWunsch.ersetzen === '400' && ohneWunsch.text.includes('Zurückspielen nicht geprobt'), ohneWunsch.ersetzen);
const mitWunsch = trocken(['--mit-wiederherstellung']);
check('Probe mit Zurueckspielen: besteht', mitWunsch.ende === 0 && mitWunsch.text.includes('Generalprobe bestanden.') && !mitWunsch.text.includes('✗'), mitWunsch.detail);
check('Probe mit Zurueckspielen: vier Dateien lehnt der Dienst ab, erst die echte nimmt er', mitWunsch.ersetzen === '400,400,400,400,200', mitWunsch.ersetzen);
check('Probe mit Zurueckspielen: laesst nichts im Dienst zurueck', mitWunsch.bestand === LEER, mitWunsch.bestand);
// Ein aelterer Dienst liefert noch keine Pruefsumme: die Probe sagt das,
// spielt nichts zurueck, raeumt auf und endet mit einem Fehler.
const ohneSumme = trocken(['--mit-wiederherstellung'], { DIENST_OHNE_PRUEFSUMME: '1' });
check('Probe gegen einen Dienst ohne Pruefsumme: endet mit Fehler, aber nicht mitten im Lauf',
  ohneSumme.ende === 1 && ohneSumme.text.includes('Zurückspielen ist ausgelassen') && ohneSumme.text.includes('Alle Probe-Einträge entfernt'), ohneSumme.detail);
check('Probe gegen einen Dienst ohne Pruefsumme: spielt nichts zurueck und laesst nichts liegen',
  ohneSumme.ersetzen === '400' && ohneSumme.bestand === LEER, `${ohneSumme.ersetzen} ${ohneSumme.bestand}`);

// ---- 1b. Was die Probe als Antwort gelten laesst - an Beispielen ---------------

for (const status of [300, 301, 302, 303, 307, 308, 399]) {
  check(`Weiterleitung: ${status} ist eine`, istWeiterleitung(status) === true);
}
for (const status of [200, 204, 299, 400, 401, 404, 500, 0, undefined, null, 'x']) {
  check(`Weiterleitung: ${status} ist keine`, istWeiterleitung(status) === false);
}
const NEIN = { ok: true, erlaubt: false };
const MAILFRAGE = [
  [{ status: 200, daten: NEIN }, true, 'glatte Antwort, der Dienst sagt nein'],
  [{ status: 307, daten: NEIN }, false, 'dieselbe Antwort in einer Weiterleitung'],
  [{ status: 301, daten: NEIN }, false, 'dieselbe Antwort in einer dauerhaften Weiterleitung'],
  [{ status: 500, daten: NEIN }, false, 'dieselbe Antwort in einem Fehler'],
  [{ status: 200, daten: { ok: true, erlaubt: true } }, false, 'der Dienst darf verschicken'],
  [{ status: 200, daten: { ok: true } }, false, 'die Angabe fehlt'],
  [{ status: 200, daten: { ok: true, erlaubt: null } }, false, 'die Angabe ist leer'],
  [{ status: 200, daten: { ok: true, erlaubt: 'false' } }, false, 'nein als Text statt als Wert'],
  [{ status: 200, daten: { ok: true, erlaubt: 0 } }, false, 'null als Zahl'],
  [{ status: 200, daten: { ok: false, erlaubt: false } }, false, 'kein ok'],
  [{ status: 200, daten: null }, false, 'kein JSON'],
  [{ status: 401, daten: { ok: false, grund: 'token' } }, false, 'falscher Schluessel'],
  [{ daten: NEIN }, false, 'ohne Statuszeile'],
  [null, false, 'keine Antwort']
];
for (const [antwort, erwartet, was] of MAILFRAGE) {
  check(`Mailfrage: ${was}`, verschicktNie(antwort) === erwartet);
}
const GANZ = { parties: [], takeaway: [], anfragen: [], annahme: { voll: [], sperren: [] } };
const STAND = [
  [{ status: 200, daten: { ok: true, stand: GANZ } }, true, 'der ganze Stand, leer'],
  [{ status: 200, daten: { ok: true, stand: { ...GANZ, parties: [{ id: 'a' }], mehr: 1 } } }, true, 'der ganze Stand mit Inhalt'],
  [{ status: 200, daten: { ok: true, stand: {} } }, false, 'ein leeres Objekt'],
  [{ status: 200, daten: { ok: true } }, false, 'gar kein Stand'],
  [{ status: 200, daten: { ok: true, stand: null } }, false, 'ein leerer Wert'],
  [{ status: 200, daten: { ok: true, stand: [] } }, false, 'eine Liste'],
  [{ status: 200, daten: { ok: true, stand: 'stand' } }, false, 'ein Text'],
  [{ status: 200, daten: { ok: true, stand: { ...GANZ, annahme: undefined } } }, false, 'ohne die Sperren des Hauses'],
  [{ status: 200, daten: { ok: true, stand: { ...GANZ, annahme: { voll: [] } } } }, false, 'ohne gesperrte Zeiten'],
  [{ status: 200, daten: { ok: true, stand: { ...GANZ, annahme: { voll: {}, sperren: [] } } } }, false, 'volle Tage als Objekt'],
  [{ status: 200, daten: { ok: true, stand: { ...GANZ, parties: {} } } }, false, 'Reservierungen als Objekt'],
  [{ status: 200, daten: { ok: true, stand: { ...GANZ, takeaway: null } } }, false, 'Bestellungen leer statt Liste'],
  [{ status: 200, daten: { ok: true, stand: { ...GANZ, anfragen: undefined } } }, false, 'ohne Anfragen - der Stand des Bildschirms'],
  [{ status: 200, daten: { ok: true, stand: { rolle: 'kueche', takeaway: [] } } }, false, 'der Stand der Kueche'],
  [{ status: 200, daten: { ok: false, stand: GANZ } }, false, 'ohne ok'],
  [{ status: 500, daten: { ok: true, stand: GANZ } }, false, 'in einem Fehler'],
  [{ status: 307, daten: { ok: true, stand: GANZ } }, false, 'in einer Weiterleitung'],
  [{ status: 200, daten: null }, false, 'kein JSON'],
  [undefined, false, 'keine Antwort']
];
for (const [antwort, erwartet, was] of STAND) {
  check(`Stand: ${was}`, (standAus(antwort) !== null) === erwartet);
}
check('Stand: zurueck kommt der Stand selbst', standAus({ status: 200, daten: { ok: true, stand: GANZ } }) === GANZ);

// ---- 2. Dieselbe Erreichbarkeit ------------------------------------------------

check('Kontakt: gleiche Mailadresse', gleicherKontakt({ email: 'a@example.org' }, { email: 'a@example.org', telefon: '0660 1' }));
check('Kontakt: Gross- und Kleinschreibung der Mail egal', gleicherKontakt({ email: 'A@Example.org' }, { email: 'a@example.org' }));
check('Kontakt: gleiche Nummer in zwei Schreibweisen', gleicherKontakt({ telefon: '0660 123 45 67' }, { telefon: '+43 660 1234567' }));
check('Kontakt: gleiche Nummer mit eingeklammerter Null', gleicherKontakt({ telefon: '+43 (0)660 1234567' }, { telefon: '06601234567' }));
check('Kontakt: andere Mailadresse', !gleicherKontakt({ email: 'a@example.org' }, { email: 'b@example.org' }));
check('Kontakt: andere Nummer', !gleicherKontakt({ telefon: '0660 1234567' }, { telefon: '0660 1234568' }));
check('Kontakt: Mail gegen Nummer ist nie dieselbe', !gleicherKontakt({ email: 'a@example.org' }, { telefon: '0660 1234567' }));
check('Kontakt: zweimal nichts ist nie dieselbe', !gleicherKontakt({}, {}) && !gleicherKontakt(null, undefined)
  && !gleicherKontakt({ email: null, telefon: null }, { email: null, telefon: null }));

// ---- 3. Der Dienst selbst --------------------------------------------------------

// Kein Netz: jeder Versuch faellt auf.
let netzAufrufe = 0;
globalThis.fetch = async () => { netzAufrufe += 1; throw new Error('kein Netz in dieser Pruefung'); };

/** Ein Aufruf von aussen, wie ihn ein Browser oder ein Fremder schickt. */
async function vonAussen(env, pfad, { methode = 'GET', koerper, schluessel } = {}) {
  const kopf = {};
  if (schluessel) kopf['x-haus-token'] = schluessel;
  if (koerper !== undefined) kopf['content-type'] = 'application/json';
  const antwort = await dienst.fetch(new Request(`https://dienst.example.org${pfad}`, {
    method: methode, headers: kopf, body: koerper === undefined ? undefined : JSON.stringify(koerper)
  }), env);
  const text = await antwort.text();
  let daten = null;
  try { daten = JSON.parse(text); } catch { /* kein JSON */ }
  return { status: antwort.status, text, daten };
}
const reservierungen = db => db.prepare('SELECT daten FROM reservierungen').all().map(zeile => JSON.parse(zeile.daten));
const bestellungen = db => db.prepare('SELECT daten FROM takeaway').all().map(zeile => JSON.parse(zeile.daten));
const profile = db => db.prepare('SELECT schluessel, daten FROM gastprofile ORDER BY schluessel').all();
/** Ein Feld einer gespeicherten Zeile aendern - Bestand, wie ihn eine aeltere Fassung oder eine Datei hinterlaesst. */
function aendereZeile(db, tabelle, id, aenderung) {
  const zeile = db.prepare(`SELECT daten FROM ${tabelle} WHERE id = ?`).get(id);
  db.prepare(`UPDATE ${tabelle} SET daten = ? WHERE id = ?`).run(JSON.stringify(aenderung(JSON.parse(zeile.daten))), id);
}
/**
 * Ein Gastprofil, wie es bis 23.08.2026 ueber die Seite entstand - direkt in
 * den Bestand gelegt, mit den Bausteinen des Dienstes (gast.mjs). Eine Buchung
 * legt keines mehr an; bestehende Profile gibt es weiter. Mit `reservierung`
 * haengt es an dieser Reservierung, so wie es die Buchung frueher eintrug.
 */
async function legeProfilAn(db, kontakt, wunsch = {}, reservierung = null) {
  const schluessel = await schluesselFuer(kontakt);
  const profil = zaehleBesuch(null, { jetzt: new Date().toISOString(), datum: DIENSTAG, wunsch: { merken: true, ...wunsch } });
  db.prepare('INSERT INTO gastprofile (schluessel, daten) VALUES (?, ?) ON CONFLICT(schluessel) DO UPDATE SET daten = excluded.daten')
    .run(schluessel, JSON.stringify(profil));
  if (reservierung) aendereZeile(db, 'reservierungen', reservierung, party => ({ ...party, gastSchluessel: schluessel }));
  return schluessel;
}

// Feste Tage: Montag, 11.01.2027 ist "heute", gebucht wird fuer Dienstag. Auch
// die Uhr steht dort still. Bis 23.12.2026 lief sie echt weiter - und weil das
// Aufraeumen jetzt wirklich loescht, waere diese Pruefung ab dem 11.02.2027
// ohne jede Aenderung rot geworden.
const HEUTE = '2027-01-11';
const DIENSTAG = '2027-01-12';
const MITTWOCH = '2027-01-13';
const uhrAuf = zeit => mock.timers.setTime(Date.parse(zeit));
mock.timers.enable({ apis: ['Date'], now: Date.parse(`${HEUTE}T09:00:00Z`) });

// ---- 3a. Doppelte Buchung -------------------------------------------------------
{
  const { haus, db, fertig } = baueHaus();
  const maria = { name: 'Maria Beispiel', date: DIENSTAG, time: '12:00', guests: 4, wunsch: 'Fensterplatz', kontakt: { email: 'maria@example.org', telefon: '0660 1234567' } };
  const erste = await haus.buche(maria, HEUTE, 'https://dienst.example.org');
  await fertig();
  check('Buchung: angenommen', erste.ok === true && erste.angenommen === true && !erste.doppelt);
  check('Buchung: die Antwort traegt den Absage-Schluessel nicht', !('token' in (erste.reservierung || {})));
  const gespeichert = reservierungen(db)[0];
  check('Buchung: der Absage-Schluessel liegt im Dienst', typeof gespeichert?.token === 'string' && gespeichert.token.length >= 16);

  // Derselbe Gast drueckt noch einmal.
  const nochmal = await haus.buche(maria, HEUTE, '');
  check('Doppelklick: als doppelt erkannt', nochmal.ok === true && nochmal.doppelt === true);
  check('Doppelklick: keine zweite Reservierung', reservierungen(db).length === 1);
  check('Doppelklick: die Antwort traegt nur Name, Tag, Zeit und Personen',
    JSON.stringify(Object.keys(nochmal.reservierung || {}).sort()) === '["date","guests","name","time"]',
    Object.keys(nochmal.reservierung || {}).join(','));
  check('Doppelklick: derselbe Gast mit der Nummer in anderer Schreibweise',
    (await haus.buche({ ...maria, kontakt: { telefon: '+43 660 1234567' } }, HEUTE, '')).doppelt === true
    && reservierungen(db).length === 1);
  check('Doppelklick: Gross- und Kleinschreibung des Namens egal',
    (await haus.buche({ ...maria, name: 'MARIA BEISPIEL' }, HEUTE, '')).doppelt === true && reservierungen(db).length === 1);

  // Ein Fremder kennt Name, Tag und Zeit - und gibt seine eigene Adresse an.
  const fremd = await haus.buche({ ...maria, wunsch: '', kontakt: { email: 'fremd@example.org' } }, HEUTE, '');
  await fertig();
  const antwort = JSON.stringify(fremd);
  check('Fremder: bekommt keine "haben wir schon"-Antwort', fremd.ok === true && !fremd.doppelt);
  check('Fremder: erfaehrt die Mailadresse des ersten Gastes nicht', !antwort.includes('maria@example.org'));
  check('Fremder: erfaehrt die Telefonnummer des ersten Gastes nicht', !antwort.includes('1234567'));
  check('Fremder: erfaehrt den Wunsch des ersten Gastes nicht', !antwort.includes('Fensterplatz'));
  check('Fremder: erfaehrt den Absage-Schluessel des ersten Gastes nicht', !antwort.includes(gespeichert.token));
  check('Fremder: zwei Gaeste mit demselben Namen bekommen beide ihren Platz', reservierungen(db).length === 2);
  check('Fremder: die Reservierung des ersten Gastes ist unveraendert',
    JSON.stringify(reservierungen(db).find(r => r.id === gespeichert.id)) === JSON.stringify(gespeichert));

  // Auch die Antwort an den ersten Gast selbst verraet den Schluessel nie.
  for (const eine of [erste, nochmal]) {
    check('Keine Antwort traegt einen Absage-Schluessel', !JSON.stringify(eine).includes(gespeichert.token));
  }
}

// ---- 3b. Absagen und dieselbe Zeit noch einmal buchen ---------------------------
{
  const { haus, db, fertig } = baueHaus();
  const paul = { name: 'Paul Beispiel', date: DIENSTAG, time: '12:30', guests: 2, kontakt: { email: 'paul@example.org' } };
  await haus.buche(paul, HEUTE, '');
  await fertig();
  const erste = reservierungen(db)[0];
  const absage = await haus.gastAbsage(erste.token);
  await fertig();
  check('Absage: angenommen', absage.ok === true && reservierungen(db)[0].status === 'storniert');
  const wieder = await haus.buche(paul, HEUTE, '');
  await fertig();
  const alle = reservierungen(db);
  const aktiv = alle.filter(r => r.status !== 'storniert');
  check('Nach der Absage: dieselbe Zeit wird neu gebucht, nicht "haben wir schon"', wieder.ok === true && !wieder.doppelt && wieder.angenommen === true);
  check('Nach der Absage: im Haus steht genau eine gueltige Reservierung', aktiv.length === 1 && alle.length === 2);
  check('Nach der Absage: die neue Reservierung hat einen eigenen Absage-Schluessel',
    aktiv[0]?.id !== erste.id && aktiv[0]?.token && aktiv[0].token !== erste.token);
  check('Nach der Absage: ein zweiter Klick auf die neue Buchung ist wieder ein Doppelklick',
    (await haus.buche(paul, HEUTE, '')).doppelt === true && reservierungen(db).length === 2);
  check('Nach der Absage: der alte Link sagt die neue Reservierung nicht ab',
    (await haus.gastAbsage(erste.token)).schon === true && reservierungen(db).filter(r => r.status !== 'storniert').length === 1);
}

// ---- 3c. Doppelte Bestellung ------------------------------------------------------
{
  const { haus, db, fertig } = baueHaus();
  await haus.setzeTakeawayKarte('Testgericht mit Reis 12,50\nZweites Gericht 9,90');
  const anna = { name: 'Anna Beispiel', telefon: '0660 7654321', datum: DIENSTAG, abholung: '12:30', posten: [{ id: 'g1', menge: 2 }] };

  // Vorbestellung fuer morgen, am Abend davor aufgegeben.
  const erste = await haus.bestelleTakeaway(anna, HEUTE, '20:00');
  await fertig();
  check('Vorbestellung: angenommen', erste.ok === true && erste.vorbestellung === true && erste.date === DIENSTAG
    && erste.abholzeit === '12:30' && erste.summe === 25 && typeof erste.schluessel === 'string');
  const nochmal = await haus.bestelleTakeaway(anna, HEUTE, '20:01');
  await fertig();
  check('Vorbestellung doppelt: als doppelt erkannt', nochmal.ok === true && nochmal.doppelt === true && nochmal.nummer === erste.nummer);
  check('Vorbestellung doppelt: keine zweite Bestellung in der Kueche', bestellungen(db).length === 1);
  check('Vorbestellung doppelt: die Antwort nennt den Abholtag', nochmal.date === DIENSTAG && nochmal.vorbestellung === true && nochmal.abholzeit === '12:30');
  check('Vorbestellung doppelt: die Antwort traegt keinen Schluessel', !('schluessel' in nochmal) && !JSON.stringify(nochmal).includes(erste.schluessel));

  // Dieselbe Person bestellt bewusst ein zweites Mal - andere Zeit, anderer Tag.
  const andereZeit = await haus.bestelleTakeaway({ ...anna, abholung: '13:00' }, HEUTE, '20:02');
  check('Vorbestellung: dieselbe Bestellung zu einer anderen Zeit ist eine neue', andereZeit.ok === true && !andereZeit.doppelt);
  const andererTag = await haus.bestelleTakeaway({ ...anna, datum: MITTWOCH }, HEUTE, '20:03');
  check('Vorbestellung: dieselbe Bestellung fuer einen anderen Tag ist eine neue', andererTag.ok === true && !andererTag.doppelt && andererTag.date === MITTWOCH);
  const andereNummer = await haus.bestelleTakeaway({ ...anna, telefon: '0660 1111111' }, HEUTE, '20:04');
  check('Vorbestellung: eine andere Telefonnummer ist ein anderer Gast', andereNummer.ok === true && !andereNummer.doppelt);
  await fertig();
  check('Vorbestellung: vier Bestellungen stehen da', bestellungen(db).length === 4);

  // Ohne Wunschtag, nach Kuechenschluss: gilt fuer den naechsten Werktag.
  const abends = { name: 'Bernd Beispiel', telefon: '0660 2222222', posten: [{ id: 'g2', menge: 1 }] };
  const abend1 = await haus.bestelleTakeaway(abends, HEUTE, '19:00');
  const abend2 = await haus.bestelleTakeaway(abends, HEUTE, '19:05');
  await fertig();
  check('Abends fuer morgen: zweimal gedrueckt ist eine Bestellung',
    abend1.ok === true && abend1.vorbestellung === true && abend2.doppelt === true
    && bestellungen(db).filter(b => b.name === 'Bernd Beispiel').length === 1);
}
{
  // Am selben Tag, waehrend die Kueche kocht - so war es schon vorher.
  const { haus, db, fertig } = baueHaus();
  await haus.setzeTakeawayKarte('Testgericht mit Reis 12,50');
  const clara = { name: 'Clara Beispiel', telefon: '0660 3333333', posten: [{ id: 'g1', menge: 1 }] };
  const erste = await haus.bestelleTakeaway(clara, DIENSTAG, '10:00');
  const zweite = await haus.bestelleTakeaway(clara, DIENSTAG, '10:02');
  await fertig();
  check('Heute doppelt: als doppelt erkannt', erste.ok === true && erste.vorbestellung === false && zweite.doppelt === true && zweite.date === DIENSTAG);
  check('Heute doppelt: eine Bestellung', bestellungen(db).length === 1);
  // Dasselbe fuer morgen ist keine Wiederholung der Bestellung von heute.
  const morgen = await haus.bestelleTakeaway({ ...clara, datum: MITTWOCH, abholung: '12:00' }, DIENSTAG, '10:05');
  await fertig();
  check('Heute bestellt, dasselbe fuer morgen: eine neue Bestellung', morgen.ok === true && !morgen.doppelt && morgen.date === MITTWOCH && bestellungen(db).length === 2);
}

// ---- 3d. Sicherung: alle Tabellen mit Bestand ----------------------------------------
{
  const { haus, db, fertig } = baueHaus();
  await haus.buche({ name: 'Dora Beispiel', date: DIENSTAG, time: '12:00', guests: 2, kontakt: { email: 'dora@example.org' } }, HEUTE, '');
  await fertig();
  // Dora hat ein Gastprofil aus der Zeit, als die Seite noch danach fragte.
  await legeProfilAn(db, { email: 'dora@example.org' }, {}, reservierungen(db)[0].id);
  const dora = reservierungen(db)[0];
  // Dora will keine Terminhinweise mehr - ueber den Link in ihrer Mail.
  const stopp = await haus.keineTermine(dora.token);
  check('Widerspruch gegen Terminhinweise: eingetragen', stopp.ok === true);
  const gastprofile = db.prepare('SELECT * FROM gastprofile').all();
  const stopps = db.prepare('SELECT * FROM terminstopp').all();
  check('Vorbereitung: ein Gastprofil und ein Widerspruch liegen im Dienst', gastprofile.length === 1 && stopps.length === 1);

  const datei = await haus.sicherung();
  check('Sicherung: Version 2', datei.version === 2);
  check('Sicherung: traegt den Widerspruch gegen Terminhinweise',
    JSON.stringify(datei.tabellen.terminstopp) === JSON.stringify(stopps.map(z => ({ fingerabdruck: z.fingerabdruck, seit: z.seit }))));
  check('Sicherung: traegt das Gastprofil',
    JSON.stringify(datei.tabellen.gastprofile) === JSON.stringify(gastprofile.map(z => ({ schluessel: z.schluessel, daten: z.daten }))));
  check('Sicherung: traegt keine Geheimnisse', !('geheimnisse' in datei.tabellen));

  // Die Pruefsumme: sie haengt am Inhalt, nicht an der Schreibweise.
  check('Sicherung: traegt eine Pruefsumme (SHA-256), und sie stimmt',
    /^[0-9a-f]{64}$/.test(datei.pruefsumme) && datei.pruefsumme === await pruefsummeVon(datei), String(datei.pruefsumme));
  const andersGeschrieben = JSON.parse(JSON.stringify({
    tabellen: Object.fromEntries(Object.entries(datei.tabellen).reverse()
      .map(([name, zeilen]) => [name, zeilen.map(zeile => Object.fromEntries(Object.entries(zeile).reverse()))])),
    pruefsumme: datei.pruefsumme, dienst: 'anders', erstellt: '2000-01-01T00:00:00.000Z', version: datei.version, notiz: 'von Hand dazugeschrieben'
  }, null, 4));
  check('Pruefsumme: andere Reihenfolge der Schluessel, andere Einrueckung, ein Feld daneben - dieselbe Summe',
    await pruefsummeVon(andersGeschrieben) === datei.pruefsumme);
  const veraendert = aenderung => { const kopie = JSON.parse(JSON.stringify(datei)); aenderung(kopie); return kopie; };
  const VERAENDERT = [
    ['ein Buchstabe in einem Namen', kopie => { kopie.tabellen.reservierungen[0].daten = kopie.tabellen.reservierungen[0].daten.replace('Dora', 'Dara'); }],
    ['ein Umlaut, den ein Editor anders speichert', kopie => { kopie.tabellen.reservierungen[0].daten = kopie.tabellen.reservierungen[0].daten.replace('Beispiel', 'BeispiÃ¤l'); }],
    ['eine Zeile weniger', kopie => { kopie.tabellen.terminstopp.pop(); }],
    ['eine Zeile doppelt', kopie => { kopie.tabellen.terminstopp.push({ ...kopie.tabellen.terminstopp[0], fingerabdruck: 'zweite' }); }],
    ['zwei Zeilen vertauscht', kopie => { kopie.tabellen.einstellungen.reverse(); }],
    ['ein anderer Tag in der Spalte', kopie => { kopie.tabellen.reservierungen[0].tag = MITTWOCH; }],
    ['ein anderer Tag in Spalte und Inhalt', kopie => {
      const zeile = kopie.tabellen.reservierungen[0];
      zeile.tag = MITTWOCH;
      zeile.daten = zeile.daten.replaceAll(DIENSTAG, MITTWOCH);
    }],
    ['das Gastprofil eines anderen', kopie => { kopie.tabellen.gastprofile[0].schluessel = 'f'.repeat(64); }],
    ['die Version', kopie => { kopie.version = 1; }]
  ];
  check('Vorbereitung: die Sicherung traegt mindestens zwei Einstellungen', datei.tabellen.einstellungen.length >= 2);
  for (const [was, aenderung] of VERAENDERT) {
    const kopie = veraendert(aenderung);
    check(`Pruefsumme: ${was} - die Summe ist eine andere`, await pruefsummeVon(kopie) !== datei.pruefsumme);
    const vorher = JSON.stringify(reservierungen(db));
    let ergebnis;
    try { ergebnis = await haus.wiederherstellen(kopie, { ersetzen: true }); } catch (fehlerInnen) { ergebnis = { geworfen: fehlerInnen.message }; }
    check(`Veraenderte Datei (${was}): abgelehnt, bevor etwas ersetzt wird`,
      ergebnis.ok === false && ergebnis.grund === 'pruefsumme_falsch' && JSON.stringify(reservierungen(db)) === vorher, JSON.stringify(ergebnis));
  }
  // Nur ein ausdrueckliches Ja schaltet die Pruefsumme ab - und nur eines
  // ersetzt. Nicht irgendein Wert, der als wahr gilt.
  for (const [was, wert] of [['der Text "nein"', 'nein'], ['der Text "true"', 'true'], ['eine Eins', 1], ['ein leeres Objekt', {}]]) {
    const vorher = JSON.stringify(reservierungen(db));
    const kopie = veraendert(k => { k.tabellen.reservierungen[0].daten = k.tabellen.reservierungen[0].daten.replace('Dora', 'Dara'); });
    const ohneSumme = await haus.wiederherstellen(kopie, { ersetzen: true, ohnePruefsumme: wert });
    const ohneJa = await haus.wiederherstellen(veraendert(() => {}), { ersetzen: wert });
    check(`Einspielen: ${was} ist kein Ja - weder zum Ersetzen noch zum Verzicht auf die Pruefsumme`,
      ohneSumme.ok === false && ohneSumme.grund === 'pruefsumme_falsch' && ohneJa.ok === false && ohneJa.grund === 'ersetzen_fehlt'
      && JSON.stringify(reservierungen(db)) === vorher, JSON.stringify([ohneSumme, ohneJa]));
  }
  for (const [was, pruefsumme] of [['fehlt', undefined], ['ist leer', ''], ['ist null', null]]) {
    const kopie = veraendert(k => { if (pruefsumme === undefined) delete k.pruefsumme; else k.pruefsumme = pruefsumme; });
    const ergebnis = await haus.wiederherstellen(kopie, { ersetzen: true });
    check(`Datei, deren Pruefsumme ${was}: abgelehnt - es sei denn, jemand verlangt es ausdruecklich`,
      ergebnis.ok === false && ergebnis.grund === 'pruefsumme_fehlt', JSON.stringify(ergebnis));
  }
  for (const [was, pruefsumme] of [['eine andere ist', 'a'.repeat(64)], ['eine Zahl ist', 7], ['gross geschrieben ist', datei.pruefsumme.toUpperCase() === datei.pruefsumme ? 'x' : datei.pruefsumme.toUpperCase()]]) {
    const ergebnis = await haus.wiederherstellen(veraendert(k => { k.pruefsumme = pruefsumme; }), { ersetzen: true });
    check(`Datei, deren Pruefsumme ${was}: abgelehnt`, ergebnis.ok === false && ergebnis.grund === 'pruefsumme_falsch', JSON.stringify(ergebnis));
  }
  check('Fuer eine Datei, deren Form nicht stimmt, gibt es keine Pruefsumme',
    await pruefsummeVon(null) === null && await pruefsummeVon({ version: 99, tabellen: {} }) === null
    && await pruefsummeVon(veraendert(k => { delete k.tabellen.takeaway; })) === null);

  // Der Umzug: dieselbe Datei in einen leeren Dienst.
  const neu = baueHaus();
  const eingespielt = await neu.haus.wiederherstellen(JSON.parse(JSON.stringify(datei)), { ersetzen: true });
  check('Umzug: eingespielt, die Pruefsumme stimmt', eingespielt.ok === true && eingespielt.eingespielt.terminstopp === 1 && eingespielt.eingespielt.gastprofile === 1
    && eingespielt.eingespielt.reservierungen === 1 && eingespielt.pruefsumme === 'stimmt', JSON.stringify(eingespielt));
  check('Umzug: der Widerspruch gilt im neuen Dienst weiter',
    JSON.stringify(neu.db.prepare('SELECT * FROM terminstopp').all()) === JSON.stringify(stopps));
  check('Umzug: das Gastprofil ist im neuen Dienst',
    JSON.stringify(neu.db.prepare('SELECT * FROM gastprofile').all()) === JSON.stringify(gastprofile));
  check('Umzug: das Haus sieht das Profil im neuen Dienst an der Reservierung',
    JSON.stringify((await neu.haus.stand()).parties[0].gast) === '{"besuche":1,"unvertraeglichkeit":null}');
  // Bis auf den Aenderungszaehler: das Einspielen selbst ist eine Aenderung.
  const ohneZaehler = tabellen => JSON.stringify({ ...tabellen, einstellungen: tabellen.einstellungen.filter(z => z.schluessel !== 'version') });
  const nachUmzug = await neu.haus.sicherung();
  check('Umzug: der neue Dienst sichert Zeile fuer Zeile dasselbe',
    ohneZaehler(nachUmzug.tabellen) === ohneZaehler(datei.tabellen) && Object.keys(nachUmzug.tabellen).length === 9);
  // Und was er sichert, nimmt der alte wieder an: die Datei geht hin und zurueck.
  const zurueck = await haus.wiederherstellen(JSON.parse(JSON.stringify(nachUmzug)), { ersetzen: true });
  check('Umzug: die Sicherung des neuen Dienstes laesst sich im alten wieder einspielen', zurueck.ok === true && zurueck.pruefsumme === 'stimmt', JSON.stringify(zurueck));
  check('Umzug: der Absage-Link des Gastes gilt im neuen Dienst', (await neu.haus.gastAbsage(dora.token)).ok === true);

  // Ohne "ersetzen" und mit kaputter Datei bleibt alles stehen.
  check('Einspielen ohne "ersetzen" wird abgelehnt', (await haus.wiederherstellen(datei, {})).grund === 'ersetzen_fehlt');
  const halb = JSON.parse(JSON.stringify(datei)); delete halb.tabellen.gastprofile;
  check('Eine halbe Datei wird ganz abgelehnt', (await haus.wiederherstellen(halb, { ersetzen: true })).grund === 'tabelle_gastprofile'
    && reservierungen(db).length === 1);
  // Bricht das Einspielen mittendrin, bleibt der alte Bestand (eine Transaktion).
  const doppelteZeile = JSON.parse(JSON.stringify(datei));
  doppelteZeile.tabellen.gastprofile.push({ ...doppelteZeile.tabellen.gastprofile[0] });
  let geworfen = false;
  // Die Datei ist veraendert - bis zur Transaktion kommt sie nur auf Wunsch.
  try { await haus.wiederherstellen(doppelteZeile, { ersetzen: true, ohnePruefsumme: true }); } catch { geworfen = true; }
  check('Scheitert das Einspielen mittendrin, bleibt der Bestand unveraendert',
    geworfen && reservierungen(db).length === 1 && db.prepare('SELECT COUNT(*) AS n FROM terminstopp').get().n === 1
    && db.prepare('SELECT COUNT(*) AS n FROM gastprofile').get().n === 1);

  // Eine Datei der Version 1 (sieben Tabellen) ersetzt nur, was sie traegt.
  const alt = { version: 1, erstellt: '2026-09-30T10:00:00.000Z', tabellen: {} };
  for (const name of ['reservierungen', 'einstellungen', 'newsletter', 'takeaway', 'zahlen', 'sperrliste', 'mittagskarte']) alt.tabellen[name] = [];
  alt.tabellen.reservierungen.push({ id: 'alt-1', tag: DIENSTAG, daten: JSON.stringify({ id: 'alt-1', date: DIENSTAG, time: '12:00', guests: 2, name: 'Emil Beispiel', status: 'offen' }) });
  // Eine Datei von damals traegt keine Pruefsumme: nur auf ausdruecklichen Wunsch.
  const alteOhneWunsch = await haus.wiederherstellen(alt, { ersetzen: true });
  check('Version 1: ohne Pruefsumme abgelehnt, solange es niemand ausdruecklich verlangt',
    alteOhneWunsch.ok === false && alteOhneWunsch.grund === 'pruefsumme_fehlt' && reservierungen(db)[0].id !== 'alt-1', JSON.stringify(alteOhneWunsch));
  const alteDatei = await haus.wiederherstellen(alt, { ersetzen: true, ohnePruefsumme: true });
  check('Version 1: laesst sich auf Wunsch weiter einspielen', alteDatei.ok === true && alteDatei.eingespielt.reservierungen === 1
    && !('gastprofile' in alteDatei.eingespielt) && alteDatei.pruefsumme === 'nicht geprueft', JSON.stringify(alteDatei));
  check('Version 1: ersetzt die Reservierungen', reservierungen(db).length === 1 && reservierungen(db)[0].id === 'alt-1');
  check('Version 1: ruehrt Widersprueche und Gastprofile nicht an',
    db.prepare('SELECT COUNT(*) AS n FROM terminstopp').get().n === 1 && db.prepare('SELECT COUNT(*) AS n FROM gastprofile').get().n === 1);
}

{
  // Ein Widerspruch gilt weiter, auch wenn die Datei aelter ist als er. Die
  // Sicherung hier ist von vorher; danach meldet sich Ada vom Newsletter ab
  // und Alma will keine Terminhinweise mehr. Bis 22.12.2026 stand Ada nach dem
  // Einspielen wieder als bestaetigt da, und beide Widersprueche waren weg.
  const { haus, db, fertig } = baueHaus();
  await haus.buche({ name: 'Alma Beispiel', date: DIENSTAG, time: '12:00', guests: 2, kontakt: { email: 'alma@example.org' } }, HEUTE, '');
  for (const email of ['ada@example.org', 'anna@example.org']) {
    await haus.newsletterAnmeldung({ email, einwilligung: true, liste: 'mittagskarte' }, '');
  }
  await fertig();
  const token = email => db.prepare('SELECT token FROM newsletter WHERE email = ?').get(email)?.token;
  for (const email of ['ada@example.org', 'anna@example.org']) await haus.newsletterJa(token(email));
  const adressen = quelle => quelle.prepare('SELECT email FROM newsletter ORDER BY email').all().map(zeile => zeile.email).join();
  const zahl = (quelle, tabelle) => quelle.prepare(`SELECT COUNT(*) AS n FROM ${tabelle}`).get().n;
  const vorher = await haus.sicherung();
  const adasToken = token('ada@example.org');
  check('Widerspruch: Vorbereitung - zwei bestaetigte Adressen, noch keiner widerspricht',
    adressen(db) === 'ada@example.org,anna@example.org' && zahl(db, 'sperrliste') === 0 && zahl(db, 'terminstopp') === 0);
  await haus.newsletterWeg(adasToken);
  await haus.keineTermine(reservierungen(db)[0].token);
  const sperren = JSON.stringify([db.prepare('SELECT * FROM sperrliste').all(), db.prepare('SELECT * FROM terminstopp').all()]);
  const eingespielt = await haus.wiederherstellen(vorher, { ersetzen: true });
  check('Widerspruch: die aeltere Sicherung laesst sich einspielen', eingespielt.ok === true && eingespielt.pruefsumme === 'stimmt', JSON.stringify(eingespielt));
  check('Widerspruch: wer sich danach abgemeldet hat, kommt aus der Datei nicht zurueck - alle anderen schon', adressen(db) === 'anna@example.org', adressen(db));
  check('Widerspruch: beide Widersprueche stehen noch da, mit ihrem Datum',
    JSON.stringify([db.prepare('SELECT * FROM sperrliste').all(), db.prepare('SELECT * FROM terminstopp').all()]) === sperren);
  check('Widerspruch: der alte Bestaetigungslink holt niemanden zurueck', (await haus.newsletterJa(adasToken)).ok === false && adressen(db) === 'anna@example.org');
  check('Widerspruch: wieder anmelden laesst sich die Adresse auch nicht',
    (await haus.newsletterAnmeldung({ email: 'ada@example.org', einwilligung: true, liste: 'mittagskarte' }, '')).gesperrt === true && adressen(db) === 'anna@example.org');
  // Traegt schon die Datei den Widerspruch, bleibt es einer - und in einem
  // frischen Dienst kommt er aus der Datei.
  const danach = await haus.sicherung();
  const nochmal = await haus.wiederherstellen(danach, { ersetzen: true });
  check('Widerspruch: zweimal derselbe bleibt einer', nochmal.ok === true && zahl(db, 'sperrliste') === 1 && zahl(db, 'terminstopp') === 1, JSON.stringify(nochmal));
  const neu = baueHaus();
  await neu.haus.wiederherstellen(danach, { ersetzen: true });
  check('Widerspruch: in einem frischen Dienst steht er, wie die Datei ihn traegt',
    adressen(neu.db) === 'anna@example.org' && zahl(neu.db, 'sperrliste') === 1 && zahl(neu.db, 'terminstopp') === 1);
  await fertig();
}

// ---- 3e. Das Gastprofil: keine Auskunft, kein Anlegen ueber eine Buchung ---------
{
  const { haus, db, env, fertig } = baueHaus();
  const eva = { email: 'eva@example.org' };
  const franz = { telefon: '0660 1234567' };
  const niemand = { email: 'niemand@example.org' };
  const profilVon = async kontakt => {
    const zeile = db.prepare('SELECT daten FROM gastprofile WHERE schluessel = ?').get(await schluesselFuer(kontakt));
    return zeile ? JSON.parse(zeile.daten) : null;
  };

  // Die Seite fragt seit 23.08.2026 nicht mehr nach einem Profil. Wer den
  // Wunsch trotzdem von Hand mitschickt, bekommt seinen Tisch - und sonst nichts.
  const mitWunsch = await haus.buche({ name: 'Eva Beispiel', date: DIENSTAG, time: '12:00', guests: 2, kontakt: eva,
    profil: { merken: true, gesundheit: true, unvertraeglichkeit: 'Haselnuss' } }, HEUTE, '');
  await fertig();
  check('Buchung mit Profilwunsch: angenommen wie jede andere', mitWunsch.ok === true && mitWunsch.angenommen === true);
  check('Buchung mit Profilwunsch: legt kein Gastprofil an', profile(db).length === 0);
  check('Buchung mit Profilwunsch: an der Reservierung haengt kein Profil',
    !('gastSchluessel' in reservierungen(db)[0]) && !('profil' in reservierungen(db)[0]));
  check('Buchung mit Profilwunsch: die Unvertraeglichkeit steht nirgends im Bestand',
    !JSON.stringify([reservierungen(db), profile(db), db.prepare('SELECT * FROM einstellungen').all()]).includes('Haselnuss'));

  // Bestand aus der Zeit davor: Eva hat ein Profil mit Unvertraeglichkeit,
  // Franz eines, das nur an seiner Telefonnummer haengt.
  const evasSchluessel = await legeProfilAn(db, eva, { gesundheit: true, unvertraeglichkeit: 'Haselnuss' }, reservierungen(db)[0].id);
  await legeProfilAn(db, franz, { gesundheit: true, unvertraeglichkeit: 'Sellerie' });
  check('Gastprofil im Bestand: das Haus sieht es an der Reservierung',
    JSON.stringify((await haus.stand()).parties[0].gast) === '{"besuche":1,"unvertraeglichkeit":"Haselnuss"}');

  // Jemand kennt Evas Adresse und bucht damit - mit einer erfundenen Angabe.
  const vorFremd = JSON.stringify(profile(db));
  const fremd = await haus.buche({ name: 'Fremde Person', date: MITTWOCH, time: '12:00', guests: 2, kontakt: eva,
    profil: { merken: true, gesundheit: true, unvertraeglichkeit: 'Erdnuss' } }, HEUTE, '');
  await fertig();
  check('Fremde Buchung mit Evas Adresse: ihr Profil bleibt, wie es war - kein Besuch gezaehlt, nichts ueberschrieben',
    fremd.ok === true && JSON.stringify(profile(db)) === vorFremd && (await profilVon(eva)).unvertraeglichkeit === 'Haselnuss');
  check('Fremde Buchung mit Evas Adresse: die neue Reservierung haengt an keinem Profil',
    reservierungen(db).filter(party => party.gastSchluessel).length === 1);
  // Der Schluessel eines Profils ist eine interne Kennung: er geht nie hinaus,
  // auch nicht mit einer Reservierung aus der Zeit davor, an der er haengt.
  const absage = await haus.gastAbsage(reservierungen(db).find(party => party.gastSchluessel).token);
  const nochmalAbsage = await haus.gastAbsage(reservierungen(db).find(party => party.gastSchluessel).token);
  for (const [was, antwort] of [['Buchung', mitWunsch], ['fremde Buchung', fremd], ['Absage', absage], ['zweite Absage', nochmalAbsage]]) {
    check(`Antwort auf eine ${was}: traegt keinen Profil-Schluessel`,
      antwort.ok === true && !JSON.stringify(antwort).includes(evasSchluessel) && !JSON.stringify(antwort).includes('gastSchluessel'));
  }

  // Jemand kennt Evas Mailadresse und fragt den oeffentlichen Weg.
  const vorAuskunft = JSON.stringify(profile(db));
  const auskunft = await vonAussen(env, '/api/gast', { methode: 'POST', koerper: { kontakt: eva } });
  const auskunftOhneProfil = await vonAussen(env, '/api/gast', { methode: 'POST', koerper: { kontakt: niemand } });
  check('Gastprofil: die Auskunft nennt weder Besuche noch Unvertraeglichkeit',
    auskunft.status === 200 && auskunft.text === '{"ok":true,"profil":null}', auskunft.text);
  check('Gastprofil: dieselbe Antwort, ob es ein Profil gibt oder nicht', auskunft.text === auskunftOhneProfil.text);
  check('Gastprofil: auch per Telefonnummer keine Auskunft - obwohl dort eines liegt',
    (await profilVon(franz))?.unvertraeglichkeit === 'Sellerie'
    && (await vonAussen(env, '/api/gast', { methode: 'POST', koerper: { kontakt: franz } })).text === auskunft.text);
  check('Gastprofil: die Frage aendert nichts', JSON.stringify(profile(db)) === vorAuskunft && profile(db).length === 2);
  check('Gastprofil: ohne Erreichbarkeit keine Antwort', (await vonAussen(env, '/api/gast', { methode: 'POST', koerper: {} })).status === 400);
  // Ein unbekanntes Wort ist kein Widerruf - geprueft, solange das Profil noch da ist.
  const unbekannt = await vonAussen(env, '/api/gast', { methode: 'POST', koerper: { kontakt: eva, widerruf: 'irgendwas' } });
  check('Ein unbekanntes Wort ist kein Widerruf: dieselbe Antwort, der Bestand bleibt',
    unbekannt.text === auskunft.text && JSON.stringify(profile(db)) === vorAuskunft);

  // Der Widerruf bleibt moeglich - und verraet ebenso wenig.
  const teil = await vonAussen(env, '/api/gast', { methode: 'POST', koerper: { kontakt: eva, widerruf: 'gesundheit' } });
  const teilOhneProfil = await vonAussen(env, '/api/gast', { methode: 'POST', koerper: { kontakt: niemand, widerruf: 'gesundheit' } });
  check('Widerruf der Unvertraeglichkeit: dieselbe Antwort mit und ohne Profil',
    teil.text === '{"ok":true,"profil":null,"widerrufen":"gesundheit"}' && teil.text === teilOhneProfil.text, teil.text);
  const evaDanach = await profilVon(eva);
  check('Widerruf der Unvertraeglichkeit: sie ist geloescht, der Besuch bleibt',
    profile(db).length === 2 && evaDanach.unvertraeglichkeit === null && evaDanach.einwilligungGesundheit === null && evaDanach.besuche === 1);
  check('Widerruf der Unvertraeglichkeit: das Profil eines anderen Gastes bleibt unberuehrt',
    (await profilVon(franz)).unvertraeglichkeit === 'Sellerie');
  const ganz = await vonAussen(env, '/api/gast', { methode: 'POST', koerper: { kontakt: eva, widerruf: 'alles' } });
  const ganzOhneProfil = await vonAussen(env, '/api/gast', { methode: 'POST', koerper: { kontakt: niemand, widerruf: 'alles' } });
  check('Voller Widerruf: dieselbe Antwort mit und ohne Profil',
    ganz.text === '{"ok":true,"profil":null,"widerrufen":"alles"}' && ganz.text === ganzOhneProfil.text, ganz.text);
  check('Voller Widerruf: das Profil ist weg, das andere bleibt', (await profilVon(eva)) === null && profile(db).length === 1);
  // Derselbe Weg per Telefonnummer - das zeigt auch, dass die Auskunft oben
  // wirklich ein vorhandenes Profil getroffen haette.
  const perTelefon = await vonAussen(env, '/api/gast', { methode: 'POST', koerper: { kontakt: franz, widerruf: 'alles' } });
  check('Voller Widerruf per Telefonnummer: dieselbe Antwort, das Profil ist weg',
    perTelefon.text === ganz.text && profile(db).length === 0, perTelefon.text);
}

// ---- 3f. Die Sicherung nur mit dem Schluessel - auch im offenen Betrieb -----------
{
  const SCHLUESSEL = 'nur-fuer-diese-pruefung';
  for (const offen of ['nein', 'ja']) {
    const { haus, db, env, fertig } = baueHaus({ HAUS_TOKEN: SCHLUESSEL, OFFEN: offen });
    await haus.buche({ name: 'Frieda Beispiel', date: DIENSTAG, time: '12:00', guests: 2, kontakt: { email: 'frieda@example.org' } }, HEUTE, '');
    await fertig();
    // Frieda hat ein Gastprofil mit Unvertraeglichkeit - ein Gesundheitsdatum.
    const friedasSchluessel = await legeProfilAn(db, { email: 'frieda@example.org' }, { gesundheit: true, unvertraeglichkeit: 'Walnuss' }, reservierungen(db)[0].id);
    const betrieb = offen === 'ja' ? 'offener Betrieb' : 'mit Schluessel';
    const stand = await vonAussen(env, '/api/stand');
    check(`Sicherung (${betrieb}): der Stand ist ${offen === 'ja' ? 'offen' : 'zu'} - so ist der Betrieb eingestellt`, stand.status === (offen === 'ja' ? 200 : 401));
    check(`Gastprofil (${betrieb}): ohne Schluessel geht es an niemanden`,
      !stand.text.includes('Walnuss') && !stand.text.includes(friedasSchluessel) && !stand.text.includes('"gast"'), stand.text.slice(0, 120));
    const standMit = await vonAussen(env, '/api/stand', { schluessel: SCHLUESSEL });
    const bestandMit = standAus(standMit);
    check(`Stand (${betrieb}): mit dem Schluessel kommt er ganz - so, wie ihn die Probe verlangt`,
      bestandMit !== null && bestandMit.parties.length === 1 && istBestand(await haus.stand()));
    if (offen === 'ja') {
      // Der Stand ist hier fuer jeden derselbe - also fuer jeden ohne Profil.
      check('Gastprofil (offener Betrieb): auch mit Schluessel bleibt es drinnen',
        !standMit.text.includes('Walnuss') && !('gast' in bestandMit.parties[0]));
    } else {
      check('Gastprofil (mit Schluessel): das Haus sieht es an der Reservierung',
        JSON.stringify(bestandMit?.parties[0].gast) === '{"besuche":1,"unvertraeglichkeit":"Walnuss"}');
    }
    check(`Gastprofil (${betrieb}): der Schluessel des Profils steht in keinem Stand`, !standMit.text.includes(friedasSchluessel));
    const ohne = await vonAussen(env, '/api/sicherung');
    check(`Sicherung (${betrieb}): ohne Schluessel gibt es sie nicht`, ohne.status === 401 && !ohne.text.includes('frieda@example.org'), String(ohne.status));
    const falsch = await vonAussen(env, '/api/sicherung', { schluessel: 'nur-fuer-diese-pruefunG' });
    check(`Sicherung (${betrieb}): mit falschem Schluessel auch nicht`, falsch.status === 401);
    const leer = { version: 2, erstellt: '2027-01-11T10:00:00.000Z', tabellen: Object.fromEntries(
      ['reservierungen', 'einstellungen', 'newsletter', 'takeaway', 'zahlen', 'sperrliste', 'mittagskarte', 'terminstopp', 'gastprofile'].map(name => [name, []])) };
    const ersetzenOhne = await vonAussen(env, '/api/sicherung?ersetzen=1', { methode: 'POST', koerper: leer });
    check(`Sicherung (${betrieb}): ohne Schluessel laesst sich nichts ersetzen`, ersetzenOhne.status === 401 && reservierungen(db).length === 1, String(ersetzenOhne.status));
    const mit = await vonAussen(env, '/api/sicherung', { schluessel: SCHLUESSEL });
    check(`Sicherung (${betrieb}): mit dem Schluessel kommt sie`, mit.status === 200 && mit.daten?.version === 2 && mit.daten.tabellen.reservierungen.length === 1);
    // Ueber die Adresse, als Text hin und zurueck - so wie die Datei wirklich reist.
    const ohneSumme = await vonAussen(env, '/api/sicherung?ersetzen=1', { methode: 'POST', koerper: leer, schluessel: SCHLUESSEL });
    check(`Sicherung (${betrieb}): eine Datei ohne Pruefsumme ersetzt nichts`,
      ohneSumme.status === 400 && ohneSumme.daten?.grund === 'pruefsumme_fehlt' && reservierungen(db).length === 1, ohneSumme.text.slice(0, 120));
    const verfaelscht = JSON.parse(mit.text);
    verfaelscht.tabellen.reservierungen = [];
    const falscheSumme = await vonAussen(env, '/api/sicherung?ersetzen=1', { methode: 'POST', koerper: verfaelscht, schluessel: SCHLUESSEL });
    check(`Sicherung (${betrieb}): eine veraenderte Datei ersetzt nichts`,
      falscheSumme.status === 400 && falscheSumme.daten?.grund === 'pruefsumme_falsch' && reservierungen(db).length === 1, falscheSumme.text.slice(0, 120));
    const zurueckMit = await vonAussen(env, '/api/sicherung?ersetzen=1', { methode: 'POST', koerper: JSON.parse(mit.text), schluessel: SCHLUESSEL });
    check(`Sicherung (${betrieb}): mit dem Schluessel laesst sie sich einspielen, so wie sie kam`,
      zurueckMit.status === 200 && zurueckMit.daten?.ok === true && zurueckMit.daten.pruefsumme === 'stimmt' && reservierungen(db).length === 1, zurueckMit.text.slice(0, 160));
    const wunschOhneSchluessel = await vonAussen(env, '/api/sicherung?ersetzen=1&ohne-pruefsumme=1', { methode: 'POST', koerper: leer });
    check(`Sicherung (${betrieb}): der ausdrueckliche Wunsch ersetzt den Schluessel nicht`, wunschOhneSchluessel.status === 401 && reservierungen(db).length === 1);
    const ersetzenMit = await vonAussen(env, '/api/sicherung?ersetzen=1&ohne-pruefsumme=1', { methode: 'POST', koerper: leer, schluessel: SCHLUESSEL });
    check(`Sicherung (${betrieb}): eine Datei ohne Pruefsumme geht nur auf ausdruecklichen Wunsch`,
      ersetzenMit.status === 200 && ersetzenMit.daten?.ok === true && ersetzenMit.daten.pruefsumme === 'nicht geprueft' && reservierungen(db).length === 0, ersetzenMit.text.slice(0, 160));
  }
}

// ---- 3g. Eine Datei, mit der der Dienst nicht arbeiten kann, ersetzt nichts --------
{
  const { haus, db, ctx, wecker, geraet, fertig } = baueHaus();
  await haus.buche({ name: 'Gerda Beispiel', date: DIENSTAG, time: '12:00', guests: 2, kontakt: { email: 'gerda@example.org' } }, HEUTE, '');
  await legeProfilAn(db, { email: 'gerda@example.org' }, {}, reservierungen(db)[0].id);
  await haus.setzeTakeawayKarte('Testgericht mit Reis 12,50');
  await haus.bestelleTakeaway({ name: 'Gerda Beispiel', telefon: '0660 4444444', datum: DIENSTAG, abholung: '12:30', posten: [{ id: 'g1', menge: 1 }] }, HEUTE, '20:00');
  await fertig();
  const datei = await haus.sicherung();
  const bestand = () => JSON.stringify(['reservierungen', 'einstellungen', 'takeaway', 'gastprofile'].map(name => db.prepare(`SELECT * FROM ${name}`).all()));
  const vorher = bestand();
  const weckerVorher = JSON.stringify(wecker);
  const arbeitet = async () => { try { return (await haus.stand()).parties.length === 1; } catch { return false; } };
  const kaputteFaelle = [
    ['reservierungen', 'daten', '{"name":"abgeschnitten', 'reservierungen_0_daten_json'],
    ['reservierungen', 'daten', 'null', 'reservierungen_0_daten_json'],
    ['reservierungen', 'daten', '[]', 'reservierungen_0_daten_json'],
    ['takeaway', 'daten', '', 'takeaway_0_daten_json'],
    ['gastprofile', 'daten', '7', 'gastprofile_0_daten_json'],
    ['einstellungen', 'wert', '{kaputt', 'einstellungen_0_wert_json']
  ];
  for (const [tabelle, spalte, wert, grund] of kaputteFaelle) {
    const kaputt = JSON.parse(JSON.stringify(datei));
    kaputt.tabellen[tabelle][0][spalte] = wert;
    let ergebnis;
    try { ergebnis = await haus.wiederherstellen(kaputt, { ersetzen: true }); } catch (fehlerInnen) { ergebnis = { geworfen: fehlerInnen.message }; }
    check(`Unlesbare Zeile (${tabelle}.${spalte} = ${JSON.stringify(wert)}): abgelehnt, bevor etwas ersetzt wird`,
      ergebnis.ok === false && ergebnis.grund === grund && bestand() === vorher, JSON.stringify(ergebnis));
  }
  check('Nach den abgelehnten Dateien arbeitet der Dienst weiter', await arbeitet());

  // Lesbares JSON in der falschen Form: eine Einstellung, die der Dienst als
  // Liste oder als Objekt liest, ist etwas anderes. Die Wirt-Ansicht merkt das
  // nicht in jedem Fall - die naechste Anfrage oder Buchung aber schon.
  const mitEinstellung = (schluessel, wert) => {
    const kopie = JSON.parse(JSON.stringify(datei));
    kopie.tabellen.einstellungen = [...kopie.tabellen.einstellungen.filter(zeile => zeile.schluessel !== schluessel), { schluessel, wert }];
    return kopie;
  };
  // Diese Dateien sind veraendert. Ohne Wunsch scheitern sie an der Pruefsumme
  // (unten eigens geprueft); hier geht es um das, was dahinter liegt.
  const einspielen = async (kopie, wunsch = { ohnePruefsumme: true }) => {
    try { return await haus.wiederherstellen(kopie, { ersetzen: true, ...wunsch }); } catch (fehlerInnen) { return { geworfen: fehlerInnen.message }; }
  };
  const falscheForm = [
    ['warteliste', '{}', 'liste'], ['warteliste', 'null', 'liste'], ['warteliste', '7', 'liste'],
    ['eventWarteliste', '{}', 'liste'], ['anfragen', '{}', 'liste'], ['geschlosseneTage', '{}', 'liste'],
    ['reservierungVoll', '"2027-01-12"', 'liste'], ['pushHaus', '{}', 'liste'], ['blocked', 'null', 'liste'],
    ['mailversandVersuche', '{}', 'liste'],
    ['termine', 'null', 'objekt'], ['termine', '[]', 'objekt'], ['fenster', 'null', 'objekt'], ['taNummern', '3', 'objekt']
  ];
  for (const [schluessel, wert, form] of falscheForm) {
    const kopie = mitEinstellung(schluessel, wert);
    const ergebnis = await einspielen(kopie);
    check(`Falsche Form (${schluessel} = ${wert}): abgelehnt, bevor etwas ersetzt wird`,
      ergebnis.ok === false && ergebnis.grund === `einstellungen_${kopie.tabellen.einstellungen.length - 1}_wert_${form}` && bestand() === vorher,
      JSON.stringify(ergebnis));
  }
  // Die richtige Form mit richtigem Inhalt bleibt einspielbar - geprueft wird
  // weiter unten mit der unveraenderten Datei. Und jede Einstellung, die der
  // Dienst so liest, steht in den beiden Listen (sonst fehlte hier eine neue).
  const dienstQuelle = readFileSync(new URL('../server/src/index.js', import.meta.url), 'utf8');
  const gelesenMit = muster => [...new Set([...dienstQuelle.matchAll(muster)].map(treffer => treffer[1]))].sort();
  // Zwei Listen liest der Dienst ueber ein eigenes Werkzeug: die Stundenfenster der Mailpruefung.
  const alsListe = [...gelesenMit(/#lies\('([A-Za-z]+)', \[\]\)/g), ...gelesenMit(/\bfenster\('([A-Za-z]+)'\)/g)].sort();
  check('Jede Einstellung, die der Dienst als Liste liest, wird beim Einspielen als Liste verlangt',
    alsListe.length >= 13 && JSON.stringify(alsListe) === JSON.stringify([...EINSTELLUNG_LISTEN].sort()), alsListe.join(','));
  check('Keine Einstellung wird mit einem Namen gelesen, den diese Pruefung nicht sieht',
    (dienstQuelle.match(/#lies\((?!')/g) || []).length === 2, String((dienstQuelle.match(/#lies\((?!')/g) || []).length));
  check('Jede Einstellung, die der Dienst als Objekt liest, wird beim Einspielen als Objekt verlangt',
    JSON.stringify(gelesenMit(/#lies\('([A-Za-z]+)', \{/g)) === JSON.stringify([...EINSTELLUNG_OBJEKTE].sort()),
    gelesenMit(/#lies\('([A-Za-z]+)', \{/g).join(','));

  // Die richtige Form, mit der der Dienst trotzdem nicht arbeiten kann. Das
  // sieht keine Formpruefung: der Dienst liest den neuen Bestand probe -
  // noch in der Transaktion -, scheitert, und der alte bleibt stehen.
  // Zwei Geraete hoeren mit: die Wirt-Ansicht und der Bildschirm am Eingang.
  const wirtGeraet = geraet('haus');
  const schirmGeraet = geraet('schirm');
  const gehoert = () => wirtGeraet.gesendet.length + schirmGeraet.gesendet.length;
  const unbrauchbar = [
    ['menueplan', '{}', 'ein Menueplan ohne Inhalt'],
    ['zeitSperren', '[null]', 'eine gesperrte Zeit ohne Inhalt'],
    ['warteliste', '[null]', 'ein Eintrag der Warteliste ohne Inhalt'],
    // Die Wirt-Ansicht liest die zugesperrten Tage nicht - jede Buchung schon.
    ['geschlosseneTage', '[{"toString":0}]', 'ein zugesperrter Tag, der kein Tag ist'],
    // Der Zaehlerstand, den die Meldung an die Geraete hochzaehlt. Bis
    // 22.12.2026 scheiterte sie daran erst NACH dem Festschreiben.
    ['version', '{"toString":0}', 'ein Zaehlerstand, der keine Zahl ist']
  ];
  for (const [schluessel, wert, was] of unbrauchbar) {
    const ergebnis = await einspielen(mitEinstellung(schluessel, wert));
    check(`Unbrauchbarer Inhalt (${was}): abgelehnt, der alte Bestand bleibt Zeile fuer Zeile`,
      ergebnis.ok === false && ergebnis.grund === 'bestand_unlesbar' && bestand() === vorher, JSON.stringify(ergebnis));
    check(`Unbrauchbarer Inhalt (${was}): die Wirt-Ansicht arbeitet weiter`, await arbeitet());
  }
  check('Abgelehnte Dateien ruehren den Wecker nicht an, melden keine Aenderung, und kein Geraet hoert etwas',
    JSON.stringify(wecker) === weckerVorher && bestand() === vorher && gehoert() === 0, `${JSON.stringify(wecker)}/${gehoert()}`);

  // Dieselben Dateien OHNE ausdruecklichen Wunsch - und die Faelle der dritten
  // Gegenpruefung, die Formpruefung und Probelesen nicht sehen: sie scheitern
  // alle an derselben Stelle, der Pruefsumme. Das ist der Normalfall.
  const mitZeile = (tabelle, aenderung) => {
    const kopie = JSON.parse(JSON.stringify(datei));
    kopie.tabellen[tabelle][0].daten = JSON.stringify(aenderung(JSON.parse(kopie.tabellen[tabelle][0].daten)));
    return kopie;
  };
  const heuteImHaus = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Vienna' });
  // Spalte und Inhalt einer Zeile sagen Verschiedenes: das wird auch auf
  // ausdruecklichen Wunsch nicht eingespielt, und die Antwort nennt die Zeile.
  const WIDERSPRUECHE = [
    ['eine Reservierung, die in der Zeile anders heisst als in der Spalte', mitZeile('reservierungen', party => ({ ...party, id: 'eine-andere' })), 'reservierungen_0_id_widerspruch'],
    ['eine Reservierung ohne Tag', mitZeile('reservierungen', ({ date, ...rest }) => rest), 'reservierungen_0_tag_widerspruch'],
    ['eine Reservierung ohne Kennung', mitZeile('reservierungen', ({ id, ...rest }) => rest), 'reservierungen_0_id_widerspruch'],
    ['eine Bestellung fuer einen anderen Tag als in der Spalte', mitZeile('takeaway', bestellung => ({ ...bestellung, date: MITTWOCH })), 'takeaway_0_tag_widerspruch']
  ];
  for (const [was, kopie, grund] of WIDERSPRUECHE) {
    const ergebnis = await einspielen(kopie);
    check(`Auf Wunsch ohne Pruefsumme (${was}): trotzdem abgelehnt, die Zeile wird genannt`,
      ergebnis.ok === false && ergebnis.grund === grund && bestand() === vorher && gehoert() === 0, JSON.stringify(ergebnis));
  }
  const VERAENDERT = [
    ...unbrauchbar.map(([schluessel, wert, was]) => [was, mitEinstellung(schluessel, wert)]),
    ...WIDERSPRUECHE.map(([was, kopie]) => [was, kopie]),
    ['eine Reservierung mit eingebettetem Gastprofil', mitZeile('reservierungen', party => ({ ...party, gast: { besuche: 9, unvertraeglichkeit: 'Erdnuss' } }))],
    ['eine Karte mit einem Gericht ohne Inhalt', mitEinstellung('takeawayKarte', '[null]')],
    ['ein Tischplan ohne Inhalt', mitEinstellung('floorplan', '{}')],
    ['ein angemeldetes Geraet ohne Inhalt', mitEinstellung('pushHaus', '[null]')],
    ['heute voll und dahinter eine gesperrte Zeit ohne Inhalt', (() => {
      const kopie = mitEinstellung('reservierungVoll', JSON.stringify([heuteImHaus]));
      kopie.tabellen.einstellungen.push({ schluessel: 'zeitSperren', wert: '[null]' });
      return kopie;
    })()]
  ];
  for (const [was, kopie] of VERAENDERT) {
    const ergebnis = await einspielen(kopie, {});
    check(`Veraenderte Datei (${was}): abgelehnt, nichts ersetzt, der Wecker unberuehrt, kein Geraet hoert etwas`,
      ergebnis.ok === false && ergebnis.grund === 'pruefsumme_falsch' && bestand() === vorher && JSON.stringify(wecker) === weckerVorher && gehoert() === 0,
      JSON.stringify(ergebnis));
  }
  check('Nach allen abgelehnten Dateien arbeitet die Wirt-Ansicht weiter', await arbeitet());
  let gebucht;
  try {
    gebucht = await haus.buche({ name: 'Greta Beispiel', date: DIENSTAG, time: '12:30', guests: 2, kontakt: { email: 'greta@example.org' } }, HEUTE, '');
  } catch (fehlerInnen) { gebucht = { geworfen: fehlerInnen.message }; }
  await fertig();
  check('Nach den abgelehnten Dateien nimmt der Dienst weiter Buchungen an', gebucht.ok === true && gebucht.angenommen === true, JSON.stringify(gebucht).slice(0, 200));
  // Die Meldung an die Geraete ist seit der dritten Runde zweigeteilt (bauen,
  // dann verschicken). Der gewoehnliche Weg muss sie weiter nehmen.
  check('Eine Buchung hoert jedes Geraet genau einmal: die Wirt-Ansicht mit Kontakt, der Bildschirm ohne',
    wirtGeraet.gesendet.length === 1 && schirmGeraet.gesendet.length === 1
    && wirtGeraet.gesendet[0].includes('greta@example.org') && schirmGeraet.gesendet[0].includes('Greta Beispiel')
    && !schirmGeraet.gesendet[0].includes('greta@example.org'), `${wirtGeraet.gesendet.length}/${schirmGeraet.gesendet.length}`);
  db.prepare('DELETE FROM reservierungen WHERE id = ?').run(gebucht.reservierung?.id ?? '');
  const gaestedaten = () => JSON.stringify(['reservierungen', 'takeaway', 'gastprofile'].map(name => db.prepare(`SELECT * FROM ${name}`).all()));
  const gaestedatenVorher = gaestedaten();
  // Die Buchung von eben haben die Geraete gehoert. Gezaehlt wird ab hier.
  wirtGeraet.gesendet.length = 0;
  schirmGeraet.gesendet.length = 0;
  const unveraendert = await haus.wiederherstellen(datei, { ersetzen: true });
  check('Die unveraenderte Datei laesst sich weiter einspielen - mit demselben Bestand',
    unveraendert.ok === true && unveraendert.pruefsumme === 'stimmt' && unveraendert.geraete === 'verstaendigt'
    && gaestedaten() === gaestedatenVorher, JSON.stringify(unveraendert));
  // Erst jetzt, nachdem alles feststeht, hoeren die Geraete davon - jedes
  // genau einmal, jedes seinen Stand: der Bildschirm ohne Kontaktdaten.
  const anWirt = wirtGeraet.gesendet.map(text => JSON.parse(text));
  const anSchirm = schirmGeraet.gesendet.map(text => JSON.parse(text));
  check('Nach dem Einspielen hoert jedes Geraet genau einmal davon',
    anWirt.length === 1 && anSchirm.length === 1 && anWirt[0].art === 'aenderung' && anSchirm[0].art === 'aenderung'
    && anWirt[0].stand.parties.length === 1 && anSchirm[0].stand.parties.length === 1, `${anWirt.length}/${anSchirm.length}`);
  check('Der Bildschirm bekommt dabei keine Kontaktdaten, die Wirt-Ansicht schon',
    anWirt.length === 1 && anSchirm.length === 1
    && !schirmGeraet.gesendet[0].includes('gerda@example.org') && wirtGeraet.gesendet[0].includes('gerda@example.org'));
  check('Kein Geraet hoert etwas, bevor der neue Bestand feststeht', wirtGeraet.verfrueht === 0 && schirmGeraet.verfrueht === 0,
    `${wirtGeraet.verfrueht}/${schirmGeraet.verfrueht}`);
  check('Das Einspielen schiebt den Wecker nicht hinaus', JSON.stringify(wecker) === weckerVorher, JSON.stringify(wecker));

  // Steht der neue Bestand fest, darf nichts mehr einen Fehler daraus machen:
  // weder Geraete, die sich nicht erreichen lassen, noch ein Vermerk in der
  // Datei, den niemand geprueft hat.
  let tief = [];
  for (let i = 0; i < 200000; i += 1) tief = [tief];
  const holeGeraete = ctx.getWebSockets;
  ctx.getWebSockets = () => { throw new Error('Geraete nicht erreichbar'); };
  let trotzdem;
  try { trotzdem = JSON.parse(JSON.stringify(await haus.wiederherstellen({ ...datei, erstellt: tief }, { ersetzen: true }))); } catch (fehlerInnen) { trotzdem = { geworfen: fehlerInnen.message }; }
  ctx.getWebSockets = holeGeraete;
  check('Sind die Geraete nicht erreichbar, ist das Einspielen trotzdem gelungen - und die Antwort sagt beides',
    trotzdem.ok === true && trotzdem.geraete === 'nicht verstaendigt' && trotzdem.erstellt === null
    && gaestedaten() === gaestedatenVorher, JSON.stringify(trotzdem).slice(0, 200));

}

{
  // Ein Widerspruch, der schon im Bestand steht. Die eigene, unveraenderte
  // Sicherung bleibt trotzdem einspielbar und stellt genau diesen Bestand
  // wieder her - eine Sicherung, die an einer Zeile haengen bleibt, waere
  // keine. Bearbeitet jemand sie von Hand, wird die Zeile genannt.
  const { haus, db, klingle, fertig } = baueHaus();
  await haus.buche({ name: 'Gisela Beispiel', date: DIENSTAG, time: '12:00', guests: 2, kontakt: { email: 'gisela@example.org' } }, HEUTE, '');
  await fertig();
  // Zwei Zeilen, dieselbe Kennung im Inhalt.
  const zeile = db.prepare('SELECT * FROM reservierungen').get();
  db.prepare('INSERT INTO reservierungen (id, tag, daten) VALUES (?, ?, ?)').run('zweite-zeile', zeile.tag, zeile.daten);
  // Eine Anmeldung mit einem halben Zeichen in der Adresse. In der Spalte
  // ersetzt es die Datenbank, im Inhalt bleibt es stehen. Bis 22.12.2026 nahm
  // die Seite so eine Adresse an - jetzt nicht mehr, hier und bei der Buchung.
  const halb = '\ud83d@example.org';
  const angemeldet = await haus.newsletterAnmeldung({ email: halb, einwilligung: true, liste: 'mittagskarte' }, '');
  const gebuchtHalb = await haus.buche({ name: 'Gernot Beispiel', date: DIENSTAG, time: '12:30', guests: 2, kontakt: { email: halb } }, HEUTE, '');
  await fertig();
  check('Eine Adresse mit einem halben Zeichen nimmt niemand mehr an',
    angemeldet.ok === false && angemeldet.grund === 'mail' && gebuchtHalb.ok === false && gebuchtHalb.grund === 'mail'
    && db.prepare('SELECT COUNT(*) AS n FROM newsletter').get().n === 0, JSON.stringify([angemeldet, gebuchtHalb]).slice(0, 200));
  db.prepare('INSERT OR REPLACE INTO newsletter (email, token, daten) VALUES (?, ?, ?)').run(halb, 't', JSON.stringify({ email: halb, token: 't', status: 'bestaetigt' }));
  const bestand = () => JSON.stringify(['reservierungen', 'newsletter'].map(name => db.prepare(`SELECT * FROM ${name}`).all()));
  const vorher = bestand();
  const datei = JSON.parse(JSON.stringify(await haus.sicherung()));
  check('Vorbereitung: in beiden Tabellen sagt eine Zeile Verschiedenes',
    db.prepare('SELECT email FROM newsletter').get().email !== halb && widerspruchIn(datei) === 'reservierungen_1_id_widerspruch', widerspruchIn(datei));
  const mitSumme = await haus.wiederherstellen(datei, { ersetzen: true });
  check('Die eigene, unveraenderte Sicherung bleibt einspielbar - auch wenn schon der Bestand sich widerspricht',
    mitSumme.ok === true && mitSumme.pruefsumme === 'stimmt' && bestand() === vorher, JSON.stringify(mitSumme));
  const ohneSumme = await haus.wiederherstellen(datei, { ersetzen: true, ohnePruefsumme: true });
  check('Ohne Pruefsumme wird derselbe Widerspruch abgelehnt und genannt',
    ohneSumme.ok === false && ohneSumme.grund === 'reservierungen_1_id_widerspruch' && bestand() === vorher, JSON.stringify(ohneSumme));
  // Und das Aufraeumen macht aus den zwei Zeilen keine eine.
  await klingle();
  check('Das Aufraeumen laesst beide Zeilen stehen', db.prepare('SELECT COUNT(*) AS n FROM reservierungen').get().n === 2);
}

{
  // Ein Eintrag ohne Namen im Bestand (eine aeltere Datei, eine von Hand
  // bearbeitete): einspielbar - und der naechste Gast zur selben Zeit wird
  // bedient statt abgewiesen. Bis 22.12.2026 scheiterte dann jede Buchung und
  // jede Bestellung fuer diesen Tag und diese Zeit.
  const { haus, db, fertig } = baueHaus();
  const gast = { name: 'Gustav Beispiel', date: DIENSTAG, time: '12:00', guests: 2, kontakt: { email: 'gustav@example.org' } };
  const essen = { name: 'Gustav Beispiel', telefon: '0660 4444445', datum: DIENSTAG, abholung: '12:30', posten: [{ id: 'g1', menge: 1 }] };
  await haus.buche(gast, HEUTE, '');
  await haus.setzeTakeawayKarte('Testgericht mit Reis 12,50');
  await haus.bestelleTakeaway(essen, HEUTE, '20:00');
  await fertig();
  const datei = await haus.sicherung();
  for (const tabelle of ['reservierungen', 'takeaway']) {
    const { name, ...ohneName } = JSON.parse(datei.tabellen[tabelle][0].daten);
    datei.tabellen[tabelle][0].daten = JSON.stringify(ohneName);
  }
  // Von Hand bearbeitet: die Pruefsumme stimmt nicht mehr, es geht nur auf Wunsch.
  const eingespielt = await haus.wiederherstellen(datei, { ersetzen: true, ohnePruefsumme: true });
  check('Bestand ohne Namen: laesst sich auf Wunsch einspielen', eingespielt.ok === true
    && !('name' in reservierungen(db)[0]) && !('name' in bestellungen(db)[0]), JSON.stringify(eingespielt));
  let gebucht;
  let bestellt;
  try { gebucht = await haus.buche(gast, HEUTE, ''); } catch (fehlerInnen) { gebucht = { geworfen: fehlerInnen.message }; }
  try { bestellt = await haus.bestelleTakeaway(essen, HEUTE, '20:05'); } catch (fehlerInnen) { bestellt = { geworfen: fehlerInnen.message }; }
  await fertig();
  check('Bestand ohne Namen: die naechste Buchung zur selben Zeit wird angenommen',
    gebucht.ok === true && gebucht.angenommen === true && !gebucht.doppelt && reservierungen(db).length === 2, JSON.stringify(gebucht).slice(0, 200));
  check('Bestand ohne Namen: die naechste Bestellung zur selben Zeit wird angenommen',
    bestellt.ok === true && !bestellt.doppelt && bestellungen(db).length === 2, JSON.stringify(bestellt).slice(0, 200));
}

// ---- 3h. Zwei Buchungen im selben Augenblick ---------------------------------------
{
  // Eine Buchung wartet auf nichts, bevor sie gespeichert ist: direkt nach
  // dem Aufruf - noch bevor irgendetwas anderes drankommen kann - steht sie im
  // Haus. Bis 22.12.2026 wartete sie vorher zweimal (Oeffnungszeiten,
  // Profil-Schluessel); in so einer Pause konnte eine zweite Buchung oder
  // eine Sperre des Hauses dazwischenkommen.
  const { haus, db, fertig } = baueHaus();
  const karla = { name: 'Karla Beispiel', date: DIENSTAG, time: '12:00', guests: 2, kontakt: { email: 'karla@example.org' }, profil: { merken: true } };
  const unterwegs = haus.buche(karla, HEUTE, '');
  const sofort = reservierungen(db).length;
  const fensterSofort = JSON.parse(db.prepare("SELECT wert FROM einstellungen WHERE schluessel = 'fenster'").get()?.wert || '{}').anzahl;
  const antwort = await unterwegs;
  await fertig();
  check('Ohne Warten: die Buchung ist gespeichert und gezaehlt, bevor die Funktion das erste Mal wartet',
    sofort === 1 && fensterSofort === 1 && antwort.ok === true && antwort.angenommen === true, `${sofort}/${fensterSofort}`);
  // Meldet das Haus im selben Augenblick den Tag voll, gilt: wer zuerst kam.
  const [vorDerSperre, sperre, nachDerSperre] = await Promise.all([
    haus.buche({ ...karla, name: 'Kurt Beispiel', kontakt: { email: 'kurt@example.org' } }, HEUTE, ''),
    haus.setzeAnnahme({ datum: DIENSTAG, voll: true }),
    haus.buche({ ...karla, name: 'Klara Beispiel', kontakt: { email: 'klara@example.org' } }, HEUTE, '')
  ]);
  await fertig();
  check('Ohne Warten: was vor der Vollmeldung kam, steht - was danach kam, ist abgewiesen',
    vorDerSperre.ok === true && vorDerSperre.angenommen === true && sperre.ok === true
    && nachDerSperre.ok === false && nachDerSperre.grund === 'voll' && reservierungen(db).length === 2,
    JSON.stringify([vorDerSperre.ok, sperre.ok, nachDerSperre]).slice(0, 200));
}
{
  const { haus, db, fertig } = baueHaus();
  const hans = { name: 'Hans Beispiel', date: DIENSTAG, time: '12:00', guests: 2, kontakt: { email: 'hans@example.org' } };
  const [eine, andere] = await Promise.all([haus.buche(hans, HEUTE, ''), haus.buche(hans, HEUTE, '')]);
  await fertig();
  check('Gleichzeitig: genau eine Buchung wird angenommen, die andere ist der Doppelklick',
    [eine, andere].filter(antwort => antwort.ok === true && antwort.angenommen === true && !antwort.doppelt).length === 1
    && [eine, andere].filter(antwort => antwort.doppelt === true).length === 1, JSON.stringify([eine, andere]).slice(0, 300));
  check('Gleichzeitig: im Haus steht eine Reservierung', reservierungen(db).length === 1);
  // Zwei verschiedene Gaeste zur selben Zeit: beide zaehlen in der Notbremse.
  const [ida, jakob] = await Promise.all([
    haus.buche({ ...hans, name: 'Ida Beispiel', kontakt: { email: 'ida@example.org' } }, HEUTE, ''),
    haus.buche({ ...hans, name: 'Jakob Beispiel', kontakt: { email: 'jakob@example.org' } }, HEUTE, '')
  ]);
  await fertig();
  const fenster = JSON.parse(db.prepare("SELECT wert FROM einstellungen WHERE schluessel = 'fenster'").get().wert);
  check('Gleichzeitig: zwei verschiedene Gaeste bekommen beide ihren Platz und zaehlen beide',
    ida.ok === true && jakob.ok === true && reservierungen(db).length === 3 && fenster.anzahl === 3, JSON.stringify(fenster));
  const tische = reservierungen(db).flatMap(party => party.tableIds || []);
  check('Gleichzeitig: kein Tisch ist zweimal vergeben', tische.length === 3 && new Set(tische).size === 3, tische.join(','));
}
{
  // Dasselbe fuer Bestellungen: zwischen dem Blick "gibt es die schon?" und
  // dem Speichern wartet nichts. Eine Pause dort liesse denselben Doppelklick
  // zweimal durch (dritte Gegenpruefung: dafuer fehlte ein Beispiel).
  const { haus, db, fertig } = baueHaus();
  await haus.setzeTakeawayKarte('Testgericht mit Reis 12,50');
  const essen = { name: 'Lena Beispiel', telefon: '0660 4444446', datum: DIENSTAG, abholung: '12:30', posten: [{ id: 'g1', menge: 1 }] };
  const unterwegs = haus.bestelleTakeaway(essen, HEUTE, '20:00');
  const sofort = bestellungen(db).length;
  const antwort = await unterwegs;
  await fertig();
  check('Ohne Warten: die Bestellung ist gespeichert, bevor die Funktion das erste Mal wartet',
    sofort === 1 && antwort.ok === true && !antwort.doppelt, `${sofort}/${JSON.stringify(antwort).slice(0, 120)}`);
  const lars = { ...essen, name: 'Lars Beispiel', telefon: '0660 4444447' };
  const [eine, andere] = await Promise.all([haus.bestelleTakeaway(lars, HEUTE, '20:00'), haus.bestelleTakeaway(lars, HEUTE, '20:00')]);
  await fertig();
  check('Gleichzeitig: dieselbe Bestellung zweimal im selben Augenblick bleibt eine',
    [eine, andere].filter(a => a.ok === true && !a.doppelt).length === 1 && [eine, andere].filter(a => a.doppelt === true).length === 1
    && bestellungen(db).length === 2, JSON.stringify([eine, andere]).slice(0, 300));
}

// ---- 3i. Bestellung: anderes Gericht, genannte Zeit, volle Viertelstunde ------------
{
  const { haus, db, fertig } = baueHaus();
  await haus.setzeTakeawayKarte('Testgericht mit Reis 12,50\nZweites Gericht 12,50');
  const karl = { name: 'Karl Beispiel', telefon: '0660 5555555', datum: DIENSTAG, abholung: '12:30', posten: [{ id: 'g1', menge: 1 }] };
  const erste = await haus.bestelleTakeaway(karl, HEUTE, '20:00');
  const anderesGericht = await haus.bestelleTakeaway({ ...karl, posten: [{ id: 'g2', menge: 1 }] }, HEUTE, '20:01');
  await fertig();
  check('Anderes Gericht zum selben Preis: eine neue Bestellung, kein "haben wir schon"',
    erste.ok === true && anderesGericht.ok === true && !anderesGericht.doppelt && anderesGericht.summe === erste.summe
    && bestellungen(db).length === 2 && bestellungen(db)[1].posten[0].name === 'Zweites Gericht', JSON.stringify(anderesGericht));
  check('Dasselbe Gericht noch einmal bleibt ein Doppelklick',
    (await haus.bestelleTakeaway(karl, HEUTE, '20:02')).doppelt === true && bestellungen(db).length === 2);
  check('Dasselbe Gericht in anderer Menge ist eine neue Bestellung',
    (await haus.bestelleTakeaway({ ...karl, posten: [{ id: 'g1', menge: 2 }] }, HEUTE, '20:03')).doppelt !== true && bestellungen(db).length === 3);
  await fertig();
}
{
  // Am selben Tag mit genannter Abholzeit.
  const { haus, db, fertig } = baueHaus();
  await haus.setzeTakeawayKarte('Testgericht mit Reis 12,50');
  const lena = { name: 'Lena Beispiel', telefon: '0660 6666666', abholung: '12:30', posten: [{ id: 'g1', menge: 1 }] };
  const erste = await haus.bestelleTakeaway(lena, DIENSTAG, '10:00');
  const nochmal = await haus.bestelleTakeaway(lena, DIENSTAG, '10:02');
  check('Heute mit genannter Zeit: zweimal gedrueckt ist eine Bestellung',
    erste.ok === true && erste.vorbestellung === false && erste.abholzeit === '12:30' && nochmal.doppelt === true && bestellungen(db).length === 1);
  const spaeter = await haus.bestelleTakeaway({ ...lena, abholung: '13:00' }, DIENSTAG, '10:03');
  await fertig();
  check('Heute mit genannter Zeit: dasselbe fuer eine andere Zeit ist eine neue Bestellung',
    spaeter.ok === true && !spaeter.doppelt && spaeter.abholzeit === '13:00' && bestellungen(db).length === 2, JSON.stringify(spaeter));
  // Ohne genannte Zeit rechnet der Dienst sie aus der Uhr - sie zaehlt dann nicht.
  const baldA = await haus.bestelleTakeaway({ ...lena, name: 'Moritz Beispiel', abholung: 'sofort' }, DIENSTAG, '11:40');
  const baldB = await haus.bestelleTakeaway({ ...lena, name: 'Moritz Beispiel', abholung: 'sofort' }, DIENSTAG, '11:46');
  await fertig();
  check('Heute "so bald wie moeglich": der zweite Klick bleibt ein Doppelklick, auch wenn die Uhr weiterlief',
    baldA.ok === true && baldB.doppelt === true && baldB.abholzeit === baldA.abholzeit
    && bestellungen(db).filter(b => b.name === 'Moritz Beispiel').length === 1, JSON.stringify([baldA.abholzeit, baldB]));
}
{
  // Die Kueche verschiebt ("dauert laenger"): die Bestellung traegt eine neue
  // Abholzeit. Wer dieselbe Bestellung noch einmal schickt, nennt die alte.
  const { haus, db, fertig } = baueHaus();
  await haus.setzeTakeawayKarte('Testgericht mit Reis 12,50\nZweites Gericht 9,90');
  const rita = { name: 'Rita Beispiel', telefon: '0660 8888888', abholung: '12:30', posten: [{ id: 'g1', menge: 1 }] };
  const erste = await haus.bestelleTakeaway(rita, DIENSTAG, '10:00');
  await fertig();
  const id = bestellungen(db)[0].id;
  const spaeter = await haus.takeawayAktion({ art: 'spaeter', id, minuten: 15 });
  await fertig();
  check('Kueche verschiebt: neue Abholzeit, die genannte bleibt vermerkt',
    erste.ok === true && spaeter.ok === true && spaeter.abholzeit === '12:45' && bestellungen(db)[0].verschobenVon === '12:30', JSON.stringify(spaeter));
  const nochmal = await haus.bestelleTakeaway(rita, DIENSTAG, '10:20');
  await fertig();
  check('Nach "dauert laenger": dieselbe Bestellung noch einmal bleibt ein Doppelklick - mit der neuen Abholzeit',
    nochmal.ok === true && nochmal.doppelt === true && nochmal.nummer === erste.nummer && nochmal.abholzeit === '12:45'
    && bestellungen(db).length === 1, JSON.stringify(nochmal));
  await haus.takeawayAktion({ art: 'spaeter', id, minuten: 10 });
  await fertig();
  const nachZweimal = await haus.bestelleTakeaway(rita, DIENSTAG, '10:30');
  check('Zweimal verschoben: es zaehlt weiter die Zeit, die der Gast genannt hat',
    bestellungen(db)[0].abholzeit === '12:55' && bestellungen(db)[0].verschobenVon === '12:30'
    && nachZweimal.doppelt === true && nachZweimal.abholzeit === '12:55' && bestellungen(db).length === 1, JSON.stringify(nachZweimal));
  const andereZeit = await haus.bestelleTakeaway({ ...rita, abholung: '13:15' }, DIENSTAG, '10:31');
  await fertig();
  check('Nach "dauert laenger": dasselbe fuer eine andere genannte Zeit bleibt eine neue Bestellung',
    andereZeit.ok === true && !andereZeit.doppelt && bestellungen(db).length === 2, JSON.stringify(andereZeit));

  // Derselbe Korb, andersherum sortiert.
  const korb = { name: 'Sven Beispiel', telefon: '0660 9999999', datum: MITTWOCH, abholung: '12:30', posten: [{ id: 'g1', menge: 1 }, { id: 'g2', menge: 2 }] };
  const korbA = await haus.bestelleTakeaway(korb, DIENSTAG, '10:40');
  const korbB = await haus.bestelleTakeaway({ ...korb, posten: [...korb.posten].reverse() }, DIENSTAG, '10:41');
  await fertig();
  check('Derselbe Korb in anderer Reihenfolge: ein Doppelklick, eine Bestellung',
    korbA.ok === true && korbB.doppelt === true && korbB.nummer === korbA.nummer && bestellungen(db).length === 3, JSON.stringify(korbB));
  const vertauscht = await haus.bestelleTakeaway({ ...korb, posten: [{ id: 'g1', menge: 2 }, { id: 'g2', menge: 1 }] }, DIENSTAG, '10:42');
  await fertig();
  check('Dieselben Gerichte mit vertauschten Mengen: ein anderer Korb, eine neue Bestellung',
    vertauscht.ok === true && !vertauscht.doppelt && bestellungen(db).length === 4, JSON.stringify(vertauscht));
}
{
  // Die erste Bestellung fuellt die Viertelstunde bis an die harte Grenze (24).
  const { haus, db, fertig } = baueHaus();
  await haus.setzeTakeawayKarte('Testgericht mit Reis 12,50');
  const zu = (name, telefon, menge) => ({ name, telefon, datum: DIENSTAG, abholung: '12:30', posten: [{ id: 'g1', menge }] });
  await haus.bestelleTakeaway(zu('Nora Beispiel', '0660 7000001', 10), HEUTE, '20:00');
  await haus.bestelleTakeaway(zu('Otto Beispiel', '0660 7000002', 10), HEUTE, '20:01');
  const paula = zu('Paula Beispiel', '0660 7000003', 4);
  const erste = await haus.bestelleTakeaway(paula, HEUTE, '20:02');
  await fertig();
  check('Volle Viertelstunde: die Bestellung, die sie fuellt, wird angenommen', erste.ok === true && erste.eng === true && bestellungen(db).length === 3);
  const nochmal = await haus.bestelleTakeaway(paula, HEUTE, '20:03');
  check('Volle Viertelstunde: der zweite Klick ist ein Doppelklick, nicht "ausgelastet"',
    nochmal.ok === true && nochmal.doppelt === true && nochmal.nummer === erste.nummer && bestellungen(db).length === 3, JSON.stringify(nochmal));
  const fremd = await haus.bestelleTakeaway(zu('Quirin Beispiel', '0660 7000004', 1), HEUTE, '20:04');
  check('Volle Viertelstunde: ein anderer Gast bekommt "ausgelastet" und freie Zeiten',
    fremd.ok === false && fremd.grund === 'slot_voll' && Array.isArray(fremd.frei) && fremd.frei.length > 0 && !fremd.frei.includes('12:30'), JSON.stringify(fremd));
  check('Volle Viertelstunde: die Absage traegt nur Grund und freie Zeiten',
    JSON.stringify(Object.keys(fremd).sort()) === '["frei","grund","ok"]', Object.keys(fremd).join(','));
  check('Volle Viertelstunde: es bleibt bei drei Bestellungen', bestellungen(db).length === 3);
}

// ---- 3j. Das Aufraeumen: der Wecker gehoert zum Dienst, und jede Frist wird wahr ---------
//
// Bis 22.12.2026 stellte jede Buchung und jede Bestellung den Wecker auf "in 24
// Stunden", und ein neuer Wecker ersetzt den alten. Buchte an jedem Tag jemand,
// lief das Aufraeumen nie. Anfragen und Wartelisten wurden ueberhaupt nur
// geloescht, wenn jemand die Liste wieder anfasste.
uhrAuf('2027-02-08T09:00:00Z');
{
  const { haus, db, wecker, fertig } = baueHaus();
  await fertig();
  const amStart = JSON.stringify([Date.parse('2027-02-09T09:00:00Z')]);
  check('Wecker: jeder Dienst hat ab dem ersten Start einen, in einem Tag', JSON.stringify(wecker.gestellt) === amStart, JSON.stringify(wecker.gestellt));
  // Alles, was am Tag so passiert - nichts davon ruehrt ihn an.
  uhrAuf('2027-02-08T10:00:00Z');
  await haus.setzeTakeawayKarte('Testgericht mit Reis 12,50');
  const amTag = [
    ['eine Buchung', await haus.buche({ name: 'Rosa Beispiel', date: '2027-02-09', time: '12:00', guests: 2, kontakt: { email: 'rosa@example.org' } }, '2027-02-08', '')],
    ['eine Reservierung am Telefon', await haus.legeEinfach({ name: 'Rudi Beispiel', date: '2027-02-09', time: '12:30', guests: 2 })],
    ['ein Gast an der Tuer', await haus.laufkunde(2, '2027-02-08', '11:45')],
    ['eine Bestellung', await haus.bestelleTakeaway({ name: 'Rita Beispiel', telefon: '0660 4444446', datum: '2027-02-09', abholung: '12:30', posten: [{ id: 'g1', menge: 1 }] }, '2027-02-08', '11:00')],
    ['eine Anfrage', await haus.anfrageAnnehmen({ art: 'feste', name: 'Ralf Beispiel', email: 'ralf@example.org', betreff: 'Fest im Mai', zeilen: ['Vierzig Gaeste'], einwilligung: true })],
    ['das Einspielen einer Sicherung', await haus.wiederherstellen(await haus.sicherung(), { ersetzen: true })],
    ['eine abgelehnte Datei', { ok: (await haus.wiederherstellen({ version: 99 }, { ersetzen: true })).ok === false }]
  ];
  await fertig();
  for (const [was, ergebnis] of amTag) check(`Wecker: Vorbereitung - ${was} hat geklappt`, ergebnis.ok === true, JSON.stringify(ergebnis).slice(0, 160));
  check('Wecker: keine Buchung, keine Bestellung und kein Einspielen schiebt ihn hinaus', JSON.stringify(wecker.gestellt) === amStart, JSON.stringify(wecker.gestellt));
  check('Wecker: Vorbereitung - es liegt etwas im Dienst', reservierungen(db).length === 3 && bestellungen(db).length === 1);
}
{
  // Vierzig Tage Betrieb, an jedem zwei Reservierungen - morgens und abends.
  // Der Wecker klingelt, sobald er faellig ist. Mit dem alten Dienst klingelte
  // er kein einziges Mal, und alle achtzig Reservierungen lagen noch da.
  uhrAuf('2027-01-01T05:00:00Z');
  const { haus, db, wecker, klingle, fertig } = baueHaus();
  await fertig();
  let gelaufen = 0;
  for (let tag = 1; tag <= 40; tag += 1) {
    const datum = new Date(Date.UTC(2027, 0, tag, 12)).toISOString().slice(0, 10);
    for (const zeit of ['08:00', '19:00']) {
      uhrAuf(`${datum}T${zeit}:00Z`);
      if (wecker.zeit !== null && wecker.zeit <= Date.now()) { gelaufen += 1; await klingle(); }
      await haus.legeEinfach({ name: `Tag ${tag}`, date: datum, time: '12:00', guests: 2 });
    }
  }
  await fertig();
  const tage = [...new Set(reservierungen(db).map(party => party.date))].sort();
  check('Aufraeumen: laeuft auch, wenn an jedem Tag jemand bucht', gelaufen === 39, String(gelaufen));
  check('Aufraeumen: nach vierzig Tagen Betrieb ist nichts aelter als 29 Tage',
    tage[0] === '2027-01-11' && tage.at(-1) === '2027-02-09' && tage.length === 30 && reservierungen(db).length === 60, `${tage[0]} bis ${tage.at(-1)}, ${reservierungen(db).length}`);
}
{
  // Der Dienst schlaeft und wacht auf, WEIL der Wecker klingelt: dann laeuft
  // zuerst der Konstruktor. Er darf den faelligen Lauf nicht hinausschieben.
  uhrAuf('2027-02-08T09:00:00Z');
  const vorher = baueHaus();
  await vorher.fertig();
  const faellig = vorher.wecker.zeit;
  uhrAuf('2027-02-09T09:00:01Z');
  const { wecker, klingle, fertig, neustart } = vorher.neustart();
  await fertig();
  check('Wecker: ein Neustart laesst den faelligen stehen', wecker.zeit === faellig && wecker.gestellt.length === 1, JSON.stringify(wecker));
  await klingle();
  check('Wecker: nach dem Aufraeumen ist er auf den naechsten Tag gestellt - auch ohne einen einzigen Eintrag',
    wecker.zeit === Date.parse('2027-02-10T09:00:01Z') && wecker.gestellt.length === 2, JSON.stringify(wecker));
  // Ging er verloren (sechs Versuche, alle gescheitert), stellt ihn der naechste Start.
  wecker.zeit = null;
  uhrAuf('2027-02-12T07:00:00Z');
  await neustart().fertig();
  check('Wecker: ist er verloren gegangen, stellt ihn der naechste Start neu', wecker.zeit === Date.parse('2027-02-13T07:00:00Z'), JSON.stringify(wecker));
  // Und gibt die Laufzeit gar keine Auskunft, arbeitet der Dienst trotzdem.
  const stumm = { gestellt: [], get zeit() { throw new Error('keine Auskunft'); } };
  const ohneWecker = baueHaus({}, { wecker: stumm });
  let gebucht;
  try {
    await ohneWecker.fertig();
    gebucht = await ohneWecker.haus.legeEinfach({ name: 'Rosa Beispiel', date: '2027-02-12', time: '12:00', guests: 2 });
  } catch (fehlerInnen) { gebucht = { geworfen: fehlerInnen.message }; }
  check('Wecker: laesst er sich nicht abfragen, nimmt der Dienst trotzdem Buchungen an', gebucht.ok === true, JSON.stringify(gebucht).slice(0, 160));
}
{
  // Jede Frist an ihrer Grenze. Im Haus ist es Donnerstag, 11.02.2027, 00:30 -
  // auf dem Server noch der 10. Gezaehlt wird der Tag im Haus.
  uhrAuf('2027-02-10T23:30:00Z');
  const { haus, db, klingle, fertig } = baueHaus();
  await fertig();
  const setze = (schluessel, wert) => db.prepare('INSERT INTO einstellungen (schluessel, wert) VALUES (?, ?) ON CONFLICT(schluessel) DO UPDATE SET wert = excluded.wert').run(schluessel, JSON.stringify(wert));
  const lies = schluessel => { const zeile = db.prepare('SELECT wert FROM einstellungen WHERE schluessel = ?').get(schluessel); return zeile ? JSON.parse(zeile.wert) : null; };
  for (const tabelle of ['reservierungen', 'takeaway']) {
    for (const [id, tag] of [['uralt', '2026-06-01'], ['tag-30', '2027-01-12'], ['tag-29', '2027-01-13'], ['morgen', '2027-02-12']]) {
      db.prepare(`INSERT INTO ${tabelle} (id, tag, daten) VALUES (?, ?, ?)`).run(id, tag, JSON.stringify({ id, date: tag, name: 'Test Beispiel', status: 'offen' }));
    }
  }
  // Heute ist der neunzigste Tag nach dem 13.11.: auch die Anfrage vom Abend faellt weg.
  setze('anfragen', [{ id: 'weg', zeit: '2026-11-13T21:00:00Z', name: 'Anton Beispiel' }, { id: 'bleibt', zeit: '2026-11-14T00:10:00Z', name: 'Berta Beispiel' }]);
  setze('pushHausLetzte', { titel: 'Neue Anfrage: Fest', text: 'Dora Beispiel · dora@example.org', um: '2027-02-10T23:09:00Z' });
  const legeProbeAn = gueltigBis => db.prepare("INSERT INTO geheimnisse (name, wert) VALUES ('mailversandProbe', ?) ON CONFLICT(name) DO UPDATE SET wert = excluded.wert")
    .run(JSON.stringify({ id: 'p', schluessel: `xkeysib-${'c'.repeat(64)}-NURzumPruefen01`, an: 'emil@example.org', gueltigBis }));
  legeProbeAn('2027-02-10T23:29:00Z');
  setze('warteliste', [{ datum: '2027-02-10', email: 'weg@example.org', status: 'wartet', personen: 2 }, { datum: '2027-02-11', email: 'bleibt@example.org', status: 'wartet', personen: 2 }]);
  setze('eventWarteliste', [{ id: 'weg', datum: '2027-02-10', email: 'weg@example.org' }, { id: 'bleibt', datum: '2027-02-11', email: 'bleibt@example.org' },
    { id: 'weg-ohne-tag', datum: '', eingetragen: '2026-12-12T10:00:00Z' }, { id: 'bleibt-ohne-tag', datum: '', eingetragen: '2026-12-13T10:00:00Z' }]);
  setze('papierkorb', { tag: '2027-02-10', zeit: '2027-02-10T23:14:00Z', parties: [{ id: 'geleert', date: '2027-02-10', name: 'Cora Beispiel' }], takeawayIds: [] });
  for (const [email, status, angefragtAm] of [['weg@example.org', 'offen', '2027-01-11T23:29:00Z'], ['bleibt@example.org', 'offen', '2027-01-11T23:31:00Z'], ['abonniert@example.org', 'bestaetigt', '2026-01-01T10:00:00Z']]) {
    db.prepare('INSERT INTO newsletter (email, token, daten) VALUES (?, ?, ?)').run(email, `t-${email}`, JSON.stringify({ email, token: `t-${email}`, status, angefragtAm }));
  }
  // Das alte Profil nennt im Inhalt einen anderen Schluessel als die Spalte:
  // geloescht wird trotzdem die Zeile, die es wirklich ist.
  for (const [schluessel, gesehen, mehr] of [['a'.repeat(64), '2024-02-01T10:00:00.000Z', { schluessel: 'ein-anderer' }], ['b'.repeat(64), '2026-02-01T10:00:00.000Z', {}]]) {
    db.prepare('INSERT INTO gastprofile (schluessel, daten) VALUES (?, ?)').run(schluessel, JSON.stringify({ besuche: 1, gesehen, unvertraeglichkeit: null, ...mehr }));
  }
  await klingle();
  const ids = liste => (liste || []).map(eintrag => eintrag.id || eintrag.email || eintrag.schluessel?.slice(0, 1)).join(',');
  check('Frist: Reservierungen sind am dreissigsten Tag weg, am neunundzwanzigsten noch da', ids(reservierungen(db)) === 'tag-29,morgen', ids(reservierungen(db)));
  check('Frist: Bestellungen ebenso', ids(bestellungen(db)) === 'tag-29,morgen', ids(bestellungen(db)));
  check('Frist: Anfragen sind am neunzigsten Tag weg, am neunundachtzigsten noch da', ids(lies('anfragen')) === 'bleibt', ids(lies('anfragen')));
  check('Frist: die letzte Meldung an die Geraete ist nach zwanzig Minuten weg', lies('pushHausLetzte') === null, JSON.stringify(lies('pushHausLetzte')));
  check('Frist: der Schluessel einer abgelaufenen Mailpruefung ist weg', db.prepare('SELECT COUNT(*) AS n FROM geheimnisse').get().n === 0);
  check('Frist: die Mittags-Warteliste behaelt nur heute und spaeter', ids(lies('warteliste')) === 'bleibt@example.org', ids(lies('warteliste')));
  check('Frist: die Warteliste der Abende behaelt nur heute und spaeter, ohne Datum sechzig Tage', ids(lies('eventWarteliste')) === 'bleibt,bleibt-ohne-tag', ids(lies('eventWarteliste')));
  check('Frist: ein abgelaufener Papierkorb wird geleert, nicht nur versteckt', lies('papierkorb') === null, JSON.stringify(lies('papierkorb')));
  check('Frist: unbestaetigte Anmeldungen sind nach dreissig Tagen weg, bestaetigte bleiben',
    ids(db.prepare('SELECT email FROM newsletter ORDER BY email').all()) === 'abonniert@example.org,bleibt@example.org');
  check('Frist: ein Gastprofil ohne Besuch seit zwei Jahren ist weg', ids(profile(db)) === 'b', ids(profile(db)));
  check('Frist: im ganzen Bestand steht kein abgelaufener Eintrag mehr',
    !['weg@example.org', 'Anton Beispiel', 'Cora Beispiel', 'dora@example.org', 'emil@example.org', 'uralt', 'tag-30'].some(spur => JSON.stringify(['reservierungen', 'takeaway', 'newsletter', 'einstellungen', 'gastprofile', 'geheimnisse'].map(name => db.prepare(`SELECT * FROM ${name}`).all())).includes(spur)));

  // Der Papierkorb gilt eine Viertelstunde, eine Meldung zwanzig Minuten, eine
  // Mailpruefung zwei Stunden - bis dahin laesst das Aufraeumen sie stehen.
  await haus.leereTag('2027-02-12');
  setze('pushHausLetzte', { titel: 'Neue Reservierung', text: 'Frieda Beispiel', um: '2027-02-10T23:30:00Z' });
  legeProbeAn('2027-02-11T01:00:00Z');
  uhrAuf('2027-02-10T23:44:00Z');
  await klingle();
  check('Frist: eine frische Meldung und eine gueltige Mailpruefung bleiben',
    lies('pushHausLetzte')?.text === 'Frieda Beispiel' && db.prepare('SELECT COUNT(*) AS n FROM geheimnisse').get().n === 1);
  const zurueck = await haus.stelleTagWiederHer();
  check('Frist: ein frischer Papierkorb ueberlebt das Aufraeumen, der Tag laesst sich zurueckholen',
    zurueck.ok === true && ids(reservierungen(db)) === 'tag-29,morgen', `${JSON.stringify(zurueck)} ${ids(reservierungen(db))}`);

  // Ohne lesbare Zeit laesst sich keine Frist zaehlen: dann gilt beides als
  // abgelaufen - sonst bliebe es fuer immer liegen.
  setze('pushHausLetzte', { titel: 'Neue Reservierung', text: 'Frieda Beispiel', um: 'gestern' });
  setze('papierkorb', { tag: '2027-02-10', zeit: 'gestern', parties: [{ id: 'geleert', date: '2027-02-10', name: 'Cora Beispiel' }], takeawayIds: [] });
  check('Frist: ein Papierkorb ohne lesbare Zeit wird nicht mehr angeboten', (await haus.stand()).papierkorb === null);
  await klingle();
  check('Frist: Papierkorb und Meldung ohne lesbare Zeit sind beim Aufraeumen weg', lies('papierkorb') === null && lies('pushHausLetzte') === null, JSON.stringify([lies('papierkorb'), lies('pushHausLetzte')]));

  // Derselbe Augenblick am Schalter: im Haus hat der 11. begonnen, fuer den 10. bucht niemand mehr.
  const { env } = baueHaus();
  const bucheAm = datum => vonAussen(env, '/api/reservierung', { methode: 'POST', koerper: { name: 'Nora Beispiel', date: datum, time: '12:00', guests: 2, kontakt: { email: 'nora@example.org' } } });
  const gestern = await bucheAm('2027-02-10');
  const heuteNoch = await bucheAm('2027-02-11');
  check('Kurz nach Mitternacht: fuer gestern wird nichts mehr angenommen, fuer heute schon',
    gestern.status === 400 && gestern.daten?.grund === 'vergangen' && heuteNoch.status === 200 && heuteNoch.daten?.ok === true, `${gestern.text.slice(0, 80)} ${heuteNoch.text.slice(0, 80)}`);
}
{
  // Eine unlesbare Zeile an einer Stelle haelt die Fristen der anderen nicht
  // auf. Bis 22.12.2026 begann das Aufraeumen mit dem Lesen aller
  // Reservierungen: eine kaputte Zeile, und nichts wurde je wieder geloescht.
  uhrAuf('2027-02-11T03:00:00Z');
  const { db, wecker, klingle, fertig } = baueHaus();
  await fertig();
  db.prepare("INSERT INTO reservierungen (id, tag, daten) VALUES ('kaputt', '2027-02-12', '{\"name\":\"Gustav Beispiel')").run();
  db.prepare("INSERT INTO reservierungen (id, tag, daten) VALUES ('alt', '2026-12-01', '{}')").run();
  db.prepare("INSERT INTO takeaway (id, tag, daten) VALUES ('alt', '2026-12-01', '{}')").run();
  db.prepare("INSERT INTO gastprofile (schluessel, daten) VALUES ('kaputt', 'x')").run();
  db.prepare("INSERT INTO newsletter (email, token, daten) VALUES ('alt@example.org', 't', ?)").run(JSON.stringify({ email: 'alt@example.org', token: 't', status: 'offen', angefragtAm: '2026-12-01T10:00:00Z' }));
  db.prepare("INSERT INTO einstellungen (schluessel, wert) VALUES ('eventWarteliste', '[null]')").run();
  db.prepare("INSERT INTO einstellungen (schluessel, wert) VALUES ('warteliste', ?)").run(JSON.stringify([{ datum: '2027-02-10', email: 'alt@example.org' }]));
  const protokoll = [];
  const echt = console.error;
  console.error = (...zeile) => protokoll.push(zeile.join(' '));
  let geworfen = false;
  try { await klingle(); } catch { geworfen = true; } finally { console.error = echt; }
  check('Aufraeumen: eine unlesbare Zeile bricht es nicht ab', !geworfen);
  check('Aufraeumen: eine unlesbare Zeile haelt die anderen Fristen nicht auf',
    db.prepare('SELECT id FROM reservierungen').all().map(z => z.id).join() === 'kaputt' && bestellungen(db).length === 0
    && db.prepare('SELECT COUNT(*) AS n FROM newsletter').get().n === 0
    && db.prepare("SELECT wert FROM einstellungen WHERE schluessel = 'warteliste'").get().wert === '[]');
  check('Aufraeumen: auch dann kommt der naechste Lauf', wecker.zeit === Date.parse('2027-02-12T03:00:00Z'), String(wecker.zeit));
  check('Aufraeumen: das Protokoll nennt den Schritt und keinen Inhalt',
    protokoll.length === 3 && ['Profilkopien', 'Gastprofile', 'eventWarteliste'].every((was, n) => protokoll[n] === `Aufraeumen: ${was} ist gescheitert`), protokoll.join(' | '));
}
{
  // Was nie unter eine Frist fiele, wird gar nicht erst angenommen.
  uhrAuf('2027-02-08T09:00:00Z');
  const { haus, db, fertig } = baueHaus();
  await fertig();
  const eintrag = datum => haus.wartelisteEintragen({ name: 'Hilde Beispiel', email: 'hilde@example.org', datum, personen: 2 });
  check('Warteliste: neunzig Tage voraus geht, danach nicht - und nicht fuer das Jahr 2999',
    (await eintrag('2027-05-07')).ok === true && (await eintrag('2027-05-10')).grund === 'datum' && (await eintrag('2999-01-02')).grund === 'datum');
  for (const [was, party] of [['ein Tag namens "morgen"', { id: 'a', date: 'morgen' }], ['ein Tag als Liste', { id: 'a', date: ['2027-02-09'] }],
    ['eine Kennung als Zahl', { id: 5, date: '2027-02-09' }], ['ohne Kennung', { date: '2027-02-09' }], ['gar nichts', undefined]]) {
    check(`Reservierung aus dem Haus: ${was} wird abgelehnt`, (await haus.lege(party)).grund === 'unvollstaendig' && reservierungen(db).length === 0);
  }
  check('Reservierung aus dem Haus: mit Kennung und Tag wird sie uebernommen',
    (await haus.lege({ id: 'a', date: '2027-02-09', time: '12:00', guests: 2, name: 'Heinz Beispiel', tableIds: [] })).ok === true && reservierungen(db).length === 1);
}
{
  // Dasselbe beim Eintrag am Telefon: ein Tag in einer Liste liest sich wie
  // ein Tag, stuende im Inhalt aber als Liste da.
  const { haus, db, fertig } = baueHaus();
  await fertig();
  const amTelefon = { name: 'Hanna Beispiel', date: '2027-02-09', time: '12:00', guests: 2 };
  check('Eintrag am Telefon: Tag und Uhrzeit muessen Text sein',
    (await haus.legeEinfach({ ...amTelefon, date: ['2027-02-09'] })).grund === 'datum' && (await haus.legeEinfach({ ...amTelefon, time: ['12:00'] })).grund === 'uhrzeit' && reservierungen(db).length === 0);
  check('Eintrag am Telefon: als Text wird er uebernommen', (await haus.legeEinfach(amTelefon)).ok === true && reservierungen(db).length === 1);
}
{
  // Scheitert das Neuschreiben an einer Zeile, stehen alle noch da - sonst
  // waere alles nach ihr verloren.
  const { haus, db, fertig } = baueHaus();
  await fertig();
  for (const id of ['a', 'b', 'c']) await haus.lege({ id, date: '2027-02-09', time: '12:00', guests: 2, name: `Gast ${id}`, status: 'offen', tableIds: [] });
  aendereZeile(db, 'reservierungen', 'b', ({ date, ...ohneTag }) => ohneTag);
  let geworfen = false;
  try { await haus.aktion({ art: 'entfernen', id: 'a' }); } catch { geworfen = true; }
  check('Neuschreiben: alles oder nichts', geworfen && reservierungen(db).length === 3, String(reservierungen(db).length));
}
uhrAuf(`${HEUTE}T09:00:00Z`);

// ---- 3k. Das Gastprofil ist nie Teil der Reservierung -------------------------------------
//
// Das Profil haengt am gastSchluessel und wird beim Lesen dazugeholt. Die
// Seite im Haus bekommt es so mit dem Stand - und kann einen Eintrag
// zurueckschicken (/api/reservierung/intern). Bis 22.12.2026 wurde eine Kopie
// dann fest mitgespeichert und ging aus der Zeile wieder hinaus: an die
// Wirt-Ansicht, an den Gast selbst, im offenen Betrieb an jeden.
{
  const SCHLUESSEL = 'nur-fuer-diese-pruefung';
  const KOPIE = { besuche: 9, unvertraeglichkeit: 'Erdnuss' };
  for (const offen of ['nein', 'ja']) {
    const betrieb = offen === 'ja' ? 'offener Betrieb' : 'mit Schluessel';
    const { haus, db, env, geraet, fertig } = baueHaus({ HAUS_TOKEN: SCHLUESSEL, OFFEN: offen });
    const wirtGeraet = geraet('haus');
    const schirmGeraet = geraet('schirm');
    const imHaus = { id: 'haus-1', name: 'Hilde Beispiel', date: DIENSTAG, time: '12:00', guests: 2, kontakt: null, status: 'offen',
      tableIds: [], dishes: {}, arrived: null, left: null, source: 'haus', quelle: 'haus', eingegangen: '2027-01-11T09:00:00.000Z' };
    // 1. Die Seite im Haus schickt einen Eintrag samt Profil-Kopie zurueck.
    const gelegt = await vonAussen(env, '/api/reservierung/intern', { methode: 'POST', koerper: { reservierung: { ...imHaus, gast: KOPIE } }, schluessel: SCHLUESSEL });
    check(`Profil-Kopie (${betrieb}): der Eintrag aus dem Haus wird angenommen`, gelegt.status === 200 && gelegt.daten?.ok === true && reservierungen(db).length === 1, gelegt.text.slice(0, 120));
    check(`Profil-Kopie (${betrieb}): gespeichert wird sie nicht`,
      !('gast' in reservierungen(db)[0]) && !db.prepare('SELECT daten FROM reservierungen').all().some(zeile => zeile.daten.includes('Erdnuss')));
    check(`Profil-Kopie (${betrieb}): die Antwort traegt sie nicht`, !gelegt.text.includes('Erdnuss'));
    // Dasselbe, wenn der Dienst schon einen Kalender-Veranstalter gemerkt hat,
    // den die Seite nicht kennt: den behaelt er, die Kopie trotzdem nicht.
    aendereZeile(db, 'reservierungen', 'haus-1', party => ({ ...party, organisator: 'kalender@example.org' }));
    await vonAussen(env, '/api/reservierung/intern', { methode: 'POST', koerper: { reservierung: { ...imHaus, notiz: 'am Fenster', gast: KOPIE } }, schluessel: SCHLUESSEL });
    check(`Profil-Kopie (${betrieb}): auch neben dem gemerkten Veranstalter wird sie nicht gespeichert`,
      reservierungen(db)[0].organisator === 'kalender@example.org' && reservierungen(db)[0].notiz === 'am Fenster' && !('gast' in reservierungen(db)[0]),
      JSON.stringify(reservierungen(db)[0]).slice(0, 200));
    // 2. Eine Zeile, die sie schon traegt - von frueher oder aus einer Datei.
    db.prepare('INSERT INTO reservierungen (id, tag, daten) VALUES (?, ?, ?)').run('alt-1', DIENSTAG,
      JSON.stringify({ ...imHaus, id: 'alt-1', name: 'Ida Beispiel', time: '12:30', token: 'zeichen-von-ida', kontakt: { email: 'ida@example.org', telefon: null }, gast: KOPIE }));
    check(`Profil-Kopie (${betrieb}): Vorbereitung - eine Zeile im Bestand traegt sie`, db.prepare('SELECT daten FROM reservierungen WHERE id = ?').get('alt-1').daten.includes('Erdnuss'));
    for (const [wer, schluessel] of [['mit Schluessel', SCHLUESSEL], ...(offen === 'ja' ? [['ohne Schluessel', undefined]] : [])]) {
      const stand = await vonAussen(env, '/api/stand', { schluessel });
      check(`Profil-Kopie (${betrieb}): der Stand ${wer} traegt sie nicht`,
        stand.status === 200 && standAus(stand)?.parties.length === 2 && !stand.text.includes('Erdnuss') && !stand.text.includes('"gast"'), stand.text.slice(0, 120));
    }
    // Eine Aenderung daneben, die diese Zeile nicht anfasst: die Geraete
    // bekommen den ganzen Stand neu - mit der Zeile, die die Kopie traegt.
    const daneben = await haus.setzeAnnahme({ datum: MITTWOCH, voll: true });
    check(`Profil-Kopie (${betrieb}): bei einer Aenderung daneben hoert sie kein Geraet - weder die Wirt-Ansicht noch der Bildschirm`,
      daneben.ok === true && wirtGeraet.gesendet.length > 0 && schirmGeraet.gesendet.length > 0
      && [wirtGeraet, schirmGeraet].every(einGeraet => JSON.parse(einGeraet.gesendet.at(-1)).stand.parties.length === 2)
      && ![...wirtGeraet.gesendet, ...schirmGeraet.gesendet].some(text => text.includes('Erdnuss') || text.includes('"gast"')));
    check(`Profil-Kopie (${betrieb}): Vorbereitung - dabei stand sie noch in der Zeile`, db.prepare('SELECT daten FROM reservierungen WHERE id = ?').get('alt-1').daten.includes('Erdnuss'));
    // 3. Der Gast selbst, ueber den Link in seiner Mail.
    const absage = await haus.gastAbsage('zeichen-von-ida');
    await fertig();
    check(`Profil-Kopie (${betrieb}): die Antwort an den Gast traegt sie nicht`,
      absage.ok === true && !JSON.stringify(absage).includes('Erdnuss') && !('gast' in absage.reservierung), JSON.stringify(absage).slice(0, 160));
    // 4. Was die offenen Geraete bis hierher gehoert haben.
    check(`Profil-Kopie (${betrieb}): auch nach der Absage hat sie kein Geraet gehoert`,
      wirtGeraet.gesendet.length > 0 && schirmGeraet.gesendet.length > 0
      && ![...wirtGeraet.gesendet, ...schirmGeraet.gesendet].some(text => text.includes('Erdnuss') || text.includes('"gast"')));
    check(`Profil-Kopie (${betrieb}): nach der Absage steht sie auch nicht mehr in der Zeile`,
      !db.prepare('SELECT daten FROM reservierungen').all().some(zeile => zeile.daten.includes('Erdnuss')));
    // 5. Das Aufraeumen schreibt jede Zeile neu - ohne Kopie.
    db.prepare('INSERT INTO reservierungen (id, tag, daten) VALUES (?, ?, ?)').run('alt-2', DIENSTAG,
      JSON.stringify({ ...imHaus, id: 'alt-2', name: 'Irma Beispiel', time: '13:00', gast: KOPIE }));
    await haus.alarm();
    await fertig();
    check(`Profil-Kopie (${betrieb}): nach dem Aufraeumen traegt keine Zeile sie mehr`,
      reservierungen(db).length === 3 && !db.prepare('SELECT daten FROM reservierungen').all().some(zeile => zeile.daten.includes('Erdnuss')));
    // 6. "Tag leeren": der Papierkorb haelt die Reservierungen eine
    // Viertelstunde fest - ohne Kopie, und beim Zurueckholen auch.
    db.prepare('INSERT INTO reservierungen (id, tag, daten) VALUES (?, ?, ?)').run('alt-3', DIENSTAG,
      JSON.stringify({ ...imHaus, id: 'alt-3', name: 'Inge Beispiel', time: '13:30', gast: KOPIE }));
    const geleert = await haus.leereTag(DIENSTAG);
    const imKorb = db.prepare("SELECT wert FROM einstellungen WHERE schluessel = 'papierkorb'").get().wert;
    check(`Profil-Kopie (${betrieb}): der Papierkorb traegt sie nicht`,
      geleert.geleert === 4 && imKorb.includes('Inge Beispiel') && !imKorb.includes('Erdnuss') && !imKorb.includes('"gast"'), imKorb.slice(0, 160));
    const zurueck = await haus.stelleTagWiederHer();
    check(`Profil-Kopie (${betrieb}): zurueckgeholt sind alle vier Reservierungen, keine mit Kopie`,
      zurueck.ok === true && reservierungen(db).length === 4 && !reservierungen(db).some(party => 'gast' in party));
  }
  // Ein ECHTES Profil neben einer Kopie: das Haus sieht das echte, nie die Kopie.
  const { haus, db, env, fertig } = baueHaus({ HAUS_TOKEN: SCHLUESSEL });
  await haus.buche({ name: 'Jutta Beispiel', date: DIENSTAG, time: '12:00', guests: 2, kontakt: { email: 'jutta@example.org' } }, HEUTE, '');
  await fertig();
  const id = reservierungen(db)[0].id;
  await legeProfilAn(db, { email: 'jutta@example.org' }, { gesundheit: true, unvertraeglichkeit: 'Sellerie' }, id);
  aendereZeile(db, 'reservierungen', id, party => ({ ...party, gast: KOPIE }));
  const stand = standAus(await vonAussen(env, '/api/stand', { schluessel: SCHLUESSEL }));
  check('Echtes Profil neben einer Kopie: das Haus sieht das echte',
    JSON.stringify(stand?.parties[0].gast) === '{"besuche":1,"unvertraeglichkeit":"Sellerie"}', JSON.stringify(stand?.parties[0].gast));
}

// ---- 3l. Was waehrend einer Mail, SMS oder Meldung geschieht, bleibt geschehen -----------
//
// Eine Mail, eine SMS, ein Anklopfen beim Geraet: solange der Dienst auf die
// Antwort wartet, laufen andere Aufrufe weiter. Bis 22.12.2026 schrieb er
// danach die Fassung von vorher zurueck - und nahm damit zurueck, was
// inzwischen geschehen war: eine Absage, eine Abmeldung, einen Eintrag.
//
// Hier antwortet das Netz (erfunden), und waehrend der ersten Antwort - oder
// der ersten von einer bestimmten Adresse (`bei`) - geschieht etwas.
const paar = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const { d, x, y } = await crypto.subtle.exportKey('jwk', paar.privateKey);
const MIT_VERSAND = {
  MAILVERSAND_EINRICHTEN: 'ja', BREVO_KEY: 'erfunden', BREVO_ABSENDER: 'haus@example.org', BREVO_SMS_ABSENDER: 'Beispiel',
  VAPID_PRIVAT: JSON.stringify({ d, x, y }), VAPID_OEFFENTLICH: 'erfunden', VAPID_KONTAKT: 'mailto:haus@example.org'
};
async function waehrendDesVersands({ geschieht, versand, erloschen = '', bei = '', seite = () => '{}' }) {
  const ohneNetz = globalThis.fetch;
  const ziele = [];
  const briefe = [];
  let geschehen = false;
  globalThis.fetch = async (adresse, sendung) => {
    ziele.push(String(adresse));
    briefe.push(String(sendung?.body || ''));
    if (!geschehen && String(adresse).includes(bei)) { geschehen = true; await geschieht(); }
    return new Response(seite(String(adresse)), { status: erloschen && String(adresse).includes(erloschen) ? 410 : 201 });
  };
  try { return { ergebnis: await versand(), ziele, briefe }; } finally { globalThis.fetch = ohneNetz; }
}
const lieseEinstellung = (db, schluessel) => JSON.parse(db.prepare('SELECT wert FROM einstellungen WHERE schluessel = ?').get(schluessel)?.wert ?? 'null');
const setzeEinstellung = (db, schluessel, wert) => db.prepare('INSERT INTO einstellungen (schluessel, wert) VALUES (?, ?) ON CONFLICT(schluessel) DO UPDATE SET wert = excluded.wert').run(schluessel, JSON.stringify(wert));
/** Ein ausverkaufter Abend, den der Ticketdienst kennt. */
const ABEND = 'test-abend-1';
const legeAbendAn = db => {
  setzeEinstellung(db, 'eigeneKennungen', [ABEND]);
  setzeEinstellung(db, 'termine', { [ABEND]: { geholtAm: '2027-01-11T08:00:00.000Z',
    termin: { id: ABEND, date: '2027-01-20', zeit: '20:00', title: 'Testabend', ticketUrl: 'https://karten.example.org/test-abend-1', haus: 'wirtschaft', buchbar: false } } });
};
const warteAuf = (haus, vorname) => haus.eventWartelisteEintragen(
  { name: `${vorname} Beispiel`, email: `${vorname.toLowerCase()}@example.org`, personen: 2, wege: [ABEND] }, 'wirt', '');
{
  // Die Warteliste eines Abends: "alle verstaendigen".
  const { haus, db, fertig } = baueHaus(MIT_VERSAND);
  legeAbendAn(db);
  for (const wer of ['Moni', 'Max', 'Mia']) await warteAuf(haus, wer);
  await fertig();
  const eintrag = wer => lieseEinstellung(db, 'eventWarteliste').find(e => e.email === `${wer}@example.org`);
  check('Warteliste Abend: Vorbereitung - drei warten', lieseEinstellung(db, 'eventWarteliste').length === 3);
  const [moni, max, mia] = ['moni', 'max', 'mia'].map(eintrag);
  const { ergebnis, ziele, briefe } = await waehrendDesVersands({
    geschieht: async () => {
      // Moni, die gerade ihre Mail bekommt, und Mia, die noch drankaeme, tragen
      // sich aus. Mona traegt sich ein.
      await haus.eventWartelisteAntwort(moni.token, 'austragen');
      await haus.eventWartelisteAntwort(mia.token, 'austragen');
      await warteAuf(haus, 'Mona');
    },
    versand: () => haus.eventWartelisteAktion({ art: 'mail_alle', weg: ABEND }, 'https://dienst.example.org')
  });
  await fertig();
  const liste = lieseEinstellung(db, 'eventWarteliste');
  check('Warteliste Abend: wer sich waehrend des Versands austraegt, bleibt weg - wer sich eintraegt, bleibt drauf',
    liste.map(e => e.email).join() === 'max@example.org,mona@example.org', liste.map(e => e.email).join());
  check('Warteliste Abend: der Versand ist vermerkt, wo er stattfand',
    liste[0]?.status === 'informiert' && liste[0].mails.length === 1 && liste[0].mails[0].ok === true && liste[1]?.status === 'wartet' && liste[1].mails.length === 0, JSON.stringify(liste.map(e => [e.status, e.mails])));
  check('Warteliste Abend: wer nicht mehr wartet, bekommt keine Mail mehr', ziele.length === 2 && ergebnis.versucht === 2 && ergebnis.gesendet === 2, `${ziele.length} ${JSON.stringify(ergebnis)}`);
  check('Warteliste Abend: jede Mail traegt den eigenen Link zum Austragen',
    [moni, max].every((wer, n) => briefe[n]?.includes(`https://dienst.example.org/warteliste/antwort?t=${wer.token}&a=austragen`)));
}
{
  // Die Warteliste zu Mittag: eine Mail an Nils.
  const { haus, db, fertig } = baueHaus(MIT_VERSAND);
  const eintragen = vorname => haus.wartelisteEintragen({ name: `${vorname} Beispiel`, email: `${vorname.toLowerCase()}@example.org`, datum: MITTWOCH, personen: 2 });
  setzeEinstellung(db, 'warteliste', []);
  await waehrendDesVersands({ geschieht: async () => {}, versand: async () => { await eintragen('Nils'); await eintragen('Nora'); await fertig(); } });
  check('Warteliste Mittag: Vorbereitung - zwei warten', lieseEinstellung(db, 'warteliste').length === 2);
  await waehrendDesVersands({
    geschieht: async () => {
      await haus.mittagWartelisteAktion({ art: 'entfernen', datum: MITTWOCH, email: 'nora@example.org' });
      const vorhanden = lieseEinstellung(db, 'warteliste');
      setzeEinstellung(db, 'warteliste', [...vorhanden, { ...vorhanden[0], name: 'Nele Beispiel', email: 'nele@example.org' }]);
    },
    versand: () => haus.mittagWartelisteAktion({ art: 'mail', datum: MITTWOCH, email: 'nils@example.org' })
  });
  await fertig();
  const liste = lieseEinstellung(db, 'warteliste');
  check('Warteliste Mittag: was waehrend der Mail geschieht, bleibt - und die Mail ist vermerkt',
    liste.map(e => e.email).sort().join() === 'nele@example.org,nils@example.org' && JSON.stringify(liste.find(e => e.email === 'nils@example.org')) !== JSON.stringify(liste.find(e => e.email === 'nele@example.org')),
    JSON.stringify(liste).slice(0, 300));
}
{
  // Die Geraete des Hauses: eines ist erloschen, eines meldet sich waehrenddessen ab, eines kommt dazu.
  const { haus, db, fertig } = baueHaus(MIT_VERSAND);
  for (const name of ['erloschen', 'geht', 'bleibt']) await haus.pushHausAnmelden({ endpunkt: `https://geraete.example.org/${name}`, geraet: name });
  await waehrendDesVersands({
    erloschen: 'erloschen',
    bei: 'geraete.example.org',
    geschieht: async () => {
      await haus.pushHausAbmelden({ endpunkt: 'https://geraete.example.org/geht' });
      await haus.pushHausAnmelden({ endpunkt: 'https://geraete.example.org/kommt', geraet: 'kommt' });
    },
    versand: async () => { await haus.anfrageAnnehmen({ art: 'feste', name: 'Olga Beispiel', email: 'olga@example.org', betreff: 'Fest', zeilen: ['Zwanzig Gaeste'], einwilligung: true }); await fertig(); }
  });
  check('Geraete des Hauses: das erloschene faellt heraus, das abgemeldete bleibt weg, das neue bleibt',
    lieseEinstellung(db, 'pushHaus').map(a => a.geraet).sort().join() === 'bleibt,kommt', JSON.stringify(lieseEinstellung(db, 'pushHaus').map(a => a.geraet)));
}
{
  // Und dass es ueberhaupt klopft: Reservierung, Bestellung und Anfrage
  // melden sich beim Geraet des Hauses.
  const { haus, db, fertig } = baueHaus({ ...MIT_VERSAND, BREVO_ABSENDER: '' });
  await haus.setzeTakeawayKarte('Testgericht mit Reis 12,50');
  await haus.pushHausAnmelden({ endpunkt: 'https://geraete.example.org/tresen', geraet: 'tresen' });
  for (const [was, neuigkeit, name] of [
    ['eine Reservierung', () => haus.buche({ name: 'Paul Beispiel', date: DIENSTAG, time: '12:00', guests: 2, kontakt: { email: 'paul@example.org' } }, HEUTE, ''), 'Paul'],
    ['eine Bestellung', () => haus.bestelleTakeaway({ name: 'Petra Beispiel', telefon: '0660 4444450', datum: DIENSTAG, abholung: '12:30', posten: [{ id: 'g1', menge: 1 }] }, HEUTE, '20:00'), 'Petra'],
    ['eine Anfrage', () => haus.anfrageAnnehmen({ art: 'feste', name: 'Quirin Beispiel', email: 'quirin@example.org', betreff: 'Fest', zeilen: ['Zwanzig Gaeste'], einwilligung: true }), 'Quirin']
  ]) {
    const { ergebnis, ziele } = await waehrendDesVersands({ geschieht: async () => {}, versand: async () => { const antwort = await neuigkeit(); await fertig(); return antwort; } });
    check(`Geraete des Hauses: ${was} klopft einmal an, mit dem Namen in der letzten Meldung`,
      ergebnis.ok === true && ziele.filter(ziel => ziel.endsWith('/tresen')).length === 1 && JSON.stringify(lieseEinstellung(db, 'pushHausLetzte')).includes(name), `${JSON.stringify(ergebnis).slice(0, 120)} ${ziele.join()}`);
  }
}
for (const [was, geschieht, erwartet] of [
  ['abgeholt', (haus, id) => haus.takeawayAktion({ art: 'abgeholt', id }), 'abgeholt/ohne'],
  ['entfernt', (haus, id) => haus.takeawayAktion({ art: 'entfernen', id }), 'keine'],
  ['mit einem neuen Geraet angemeldet', (haus, id, token) => haus.pushAnmelden(token, { endpunkt: 'https://geraete.example.org/neu' }), 'fertig/neu']
]) {
  // Das Geraet des Gastes: seine Anmeldung ist erloschen, waehrend des Anklopfens geschieht etwas.
  const { haus, db, fertig } = baueHaus({ ...MIT_VERSAND, BREVO_ABSENDER: '' });
  await haus.setzeTakeawayKarte('Testgericht mit Reis 12,50');
  await haus.bestelleTakeaway({ name: 'Pia Beispiel', telefon: '0660 4444446', datum: DIENSTAG, abholung: '12:30', posten: [{ id: 'g1', menge: 1 }] }, HEUTE, '20:00');
  await fertig();
  const { id, token } = bestellungen(db)[0];
  await haus.pushAnmelden(token, { endpunkt: 'https://geraete.example.org/erloschen' });
  await waehrendDesVersands({ erloschen: 'erloschen', geschieht: () => geschieht(haus, id, token), versand: () => haus.takeawayAktion({ art: 'fertig', id, zeit: '12:20', rolle: 'kueche' }) });
  await fertig();
  const danach = bestellungen(db)[0];
  const ist = danach ? `${danach.status}/${danach.push?.endpunkt.split('/').pop() || 'ohne'}` : 'keine';
  check(`Geraet des Gastes: waehrend des Anklopfens ${was} - dabei bleibt es`, ist === erwartet, ist);
}
{
  // Das Programm: waehrend beim Ticketdienst nachgelesen wird, gibt das Haus
  // einen Abend her und nimmt einen anderen auf.
  const eventseite = adresse => {
    const kennung = adresse.match(/\/events\/(test-abend-\d)$/)?.[1];
    return kennung ? `window.event = ${JSON.stringify({ id: 1, name: `Gelesen ${kennung}`, startAt: '2027-01-20T20:00:00+01:00', canTicketsBePurchased: true })};` : '{}';
  };
  const titel = db => Object.entries(lieseEinstellung(db, 'termine')).filter(([, e]) => e.termin).map(([k, e]) => `${k}:${e.termin.title}`).sort().join();
  const zweiAbende = db => {
    legeAbendAn(db);
    const stand = lieseEinstellung(db, 'termine');
    setzeEinstellung(db, 'eigeneKennungen', [ABEND, 'test-abend-2']);
    setzeEinstellung(db, 'termine', { ...stand, 'test-abend-2': { ...stand[ABEND], termin: { ...stand[ABEND].termin, id: 'test-abend-2' } } });
  };
  {
    // Im Hintergrund, weil jemand die Eventseite oeffnet: gelesen werden sechs
    // andere Abende.
    const { haus, db, fertig } = baueHaus();
    zweiAbende(db);
    const { ziele } = await waehrendDesVersands({
      seite: eventseite,
      geschieht: async () => {
        check('Programm: hergeben und aufnehmen gelingt', (await haus.kennungEntfernen('test-abend-2')).ok && (await haus.kennungAufnehmen({ link: 'https://www.ticketist.io/events/test-abend-3' })).ok);
      },
      versand: async () => { await haus.termine(); await fertig(); }
    });
    check('Programm: was waehrend des Nachlesens hergegeben und aufgenommen wurde, bleibt so',
      ziele.length > 6 && titel(db) === `${ABEND}:Testabend,test-abend-3:Gelesen test-abend-3`, `${ziele.length} ${titel(db)}`);
  }
  {
    // Zweimal am Tag und auf Knopfdruck: gelesen werden die ausverkauften
    // Abende und der, auf den jemand wartet.
    const { haus, db, fertig } = baueHaus();
    zweiAbende(db);
    await warteAuf(haus, 'Theo');
    await fertig();
    const auffrischen = geschieht => waehrendDesVersands({ seite: eventseite, bei: `/events/${ABEND}`, geschieht, versand: async () => { await haus.wartelisteAuffrischen(); await fertig(); } });
    await auffrischen(async () => {});
    check('Programm: ein nachgelesener Abend steht mit dem neuen Stand da', titel(db) === `${ABEND}:Gelesen ${ABEND},test-abend-2:Gelesen test-abend-2`, titel(db));
    await auffrischen(() => haus.kennungEntfernen(ABEND));
    check('Programm: ein Abend, der waehrend des Nachlesens hergegeben wird, kommt nicht zurueck', titel(db) === 'test-abend-2:Gelesen test-abend-2', titel(db));
    await auffrischen(async () => {});
    check('Programm: auch beim naechsten Durchgang nicht, obwohl noch jemand auf ihn wartet',
      titel(db) === 'test-abend-2:Gelesen test-abend-2' && lieseEinstellung(db, 'eventWarteliste').length === 1, titel(db));
  }
}
for (const [was, geschieht, erwartet] of [
  ['sagt der Gast ab', (haus, party) => haus.gastAbsage(party.token), 'storniert'],
  ['nimmt das Haus die Reservierung heraus', (haus, party) => haus.aktion({ art: 'entfernen', id: party.id }), 'keine']
]) {
  // Die Erinnerung per SMS, am Tag des Besuchs.
  const { haus, db, fertig } = baueHaus({ ...MIT_VERSAND, BREVO_ABSENDER: '' });
  await haus.setzeSms(true);
  await waehrendDesVersands({ geschieht: async () => {}, versand: async () => {
    await haus.buche({ name: 'Rolf Beispiel', date: DIENSTAG, time: '12:00', guests: 2, kontakt: { telefon: '0660 4444447' } }, HEUTE, '');
    await fertig();
  } });
  const party = reservierungen(db)[0];
  const { ergebnis, ziele } = await waehrendDesVersands({ geschieht: () => geschieht(haus, party), versand: () => haus.erinnere(DIENSTAG, '11:05') });
  await fertig();
  const danach = reservierungen(db)[0];
  check(`Erinnerung: waehrend der SMS ${was} - dabei bleibt es`,
    ergebnis.faellig === 1 && ziele.length === 1 && (danach?.status || 'keine') === erwartet && (!danach || Boolean(danach.erinnertUm)), `${ziele.length} ${JSON.stringify(danach || null).slice(0, 200)}`);
}

// ---- 3m. Die Kueche und der Bildschirm am Eingang bekommen nur, was sie zeigen -----------
{
  const SCHLUESSEL = 'nur-fuer-diese-pruefung';
  const { haus, env, ctx, geraet, fertig } = baueHaus({ HAUS_TOKEN: SCHLUESSEL });
  const [wirt, schirm, kueche] = ['haus', 'schirm', 'kueche'].map(geraet);
  await haus.setzeTakeawayKarte('Testgericht mit Reis 12,50');
  await haus.buche({ name: 'Sara Beispiel', date: HEUTE, time: '12:00', guests: 2, wunsch: 'Kinderstuhl bitte', kontakt: { email: 'sara@example.org', telefon: '0660 4444448' } }, HEUTE, '');
  await haus.bestelleTakeaway({ name: 'Tim Beispiel', telefon: '0660 4444449', email: 'tim@example.org', datum: DIENSTAG, abholung: '12:30', posten: [{ id: 'g1', menge: 1 }] }, HEUTE, '20:00');
  await haus.anfrageAnnehmen({ art: 'feste', name: 'Ulla Beispiel', email: 'ulla@example.org', betreff: 'Fest', zeilen: ['Zwanzig Gaeste'], einwilligung: true });
  await fertig();
  const bestellung = (await haus.stand()).takeaway[0];
  // Was in den beiden schmalen Staenden nie stehen darf.
  const GEHEIM = ['sara@example.org', '4444448', 'tim@example.org', '4444449', 'Kinderstuhl', 'ulla@example.org', 'Ulla'];
  const letzter = einGeraet => JSON.parse(einGeraet.gesendet.at(-1)).stand;
  check('Rollen: Vorbereitung - die Wirt-Ansicht bekommt alles davon',
    wirt.gesendet.length === kueche.gesendet.length && schirm.gesendet.length === kueche.gesendet.length && kueche.gesendet.length >= 3
    && GEHEIM.every(spur => wirt.gesendet.at(-1).includes(spur)), GEHEIM.filter(spur => !wirt.gesendet.at(-1).includes(spur)).join());
  check('Kueche: jede Aenderung bringt ihr ihren Stand - die Bestellung mit Gericht und Namen',
    letzter(kueche).rolle === 'kueche' && letzter(kueche).takeaway.length === 1 && letzter(kueche).takeaway[0].name === 'Tim Beispiel'
    && letzter(kueche).takeaway[0].posten[0].name === 'Testgericht mit Reis', kueche.gesendet.at(-1).slice(0, 200));
  check('Kueche: keine Reservierung, keine Anfrage, keine Nummer, keine Adresse - in keiner einzigen Meldung',
    !kueche.gesendet.some(text => [...GEHEIM, 'Sara'].some(spur => text.includes(spur))) && !('parties' in letzter(kueche)) && !('anfragen' in letzter(kueche)));
  check('Kueche: auch der Schluessel zur Seite des Gastes bleibt draussen', !kueche.gesendet.some(text => text.includes('"token"')));
  check('Bildschirm: der Name schon, der Wunsch des Gastes und seine Erreichbarkeit nicht',
    letzter(schirm).parties[0].name === 'Sara Beispiel' && !('notiz' in letzter(schirm).parties[0]) && !schirm.gesendet.some(text => GEHEIM.some(spur => text.includes(spur))));
  // Auf Nachfrage dasselbe: am offenen Draht und ueber die Adresse.
  for (const [einGeraet, wer] of [[kueche, 'Kueche'], [schirm, 'Bildschirm']]) {
    const bisher = einGeraet.gesendet.length;
    haus.webSocketMessage(einGeraet);
    check(`${wer}: auf Nachfrage kommt derselbe schmale Stand`,
      einGeraet.gesendet.length === bisher + 1 && !GEHEIM.some(spur => einGeraet.gesendet.at(-1).includes(spur)), einGeraet.gesendet.at(-1).slice(0, 120));
  }
  const ruf = async rolle => (await vonAussen(env, `/api/stand${rolle}`, { schluessel: SCHLUESSEL }));
  const schmal = await ruf('?rolle=kueche');
  check('Kueche: ueber die Adresse bekommt sie auch nur ihren Stand',
    schmal.status === 200 && schmal.daten.stand.rolle === 'kueche' && ![...GEHEIM, 'Sara', '"token"'].some(spur => schmal.text.includes(spur)), schmal.text.slice(0, 160));
  for (const rolle of ['', '?rolle=', '?rolle=irgendwas', '?rolle=haus']) {
    check(`Stand${rolle || ' ohne Rolle'}: der ganze, wie ihn die Wirt-Ansicht braucht`, standAus(await ruf(rolle))?.parties.length === 1);
  }
  check('Kueche: ohne Schluessel bekommt auch sie nichts', (await vonAussen(env, '/api/stand?rolle=kueche')).status === 401);
  check('Kueche: was sie nicht sieht, ist trotzdem da', bestellung.telefon.includes('4444449') && ctx.getWebSockets().length === 3);
}

// ---- 3n. Von der Warteliste austragen: erst fragen, dann loeschen ------------------------
{
  const { haus, db, env, fertig } = baueHaus();
  legeAbendAn(db);
  for (const wer of ['Vera', 'Willi']) await warteAuf(haus, wer);
  await fertig();
  const stehen = () => lieseEinstellung(db, 'eventWarteliste').map(e => `${e.email.split('@')[0]}:${e.status}`).join();
  const [vera, willi] = lieseEinstellung(db, 'eventWarteliste');
  // Der Link aus der Mail - und dasselbe Formular, das die Seite dann zeigt.
  const oeffne = (token, art) => vonAussen(env, `/warteliste/antwort?t=${token}&a=${art}`);
  const druecke = async (token, art) => {
    const antwort = await dienst.fetch(new Request(`https://dienst.example.org/warteliste/antwort?a=${art}`, { method: 'POST', body: new URLSearchParams({ t: token }) }), env);
    return { status: antwort.status, text: await antwort.text() };
  };
  const frage = await oeffne(vera.token, 'austragen');
  check('Austragen: der Aufruf allein loescht nichts - er zeigt einen Knopf',
    frage.status === 200 && frage.text.includes('<form method="post" action="/warteliste/antwort?a=austragen">') && frage.text.includes(`value="${vera.token}"`) && stehen() === 'vera:wartet,willi:wartet', stehen());
  const weg = await druecke(vera.token, 'austragen');
  check('Austragen: erst der Knopf loescht den Eintrag', weg.status === 200 && weg.text.includes('Ausgetragen') && stehen() === 'willi:wartet', stehen());
  check('Austragen: ein zweites Mal gibt es nichts mehr auszutragen', (await druecke(vera.token, 'austragen')).status === 404 && (await druecke('', 'austragen')).status === 404 && stehen() === 'willi:wartet');
  check('Die beiden anderen Antworten bleiben ein Klick: sie loeschen nichts',
    (await oeffne(willi.token, 'gebucht')).status === 200 && stehen() === 'willi:gebucht' && (await oeffne(willi.token, 'kein_bedarf')).status === 200 && stehen() === 'willi:kein_bedarf', stehen());
}

mock.timers.reset();
check('Kein einziger Aufruf ins Netz', netzAufrufe === 0, String(netzAufrufe));

if (fehler) {
  console.error(`Generalprobe-Prüfung FEHLGESCHLAGEN: ${fehler} Punkt(e).`);
  process.exit(1);
}
console.log('Generalprobe-Prüfung OK: Schranke, Antworten der Probe, doppelte Buchung, Wiederbuchung nach Absage, doppelte Bestellung (auch nach „dauert länger“), vollständige Sicherung, Gastprofil ohne Auskunft und ohne Anlegen, kein Profil im offenen Betrieb, Sicherung nur mit Schlüssel, unlesbare, unbrauchbare und veränderte Datei (Prüfsumme), Meldung an die Geräte erst nach dem Festschreiben, kein Gastprofil in der Reservierung, Buchung und Bestellung ohne Warten, gleichzeitige Buchungen, der Aufräum-Wecker, jede Löschfrist an ihrer Grenze, Widersprüche über das Einspielen hinweg, Änderungen während einer Mail, SMS, Meldung oder des Nachlesens beim Ticketdienst, Küche und Bildschirm nur mit ihrem Stand, Austragen erst nach Rückfrage und die ganze Probe ohne Netz geprüft.');
