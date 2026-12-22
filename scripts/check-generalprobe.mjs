// Pruefung zur Generalprobe (22.12.2026).
//
// Zwei Dinge, beide ohne Netz:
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
//        - nach dem Einspielen laeuft das Aufraeumen wieder an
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
//
// Alle Namen, Adressen und Nummern hier sind erfunden.

import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { istBestand, istTestdienst, istWeiterleitung, standAus, verschicktNie } from './generalprobe-schranke.mjs';
import { schluesselFuer, zaehleBesuch } from '../server/src/gast.mjs';
import { gleicherKontakt } from '../server/src/kontakt.mjs';
import { EINSTELLUNG_LISTEN, EINSTELLUNG_OBJEKTE, pruefsummeVon } from '../server/src/sicherung.mjs';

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
// Vier Aufrufe koennten etwas ersetzen. Einer steht vor dem Wunsch: der mit
// der Datei, die keine ist (Version 99) - den lehnt der Dienst an der Form
// ab. Die drei anderen (falsche Pruefsumme, keine Pruefsumme, das echte
// Zurueckspielen) stehen im Block, der nur mit --mit-wiederherstellung laeuft.
const ERSETZEN = /\/api\/sicherung\?ersetzen=1/g;
const wunschAb = skript.indexOf('if (MIT_WIEDERHERSTELLUNG) {');
const wunschBis = skript.indexOf("} else {\n    console.log('  – Zurückspielen nicht geprobt");
check('Skript: Zurueckspielen nur auf ausdruecklichen Wunsch',
  /const MIT_WIEDERHERSTELLUNG = process\.argv\.includes\('--mit-wiederherstellung'\);/.test(skript)
  && wunschAb > 0 && wunschBis > wunschAb
  && (skript.match(ERSETZEN) || []).length === 4
  && (skript.slice(wunschAb, wunschBis).match(ERSETZEN) || []).length === 3
  && (skript.slice(0, wunschAb).match(ERSETZEN) || []).length === 1
  && skript.slice(0, wunschAb).includes("ruf('/api/sicherung?ersetzen=1', { methode: 'POST', mitSchluessel: true, koerper: { version: 99, tabellen: {} } })"),
  `${(skript.match(ERSETZEN) || []).length}/${wunschAb}/${wunschBis}`);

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

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'cloudflare:workers') {
      return { url: 'data:text/javascript,export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }', shortCircuit: true };
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url.startsWith('file:') && url.endsWith('.json')) {
      return { format: 'module', source: `export default ${readFileSync(fileURLToPath(url), 'utf8')};`, shortCircuit: true };
    }
    if (url.startsWith('file:') && url.endsWith('.js')) {
      return { format: 'module', source: readFileSync(fileURLToPath(url), 'utf8'), shortCircuit: true };
    }
    return next(url, context);
  }
});
const { Haus, default: dienst } = await import('../server/src/index.js');

// Kein Netz: jeder Versuch faellt auf.
let netzAufrufe = 0;
globalThis.fetch = async () => { netzAufrufe += 1; throw new Error('kein Netz in dieser Pruefung'); };

function baueHaus(umgebung = {}) {
  const db = new DatabaseSync(':memory:');
  const alarme = [];
  const sql = {
    exec(abfrage, ...werte) {
      const anweisung = db.prepare(abfrage);
      const lesend = /^\s*(SELECT|PRAGMA|WITH)\b/i.test(abfrage) || /\bRETURNING\b/i.test(abfrage);
      const zeilen = lesend ? anweisung.all(...werte) : (anweisung.run(...werte), []);
      return { toArray: () => zeilen, one: () => zeilen[0], [Symbol.iterator]: () => zeilen[Symbol.iterator]() };
    }
  };
  const offen = [];
  // Offene Geraete (Wirt-Ansicht, Bildschirm): was der Dienst ihnen schickt,
  // merken sie sich. Eine Pruefung haengt sie mit geraet() an.
  const sockets = [];
  const ctx = {
    storage: {
      sql,
      setAlarm: async zeit => { alarme.push(zeit); }, getAlarm: async () => null, deleteAlarm: async () => {},
      // Wie im Dienst: alles oder nichts.
      transactionSync(arbeit) {
        db.exec('BEGIN');
        try { const wert = arbeit(); db.exec('COMMIT'); return wert; } catch (fehlerInnen) { db.exec('ROLLBACK'); throw fehlerInnen; }
      }
    },
    blockConcurrencyWhile: fn => fn(),
    waitUntil: versprechen => { offen.push(Promise.resolve(versprechen).catch(() => {})); },
    getWebSockets: () => sockets,
    getTags: socket => socket.tags,
    acceptWebSocket: () => {}
  };
  // Wie die Testumgebung: der Dienst verschickt nichts.
  const env = { HAUS_TOKEN: 'test', OFFEN: 'nein', MAILVERSAND_EINRICHTEN: 'nein', GAESTE_SEITE: 'https://seite.example.org', ...umgebung };
  const haus = new Haus(ctx, env);
  // Der Worker davor (die Adressen des Dienstes) erreicht das Haus ueber
  // env.HAUS. Hier ohne Umweg: dasselbe Haus, dieselbe Datenbank.
  env.HAUS = { jurisdiction() { throw new Error('gibt es oertlich nicht'); }, idFromName: wert => wert, get: () => haus };
  return { haus, db, env, alarme, sockets, fertig: async () => { while (offen.length) await Promise.all(offen.splice(0)); } };
}
/** Ein offenes Geraet im Haus oder der Bildschirm am Eingang. */
const geraet = (rolle = 'haus') => ({ tags: [rolle], gesendet: [], send(text) { this.gesendet.push(text); } });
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

// Feste Tage: Montag, 11.01.2027 ist "heute", gebucht wird fuer Dienstag.
const HEUTE = '2027-01-11';
const DIENSTAG = '2027-01-12';
const MITTWOCH = '2027-01-13';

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
    ['eine Zeile doppelt', kopie => { kopie.tabellen.reservierungen.push({ ...kopie.tabellen.reservierungen[0], id: 'zweite' }); }],
    ['zwei Zeilen vertauscht', kopie => { kopie.tabellen.einstellungen.reverse(); }],
    ['ein anderer Tag in der Spalte', kopie => { kopie.tabellen.reservierungen[0].tag = MITTWOCH; }],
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
  const { haus, db, alarme, sockets, fertig } = baueHaus();
  await haus.buche({ name: 'Gerda Beispiel', date: DIENSTAG, time: '12:00', guests: 2, kontakt: { email: 'gerda@example.org' } }, HEUTE, '');
  await legeProfilAn(db, { email: 'gerda@example.org' }, {}, reservierungen(db)[0].id);
  await haus.setzeTakeawayKarte('Testgericht mit Reis 12,50');
  await haus.bestelleTakeaway({ name: 'Gerda Beispiel', telefon: '0660 4444444', datum: DIENSTAG, abholung: '12:30', posten: [{ id: 'g1', menge: 1 }] }, HEUTE, '20:00');
  await fertig();
  const datei = await haus.sicherung();
  const bestand = () => JSON.stringify(['reservierungen', 'einstellungen', 'takeaway', 'gastprofile'].map(name => db.prepare(`SELECT * FROM ${name}`).all()));
  const vorher = bestand();
  const weckerVorher = alarme.length;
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
  sockets.push(wirtGeraet, schirmGeraet);
  const gehoert = () => wirtGeraet.gesendet.length + schirmGeraet.gesendet.length;
  const unbrauchbar = [
    ['menueplan', '{}', 'ein Menueplan ohne Inhalt'],
    ['zeitSperren', '[null]', 'eine gesperrte Zeit ohne Inhalt'],
    ['warteliste', '[null]', 'ein Eintrag der Warteliste ohne Inhalt'],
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
  check('Abgelehnte Dateien stellen keinen Wecker, melden keine Aenderung, und kein Geraet hoert etwas',
    alarme.length === weckerVorher && bestand() === vorher && gehoert() === 0, `${alarme.length - weckerVorher}/${gehoert()}`);

  // Dieselben Dateien OHNE ausdruecklichen Wunsch - und die Faelle der dritten
  // Gegenpruefung, die Formpruefung und Probelesen nicht sehen: sie scheitern
  // alle an derselben Stelle, der Pruefsumme. Das ist der Normalfall.
  const mitZeile = (tabelle, aenderung) => {
    const kopie = JSON.parse(JSON.stringify(datei));
    kopie.tabellen[tabelle][0].daten = JSON.stringify(aenderung(JSON.parse(kopie.tabellen[tabelle][0].daten)));
    return kopie;
  };
  const heuteImHaus = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Vienna' });
  const VERAENDERT = [
    ...unbrauchbar.map(([schluessel, wert, was]) => [was, mitEinstellung(schluessel, wert)]),
    ['eine Reservierung, die in der Zeile anders heisst als in der Spalte', mitZeile('reservierungen', party => ({ ...party, id: 'eine-andere' }))],
    ['eine Reservierung ohne Tag', mitZeile('reservierungen', ({ date, ...rest }) => rest)],
    ['eine Reservierung ohne Kennung', mitZeile('reservierungen', ({ id, ...rest }) => rest)],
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
    check(`Veraenderte Datei (${was}): die Pruefsumme stimmt nicht - abgelehnt, nichts ersetzt, kein Wecker, kein Geraet hoert etwas`,
      ergebnis.ok === false && ergebnis.grund === 'pruefsumme_falsch' && bestand() === vorher && alarme.length === weckerVorher && gehoert() === 0,
      JSON.stringify(ergebnis));
  }
  check('Nach allen abgelehnten Dateien arbeitet die Wirt-Ansicht weiter', await arbeitet());
  let gebucht;
  try {
    gebucht = await haus.buche({ name: 'Greta Beispiel', date: DIENSTAG, time: '12:30', guests: 2, kontakt: { email: 'greta@example.org' } }, HEUTE, '');
  } catch (fehlerInnen) { gebucht = { geworfen: fehlerInnen.message }; }
  await fertig();
  check('Nach den abgelehnten Dateien nimmt der Dienst weiter Buchungen an', gebucht.ok === true && gebucht.angenommen === true, JSON.stringify(gebucht).slice(0, 200));
  db.prepare('DELETE FROM reservierungen WHERE id = ?').run(gebucht.reservierung?.id ?? '');
  const gaestedaten = () => JSON.stringify(['reservierungen', 'takeaway', 'gastprofile'].map(name => db.prepare(`SELECT * FROM ${name}`).all()));
  const gaestedatenVorher = gaestedaten();
  // Die Buchung von eben haben die Geraete gehoert, und sie hat einen Wecker
  // gestellt. Gezaehlt wird ab hier.
  wirtGeraet.gesendet.length = 0;
  schirmGeraet.gesendet.length = 0;
  const weckerVorDemEinspielen = alarme.length;
  const unveraendert = await haus.wiederherstellen(datei, { ersetzen: true });
  check('Die unveraenderte Datei laesst sich weiter einspielen - mit demselben Bestand',
    unveraendert.ok === true && unveraendert.pruefsumme === 'stimmt' && gaestedaten() === gaestedatenVorher, JSON.stringify(unveraendert));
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
  check('Der Wecker ist danach gestellt', alarme.length === weckerVorDemEinspielen + 1, String(alarme.length - weckerVorDemEinspielen));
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

// ---- 3j. Das Aufraeumen laeuft weiter ------------------------------------------------
{
  // Nach einem Umzug: der neue Dienst hat noch nie eine Buchung gesehen.
  const alt = baueHaus();
  await alt.haus.buche({ name: 'Rosa Beispiel', date: DIENSTAG, time: '12:00', guests: 2, kontakt: { email: 'rosa@example.org' } }, HEUTE, '');
  await alt.fertig();
  const datei = await alt.haus.sicherung();
  const neu = baueHaus();
  check('Wecker: ein leerer Dienst hat keinen', neu.alarme.length === 0);
  await neu.haus.wiederherstellen(JSON.parse(JSON.stringify(datei)), { ersetzen: true });
  check('Wecker: nach dem Einspielen ist das Aufraeumen gestellt (in einem Tag)',
    neu.alarme.length === 1 && Math.abs(neu.alarme[0] - Date.now() - 24 * 60 * 60 * 1000) < 60 * 1000, String(neu.alarme));
  const abgelehnt = baueHaus();
  const absage = await abgelehnt.haus.wiederherstellen({ version: 99 }, { ersetzen: true });
  const ohneErsetzen = await abgelehnt.haus.wiederherstellen(JSON.parse(JSON.stringify(datei)), {});
  check('Wecker: eine abgelehnte Datei stellt keinen', absage.ok === false && ohneErsetzen.ok === false && abgelehnt.alarme.length === 0,
    String(abgelehnt.alarme.length));
}
{
  // Nur noch ein Gastprofil im Dienst: seine zwei Jahre muessen ablaufen koennen.
  const profil = alter => JSON.stringify({ besuche: 1, seit: alter, gesehen: alter, zuletzt: alter.slice(0, 10), unvertraeglichkeit: null });
  const frisch = baueHaus();
  frisch.db.prepare('INSERT INTO gastprofile (schluessel, daten) VALUES (?, ?)').run('a'.repeat(64), profil(new Date().toISOString()));
  await frisch.haus.alarm();
  check('Wecker: ein Gastprofil allein haelt das Aufraeumen am Laufen',
    frisch.alarme.length === 1 && frisch.db.prepare('SELECT COUNT(*) AS n FROM gastprofile').get().n === 1, String(frisch.alarme.length));
  const alt = baueHaus();
  const vorDreiJahren = new Date(Date.now() - 3 * 365 * 24 * 60 * 60 * 1000).toISOString();
  alt.db.prepare('INSERT INTO gastprofile (schluessel, daten) VALUES (?, ?)').run('b'.repeat(64), profil(vorDreiJahren));
  await alt.haus.alarm();
  check('Wecker: ein Profil ohne Besuch seit ueber zwei Jahren faellt weg - danach ist Ruhe',
    alt.alarme.length === 0 && alt.db.prepare('SELECT COUNT(*) AS n FROM gastprofile').get().n === 0, String(alt.alarme.length));
  const leer = baueHaus();
  await leer.haus.alarm();
  check('Wecker: ein leerer Dienst stellt keinen neuen', leer.alarme.length === 0);
}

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
    const { haus, db, env, sockets, fertig } = baueHaus({ HAUS_TOKEN: SCHLUESSEL, OFFEN: offen });
    const wirtGeraet = geraet('haus');
    const schirmGeraet = geraet('schirm');
    sockets.push(wirtGeraet, schirmGeraet);
    const imHaus = { id: 'haus-1', name: 'Hilde Beispiel', date: DIENSTAG, time: '12:00', guests: 2, kontakt: null, status: 'offen',
      tableIds: [], dishes: {}, arrived: null, left: null, source: 'haus', quelle: 'haus', eingegangen: '2027-01-11T09:00:00.000Z' };
    // 1. Die Seite im Haus schickt einen Eintrag samt Profil-Kopie zurueck.
    const gelegt = await vonAussen(env, '/api/reservierung/intern', { methode: 'POST', koerper: { reservierung: { ...imHaus, gast: KOPIE } }, schluessel: SCHLUESSEL });
    check(`Profil-Kopie (${betrieb}): der Eintrag aus dem Haus wird angenommen`, gelegt.status === 200 && gelegt.daten?.ok === true && reservierungen(db).length === 1, gelegt.text.slice(0, 120));
    check(`Profil-Kopie (${betrieb}): gespeichert wird sie nicht`,
      !('gast' in reservierungen(db)[0]) && !db.prepare('SELECT daten FROM reservierungen').all().some(zeile => zeile.daten.includes('Erdnuss')));
    check(`Profil-Kopie (${betrieb}): die Antwort traegt sie nicht`, !gelegt.text.includes('Erdnuss'));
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

check('Kein einziger Aufruf ins Netz', netzAufrufe === 0, String(netzAufrufe));

if (fehler) {
  console.error(`Generalprobe-Prüfung FEHLGESCHLAGEN: ${fehler} Punkt(e).`);
  process.exit(1);
}
console.log('Generalprobe-Prüfung OK: Schranke, Antworten der Probe, doppelte Buchung, Wiederbuchung nach Absage, doppelte Bestellung (auch nach „dauert länger“), vollständige Sicherung, Gastprofil ohne Auskunft und ohne Anlegen, kein Profil im offenen Betrieb, Sicherung nur mit Schlüssel, unlesbare, unbrauchbare und veränderte Datei (Prüfsumme), Meldung an die Geräte erst nach dem Festschreiben, kein Gastprofil in der Reservierung, Buchung und Bestellung ohne Warten, gleichzeitige Buchungen und Aufräum-Wecker geprüft.');
