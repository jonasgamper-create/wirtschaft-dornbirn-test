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
const ersteFrage = skript.indexOf("const gesund = await ruf('/api/gesundheit');");
const schranke2 = skript.indexOf('versand.daten.erlaubt !== false');
const ersterEingriff = skript.indexOf('const vorher = await raeumeAuf();');
check('Skript: die Schranke steht vor jeder Stelle, die ins Netz geht', schranke1 > 0 && ersteNetzstelle > schranke1);
check('Skript: das Ziel steht in haus.json und laesst sich beim Aufruf nicht umstellen',
  /^const DIENST = String\(haus\.probe \|\| ''\)\.replace\(/m.test(skript) && !/process\.env\.DIENST\b/.test(skript)
  && (skript.match(/\bDIENST = /g) || []).length === 1);
check('Skript: einer Weiterleitung folgt es nicht (der Schluessel ginge sonst mit)',
  /await fetch\(`\$\{DIENST\}\$\{pfad\}`, \{[^}]*\bredirect: 'manual'/.test(skript));
check('Skript: ohne lesbaren Stand kein "alles sauber"',
  /async function stand\(\) \{\n\s*const antwort = await ruf\('\/api\/stand', \{ mitSchluessel: true \}\);\n\s*if \(antwort\.status !== 200 \|\| !antwort\.daten\?\.stand\) \{\n\s*throw new Error\(/.test(skript)
  && !/\.daten\?\.stand \|\| \{\}/.test(skript));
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
    getWebSockets: () => [],
    acceptWebSocket: () => {}
  };
  // Wie die Testumgebung: der Dienst verschickt nichts.
  const env = { HAUS_TOKEN: 'test', OFFEN: 'nein', MAILVERSAND_EINRICHTEN: 'nein', GAESTE_SEITE: 'https://seite.example.org', ...umgebung };
  const haus = new Haus(ctx, env);
  // Der Worker davor (die Adressen des Dienstes) erreicht das Haus ueber
  // env.HAUS. Hier ohne Umweg: dasselbe Haus, dieselbe Datenbank.
  env.HAUS = { jurisdiction() { throw new Error('gibt es oertlich nicht'); }, idFromName: wert => wert, get: () => haus };
  return { haus, db, env, alarme, fertig: async () => { while (offen.length) await Promise.all(offen.splice(0)); } };
}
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

// ---- 3e. Das Gastprofil gibt oeffentlich nichts preis ---------------------------
{
  const { haus, db, env, fertig } = baueHaus();
  const eva = { email: 'eva@example.org' };
  const niemand = { email: 'niemand@example.org' };
  await haus.buche({ name: 'Eva Beispiel', date: DIENSTAG, time: '12:00', guests: 2, kontakt: eva,
    profil: { merken: true, gesundheit: true, unvertraeglichkeit: 'Haselnuss' } }, HEUTE, '');
  await fertig();
  const profile = () => db.prepare('SELECT daten FROM gastprofile').all().map(zeile => JSON.parse(zeile.daten));
  check('Gastprofil: mit ausdruecklicher Einwilligung gespeichert',
    profile().length === 1 && profile()[0].unvertraeglichkeit === 'Haselnuss' && profile()[0].besuche === 1);
  check('Gastprofil: das Haus sieht es an der Reservierung',
    JSON.stringify((await haus.stand()).parties[0].gast) === '{"besuche":1,"unvertraeglichkeit":"Haselnuss"}');

  // Jemand kennt Evas Mailadresse und fragt den oeffentlichen Weg.
  const auskunft = await vonAussen(env, '/api/gast', { methode: 'POST', koerper: { kontakt: eva } });
  const auskunftOhneProfil = await vonAussen(env, '/api/gast', { methode: 'POST', koerper: { kontakt: niemand } });
  check('Gastprofil: die Auskunft nennt weder Besuche noch Unvertraeglichkeit',
    auskunft.status === 200 && auskunft.text === '{"ok":true,"profil":null}', auskunft.text);
  check('Gastprofil: dieselbe Antwort, ob es ein Profil gibt oder nicht', auskunft.text === auskunftOhneProfil.text);
  check('Gastprofil: auch per Telefonnummer keine Auskunft',
    (await vonAussen(env, '/api/gast', { methode: 'POST', koerper: { kontakt: { telefon: '0660 1234567' } } })).text === auskunft.text);
  check('Gastprofil: die Frage aendert nichts', profile()[0].unvertraeglichkeit === 'Haselnuss' && profile()[0].besuche === 1);
  check('Gastprofil: ohne Erreichbarkeit keine Antwort', (await vonAussen(env, '/api/gast', { methode: 'POST', koerper: {} })).status === 400);

  // Der Widerruf bleibt moeglich - und verraet ebenso wenig.
  const teil = await vonAussen(env, '/api/gast', { methode: 'POST', koerper: { kontakt: eva, widerruf: 'gesundheit' } });
  const teilOhneProfil = await vonAussen(env, '/api/gast', { methode: 'POST', koerper: { kontakt: niemand, widerruf: 'gesundheit' } });
  check('Widerruf der Unvertraeglichkeit: dieselbe Antwort mit und ohne Profil',
    teil.text === '{"ok":true,"profil":null,"widerrufen":"gesundheit"}' && teil.text === teilOhneProfil.text, teil.text);
  check('Widerruf der Unvertraeglichkeit: sie ist geloescht, der Besuch bleibt',
    profile().length === 1 && profile()[0].unvertraeglichkeit === null && profile()[0].einwilligungGesundheit === null && profile()[0].besuche === 1);
  const ganz = await vonAussen(env, '/api/gast', { methode: 'POST', koerper: { kontakt: eva, widerruf: 'alles' } });
  const ganzOhneProfil = await vonAussen(env, '/api/gast', { methode: 'POST', koerper: { kontakt: niemand, widerruf: 'alles' } });
  check('Voller Widerruf: dieselbe Antwort mit und ohne Profil',
    ganz.text === '{"ok":true,"profil":null,"widerrufen":"alles"}' && ganz.text === ganzOhneProfil.text, ganz.text);
  check('Voller Widerruf: das Profil ist weg', profile().length === 0);
  check('Ein unbekanntes Wort ist kein Widerruf',
    (await vonAussen(env, '/api/gast', { methode: 'POST', koerper: { kontakt: eva, widerruf: 'irgendwas' } })).text === auskunft.text);
}

// ---- 3f. Die Sicherung nur mit dem Schluessel - auch im offenen Betrieb -----------
{
  const SCHLUESSEL = 'nur-fuer-diese-pruefung';
  for (const offen of ['nein', 'ja']) {
    const { haus, db, env, fertig } = baueHaus({ HAUS_TOKEN: SCHLUESSEL, OFFEN: offen });
    await haus.buche({ name: 'Frieda Beispiel', date: DIENSTAG, time: '12:00', guests: 2, kontakt: { email: 'frieda@example.org' } }, HEUTE, '');
    await fertig();
    const betrieb = offen === 'ja' ? 'offener Betrieb' : 'mit Schluessel';
    const stand = await vonAussen(env, '/api/stand');
    check(`Sicherung (${betrieb}): der Stand ist ${offen === 'ja' ? 'offen' : 'zu'} - so ist der Betrieb eingestellt`, stand.status === (offen === 'ja' ? 200 : 401));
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
    const ersetzenMit = await vonAussen(env, '/api/sicherung?ersetzen=1', { methode: 'POST', koerper: leer, schluessel: SCHLUESSEL });
    check(`Sicherung (${betrieb}): mit dem Schluessel laesst sie sich einspielen`, ersetzenMit.status === 200 && ersetzenMit.daten?.ok === true && reservierungen(db).length === 0);
  }
}

// ---- 3g. Eine Datei mit unlesbarer Zeile ersetzt nichts ----------------------------
{
  const { haus, db, fertig } = baueHaus();
  await haus.buche({ name: 'Gerda Beispiel', date: DIENSTAG, time: '12:00', guests: 2, kontakt: { email: 'gerda@example.org' },
    profil: { merken: true } }, HEUTE, '');
  await haus.setzeTakeawayKarte('Testgericht mit Reis 12,50');
  await haus.bestelleTakeaway({ name: 'Gerda Beispiel', telefon: '0660 4444444', datum: DIENSTAG, abholung: '12:30', posten: [{ id: 'g1', menge: 1 }] }, HEUTE, '20:00');
  await fertig();
  const datei = await haus.sicherung();
  const bestand = () => JSON.stringify(['reservierungen', 'einstellungen', 'takeaway', 'gastprofile'].map(name => db.prepare(`SELECT * FROM ${name}`).all()));
  const vorher = bestand();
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
  let lesbar = true;
  try { lesbar = (await haus.stand()).parties.length === 1; } catch { lesbar = false; }
  check('Nach den abgelehnten Dateien arbeitet der Dienst weiter', lesbar);
  const gaestedaten = () => JSON.stringify(['reservierungen', 'takeaway', 'gastprofile'].map(name => db.prepare(`SELECT * FROM ${name}`).all()));
  const gaestedatenVorher = gaestedaten();
  check('Die unveraenderte Datei laesst sich weiter einspielen - mit demselben Bestand',
    (await haus.wiederherstellen(datei, { ersetzen: true })).ok === true && gaestedaten() === gaestedatenVorher);
}

// ---- 3h. Zwei Buchungen im selben Augenblick ---------------------------------------
{
  const { haus, db, fertig } = baueHaus();
  const hans = { name: 'Hans Beispiel', date: DIENSTAG, time: '12:00', guests: 2, kontakt: { email: 'hans@example.org' }, profil: { merken: true } };
  // Das Profil laesst die Buchung auf eine Rechnung warten (der Schluessel).
  // Stuende dieses Warten zwischen Lesen und Speichern, saehen beide nichts.
  const [eine, andere] = await Promise.all([haus.buche(hans, HEUTE, ''), haus.buche(hans, HEUTE, '')]);
  await fertig();
  check('Gleichzeitig: genau eine Buchung wird angenommen, die andere ist der Doppelklick',
    [eine, andere].filter(antwort => antwort.ok === true && antwort.angenommen === true && !antwort.doppelt).length === 1
    && [eine, andere].filter(antwort => antwort.doppelt === true).length === 1, JSON.stringify([eine, andere]).slice(0, 300));
  check('Gleichzeitig: im Haus steht eine Reservierung', reservierungen(db).length === 1);
  check('Gleichzeitig: das Profil zaehlt einen Besuch', JSON.parse(db.prepare('SELECT daten FROM gastprofile').get().daten).besuche === 1);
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
  check('Wecker: eine abgelehnte Datei stellt keinen', (await baueHaus().haus.wiederherstellen({ version: 99 }, { ersetzen: true })).ok === false);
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

check('Kein einziger Aufruf ins Netz', netzAufrufe === 0, String(netzAufrufe));

if (fehler) {
  console.error(`Generalprobe-Prüfung FEHLGESCHLAGEN: ${fehler} Punkt(e).`);
  process.exit(1);
}
console.log('Generalprobe-Prüfung OK: Schranke, doppelte Buchung, Wiederbuchung nach Absage, doppelte Bestellung, vollständige Sicherung, Gastprofil ohne Auskunft, Sicherung nur mit Schlüssel, unlesbare Datei, gleichzeitige Buchungen und Aufräum-Wecker geprüft.');
