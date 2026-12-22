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
//
// Alle Namen, Adressen und Nummern hier sind erfunden.

import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { istTestdienst } from './generalprobe-schranke.mjs';
import { gleicherKontakt } from '../server/src/kontakt.mjs';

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
const ersteFrage = skript.indexOf("const gesund = await ruf('/api/gesundheit');");
const schranke2 = skript.indexOf('versand.daten.erlaubt !== false');
const ersterEingriff = skript.indexOf('const vorher = await raeumeAuf();');
check('Skript: die Schranke steht vor jeder Stelle, die ins Netz geht', schranke1 > 0 && ersteNetzstelle > schranke1);
check('Skript: abbruch beendet den Lauf', /const abbruch = text => \{ console\.error\(.*\); process\.exit\(2\); \};/.test(skript));
check('Skript: es gibt genau eine Stelle, die ins Netz geht', (skript.match(/\bfetch\(/g) || []).length === 1
  && /await fetch\(`\$\{DIENST\}\$\{pfad\}`/.test(skript));
check('Skript: zwischen Schranke und erster Frage stehen nur Werkzeuge, kein Aufruf',
  ersteFrage > schranke1 && !/^(?:const|let|await|if|for)\b(?:(?!=>).)*\bawait (?:ruf|stand|raeumeAuf|reservierung|absageSchluessel)\(/m.test(skript.slice(schranke1, ersteFrage)));
check('Skript: vor dem ersten Eingriff fragt es, ob der Dienst Mails verschicken darf',
  schranke2 > ersteFrage && ersterEingriff > schranke2 && !/methode:/.test(skript.slice(ersteFrage, schranke2)));
check('Skript: sagt der Dienst nicht ausdruecklich nein, bricht es ab',
  /if \(versand\.daten\?\.ok !== true \|\| versand\.daten\.erlaubt !== false\) \{\n\s*abbruch\(/.test(skript));
check('Skript: die Sicherung wird nie auf die Platte geschrieben', !/writeFile|createWriteStream|appendFile/.test(skript));
check('Skript: der Schluessel wird nie ausgegeben', !/console\.(log|error)\([^)]*schluessel\b/.test(skript));
check('Skript: Zurueckspielen nur auf ausdruecklichen Wunsch',
  /const MIT_WIEDERHERSTELLUNG = process\.argv\.includes\('--mit-wiederherstellung'\);/.test(skript)
  && (skript.match(/\/api\/sicherung\?ersetzen=1/g) || []).length === 2
  && skript.indexOf('if (MIT_WIEDERHERSTELLUNG) {') > 0);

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
const { Haus } = await import('../server/src/index.js');

// Kein Netz: jeder Versuch faellt auf.
let netzAufrufe = 0;
globalThis.fetch = async () => { netzAufrufe += 1; throw new Error('kein Netz in dieser Pruefung'); };

function baueHaus() {
  const db = new DatabaseSync(':memory:');
  const sql = {
    exec(abfrage, ...werte) {
      const anweisung = db.prepare(abfrage);
      const lesend = /^\s*(SELECT|PRAGMA|WITH)\b/i.test(abfrage) || /\bRETURNING\b/i.test(abfrage);
      const zeilen = lesend ? anweisung.all(...werte) : (anweisung.run(...werte), []);
      return { toArray: () => zeilen, one: () => zeilen[0], [Symbol.iterator]: () => zeilen[Symbol.iterator]() };
    }
  };
  const offen = [];
  const ctx = {
    storage: {
      sql,
      setAlarm: async () => {}, getAlarm: async () => null, deleteAlarm: async () => {},
      // Wie im Dienst: alles oder nichts.
      transactionSync(arbeit) {
        db.exec('BEGIN');
        try { const wert = arbeit(); db.exec('COMMIT'); return wert; } catch (fehlerInnen) { db.exec('ROLLBACK'); throw fehlerInnen; }
      }
    },
    blockConcurrencyWhile: fn => fn(),
    waitUntil: versprechen => { offen.push(Promise.resolve(versprechen).catch(() => {})); },
    getWebSockets: () => [],
    acceptWebSocket: () => {}
  };
  // Wie die Testumgebung: der Dienst verschickt nichts.
  const env = { HAUS_TOKEN: 'test', OFFEN: 'nein', MAILVERSAND_EINRICHTEN: 'nein', GAESTE_SEITE: 'https://seite.example.org' };
  return { haus: new Haus(ctx, env), db, fertig: async () => { while (offen.length) await Promise.all(offen.splice(0)); } };
}
const reservierungen = db => db.prepare('SELECT daten FROM reservierungen').all().map(zeile => JSON.parse(zeile.daten));
const bestellungen = db => db.prepare('SELECT daten FROM takeaway').all().map(zeile => JSON.parse(zeile.daten));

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
  await haus.buche({ name: 'Dora Beispiel', date: DIENSTAG, time: '12:00', guests: 2, kontakt: { email: 'dora@example.org' },
    profil: { merken: true } }, HEUTE, '');
  await fertig();
  const dora = reservierungen(db)[0];
  // Dora will keine Terminhinweise mehr - ueber den Link in ihrer Mail.
  const stopp = await haus.keineTermine(dora.token);
  check('Widerspruch gegen Terminhinweise: eingetragen', stopp.ok === true);
  const profile = db.prepare('SELECT * FROM gastprofile').all();
  const stopps = db.prepare('SELECT * FROM terminstopp').all();
  check('Vorbereitung: ein Gastprofil und ein Widerspruch liegen im Dienst', profile.length === 1 && stopps.length === 1);

  const datei = await haus.sicherung();
  check('Sicherung: Version 2', datei.version === 2);
  check('Sicherung: traegt den Widerspruch gegen Terminhinweise',
    JSON.stringify(datei.tabellen.terminstopp) === JSON.stringify(stopps.map(z => ({ fingerabdruck: z.fingerabdruck, seit: z.seit }))));
  check('Sicherung: traegt das Gastprofil',
    JSON.stringify(datei.tabellen.gastprofile) === JSON.stringify(profile.map(z => ({ schluessel: z.schluessel, daten: z.daten }))));
  check('Sicherung: traegt keine Geheimnisse', !('geheimnisse' in datei.tabellen));

  // Der Umzug: dieselbe Datei in einen leeren Dienst.
  const neu = baueHaus();
  const eingespielt = await neu.haus.wiederherstellen(JSON.parse(JSON.stringify(datei)), { ersetzen: true });
  check('Umzug: eingespielt', eingespielt.ok === true && eingespielt.eingespielt.terminstopp === 1 && eingespielt.eingespielt.gastprofile === 1
    && eingespielt.eingespielt.reservierungen === 1);
  check('Umzug: der Widerspruch gilt im neuen Dienst weiter',
    JSON.stringify(neu.db.prepare('SELECT * FROM terminstopp').all()) === JSON.stringify(stopps));
  check('Umzug: das Gastprofil ist im neuen Dienst',
    JSON.stringify(neu.db.prepare('SELECT * FROM gastprofile').all()) === JSON.stringify(profile));
  // Bis auf den Aenderungszaehler: das Einspielen selbst ist eine Aenderung.
  const ohneZaehler = tabellen => JSON.stringify({ ...tabellen, einstellungen: tabellen.einstellungen.filter(z => z.schluessel !== 'version') });
  const nachUmzug = await neu.haus.sicherung();
  check('Umzug: der neue Dienst sichert Zeile fuer Zeile dasselbe',
    ohneZaehler(nachUmzug.tabellen) === ohneZaehler(datei.tabellen) && Object.keys(nachUmzug.tabellen).length === 9);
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
  try { await haus.wiederherstellen(doppelteZeile, { ersetzen: true }); } catch { geworfen = true; }
  check('Scheitert das Einspielen mittendrin, bleibt der Bestand unveraendert',
    geworfen && reservierungen(db).length === 1 && db.prepare('SELECT COUNT(*) AS n FROM terminstopp').get().n === 1
    && db.prepare('SELECT COUNT(*) AS n FROM gastprofile').get().n === 1);

  // Eine Datei der Version 1 (sieben Tabellen) ersetzt nur, was sie traegt.
  const alt = { version: 1, erstellt: '2026-09-30T10:00:00.000Z', tabellen: {} };
  for (const name of ['reservierungen', 'einstellungen', 'newsletter', 'takeaway', 'zahlen', 'sperrliste', 'mittagskarte']) alt.tabellen[name] = [];
  alt.tabellen.reservierungen.push({ id: 'alt-1', tag: DIENSTAG, daten: JSON.stringify({ id: 'alt-1', date: DIENSTAG, time: '12:00', guests: 2, name: 'Emil Beispiel', status: 'offen' }) });
  const alteDatei = await haus.wiederherstellen(alt, { ersetzen: true });
  check('Version 1: laesst sich weiter einspielen', alteDatei.ok === true && alteDatei.eingespielt.reservierungen === 1
    && !('gastprofile' in alteDatei.eingespielt));
  check('Version 1: ersetzt die Reservierungen', reservierungen(db).length === 1 && reservierungen(db)[0].id === 'alt-1');
  check('Version 1: ruehrt Widersprueche und Gastprofile nicht an',
    db.prepare('SELECT COUNT(*) AS n FROM terminstopp').get().n === 1 && db.prepare('SELECT COUNT(*) AS n FROM gastprofile').get().n === 1);
}

check('Kein einziger Aufruf ins Netz', netzAufrufe === 0, String(netzAufrufe));

if (fehler) {
  console.error(`Generalprobe-Prüfung FEHLGESCHLAGEN: ${fehler} Punkt(e).`);
  process.exit(1);
}
console.log('Generalprobe-Prüfung OK: Schranke, doppelte Buchung, Wiederbuchung nach Absage, doppelte Bestellung und vollständige Sicherung geprüft.');
