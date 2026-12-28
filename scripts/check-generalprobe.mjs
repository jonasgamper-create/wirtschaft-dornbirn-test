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
//        - ein Aufruf des Links allein aendert auf der Warteliste nichts
//      Und die fuenfte Runde:
//        - was als Spalte und noch einmal im Inhalt steht, gilt nach der Spalte:
//          keine Zeile schreibt ueber eine andere, keine Mail geht an eine
//          Adresse, die nur im Inhalt steht
//        - aufgeraeumt wird jede Nacht um drei Uhr Weltzeit, auch wenn die Uhr
//          umgestellt wird; ein Wecker, der nie klingelt, wird neu gestellt
//        - auch VOR jeder einzelnen Mail und SMS wird nachgesehen, ob sie noch
//          jemand will, und eine frueher begonnene Abfrage ueberschreibt keine
//          spaetere
//        - eine Adresse traegt beide Newsletter-Anmeldungen, keine verdraengt
//          die andere
//        - wer verstaendigt war und sich neu eintraegt, wartet wieder - ebenso,
//          wer die Mail zum freien Tisch nie bekommen hat
//        - was das Haus aus dem Programm nimmt, kommt nicht von selbst zurueck
//        - ein Tipp im Haus schreibt eine Zeile, und was oft gefragt wird, liest
//          nur seinen Tag: im kostenlosen Tarif ist beides je Tag begrenzt
//        - eine falsche Adresse an erster Stelle haelt die Warteliste nicht auf,
//          und druecken zwei Geraete auf "alle verstaendigen", bekommt trotzdem
//          jeder nur eine Mail
//        - nach einem Umzug laesst sich nachtragen, wer sich beim alten Dienst
//          abgemeldet hat, ohne den Bestand noch einmal zu ersetzen
//   3. Die Generalprobe selbst laeuft hier einmal ganz durch - gegen den
//      Dienst im Arbeitsspeicher (generalprobe-trocken.mjs), ohne Netz.
//
// Alle Namen, Adressen und Nummern hier sind erfunden.

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mock } from 'node:test';
import { fileURLToPath } from 'node:url';
import { baueHaus, dienst } from './dienst-im-speicher.mjs';
import { istBestand, istTestdienst, istWeiterleitung, standAus, verschicktNie } from './generalprobe-schranke.mjs';
import { schluesselFuer, zaehleBesuch } from '../server/src/gast.mjs';
import { gleicherKontakt } from '../server/src/kontakt.mjs';
import { EINSTELLUNG_LISTEN, EINSTELLUNG_OBJEKTE, pruefsummeVon, widerspruchIn } from '../server/src/sicherung.mjs';
import { KENNUNGEN } from '../server/src/ticketist.mjs';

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
const schranke2 = skript.indexOf('if (!verschicktNie(versand, MIT_POSTFACH)) {');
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
  /if \(!verschicktNie\(versand, MIT_POSTFACH\)\) \{\n\s*abbruch\(/.test(skript)
  && /^const MIT_POSTFACH = process\.argv\.includes\('--mit-postfach'\);$/m.test(skript));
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
    env: { ...process.env, HAUS_TOKEN: 'trockenlauf', HAUS_TOKEN_DATEI: '', DIENST_OHNE_PRUEFSUMME: '', JEMAND_WARTET: '', POST_UNLESBAR: '', ...umgebung }
  });
  const zeile = art => JSON.parse(lauf.stdout.split('\n').find(eine => eine.startsWith(`${art} `))?.slice(art.length + 1) || 'null');
  const aufrufe = zeile('AUFRUFE') || [];
  return {
    ende: lauf.status, text: lauf.stdout, aufrufe, bestand: JSON.stringify(zeile('BESTAND')),
    // Die Antworten auf jeden Aufruf, der den ganzen Bestand ersetzen koennte -
    // gelesen wie im Dienst, nicht nach der Reihenfolge in der Adresse.
    ersetzen: aufrufe.map(aufruf => aufruf.split(' ')).filter(([methode, adresse]) => methode === 'POST'
      && new URL(adresse).pathname === '/api/sicherung' && new URL(adresse).searchParams.has('ersetzen')).map(aufruf => aufruf.pop()).join(','),
    detail: `Ende ${lauf.status}: ${(lauf.stdout.match(/^ {2}✗ .*$/gm) || []).join(' | ')}${lauf.stderr.slice(0, 300)}`
  };
};
const LEER = '{"zeilen":0,"mails":0,"listen":[],"spuren":0}';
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

// Jemand probiert auf der Testseite die Warteliste aus. Die Probe nimmt einen
// anderen Tag: sonst rueckte diese Person nach und bekaeme eine Mail.
const jemandWartet = trocken([], { JEMAND_WARTET: '1' });
const probetage = lauf => lauf.text.match(/^Probetage: (.*)$/m)?.[1];
check('Probe neben jemandem auf der Warteliste: besteht an anderen Tagen, und niemand wird verstaendigt',
  jemandWartet.ende === 0 && jemandWartet.bestand === '{"zeilen":0,"mails":0,"listen":["warteliste"],"spuren":0}' && probetage(jemandWartet) !== probetage(ohneWunsch), `${jemandWartet.detail} ${jemandWartet.bestand} ${probetage(jemandWartet)}`);
// Kann sie den Postausgang beim Aufraeumen nicht lesen, meldet sie nicht "alles entfernt".
const unlesbar = trocken([], { POST_UNLESBAR: '1' });
check('Probe, die beim Aufraeumen den Postausgang nicht lesen kann: sagt es und besteht nicht',
  unlesbar.ende === 1 && unlesbar.text.includes('Der Postausgang des Testdienstes ist nicht lesbar (Antwort 500)') && !unlesbar.text.includes('Alle Probe-Einträge entfernt'), unlesbar.detail);
const liegt = JSON.parse(unlesbar.bestand);
check('Probe, die den Postausgang nicht lesen kann: es bleiben nur die Mails, alles andere ist weg', liegt?.zeilen === 0 && liegt.mails > 0 && !liegt.listen.length, unlesbar.bestand);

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
  [{ status: 200, daten: { ok: true, erlaubt: true, aktiv: false } }, false, 'der Dienst darf verschicken, das Haus hat noch nicht umgestellt'],
  [{ status: 200, daten: { ok: true, erlaubt: true, aktiv: false, ausgang: [] } }, true, 'jede Mail bleibt im Postausgang'],
  [{ status: 200, daten: { ok: true, erlaubt: true, aktiv: true, ausgang: [] } }, false, 'jede Mail ginge auch an das Testpostfach'],
  [{ status: 200, daten: { ok: true, erlaubt: true, ausgang: [] } }, false, 'Postausgang, aber ob ein Postfach eingetragen ist, fehlt'],
  [{ status: 200, daten: { ok: true, erlaubt: true, aktiv: false, ausgang: 'ja' } }, false, 'Postausgang als Text statt als Liste'],
  [{ status: 500, daten: { ok: true, erlaubt: true, aktiv: false, ausgang: [] } }, false, 'Postausgang in einem Fehler'],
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
{
  const mitPostfach = { status: 200, daten: { ok: true, erlaubt: true, aktiv: true, ausgang: [] } };
  check('Mailfrage: mit Testpostfach nur auf ausdruecklichen Wunsch', verschicktNie(mitPostfach, true) === true && verschicktNie(mitPostfach, 'ja') === false);
  check('Mailfrage: den echten Dienst laesst auch der Wunsch nicht durch', verschicktNie({ status: 200, daten: { ok: true, erlaubt: true, aktiv: true } }, true) === false);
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
const lieseEinstellung = (db, schluessel) => JSON.parse(db.prepare('SELECT wert FROM einstellungen WHERE schluessel = ?').get(schluessel)?.wert ?? 'null');
const setzeEinstellung = (db, schluessel, wert) => db.prepare('INSERT INTO einstellungen (schluessel, wert) VALUES (?, ?) ON CONFLICT(schluessel) DO UPDATE SET wert = excluded.wert').run(schluessel, JSON.stringify(wert));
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
// Das Haus sagt einen ganzen Mittag ab - auch mittendrin, wenn schon wer sitzt.
// Im Testdienst, wo jede Mail im Postausgang bleibt; mit echtem Versand siehe 3t.
{
  const { haus, db, fertig } = baueHaus();
  const bucht = (name, kontakt) => haus.buche({ name, date: DIENSTAG, time: '12:00', guests: 2, kontakt }, HEUTE, '');
  await bucht('Kommt Nochmail', { email: 'kommt@example.org' });
  await bucht('Kommt Nochruf', { telefon: '0660 1234567' });
  await bucht('Sitzt Schon', { email: 'sitzt@example.org' });
  await bucht('War Da', { email: 'war@example.org' });
  const kennung = name => reservierungen(db).find(party => party.name === name).id;
  await haus.aktion({ art: 'ankunft', id: kennung('Sitzt Schon'), zeit: '11:40' });
  await haus.aktion({ art: 'ankunft', id: kennung('War Da'), zeit: '11:30' });
  await haus.aktion({ art: 'abgang', id: kennung('War Da'), zeit: '11:55' });
  const absage = await haus.tagAbsage(DIENSTAG, 'Heute bleibt unser Mittag ausnahmsweise geschlossen.');
  await fertig();
  const abgesagt = reservierungen(db).filter(party => party.status === 'storniert').map(party => party.name).sort().join();
  check('Tagesabsage: abgesagt wird, wer noch kommt - nicht, wer schon da ist oder war',
    absage.abgesagt === 2 && abgesagt === 'Kommt Nochmail,Kommt Nochruf', abgesagt);
  check('Tagesabsage: wer keine Mailadresse hat, steht auf der Anrufliste',
    absage.anrufen.length === 1 && absage.anrufen[0].name === 'Kommt Nochruf' && absage.anrufen[0].telefon === '0660 1234567', JSON.stringify(absage.anrufen));
  check('Tagesabsage: der Tag ist danach zu', (await haus.buche({ name: 'Zu Spaet', date: DIENSTAG, time: '12:30', guests: 2, kontakt: { email: 'spaet@example.org' } }, HEUTE, '')).grund === 'geschlossen');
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

  // Nach dem Umzug fuehren die Links in alten Mails weiter zum alten Dienst:
  // Anna meldet sich dort ab, der neue weiss nichts davon. So, wie es im
  // Betriebshandbuch (Abschnitt 6) steht, kommt ihre Abmeldung hinueber: die
  // Zeilen beider Listen in die Datei des neuen schreiben und sie auf
  // ausdruecklichen Wunsch einspielen. Adas Zeile steht dann doppelt darin.
  await neu.haus.buche({ name: 'Arno Beispiel', date: DIENSTAG, time: '12:30', guests: 2, kontakt: { email: 'arno@example.org' } }, HEUTE, '');
  await neu.fertig();
  await haus.newsletterWeg(token('anna@example.org'));
  check('Umzug: eine Abmeldung im alten Dienst kennt der neue nicht', zahl(db, 'sperrliste') === 2 && zahl(neu.db, 'sperrliste') === 1 && adressen(neu.db) === 'anna@example.org');
  const [alter, neuer] = [await haus.sicherung(), await neu.haus.sicherung()];
  for (const liste of ['sperrliste', 'terminstopp']) neuer.tabellen[liste].push(...alter.tabellen[liste]);
  const nachgetragen = await neu.haus.wiederherstellen(neuer, { ersetzen: true, ohnePruefsumme: true });
  check('Umzug: nachgetragen gilt sie auch dort, und was der neue inzwischen angenommen hat, bleibt',
    nachgetragen.ok === true && adressen(neu.db) === '' && zahl(neu.db, 'sperrliste') === 2 && zahl(neu.db, 'terminstopp') === 1
    && reservierungen(neu.db).map(party => party.name).sort().join() === 'Alma Beispiel,Arno Beispiel', `${JSON.stringify(nachgetragen)} ${adressen(neu.db)}`);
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
  const alsListe = [...gelesenMit(/#lies\('([A-Za-z]+)', \[\]\)/g), ...gelesenMit(/#nochErlaubt\('([A-Za-z]+)'/g)].sort();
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
  // Ist der heutige Tag "voll", fragte die Leseprobe bis 23.12.2026 gar nicht
  // mehr nach den gesperrten Zeiten - die unlesbare stand dann im Bestand.
  {
    const heuteVoll = mitEinstellung('zeitSperren', '[null]');
    heuteVoll.tabellen.einstellungen.push({ schluessel: 'reservierungVoll', wert: JSON.stringify([HEUTE]) });
    const ergebnis = await einspielen(heuteVoll);
    check('Unbrauchbarer Inhalt (heute voll, dahinter eine gesperrte Zeit ohne Inhalt): ebenso abgelehnt',
      ergebnis.ok === false && ergebnis.grund === 'bestand_unlesbar' && bestand() === vorher, JSON.stringify(ergebnis));
  }
  // An einem Feiertag ist ohnehin zu. Gelesen werden die zugesperrten Tage trotzdem.
  {
    uhrAuf('2027-01-06T09:00:00Z');
    const ergebnis = await einspielen(mitEinstellung('geschlosseneTage', '[{"toString":0}]'));
    uhrAuf(`${HEUTE}T09:00:00Z`);
    check('Unbrauchbarer Inhalt (am Feiertag ein zugesperrter Tag, der kein Tag ist): ebenso abgelehnt',
      ergebnis.ok === false && ergebnis.grund === 'bestand_unlesbar' && bestand() === vorher, JSON.stringify(ergebnis));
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
  // Dasselbe mit einem unsichtbaren Steuerzeichen: vor oder nach dem @.
  for (const adresse of ['gerti\u0000@example.org', 'gerti\u0007@example.org', 'gerti@exa\u001fmple.org', 'gerti@exam\u007fple.org']) {
    const ergebnis = await haus.newsletterAnmeldung({ email: adresse, einwilligung: true, liste: 'mittagskarte' }, '');
    check(`Eine Adresse mit einem Steuerzeichen (${JSON.stringify(adresse)}) nimmt auch niemand an`,
      ergebnis.ok === false && ergebnis.grund === 'mail' && db.prepare('SELECT COUNT(*) AS n FROM newsletter').get().n === 0, JSON.stringify(ergebnis));
  }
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
  // Anders, wenn sich nur die Schreibweise unterscheidet: eine Zahl als
  // Kennung (die Spalte macht aus 5 den Text "5.0"), das halbe Zeichen von
  // oben. Aeltere Staende nahmen beides an, und ihre Dateien tragen keine
  // Pruefsumme - im Notfall kommen sie zurueck.
  const nurSchreibweise = JSON.parse(JSON.stringify(datei));
  nurSchreibweise.tabellen.reservierungen = [{ id: '5.0', tag: DIENSTAG, daten: JSON.stringify({ id: 5, date: DIENSTAG, time: '12:00', guests: 2, name: 'Gerold Beispiel', status: 'offen', tableIds: [] }) }];
  const alteDatei = await haus.wiederherstellen(nurSchreibweise, { ersetzen: true, ohnePruefsumme: true });
  check('Eine aeltere Datei mit einer Zahl als Kennung und einem halben Zeichen in der Adresse bleibt auf Wunsch einspielbar',
    alteDatei.ok === true && (await haus.stand()).parties.map(party => `${party.id}/${party.name}`).join() === '5.0/Gerold Beispiel'
    && db.prepare('SELECT COUNT(*) AS n FROM newsletter').get().n === 1, JSON.stringify(alteDatei));
  // Was die Datenbank fuer ein halbes Zeichen einsetzt, ist ihre Sache: ein
  // Ersatzzeichen, drei oder keines. Eine andere Adresse bleibt eine andere.
  for (const [spalte, erwartet] of [['\ufffd@example.org', ''], ['\ufffd\ufffd\ufffd@example.org', ''], ['@example.org', ''],
    ['\ufffd@example.com', 'newsletter_0_email_widerspruch'], ['g\ufffd@example.org', 'newsletter_0_email_widerspruch']]) {
    const datei1 = { ...nurSchreibweise, tabellen: { ...nurSchreibweise.tabellen, newsletter: [{ email: spalte, token: 't', daten: JSON.stringify({ email: halb, token: 't', status: 'bestaetigt' }) }] } };
    const ergebnis = await haus.wiederherstellen(datei1, { ersetzen: true, ohnePruefsumme: true });
    check(`Halbes Zeichen, in der Spalte ${JSON.stringify(spalte)}: ${erwartet ? 'eine andere Adresse, abgelehnt' : 'dieselbe Adresse, einspielbar'}`, (ergebnis.grund || '') === erwartet && ergebnis.ok === !erwartet, JSON.stringify(ergebnis));
  }
}

{
  // Zwei alte Newsletter-Adressen, jede mit einem anderen halben Zeichen: in
  // der Datenbank stehen zwei Zeilen, vorgelesen werden beide gleich - und
  // darueber findet sie keine wieder. Die eigene Sicherung muss trotzdem
  // einspielbar sein, und wer sich abmeldet oder nie bestaetigt, muss gehen.
  const altbestand = async () => {
    const { haus, db, klingle, fertig } = baueHaus();
    await fertig();
    for (const [n, haelfte] of [0xbd, 0xbc].entries()) {
      db.prepare('INSERT INTO newsletter (email, token, daten) VALUES (CAST(? AS TEXT), ?, ?)').run(Buffer.concat([Buffer.from([0xed, 0xa0, haelfte]), Buffer.from('@example.org')]), `halb-${n}`,
        JSON.stringify({ email: '\ufffd\ufffd\ufffd@example.org', token: `halb-${n}`, liste: 'mittagskarte', status: n ? 'angefragt' : 'bestaetigt', angefragtAm: '2026-08-20T10:00:00Z' }));
    }
    const zeilen = () => db.prepare('SELECT email FROM newsletter').all().map(zeile => zeile.email);
    return { haus, db, klingle, zeilen };
  };
  const eins = await altbestand();
  check('Zwei Adressen, die sich gleich lesen: Vorbereitung - zwei Zeilen, zweimal derselbe Text', eins.zeilen().length === 2 && new Set(eins.zeilen()).size === 1, JSON.stringify(eins.zeilen()));
  const datei = JSON.parse(JSON.stringify(await eins.haus.sicherung()));
  let eingespielt;
  try { eingespielt = await eins.haus.wiederherstellen(datei, { ersetzen: true }); } catch (fehlerInnen) { eingespielt = { geworfen: fehlerInnen.message }; }
  check('Zwei Adressen, die sich gleich lesen: die eigene Sicherung laesst sich einspielen', eingespielt.ok === true && eingespielt.pruefsumme === 'stimmt' && eins.zeilen().length === 1, JSON.stringify(eingespielt));
  for (const [was, handgriff, soll] of [
    ['Abmelden nimmt beide heraus, und nur sie', ({ haus }) => haus.newsletterWeg('halb-0'), 'andere:bestaetigt'],
    ['das Aufraeumen nimmt die nie bestaetigte heraus, die bestaetigte steht danach einmal da', ({ klingle }) => klingle(), 'andere:bestaetigt,halb-0:bestaetigt']
  ]) {
    const zwei = await altbestand();
    // Eine dritte mit einem halben Zeichen, aber bei einem anderen Anbieter.
    zwei.db.prepare('INSERT INTO newsletter (email, token, daten) VALUES (CAST(? AS TEXT), ?, ?)').run(Buffer.concat([Buffer.from([0xed, 0xa0, 0xbd]), Buffer.from('@example.com')]), 'andere',
      JSON.stringify({ email: '\ufffd\ufffd\ufffd@example.com', token: 'andere', liste: 'mittagskarte', status: 'bestaetigt', angefragtAm: '2026-08-20T10:00:00Z' }));
    await handgriff(zwei);
    const ist = zwei.db.prepare('SELECT token, daten FROM newsletter ORDER BY token').all().map(({ token, daten }) => `${token}:${JSON.parse(daten).status}${JSON.parse(daten).weitere ? ' und mehr' : ''}`).join();
    check(`Zwei Adressen, die sich gleich lesen: ${was}`, ist === soll, ist);
  }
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
  const amStart = JSON.stringify([Date.parse('2027-02-09T03:00:00Z')]);
  check('Wecker: jeder Dienst hat ab dem ersten Start einen, fuer die naechste Nacht', JSON.stringify(wecker.gestellt) === amStart, JSON.stringify(wecker.gestellt));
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
  uhrAuf('2027-02-09T03:00:01Z');
  const { wecker, klingle, fertig, neustart } = vorher.neustart();
  await fertig();
  check('Wecker: ein Neustart laesst den faelligen stehen', wecker.zeit === faellig && wecker.gestellt.length === 1, JSON.stringify(wecker));
  await klingle();
  check('Wecker: nach dem Aufraeumen ist er auf den naechsten Tag gestellt - auch ohne einen einzigen Eintrag',
    wecker.zeit === Date.parse('2027-02-10T03:00:00Z') && wecker.gestellt.length === 2, JSON.stringify(wecker));
  // Ging er verloren (sechs Versuche, alle gescheitert), stellt ihn der naechste Start.
  wecker.zeit = null;
  uhrAuf('2027-02-12T07:00:00Z');
  await neustart().fertig();
  check('Wecker: ist er verloren gegangen, stellt ihn der naechste Start neu', wecker.zeit === Date.parse('2027-02-13T03:00:00Z'), JSON.stringify(wecker));
  // Oder die Zeit steht noch da, aber Cloudflare weckt nicht mehr: laengst
  // faellig. Bis 23.12.2026 hielt der Dienst ihn fuer gestellt - und raeumte
  // nie wieder auf.
  wecker.zeit = Date.parse('2027-02-10T03:00:00Z');
  await neustart().fertig();
  check('Wecker: steht er seit Tagen auf faellig und kam nie, klingelt er gleich nach dem naechsten Start',
    wecker.zeit === Date.parse('2027-02-12T07:01:00Z'), new Date(wecker.zeit).toISOString());
  await neustart().fertig();
  check('Wecker: ein weiterer Start in dieser Minute schiebt ihn nicht hinaus', wecker.zeit === Date.parse('2027-02-12T07:01:00Z'), new Date(wecker.zeit).toISOString());
  for (const minuten of [59, 61]) {
    wecker.zeit = Date.now() - minuten * 60 * 1000;
    await neustart().fertig();
    check(`Wecker: ${minuten} Minuten ueberfaellig - ${minuten < 60 ? 'er wird gerade zugestellt oder wiederholt und bleibt stehen' : 'der kommt nicht mehr'}`,
      wecker.zeit === (minuten < 60 ? Date.parse('2027-02-12T06:01:00Z') : Date.parse('2027-02-12T07:01:00Z')), new Date(wecker.zeit).toISOString());
  }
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
  // Drei Uhr Weltzeit, im Haus vier oder fuenf Uhr frueh. Mit "in 24 Stunden"
  // wanderte der Lauf mit der Uhrzeit des ersten Starts: lag er kurz vor
  // Mitternacht, liess die Umstellung auf Sommerzeit einen ganzen Tag aus -
  // und alles blieb einen Tag laenger liegen (fuenfte Gegenpruefung).
  for (const [jetzt, naechster, was] of [
    ['2027-02-08T02:59:59Z', '2027-02-08T03:00:00Z', 'eine Sekunde vorher: noch in derselben Nacht'],
    ['2027-02-08T03:00:00Z', '2027-02-09T03:00:00Z', 'genau zur Stunde: erst in der naechsten Nacht'],
    ['2027-12-31T12:00:00Z', '2028-01-01T03:00:00Z', 'ueber den Jahreswechsel'],
    ['2028-02-28T12:00:00Z', '2028-02-29T03:00:00Z', 'auf den Schalttag']
  ]) {
    uhrAuf(jetzt);
    const { wecker, fertig } = baueHaus();
    await fertig();
    check(`Wecker: ${was}`, wecker.zeit === Date.parse(naechster), String(wecker.zeit && new Date(wecker.zeit).toISOString()));
  }
  const imHaus = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Vienna', dateStyle: 'short', timeStyle: 'short' });
  for (const [start, erwartet, was] of [
    ['2027-03-26T22:30:00Z', '2027-03-27 04:00,2027-03-28 05:00,2027-03-29 05:00', 'auf Sommerzeit'],
    ['2027-10-29T21:30:00Z', '2027-10-30 05:00,2027-10-31 04:00,2027-11-01 04:00', 'auf Winterzeit']
  ]) {
    uhrAuf(start);
    const { wecker, klingle, fertig } = baueHaus();
    await fertig();
    const laeufe = [];
    for (let lauf = 0; lauf < 3; lauf += 1) {
      uhrAuf(new Date(wecker.zeit).toISOString());
      laeufe.push(imHaus.format(new Date()));
      await klingle();
    }
    check(`Wecker: rund um die Umstellung ${was} hat jeder Tag im Haus genau einen Lauf`, laeufe.join() === erwartet, laeufe.join());
  }
}
{
  // Jede Frist an ihrer Grenze. Im Haus ist es Donnerstag, 11.02.2027, 00:30 -
  // auf dem Server noch der 10. Gezaehlt wird der Tag im Haus.
  uhrAuf('2027-02-10T23:30:00Z');
  const { haus, db, klingle, fertig } = baueHaus();
  await fertig();
  const setze = (schluessel, wert) => setzeEinstellung(db, schluessel, wert);
  const lies = schluessel => lieseEinstellung(db, schluessel);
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
  // Verglichen wird der Tag als Text. Ein "01.03.2027" laege vor jeder Grenze:
  // eine Reservierung, die erst kommt, waere in der naechsten Nacht weg.
  uhrAuf('2027-02-11T03:00:00Z');
  const { db, klingle, fertig } = baueHaus();
  await fertig();
  for (const tabelle of ['reservierungen', 'takeaway']) {
    for (const [id, tag] of [['fremd', '01.03.2027'], ['alt', '2026-12-01']]) {
      db.prepare(`INSERT INTO ${tabelle} (id, tag, daten) VALUES (?, ?, ?)`).run(id, tag, JSON.stringify({ id, date: tag, name: 'Test Beispiel', status: 'offen' }));
    }
  }
  await klingle();
  check('Aufraeumen: ein Tag in fremder Schreibweise wird nicht fuer laengst vergangen gehalten',
    ['reservierungen', 'takeaway'].every(tabelle => db.prepare(`SELECT id FROM ${tabelle}`).all().map(zeile => zeile.id).join() === 'fremd'));
}
{
  // Die Warteliste eines Abends, eingetragen, als der Ticketdienst nicht
  // antwortete: der Eintrag hat kein Datum. Kennt der Dienst den Abend
  // inzwischen, gilt sein Datum - sonst zaehlen sechzig Tage ab dem Eintrag.
  const mitAbendAm = async datum => {
    const { haus, db, klingle, fertig } = baueHaus();
    await fertig();
    setzeEinstellung(db, 'eigeneKennungen', ['abend']);
    setzeEinstellung(db, 'termine', { abend: { geholtAm: Date.now(), termin: { id: 'abend', date: datum, zeit: '20:00', title: 'Testabend', ticketUrl: 'https://karten.example.org/abend', haus: 'wirtschaft', buchbar: false } } });
    setzeEinstellung(db, 'eventWarteliste', [
      { id: 'laenger-her', weg: 'abend', datum: '', eingetragen: '2026-11-01T10:00:00Z', status: 'wartet' },
      { id: 'eben-erst', weg: 'abend', datum: '', eingetragen: '2027-02-01T10:00:00Z', status: 'wartet' },
      { id: 'abend-unbekannt', weg: 'kennt-niemand', datum: '', eingetragen: '2026-11-01T10:00:00Z', status: 'wartet' }
    ]);
    const angezeigt = (await haus.eventWartelisteUebersicht()).flatMap(gruppe => gruppe.eintraege.map(eintrag => eintrag.id)).sort().join();
    await klingle();
    return `${angezeigt} / ${lieseEinstellung(db, 'eventWarteliste').map(eintrag => eintrag.id).sort().join()}`;
  };
  uhrAuf('2027-02-11T03:00:00Z');
  const kommt = await mitAbendAm('2027-04-20');
  check('Warteliste ohne Datum: kommt der Abend noch, bleibt der Gast darauf - auch nach sechzig Tagen', kommt === 'eben-erst,laenger-her / eben-erst,laenger-her', kommt);
  const vorbei = await mitAbendAm('2027-02-10');
  check('Warteliste ohne Datum: ist der Abend vorbei, faellt der Gast am Tag danach heraus - auch vor sechzig Tagen', vorbei === ' / ', vorbei);
}
{
  // Was nie unter eine Frist fiele, wird gar nicht erst angenommen.
  uhrAuf('2027-02-09T09:00:00Z');
  const { haus, db, fertig } = baueHaus();
  await fertig();
  const eintrag = datum => haus.wartelisteEintragen({ name: 'Hilde Beispiel', email: 'hilde@example.org', datum, personen: 2 });
  check('Warteliste: am neunzigsten Tag voraus geht es, am einundneunzigsten nicht - und nicht fuer das Jahr 2999',
    (await eintrag('2027-05-10')).ok === true && (await eintrag('2027-05-11')).grund === 'datum' && (await eintrag('2999-01-02')).grund === 'datum');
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
  // Ein Tipp im Haus schreibt genau die Reservierung, um die es geht. Bis
  // 23.12.2026 schrieb er alle neu: bei dreissig Gaesten am Tag waere mitten im
  // Mittag verbraucht gewesen, was der kostenlose Tarif am Tag erlaubt. Die
  // Spur schreibt die Datenbank selbst mit.
  const { haus, db, geraet, fertig } = baueHaus();
  await fertig();
  for (const id of ['a', 'b', 'c']) await haus.lege({ id, date: '2027-02-09', time: '12:00', guests: 2, name: `Gast ${id}`, status: 'offen', tableIds: [] });
  db.exec('CREATE TABLE spur (was TEXT, id TEXT)');
  for (const [was, zeile] of [['INSERT', 'NEW'], ['UPDATE', 'NEW'], ['DELETE', 'OLD']]) {
    db.exec(`CREATE TRIGGER spur_${was} AFTER ${was} ON reservierungen BEGIN INSERT INTO spur VALUES ('${was}', ${zeile}.id); END`);
  }
  const spur = () => { const zeilen = db.prepare('SELECT was, id FROM spur').all().map(zeile => `${zeile.was} ${zeile.id}`).join(); db.exec('DELETE FROM spur'); return zeilen; };
  const eintrag = id => reservierungen(db).find(party => party.id === id);
  for (const [befehl, stimmt] of [
    [{ art: 'ankunft', zeit: '12:01' }, party => party.arrived === '12:01'],
    [{ art: 'abgang', zeit: '12:50' }, party => party.left === '12:50'],
    [{ art: 'tisch', tableIds: ['eg-t01'] }, party => party.tableIds.join() === 'eg-t01'],
    [{ art: 'personen', guests: 4 }, party => party.guests === 4],
    [{ art: 'notiz', text: 'Kinderstuhl' }, party => party.notiz === 'Kinderstuhl']
  ]) {
    const uebrige = JSON.stringify([eintrag('b'), eintrag('c')]);
    const ergebnis = await haus.aktion({ ...befehl, id: 'a' });
    const geschrieben = spur();
    check(`Tipp im Haus (${befehl.art}): geschrieben wird nur diese eine Reservierung`,
      ergebnis.ok === true && stimmt(eintrag('a')) && geschrieben === 'UPDATE a' && JSON.stringify([eintrag('b'), eintrag('c')]) === uebrige, `${geschrieben} ${JSON.stringify(eintrag('a'))}`);
  }
  // Und eine Zeile, die sich nicht schreiben laesst, haelt die anderen nicht auf.
  db.exec("CREATE TRIGGER nicht_b BEFORE INSERT ON reservierungen WHEN NEW.id = 'b' BEGIN SELECT RAISE(ABORT, 'abgelehnt'); END");
  const weg = await haus.aktion({ art: 'entfernen', id: 'a' }).catch(fehlerInnen => ({ ok: false, grund: fehlerInnen.message }));
  check('Tipp im Haus (entfernen): nur diese eine Reservierung faellt weg', weg.ok === true && spur() === 'DELETE a' && reservierungen(db).map(party => party.id).sort().join() === 'b,c');
  db.exec('DROP TRIGGER nicht_b');
  // Wer schon weg ist, laesst sich nicht noch einmal entfernen - und das Haus
  // hoert nicht "ok", wenn nichts geschehen ist.
  await fertig();
  const amTresen = geraet('haus');
  const nochmal = await haus.aktion({ art: 'entfernen', id: 'a' });
  await fertig();
  check('Tipp im Haus (entfernen): ein zweites Mal gibt es nichts zu entfernen',
    nochmal.ok === false && nochmal.grund === 'unbekannt' && spur() === '' && amTresen.gesendet.length === 0 && reservierungen(db).length === 2, `${JSON.stringify(nochmal)} ${amTresen.gesendet.length}`);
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
  check('Warteliste Abend: wer sich austraegt, bevor er drankommt, bekommt keine Mail mehr', ziele.length === 2 && ergebnis.versucht === 2 && ergebnis.gesendet === 2, `${ziele.length} ${JSON.stringify(ergebnis)}`);
  check('Warteliste Abend: jede Mail traegt den eigenen Link zum Austragen',
    [moni, max].every((wer, n) => briefe[n]?.includes(`https://dienst.example.org/warteliste/antwort?t=${wer.token}&a=austragen`)));
}
{
  // Noch einmal "alle verstaendigen": waehrend Monis Mail sagt Max ab ("kein
  // Bedarf"). Er wartet nicht mehr und bekommt keine Mail - Mia schon. Von
  // Hand geht eine Mail an ihn weiterhin: dann will es das Haus so.
  const { haus, db, fertig } = baueHaus(MIT_VERSAND);
  legeAbendAn(db);
  for (const wer of ['Moni', 'Max', 'Mia']) await warteAuf(haus, wer);
  await fertig();
  const max = lieseEinstellung(db, 'eventWarteliste').find(e => e.email === 'max@example.org');
  const { ergebnis, briefe } = await waehrendDesVersands({
    geschieht: () => haus.eventWartelisteAntwort(max.token, 'kein_bedarf'),
    versand: () => haus.eventWartelisteAktion({ art: 'mail_alle', weg: ABEND }, 'https://dienst.example.org')
  });
  await fertig();
  const steht = () => lieseEinstellung(db, 'eventWarteliste').map(e => `${e.email.split('@')[0]}:${e.status}:${e.mails.length}`).join();
  check('Warteliste Abend: wer waehrend des Versands "kein Bedarf" antwortet, bekommt keine Mail mehr, und seine Antwort bleibt',
    ergebnis.versucht === 2 && briefe.length === 2 && !briefe.some(brief => brief.includes('max@example.org')) && steht() === 'moni:informiert:1,max:kein_bedarf:0,mia:informiert:1', steht());
  const einzeln = await waehrendDesVersands({ geschieht: async () => {}, versand: () => haus.eventWartelisteAktion({ art: 'mail', id: max.id }, 'https://dienst.example.org') });
  check('Warteliste Abend: einzeln verstaendigen kann ihn das Haus trotzdem', einzeln.ergebnis.ok === true && einzeln.briefe[0]?.includes('max@example.org'), JSON.stringify(einzeln.ergebnis));
}
{
  // "Wieder Karten" klingelt auf jedem Geraet des Hauses. Druecken zwei auf
  // "alle verstaendigen", bekommt trotzdem jeder nur eine Mail.
  const { haus, db, fertig } = baueHaus(MIT_VERSAND);
  legeAbendAn(db);
  for (const wer of ['Moni', 'Max', 'Mia']) await warteAuf(haus, wer);
  await fertig();
  const alle = () => haus.eventWartelisteAktion({ art: 'mail_alle', weg: ABEND }, 'https://dienst.example.org');
  const steht = () => lieseEinstellung(db, 'eventWarteliste').map(e => `${e.email.split('@')[0]}:${e.status}:${e.mails.map(mail => (mail.ok ? 'ja' : 'nein')).join('+')}`).join();
  const { ziele } = await waehrendDesVersands({ geschieht: alle, versand: alle });
  await fertig();
  check('Warteliste Abend: druecken zwei Geraete zugleich auf "alle verstaendigen", bekommt jeder eine Mail', ziele.length === 3 && steht() === 'moni:informiert:ja,max:informiert:ja,mia:informiert:ja', `${ziele.length} ${steht()}`);
  // Geht keine hinaus, warten sie weiter und sind beim naechsten Mal dabei. Wer
  // waehrenddessen selbst antwortet, dessen Antwort gilt - und wer nicht mehr
  // wartete, wartet auch nach einer vergeblichen Mail von Hand nicht.
  const [moni, max, mia] = lieseEinstellung(db, 'eventWarteliste');
  await waehrendDesVersands({ erloschen: 'brevo', geschieht: async () => {}, versand: () => haus.eventWartelisteAktion({ art: 'mail', id: mia.id }, 'https://dienst.example.org') });
  check('Warteliste Abend: wer schon verstaendigt war, bleibt es, auch wenn eine zweite Mail von Hand nicht hinausgeht', steht().endsWith('mia:informiert:ja+nein'), steht());
  for (const e of lieseEinstellung(db, 'eventWarteliste')) await haus.eventWartelisteAktion({ art: 'wartet', id: e.id });
  const vergeblich = await waehrendDesVersands({ erloschen: 'brevo', geschieht: () => haus.eventWartelisteAntwort(moni.token, 'gebucht'), versand: alle });
  check('Warteliste Abend: geht die Mail nicht hinaus, wartet der Gast weiter - ausser er hat inzwischen geantwortet',
    vergeblich.ergebnis.gesendet === 0 && steht() === 'moni:gebucht:ja+nein,max:wartet:ja+nein,mia:wartet:ja+nein+nein', steht());
  await haus.eventWartelisteAntwort(max.token, 'kein_bedarf');
  await waehrendDesVersands({ erloschen: 'brevo', geschieht: async () => {}, versand: () => haus.eventWartelisteAktion({ art: 'mail', id: max.id }, 'https://dienst.example.org') });
  const danach = await waehrendDesVersands({ geschieht: async () => {}, versand: alle });
  check('Warteliste Abend: beim naechsten "alle verstaendigen" bekommt sie, wer noch wartet',
    danach.ergebnis.gesendet === 1 && steht() === 'moni:gebucht:ja+nein,max:kein_bedarf:ja+nein+nein,mia:informiert:ja+nein+nein+ja', steht());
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
  const [nils, nele] = ['nils', 'nele'].map(wer => liste.find(e => e.email === `${wer}@example.org`));
  check('Warteliste Mittag: was waehrend der Mail geschieht, bleibt - und die Mail steht bei dem, der sie bekam',
    liste.length === 2 && nils?.status === 'informiert' && nils.mails.length === 1 && nils.mails[0].ok === true && nele?.status === 'wartet' && !nele.mails?.length,
    JSON.stringify(liste).slice(0, 300));
}
{
  // Waehrend seiner Mail nimmt das Haus Nils von der Liste, und er traegt sich
  // neu ein, diesmal zu viert: ein neuer Eintrag, fuer den noch keine Mail
  // hinausging. Er wartet.
  const { haus, db, fertig } = baueHaus(MIT_VERSAND);
  const eintragen = personen => haus.wartelisteEintragen({ name: 'Nils Beispiel', email: 'nils@example.org', datum: MITTWOCH, personen });
  await waehrendDesVersands({ geschieht: async () => {}, versand: async () => { await eintragen(2); await fertig(); } });
  await waehrendDesVersands({
    geschieht: async () => {
      await haus.mittagWartelisteAktion({ art: 'entfernen', datum: MITTWOCH, email: 'nils@example.org' });
      uhrAuf(`${HEUTE}T09:01:00Z`);
      await eintragen(4);
    },
    versand: () => haus.mittagWartelisteAktion({ art: 'mail', datum: MITTWOCH, email: 'nils@example.org' })
  });
  await fertig();
  uhrAuf(`${HEUTE}T09:00:00Z`);
  const steht = lieseEinstellung(db, 'warteliste').map(e => `${e.personen}:${e.status}:${e.mails?.length || 0}`).join();
  check('Warteliste Mittag: wer sich waehrend seiner Mail neu eintraegt, wartet wieder', steht === '4:wartet:0', steht);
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
{
  // Die Bestaetigung an den Gast nennt die naechsten Abende. Von 13.09. bis
  // 27.12.2026 las sie dafuer ein Feld, das es im Programm nicht mehr gab:
  // unter jedem Abend stand "undefined", und kein Link fuehrte irgendwohin.
  const programm = JSON.parse(await readFile(new URL('../site/data/events.json', import.meta.url), 'utf8')).events;
  const erwartet = programm.filter(abend => abend.date >= DIENSTAG && !['cancelled', 'paused'].includes(abend.status)).slice(0, 3)
    .map(abend => `https://seite.example.org/events#abend=${abend.ticketUrl.split('/').pop()}`);
  const { haus, fertig } = baueHaus({ ...MIT_VERSAND, GAESTE_SEITE: 'https://seite.example.org/' });
  const { briefe } = await waehrendDesVersands({ geschieht: async () => {}, versand: async () => {
    await haus.buche({ name: 'Paul Beispiel', date: DIENSTAG, time: '12:00', guests: 2, kontakt: { email: 'paul@example.org' } }, HEUTE, 'https://dienst.example.org');
    await fertig();
  } });
  const { htmlContent: html = '', textContent: text = '' } = JSON.parse(briefe.find(brief => brief.includes('paul@example.org')) || '{}');
  const links = inhalt => [...inhalt.matchAll(/https:\/\/seite\.example\.org[^"\s]*/g)].map(fund => fund[0]).join();
  check('Bestaetigung an den Gast: die naechsten Abende fuehren zu ihrer Kachel auf der Gaesteseite',
    erwartet.length > 0 && links(html) === erwartet.join() && links(text) === erwartet.join(), `${links(html)} | ${links(text)}`);
  check('Bestaetigung an den Gast: kein "undefined" und kein leerer Link', Boolean(html && text) && !/undefined|href=""/.test(html + text));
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
  {
    // Und wenn die eigenen Eventseiten ihn weiter verlinken? "Entfernt." heisst
    // entfernt: er kommt nicht von selbst zurueck, und niemand hoert von einem
    // "neuen Abend" oder von einem, der fehlt. Ein anderer kommt sehr wohl.
    const { haus, db, fertig } = baueHaus(MIT_VERSAND);
    zweiAbende(db);
    await haus.pushHausAnmelden({ endpunkt: 'https://geraete.example.org/tresen', geraet: 'tresen' });
    const verlinkt = ['test-abend-2'];
    const seite = adresse => (adresse === 'https://www.eugen.family/event/'
      ? verlinkt.map(kennung => `<a href="https://www.ticketist.io/events/${kennung}">Tickets</a>`).join('') : eventseite(adresse));
    const durchgang = async () => {
      setzeEinstellung(db, 'pushHausLetzte', null);
      const { ziele } = await waehrendDesVersands({ seite, geschieht: async () => {}, versand: async () => { await haus.wartelisteAuffrischen(); await fertig(); } });
      const { fehlen = [], aufSeiten = 0 } = lieseEinstellung(db, 'abgleich') || {};
      return `${titel(db)} | ${lieseEinstellung(db, 'pushHausLetzte')?.titel || 'keine Meldung'} | es fehlt: ${fehlen.join() || 'nichts'} von ${aufSeiten} | gelesen: ${ziele.includes('https://www.eugen.family/event/')}`;
    };
    check('Programm: Vorbereitung - der Abend steht da und ist verlinkt',
      await durchgang() === `${ABEND}:Gelesen ${ABEND},test-abend-2:Gelesen test-abend-2 | keine Meldung | es fehlt: nichts von 1 | gelesen: true`, titel(db));
    await haus.kennungEntfernen('test-abend-2');
    for (const wann of ['zu Mittag', 'am naechsten Morgen']) {
      const ist = await durchgang();
      check(`Programm: ein hergegebener Abend bleibt weg, auch wenn die eigene Eventseite ihn verlinkt (${wann})`,
        ist === `${ABEND}:Gelesen ${ABEND} | keine Meldung | es fehlt: nichts von 1 | gelesen: true`, ist);
    }
    verlinkt.push('test-abend-3');
    const neuer = await durchgang();
    check('Programm: ein wirklich neuer Abend kommt weiterhin von selbst dazu, mit Meldung',
      neuer === `${ABEND}:Gelesen ${ABEND},test-abend-3:Gelesen test-abend-3 | Neuer Abend auf der Seite | es fehlt: nichts von 1 | gelesen: true`, neuer);
    // Nimmt ihn das Haus ueber den Link wieder auf, ist er da und bleibt - und
    // zaehlt beim Abgleich wieder mit.
    const nimmAuf = kennung => waehrendDesVersands({ seite, geschieht: async () => {}, versand: async () => { await haus.kennungAufnehmen({ link: `https://www.ticketist.io/events/${kennung}` }); await fertig(); } });
    await nimmAuf('test-abend-2');
    const wieder = await durchgang();
    check('Programm: ueber den Link laesst er sich wieder aufnehmen, und dann bleibt er',
      wieder === `${ABEND}:Gelesen ${ABEND},test-abend-2:Gelesen test-abend-2,test-abend-3:Gelesen test-abend-3 | keine Meldung | es fehlt: nichts von 2 | gelesen: true`, wieder);
    // Zwei hergegeben, einer davon wieder aufgenommen: der andere bleibt weg.
    for (const kennung of ['test-abend-2', 'test-abend-3']) await haus.kennungEntfernen(kennung);
    await nimmAuf('test-abend-3');
    const einer = await durchgang();
    check('Programm: wer einen von zweien wieder aufnimmt, bekommt den anderen nicht dazu',
      einer === `${ABEND}:Gelesen ${ABEND},test-abend-3:Gelesen test-abend-3 | keine Meldung | es fehlt: nichts von 1 | gelesen: true`, einer);
    // Der taegliche Abgleich von aussen (check-termine-live.mjs) kennt nur, was
    // der Dienst oeffentlich sagt.
    const { ergebnis: auskunft } = await waehrendDesVersands({ seite, geschieht: async () => {}, versand: async () => { const antwort = await haus.termine(); await fertig(); return antwort; } });
    check('Programm: welche Abende das Haus hergegeben hat, steht in der Auskunft - sonst fehlten sie dem taeglichen Abgleich jeden Morgen',
      JSON.stringify(auskunft.entfernt) === '["test-abend-2"]', JSON.stringify(auskunft.entfernt));
  }
}
{
  // Zwei Durchgaenge ueberschneiden sich: der erste haengt an der ersten
  // Seite, inzwischen liest ein zweiter alles neu. Was der spaeter begonnene
  // gelesen hat, bleibt stehen - auch wenn der erste erst danach fertig wird.
  const { haus, db, fertig } = baueHaus();
  legeAbendAn(db);
  let fassung = 'frueher';
  await waehrendDesVersands({
    bei: `/events/${ABEND}`,
    seite: adresse => (adresse.endsWith(`/events/${ABEND}`)
      ? `window.event = ${JSON.stringify({ id: 1, name: `Gelesen ${fassung}`, startAt: '2027-01-20T20:00:00+01:00', canTicketsBePurchased: false })};` : '{}'),
    geschieht: async () => {
      uhrAuf(`${HEUTE}T09:00:05Z`);
      fassung = 'spaeter';
      await haus.wartelisteAuffrischen();
      fassung = 'frueher';
    },
    versand: async () => { await haus.wartelisteAuffrischen(); await fertig(); }
  });
  uhrAuf(`${HEUTE}T09:00:00Z`);
  const titel = lieseEinstellung(db, 'termine')[ABEND].termin.title;
  check('Programm: ein frueher begonnener Durchgang ueberschreibt nicht, was ein spaeterer gelesen hat', titel === 'Gelesen spaeter', titel);
}
// Und bekommt einer der beiden nicht alles zu lesen, zaehlt jede Angabe fuer
// sich: am Ende steht da, was wirklich gelesen wurde, und davon das Juengste -
// gleich, wer zuerst begann und wer zuletzt fertig wurde. Alles, was der
// Ticketdienst hier antwortet, traegt die Sekunde, in der gefragt wurde.
for (const [fehlt, luecke] of [['nichts', 0], ['Seite', 1], ['Seite', 2], ['Verkaufszahl', 1], ['Verkaufszahl', 2], ['Kategorien', 1], ['Kategorien', 2]]) {
  for (const reihenfolge of [[1, 2], [2, 1]]) {
    const { haus, db, fertig } = baueHaus();
    legeAbendAn(db);
    await fertig();
    const beginn = Date.parse(`${HEUTE}T09:00:00Z`);
    const nach = sekunden => uhrAuf(new Date(beginn + sekunden * 1000).toISOString());
    const juengste = { Seite: 0, Verkaufszahl: 0, Kategorien: 0 };
    const tore = [];
    let laeuft = 0;
    const ohneNetz = globalThis.fetch;
    globalThis.fetch = async ziel => {
      const adresse = String(ziel);
      const was = adresse.endsWith(`/events/${ABEND}`) ? 'Seite' : adresse.includes('/api/events/') ? 'Verkaufszahl' : adresse.includes('ticket-categories') ? 'Kategorien' : '';
      if (!was) return new Response('{}');
      const um = 1 + (Date.now() - beginn) / 1000;
      // An der Seite des Abends wartet jeder Durchgang, bis er an der Reihe ist.
      if (was === 'Seite') { const nr = tore.length + 1; await new Promise(auf => { tore.push(auf); }); laeuft = nr; }
      if (was === fehlt && laeuft === luecke) return new Response('kaputt', { status: 503 });
      juengste[was] = Math.max(juengste[was], um);
      return new Response({
        Seite: `window.event = ${JSON.stringify({ id: 1, name: `Sekunde ${um}`, startAt: '2027-01-20T20:00:00+01:00', canTicketsBePurchased: false })};`,
        Verkaufszahl: JSON.stringify({ ticketCount: um }),
        Kategorien: JSON.stringify({ items: [{ name: 'Platz', price: 10, availableTicketQuantity: um, event: { id: 1 } }] })
      }[was]);
    };
    const durchgaenge = [];
    for (const sekunde of [0, 2]) {
      nach(sekunde);
      durchgaenge.push(haus.wartelisteAuffrischen());
      while (tore.length < durchgaenge.length) await new Promise(weiter => { setImmediate(weiter); });
    }
    for (const [n, nr] of reihenfolge.entries()) { nach(4 + 2 * n); tore[nr - 1](); await durchgaenge[nr - 1]; }
    await fertig();
    globalThis.fetch = ohneNetz;
    uhrAuf(`${HEUTE}T09:00:00Z`);
    const { termin, verkauft, preise, geholtAm } = lieseEinstellung(db, 'termine')[ABEND];
    const ist = `${termin.title} ${verkauft} ${preise?.[0]?.frei} ${(geholtAm - beginn) / 1000}`;
    const soll = `Sekunde ${juengste.Seite} ${juengste.Verkaufszahl} ${juengste.Kategorien} 2`;
    check(`Programm: zwei Durchgaenge, ${luecke ? `im ${luecke}. fehlt: ${fehlt}` : 'beide lesen alles'}, zuletzt fertig der ${reihenfolge[1]}. - es steht da, was zuletzt gelesen wurde`, ist === soll, `${ist} statt ${soll}`);
  }
}
{
  // Was der Ticketdienst nacheinander sagt, und was davon stehen bleibt. Der
  // Abgleich nimmt den Abend auf, ohne nach den Kategorien zu fragen; das holt
  // der naechste Besuch der Eventseite nach. Bekommt er nichts, fragt nicht
  // jeder weitere Besuch wieder. Und was einmal gelesen ist, verdraengt weder
  // eine leere Antwort noch eine kleinere Verkaufszahl.
  const { haus, db, fertig } = baueHaus();
  await fertig();
  setzeEinstellung(db, 'eigeneKennungen', [ABEND]);
  let kategorien = '';
  let verkauft = 40;
  const seite = adresse => {
    if (adresse === 'https://www.eugen.family/event/') return `<a href="https://www.ticketist.io/events/${ABEND}">Tickets</a>`;
    if (adresse.endsWith(`/events/${ABEND}`)) return `window.event = ${JSON.stringify({ id: 1, name: 'Testabend', startAt: '2027-01-20T20:00:00+01:00', canTicketsBePurchased: true })};`;
    if (adresse.includes('/api/events/')) return JSON.stringify({ ticketCount: verkauft });
    return adresse.includes('ticket-categories') ? kategorien : '{}';
  };
  for (const [was, uhr, antwort, zahl, soll] of [
    ['der Abgleich nimmt ihn auf', '09:00', '', 40, '1-mal gefragt, frei: nicht gefragt, hoechstens verkauft: 40'],
    ['ein Besuch fragt nach den Kategorien und bekommt nichts', '09:01', '', 40, '1-mal gefragt, frei: keine Antwort, hoechstens verkauft: 40'],
    ['der naechste Besuch fragt nicht wieder', '09:02', '', 40, '0-mal gefragt, frei: keine Antwort, hoechstens verkauft: 40'],
    ['am Abend sind sie da', '21:30', '{"items":[{"name":"Platz","price":10,"availableTicketQuantity":5,"event":{"id":1}}]}', 40, '1-mal gefragt, frei: 5, hoechstens verkauft: 40'],
    ['am naechsten Tag kommt eine leere Antwort, und es sind weniger verkauft', '34:00', '{"items":[]}', 35, '1-mal gefragt, frei: 5, hoechstens verkauft: 40']
  ]) {
    const [stunden, minuten] = uhr.split(':').map(Number);
    uhrAuf(new Date(Date.parse(`${HEUTE}T00:00:00Z`) + (stunden * 60 + minuten) * 60000).toISOString());
    [kategorien, verkauft] = [antwort, zahl];
    // Die fest eingebauten Abende gelten als eben gelesen: es geht um diesen.
    setzeEinstellung(db, 'termine', { ...lieseEinstellung(db, 'termine'), ...Object.fromEntries(KENNUNGEN.map(kennung => [kennung, { geholtAm: Date.now(), termin: null }])) });
    const { ziele } = await waehrendDesVersands({ seite, geschieht: async () => {}, versand: async () => {
      await (uhr === '09:00' ? haus.wartelisteAuffrischen() : haus.termine());
      await fertig();
    } });
    const { preise, verkauftMax } = lieseEinstellung(db, 'termine')[ABEND];
    const frei = preise === undefined ? 'nicht gefragt' : preise === null ? 'keine Antwort' : preise[0]?.frei;
    const ist = `${ziele.filter(ziel => ziel.endsWith(`/events/${ABEND}`)).length}-mal gefragt, frei: ${frei}, hoechstens verkauft: ${verkauftMax}`;
    check(`Programm, ein Abend ueber zwei Tage: ${was}`, ist === soll, ist);
  }
  uhrAuf(`${HEUTE}T09:00:00Z`);
}
{
  // Das Haus nimmt einen Abend auf. Waehrend der Dienst dazu noch die
  // Verkaufszahl holt, gibt es ihn wieder her (zwei Geraete, zwei Haende).
  // Danach steht er entweder in der Liste UND im Programm - oder nirgends.
  const { haus, db, fertig } = baueHaus();
  await fertig();
  const NEU = 'test-abend-3';
  await waehrendDesVersands({
    bei: 'ticketist',
    seite: adresse => (adresse.endsWith(`/events/${NEU}`)
      ? `window.event = ${JSON.stringify({ id: 1, name: 'Aufgenommen', startAt: '2027-01-20T20:00:00+01:00', canTicketsBePurchased: true })};` : '{}'),
    geschieht: async () => {},
    versand: async () => {
      const mitUnterbrechung = globalThis.fetch;
      let abrufe = 0;
      globalThis.fetch = async (...ruf) => { abrufe += 1; if (abrufe === 2) await haus.kennungEntfernen(NEU); return mitUnterbrechung(...ruf); };
      const aufgenommen = await haus.kennungAufnehmen({ link: `https://www.ticketist.io/events/${NEU}` });
      check('Programm: Vorbereitung - aufgenommen, und dazwischen kam der zweite Handgriff', aufgenommen.ok === true && abrufe >= 2, `${JSON.stringify(aufgenommen).slice(0, 120)} ${abrufe}`);
      globalThis.fetch = mitUnterbrechung;
      await fertig();
    }
  });
  const [inDerListe, imProgramm] = [(lieseEinstellung(db, 'eigeneKennungen') || []).includes(NEU), Boolean((lieseEinstellung(db, 'termine') || {})[NEU])];
  check('Programm: ein Abend steht in der Liste des Hauses und im Programm - oder in beiden nicht', inDerListe === imProgramm, `${inDerListe}/${imProgramm}`);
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

{
  // Zwei Erinnerungen in einem Lauf: waehrend der ersten SMS sagt der zweite
  // Gast ab. An ihn geht keine mehr.
  const { haus, db, fertig } = baueHaus({ ...MIT_VERSAND, BREVO_ABSENDER: '' });
  await haus.setzeSms(true);
  await waehrendDesVersands({ geschieht: async () => {}, versand: async () => {
    for (const [name, telefon] of [['Rolf', '0660 4444447'], ['Romy', '0660 4444451']]) {
      await haus.buche({ name: `${name} Beispiel`, date: DIENSTAG, time: '12:00', guests: 2, kontakt: { telefon } }, HEUTE, '');
    }
    await fertig();
  } });
  const romy = reservierungen(db).find(party => party.name === 'Romy Beispiel');
  const { ergebnis, briefe } = await waehrendDesVersands({ geschieht: () => haus.gastAbsage(romy.token), versand: () => haus.erinnere(DIENSTAG, '11:05') });
  await fertig();
  check('Erinnerung: wer absagt, bevor er drankommt, bekommt keine SMS mehr',
    ergebnis.faellig === 2 && ergebnis.gesendet === 1 && briefe.length === 1 && briefe[0].includes('4444447'), `${JSON.stringify(ergebnis)} ${briefe.length}`);
}
{
  // Zwei Laeufe zugleich: der zweite beginnt, waehrend die erste SMS des
  // ersten hinausgeht. Jeder Gast bekommt trotzdem nur eine.
  const { haus, db, fertig } = baueHaus({ ...MIT_VERSAND, BREVO_ABSENDER: '' });
  await haus.setzeSms(true);
  await waehrendDesVersands({ geschieht: async () => {}, versand: async () => {
    for (const [name, telefon] of [['Rolf', '0660 4444447'], ['Romy', '0660 4444451'], ['Rita', '0660 4444452']]) {
      await haus.buche({ name: `${name} Beispiel`, date: DIENSTAG, time: '12:00', guests: 2, kontakt: { telefon } }, HEUTE, '');
    }
    await fertig();
  } });
  const { ergebnis, briefe } = await waehrendDesVersands({ geschieht: () => haus.erinnere(DIENSTAG, '11:05'), versand: () => haus.erinnere(DIENSTAG, '11:05') });
  await fertig();
  const jeNummer = ['4444447', '4444451', '4444452'].map(nummer => briefe.filter(brief => brief.includes(nummer)).length).join();
  check('Erinnerung: laufen zwei zugleich, bekommt jeder Gast trotzdem nur eine SMS',
    ergebnis.faellig === 3 && jeNummer === '1,1,1' && reservierungen(db).every(party => Boolean(party.erinnertUm)), `${jeNummer} ${JSON.stringify(ergebnis)}`);
}
{
  // Die Mittagskarte am Montag: waehrend der ersten Mail meldet sich der
  // zweite Empfaenger ab.
  const { haus, db, fertig } = baueHaus(MIT_VERSAND);
  await waehrendDesVersands({ geschieht: async () => {}, versand: async () => {
    for (const email of ['ralf@example.org', 'resi@example.org']) await haus.newsletterAnmeldung({ email, einwilligung: true, liste: 'mittagskarte' }, 'https://dienst.example.org');
    await fertig();
  } });
  const anmeldungen = () => db.prepare('SELECT email, token FROM newsletter ORDER BY email').all();
  for (const { token } of anmeldungen()) await haus.newsletterJa(token);
  await haus.setzeMenueplan({ montag: HEUTE, preise: { mittag: '12,50' }, tage: Array.from({ length: 5 }, () => ({ gerichte: [{ name: 'Testgericht', beilage: 'Reis' }] })) });
  const resi = anmeldungen()[1];
  const { ergebnis, briefe } = await waehrendDesVersands({ geschieht: () => haus.newsletterWeg(resi.token), versand: () => haus.wochenkarteVersand('https://dienst.example.org') });
  await fertig();
  check('Mittagskarte per Mail: wer sich abmeldet, bevor er drankommt, bekommt keine mehr',
    ergebnis.ok === true && ergebnis.versendet === 1 && briefe.length === 1 && briefe[0].includes('ralf@example.org') && anmeldungen().length === 1, `${JSON.stringify(ergebnis)} ${briefe.length}`);
}

// ---- 3m. Die Kueche und der Bildschirm am Eingang bekommen nur, was sie zeigen -----------
{
  const SCHLUESSEL = 'nur-fuer-diese-pruefung';
  const { haus, db, env, ctx, geraet, fertig } = baueHaus({ HAUS_TOKEN: SCHLUESSEL });
  const [wirt, schirm, kueche] = ['haus', 'schirm', 'kueche'].map(geraet);
  await haus.setzeTakeawayKarte('Testgericht mit Reis 12,50');
  await haus.buche({ name: 'Sara Beispiel', date: HEUTE, time: '12:00', guests: 2, wunsch: 'Kinderstuhl bitte', kontakt: { email: 'sara@example.org', telefon: '0660 4444448' } }, HEUTE, '');
  await haus.bestelleTakeaway({ name: 'Tim Beispiel', telefon: '0660 4444449', email: 'tim@example.org', datum: DIENSTAG, abholung: '12:30', posten: [{ id: 'g1', menge: 1 }] }, HEUTE, '20:00');
  const angemeldet = await haus.pushAnmelden(bestellungen(db)[0].token, { endpunkt: 'https://geraete.example.org/tim' });
  legeAbendAn(db);
  await warteAuf(haus, 'Vera');
  const bisher = wirt.gesendet.length;
  const mittags = await haus.wartelisteEintragen({ name: 'Nils Beispiel', email: 'nils@example.org', datum: MITTWOCH, personen: 2 });
  check('Rollen: Vorbereitung - eine Meldung aufs Telefon ist bestellt, auf beiden Wartelisten steht jemand, und das Haus erfaehrt es sofort',
    angemeldet.ok === true && mittags.ok === true && wirt.gesendet.length === bisher + 1 && wirt.gesendet.at(-1).includes('nils@example.org') && wirt.gesendet.at(-1).includes('vera@example.org'));
  await haus.anfrageAnnehmen({ art: 'feste', name: 'Ulla Beispiel', email: 'ulla@example.org', betreff: 'Fest', zeilen: ['Zwanzig Gaeste'], einwilligung: true });
  await fertig();
  const bestellung = (await haus.stand()).takeaway[0];
  // Was in den beiden schmalen Staenden nie stehen darf.
  const GEHEIM = ['sara@example.org', '4444448', 'tim@example.org', '4444449', 'Kinderstuhl', 'ulla@example.org', 'Ulla', 'nils@example.org', 'vera@example.org'];
  const letzter = einGeraet => JSON.parse(einGeraet.gesendet.at(-1)).stand;
  check('Rollen: Vorbereitung - die Wirt-Ansicht bekommt alles davon',
    wirt.gesendet.length === kueche.gesendet.length && schirm.gesendet.length === kueche.gesendet.length && kueche.gesendet.length >= 3
    && GEHEIM.every(spur => wirt.gesendet.at(-1).includes(spur)), GEHEIM.filter(spur => !wirt.gesendet.at(-1).includes(spur)).join());
  check('Kueche: jede Aenderung bringt ihr ihren Stand - die Bestellung mit Gericht und Namen',
    letzter(kueche).rolle === 'kueche' && letzter(kueche).takeaway.length === 1 && letzter(kueche).takeaway[0].name === 'Tim Beispiel'
    && letzter(kueche).takeaway[0].posten[0].name === 'Testgericht mit Reis', kueche.gesendet.at(-1).slice(0, 200));
  check('Kueche: keine Reservierung, keine Anfrage, keine Nummer, keine Adresse - in keiner einzigen Meldung',
    !kueche.gesendet.some(text => [...GEHEIM, 'Sara'].some(spur => text.includes(spur))) && !('parties' in letzter(kueche)) && !('anfragen' in letzter(kueche)));
  // Ein neues Feld an der Bestellung soll hier auffallen, bevor es in der Kueche haengt.
  check('Kueche: von einer Bestellung bekommt sie genau das, was sie zum Kochen braucht',
    Object.keys(letzter(kueche).takeaway[0]).sort().join() === 'abholzeit,date,eingegangen,eng,id,lauf,name,nummer,posten,status,summe,vorbestellung', Object.keys(letzter(kueche).takeaway[0]).sort().join());
  check('Die Adresse fuer Tims Meldung verlaesst den Dienst nicht', bestellungen(db)[0].push?.endpunkt === 'https://geraete.example.org/tim'
    && ![wirt, schirm, kueche].some(einGeraet => einGeraet.gesendet.some(text => text.includes('geraete.example.org'))));
  check('Kueche: auch der Schluessel zur Seite des Gastes bleibt draussen', !kueche.gesendet.some(text => text.includes('"token"')));
  check('Bildschirm: der Name schon, der Wunsch des Gastes und seine Erreichbarkeit nicht',
    letzter(schirm).parties[0].name === 'Sara Beispiel' && !('notiz' in letzter(schirm).parties[0]) && !schirm.gesendet.some(text => GEHEIM.some(spur => text.includes(spur))));
  // Ein Geraet, das sich jetzt erst anhaengt: seine Begruessung ist schon der Stand.
  const [wirtNeu, schirmNeu, kuecheNeu] = ['haus', 'schirm', 'kueche'].map(geraet);
  check('Begruessung: die Wirt-Ansicht bekommt zum Start alles', GEHEIM.every(spur => wirtNeu.start.includes(spur)) && JSON.parse(wirtNeu.start).art === 'start');
  check('Begruessung: Kueche und Bildschirm bekommen schon zum Start nur ihren Stand',
    JSON.parse(kuecheNeu.start).stand.takeaway.length === 1 && JSON.parse(schirmNeu.start).stand.parties.length === 1
    && ![...GEHEIM, 'Sara', '"token"'].some(spur => kuecheNeu.start.includes(spur)) && !GEHEIM.some(spur => schirmNeu.start.includes(spur)), kuecheNeu.start.slice(0, 160));
  // Und wer er ist, sagt die Adresse, mit der er sich anhaengt - nur mit Schluessel.
  const haengeAn = frage => dienst.fetch(new Request(`https://dienst.example.org/api/live?${frage}`, { headers: { Upgrade: 'websocket' } }), env);
  const abgewiesen = await haengeAn('rolle=kueche&token=falsch');
  check('Draht: ohne den richtigen Schluessel haengt sich niemand an', abgewiesen.status === 401 && ctx.getWebSockets().length === 6, `${abgewiesen.status} ${ctx.getWebSockets().length}`);
  const angehaengt = await haengeAn(`rolle=kueche&token=${SCHLUESSEL}`);
  const ausDerFerne = ctx.getWebSockets().at(-1);
  haus.webSocketMessage(ausDerFerne);
  check('Draht: mit Schluessel und "rolle=kueche" ist es die Kueche, auch bei der naechsten Meldung',
    angehaengt.status === 101 && ausDerFerne.gesendet.length === 2 && ausDerFerne.gesendet.every(text => JSON.parse(text).stand.rolle === 'kueche'), `${angehaengt.status} ${ausDerFerne.gesendet.length}`);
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
  check('Kueche: was sie nicht sieht, ist trotzdem da', bestellung.telefon.includes('4444449'));
}

{
  // Eine Zeile mit Feldern, an die hier niemand gedacht hat - aus einer
  // aelteren Fassung oder aus der Seite im Haus. Der Bildschirm im Eingang
  // haengt fuer alle sichtbar: er bekommt nur, was er zeigt.
  const { haus, geraet, fertig } = baueHaus();
  const [wirt, schirm] = ['haus', 'schirm'].map(geraet);
  await haus.lege({ id: 'haus-1', name: 'Uwe Beispiel', date: HEUTE, time: '12:00', guests: 2, status: 'offen', tableIds: ['a1'], arrived: '11:58', left: null,
    email: 'uwe@example.org', telefon: '0660 4444452', wunsch: 'Kinderstuhl', kontakt: { email: 'uwe@example.org', telefon: '0660 4444452' }, notiz: 'Geburtstag', token: 'geheim-1', vermerk: 'Stammgast' });
  await fertig();
  const amSchirm = JSON.parse(schirm.gesendet.at(-1)).stand.parties[0];
  check('Bildschirm: von einer Reservierung bekommt er genau neun Angaben, was immer sonst in der Zeile steht',
    JSON.stringify(amSchirm) === JSON.stringify({ id: 'haus-1', name: 'Uwe Beispiel', date: HEUTE, time: '12:00', guests: 2, tableIds: ['a1'], status: 'offen', arrived: '11:58', left: null })
    && !['uwe@', '4444452', 'Kinderstuhl', 'Geburtstag', 'geheim-1', 'Stammgast'].some(spur => schirm.gesendet.at(-1).includes(spur)) && wirt.gesendet.at(-1).includes('Stammgast'), JSON.stringify(amSchirm));

  // Die letzte Meldung an die Geraete traegt den Namen eines Gastes. Sie gilt
  // zwanzig Minuten - auch dann, wenn das Aufraeumen erst in der Nacht kommt.
  const { haus: melder, db } = baueHaus();
  setzeEinstellung(db, 'pushHausLetzte', { titel: 'Neue Reservierung', text: 'Uta Beispiel · 2 Personen', datum: DIENSTAG, um: `${HEUTE}T09:00:00Z` });
  await melder.lege({ id: 'uta', name: 'Uta Beispiel', date: DIENSTAG, time: '12:00', guests: 2, status: 'offen', tableIds: [], arrived: null, left: null });
  const gezeigt = {};
  const gezaehlt = {};
  for (const minute of ['20', '21']) {
    uhrAuf(`${HEUTE}T09:${minute}:00Z`);
    const stand = await melder.pushHausStand();
    gezeigt[minute] = stand.letzte?.text || null;
    gezaehlt[minute] = stand.offen;
  }
  uhrAuf(`${HEUTE}T09:00:00Z`);
  check('Letzte Meldung: nach zwanzig Minuten gibt der Dienst sie nicht mehr heraus', gezeigt['20'] === 'Uta Beispiel · 2 Personen' && gezeigt['21'] === null, JSON.stringify(gezeigt));
  check('Letzte Meldung: die Zahl am App-Symbol gilt fuer den gemeldeten Tag, danach wieder fuer heute', gezaehlt['20'] === 1 && gezaehlt['21'] === 0, JSON.stringify(gezaehlt));
}

// ---- 3n. Die Antworten aus der Mail: erst fragen, dann handeln ---------------------------
//
// Ein Mailprogramm, das Links vorab prueft, ruft alle drei auf. Bis 22.12.2026
// war der Gast damit ausgetragen. Und mit "kein Bedarf" ebenso aus dem Spiel:
// verstaendigt wird nur, wer wartet.
{
  const { haus, db, env, fertig } = baueHaus();
  legeAbendAn(db);
  for (const wer of ['Vera', 'Willi']) await warteAuf(haus, wer);
  await fertig();
  const stehen = () => lieseEinstellung(db, 'eventWarteliste').map(e => `${e.email.split('@')[0]}:${e.status}:${e.rueckmeldung?.von || ''}`).join();
  const [vera, willi] = lieseEinstellung(db, 'eventWarteliste');
  const unberuehrt = 'vera:wartet:,willi:wartet:';
  // Der Link aus der Mail - und dasselbe Formular, das die Seite dann zeigt.
  const ziel = (token, art) => `https://dienst.example.org/warteliste/antwort?t=${encodeURIComponent(token)}&a=${encodeURIComponent(art)}`;
  const rufe = async (adresse, wie = {}) => { const antwort = await dienst.fetch(new Request(adresse, wie), env); return { status: antwort.status, text: await antwort.text() }; };
  const oeffne = (token, art) => rufe(ziel(token, art));
  const druecke = (token, art) => rufe(`https://dienst.example.org/warteliste/antwort?a=${encodeURIComponent(art)}`, { method: 'POST', body: new URLSearchParams({ t: token }) });
  for (const [art, titel, knopf] of [
    ['gebucht', 'Hast du gebucht?', 'Ja, ich habe gebucht'],
    ['kein_bedarf', 'Brauchst du keine Karten mehr?', 'Ja, brauche keine mehr'],
    ['austragen', 'Von der Warteliste austragen', 'Ja, austragen']
  ]) {
    const frage = await oeffne(vera.token, art);
    check(`Antwort "${art}": der Aufruf allein aendert nichts - er zeigt einen Knopf`,
      frage.status === 200 && frage.text.includes(`<h1>${titel}</h1>`)
      && frage.text.includes(`<form method="post" action="/warteliste/antwort?a=${art}">`) && frage.text.includes(`<input type="hidden" name="t" value="${vera.token}">`)
      && frage.text.includes(`<button type="submit">${knopf}</button>`) && stehen() === unberuehrt, stehen());
    // Manche fragen vorab nur nach den Kopfzeilen.
    const nurKopf = await rufe(ziel(vera.token, art), { method: 'HEAD' });
    check(`Antwort "${art}": auch eine Anfrage nur nach den Kopfzeilen aendert nichts`, nurKopf.status === 405 && stehen() === unberuehrt, `${nurKopf.status} ${stehen()}`);
    const boese = await oeffne('"><script>alert(1)</script>', art);
    check(`Antwort "${art}": was in der Adresse steht, steht nie ungeschuetzt in der Seite`, boese.status === 200 && !boese.text.includes('<script') && boese.text.includes('value="&quot;&gt;&lt;script&gt;'));
  }
  for (const art of ['', 'loeschen', 'constructor', '__proto__']) {
    const [geoeffnet, gedrueckt] = [await oeffne(vera.token, art), await druecke(vera.token, art)];
    check(`Antwort "${art}" gibt es nicht`, [geoeffnet, gedrueckt].every(a => a.status === 404 && a.text.includes('Das ging nicht')) && stehen() === unberuehrt, `${geoeffnet.status}/${gedrueckt.status} ${stehen()}`);
  }
  const gebucht = [await druecke(willi.token, 'gebucht'), await druecke(willi.token, 'gebucht')];
  check('Gebucht: erst der Knopf vermerkt es, und zweimal gedrueckt schadet nicht',
    gebucht.every(a => a.status === 200 && a.text.includes('Danke, gute Wahl')) && stehen() === 'vera:wartet:,willi:gebucht:gast', stehen());
  const ohneBedarf = await druecke(willi.token, 'kein_bedarf');
  check('Kein Bedarf: ebenso', ohneBedarf.status === 200 && ohneBedarf.text.includes('Alles klar') && stehen() === 'vera:wartet:,willi:kein_bedarf:gast', stehen());
  const weg = await druecke(vera.token, 'austragen');
  check('Austragen: erst der Knopf loescht den Eintrag', weg.status === 200 && weg.text.includes('Ausgetragen') && stehen() === 'willi:kein_bedarf:gast', stehen());
  // Wer zweimal drueckt, sieht die zweite Antwort: sie darf nicht nach Fehler klingen.
  for (const token of [vera.token, '']) {
    const nochmal = await druecke(token, 'austragen');
    check(`Austragen: ${token ? 'ein zweites Mal' : 'ohne Schluessel'} gibt es nichts auszutragen - und die Seite sagt das ruhig`,
      nochmal.status === 404 && nochmal.text.includes('keinen Eintrag mehr') && !nochmal.text.includes('Das ging nicht') && stehen() === 'willi:kein_bedarf:gast', stehen());
  }
}
{
  // Wer schon verstaendigt war oder "kein Bedarf" sagte und sich neu
  // eintraegt, will wieder warten. Bis 23.12.2026 las er "du stehst schon auf
  // der Liste, wir melden uns" - und bekam nie wieder etwas.
  const { haus, db, fertig } = baueHaus(MIT_VERSAND);
  legeAbendAn(db);
  const DIENST = 'https://dienst.example.org';
  const traegtSichEin = (vorname, mehr = {}) => haus.eventWartelisteEintragen(
    { name: `${vorname} Beispiel`, email: `${vorname.toLowerCase()}@example.org`, personen: 2, wege: [ABEND], ...mehr }, 'gast', DIENST);
  const liste = () => lieseEinstellung(db, 'eventWarteliste');
  const steht = () => liste().map(e => `${e.email.split('@')[0]}:${e.status}:${e.personen}:${e.mails.length}`).join();
  await waehrendDesVersands({ geschieht: async () => {}, versand: async () => {
    for (const wer of ['Vera', 'Willi', 'Xaver']) await traegtSichEin(wer);
    await fertig();
    await haus.eventWartelisteAktion({ art: 'mail_alle', weg: ABEND }, DIENST);
    await traegtSichEin('Yara');
  } });
  const [vera, willi, xaver] = liste();
  await haus.eventWartelisteAntwort(vera.token, 'kein_bedarf');
  await haus.eventWartelisteAktion({ art: 'notiz', id: vera.id, notiz: 'nur Kategorie 1' });
  await haus.eventWartelisteAntwort(willi.token, 'gebucht');
  check('Neu eintragen: Vorbereitung', steht() === 'vera:kein_bedarf:2:1,willi:gebucht:2:1,xaver:informiert:2:1,yara:wartet:2:0', steht());
  const { ergebnis: antworten, briefe } = await waehrendDesVersands({ geschieht: async () => {}, versand: async () => {
    const alle = [];
    for (const [wer, mehr] of [['Vera', { personen: 4 }], ['Willi', {}], ['Xaver', {}], ['Yara', { personen: 9 }]]) alle.push(await traegtSichEin(wer, mehr));
    await fertig();
    return alle;
  } });
  check('Neu eintragen: wer verstaendigt war, gebucht hatte oder keinen Bedarf, wartet wieder - hinten, mit der neuen Kartenzahl',
    steht() === 'yara:wartet:2:0,vera:wartet:4:1,willi:wartet:2:1,xaver:wartet:2:1' && antworten.slice(0, 3).every(a => a.neu.length === 1 && a.schon.length === 0), steht());
  check('Neu eintragen: wer ohnehin wartet, behaelt seinen Platz und seine Angaben', antworten[3].schon.length === 1 && antworten[3].neu.length === 0);
  check('Neu eintragen: die Links in den frueheren Mails stimmen weiter, und die Notiz des Hauses bleibt',
    [vera, willi, xaver].every(alt => liste().some(e => e.id === alt.id && e.token === alt.token && e.rueckmeldung === null)) && liste()[1].notiz === 'nur Kategorie 1');
  check('Neu eintragen: jeder der drei bekommt eine Bestaetigung', briefe.length === 3 && ['vera', 'willi', 'xaver'].every((wer, n) => briefe[n].includes(`${wer}@example.org`)), String(briefe.length));
  const runde = await waehrendDesVersands({ geschieht: async () => {}, versand: () => haus.eventWartelisteAktion({ art: 'mail_alle', weg: ABEND }, DIENST) });
  check('Neu eintragen: beim naechsten "alle verstaendigen" sind sie dabei', runde.ergebnis.gesendet === 4 && steht() === 'yara:informiert:2:1,vera:informiert:4:2,willi:informiert:2:2,xaver:informiert:2:2', steht());
}
{
  // Zu Mittag geht es von selbst: ein Tisch wird frei, der Erste bekommt eine
  // Mail. War jemand schneller und er traegt sich neu ein, kommt er beim
  // naechsten freien Tisch wieder dran.
  const { haus, db, fertig } = baueHaus(MIT_VERSAND);
  const eintragen = (vorname, personen = 2) => haus.wartelisteEintragen({ name: `${vorname} Beispiel`, email: `${vorname.toLowerCase()}@example.org`, datum: MITTWOCH, personen });
  const steht = () => lieseEinstellung(db, 'warteliste').map(e => `${e.email.split('@')[0]}:${e.status}:${e.personen}`).join();
  await waehrendDesVersands({ geschieht: async () => {}, versand: async () => {
    for (const vorname of ['Kira', 'Karl', 'Kuno']) await haus.buche({ name: `${vorname} Beispiel`, date: MITTWOCH, time: '12:00', guests: 2, kontakt: { email: `${vorname.toLowerCase()}@example.org` } }, HEUTE, 'https://dienst.example.org');
    await eintragen('Nils');
    await fertig();
  } });
  const [kira, karl, kuno] = reservierungen(db);
  const sagtAb = party => waehrendDesVersands({ geschieht: async () => {}, versand: async () => { await haus.gastAbsage(party.token); await fertig(); } });
  const anNils = briefe => briefe.filter(brief => JSON.parse(brief).to?.[0]?.email === 'nils@example.org').length;
  check('Mittag, neu eintragen: der freie Tisch geht per Mail an Nils', anNils((await sagtAb(kira)).briefe) === 1 && steht() === 'nils:informiert:2', steht());
  check('Mittag, neu eintragen: ein weiterer freier Tisch meldet sich nicht noch einmal bei ihm', anNils((await sagtAb(karl)).briefe) === 0 && steht() === 'nils:informiert:2', steht());
  const nochmal = await eintragen('Nils', 1);
  check('Mittag, neu eintragen: er wartet wieder, mit seiner neuen Personenzahl', nochmal.ok === true && nochmal.schon === false && steht() === 'nils:wartet:1', steht());
  check('Mittag, neu eintragen: wer ohnehin wartet, steht nicht zweimal da', (await eintragen('Nils', 2)).schon === true && steht() === 'nils:wartet:1', steht());
  check('Mittag, neu eintragen: der naechste freie Tisch geht wieder an ihn', anNils((await sagtAb(kuno)).briefe) === 1 && steht() === 'nils:informiert:1', steht());
}
{
  // Hat das Haus den Mittag zugesperrt, wird kein Tisch frei: Sagt dann noch
  // wer ab, oder streicht das Haus eine Reservierung, geht keine Mail "ein
  // Tisch ist frei geworden" hinaus. Wieder offen, laeuft es wie immer.
  const { haus, db, fertig } = baueHaus(MIT_VERSAND);
  const steht = () => lieseEinstellung(db, 'warteliste').map(e => `${e.email.split('@')[0]}:${e.status}`).join();
  const post = tut => waehrendDesVersands({ geschieht: async () => {}, versand: async () => { await tut(); await fertig(); } });
  await post(async () => {
    for (const vorname of ['Kira', 'Karl', 'Kuno']) await haus.buche({ name: `${vorname} Beispiel`, date: MITTWOCH, time: '12:00', guests: 2, kontakt: { email: `${vorname.toLowerCase()}@example.org` } }, HEUTE, 'https://dienst.example.org');
    await haus.wartelisteEintragen({ name: 'Nils Beispiel', email: 'nils@example.org', datum: MITTWOCH, personen: 2 });
  });
  const [kira, karl, kuno] = reservierungen(db);
  const anNils = ({ briefe }) => briefe.filter(brief => JSON.parse(brief).to?.[0]?.email === 'nils@example.org').length;
  await haus.setzeTagZu(MITTWOCH, true);
  check('Kein Mittag: sagt danach ein Gast ab, bekommt niemand von der Warteliste eine Mail',
    anNils(await post(() => haus.gastAbsage(kira.token))) === 0 && steht() === 'nils:wartet', steht());
  check('Kein Mittag: streicht das Haus eine Reservierung, ebenso',
    anNils(await post(() => haus.aktion({ art: 'entfernen', id: karl.id }))) === 0 && steht() === 'nils:wartet', steht());
  await haus.setzeTagZu(MITTWOCH, false);
  check('Wieder offen: der naechste freie Tisch geht an die Warteliste',
    anNils(await post(() => haus.gastAbsage(kuno.token))) === 1 && steht() === 'nils:informiert', steht());
}
{
  // Sagen zwei zugleich ab, bekommen zwei Wartende je eine Mail. Und nimmt der
  // Mailversand eine nicht an, wartet der Gast weiter und das Haus sieht es -
  // bis 23.12.2026 stand er als "verstaendigt" da.
  const { haus, db, geraet, fertig } = baueHaus(MIT_VERSAND);
  const steht = () => lieseEinstellung(db, 'warteliste').map(e => `${e.email.split('@')[0]}:${e.status}:${(e.mails || []).map(mail => (mail.ok ? 'ja' : 'nein')).join('+')}`).join();
  await waehrendDesVersands({ geschieht: async () => {}, versand: async () => {
    for (const vorname of ['Kira', 'Karl', 'Kuno', 'Kai']) await haus.buche({ name: `${vorname} Beispiel`, date: MITTWOCH, time: '12:00', guests: 2, kontakt: { email: `${vorname.toLowerCase()}@example.org` } }, HEUTE, 'https://dienst.example.org');
    for (const vorname of ['Nils', 'Nora', 'Noel']) {
      await haus.wartelisteEintragen({ name: `${vorname} Beispiel`, email: `${vorname.toLowerCase()}@example.org`, datum: MITTWOCH, personen: 2 });
      uhrAuf(new Date(Date.now() + 1000).toISOString());
    }
    await fertig();
  } });
  const [kira, karl, kuno, kai] = reservierungen(db);
  const an = (briefe, wer) => briefe.filter(brief => JSON.parse(brief).to?.[0]?.email === `${wer}@example.org`).length;
  const zugleich = await waehrendDesVersands({ geschieht: async () => {}, versand: async () => { await Promise.all([haus.gastAbsage(kira.token), haus.gastAbsage(karl.token)]); await fertig(); } });
  check('Mittag, ein Tisch wird frei: sagen zwei zugleich ab, bekommen zwei Wartende je eine Mail',
    ['nils', 'nora', 'noel'].map(wer => an(zugleich.briefe, wer)).join() === '1,1,0' && steht() === 'nils:informiert:ja,nora:informiert:ja,noel:wartet:', `${steht()}`);
  const amTresen = geraet('haus');
  const vergeblich = await waehrendDesVersands({ erloschen: 'brevo', geschieht: async () => {}, versand: async () => { await haus.gastAbsage(kuno.token); await fertig(); } });
  const zuletzt = (JSON.parse(amTresen.gesendet.at(-1) || '{}').stand?.mittagWarteliste || []).flatMap(tag => tag.eintraege).find(e => e.email === 'noel@example.org');
  check('Mittag, ein Tisch wird frei: geht die Mail nicht hinaus, wartet der Gast weiter - und das Haus sieht den Versuch',
    an(vergeblich.briefe, 'noel') === 1 && steht() === 'nils:informiert:ja,nora:informiert:ja,noel:wartet:nein'
    && zuletzt?.status === 'wartet' && zuletzt.mails.length === 1 && zuletzt.mails[0].ok === false, `${steht()} ${JSON.stringify(zuletzt)}`);
  const danach = await waehrendDesVersands({ geschieht: async () => {}, versand: async () => { await haus.gastAbsage(kai.token); await fertig(); } });
  check('Mittag, ein Tisch wird frei: beim naechsten ist er wieder an der Reihe', an(danach.briefe, 'noel') === 1 && steht() === 'nils:informiert:ja,nora:informiert:ja,noel:informiert:nein+ja', steht());
  uhrAuf(`${HEUTE}T09:00:00Z`);
}
// Liegt es an seiner Adresse (vertippt), kommt gleich der Naechste dran: sonst
// hielte der Erste alle dahinter auf, bei jedem freien Tisch aufs Neue. Liegt
// es an etwas anderem, ginge es allen gleich - dann ist Schluss, und der Erste
// bleibt der Erste.
for (const [was, antwort, erwartet] of [
  ['seine Adresse ist falsch', wer => (wer === 'nils' ? [400, 'invalid_parameter', 'email is not valid in to'] : [201]), 'nils,nora | nils:wartet:nein,nora:informiert:ja,noel:wartet:'],
  ['alle drei Adressen sind falsch', () => [400, 'invalid_parameter', 'email is not valid in to'], 'nils,nora,noel | nils:wartet:nein,nora:wartet:nein,noel:wartet:nein'],
  ...[
    ['der Absender ist nicht freigegeben', [400, 'invalid_parameter', 'Sending has been rejected because the sender you used haus@example.org is not valid.']],
    ['der Schluessel stimmt nicht', [401, 'unauthorized', 'Key not found']],
    ['das Guthaben ist aufgebraucht', [402, 'not_enough_credits', 'You have insufficient credits to send this email']],
    ['das Konto darf noch nicht senden', [403, 'permission_denied', 'Your SMTP account is not yet activated']],
    ['zu viele Anfragen', [429, 'too_many_requests', '']],
    ['eine Stoerung beim Mailversand', [502, '', '']],
    ['das Netz ist weg', null]
  ].map(([grund, antwort]) => [grund, () => antwort, 'nils | nils:wartet:nein,nora:wartet:,noel:wartet:'])
]) {
  const { haus, db, fertig } = baueHaus(MIT_VERSAND);
  await waehrendDesVersands({ geschieht: async () => {}, versand: async () => {
    await haus.buche({ name: 'Kira Beispiel', date: MITTWOCH, time: '12:00', guests: 2, kontakt: { email: 'kira@example.org' } }, HEUTE, 'https://dienst.example.org');
    for (const vorname of ['Nils', 'Nora', 'Noel']) {
      await haus.wartelisteEintragen({ name: `${vorname} Beispiel`, email: `${vorname.toLowerCase()}@example.org`, datum: MITTWOCH, personen: 2 });
      uhrAuf(new Date(Date.now() + 1000).toISOString());
    }
    await fertig();
  } });
  const versucht = [];
  const ohneNetz = globalThis.fetch;
  globalThis.fetch = async (_adresse, sendung) => {
    const wer = String(sendung?.body || '').match(/"to":\[\{"email":"(nils|nora|noel)@/)?.[1];
    if (!wer) return new Response('{}', { status: 201 });
    versucht.push(wer);
    const [status, code = '', message = ''] = antwort(wer) || [];
    if (!status) throw new Error('Leitung weg');
    return new Response(JSON.stringify({ code, message }), { status });
  };
  await haus.gastAbsage(reservierungen(db)[0].token);
  await fertig();
  globalThis.fetch = ohneNetz;
  uhrAuf(`${HEUTE}T09:00:00Z`);
  const ist = `${versucht.join()} | ${lieseEinstellung(db, 'warteliste').map(e => `${e.email.split('@')[0]}:${e.status}:${(e.mails || []).map(mail => (mail.ok ? 'ja' : 'nein')).join('+')}`).join()}`;
  check(`Mittag, ein Tisch wird frei, und die Mail an den Ersten scheitert: ${was}`, ist === erwartet, ist);
}
{
  // Waehrend die Mail zum freien Tisch hinausgeht, nimmt das Haus den Gast von
  // der Liste, und er traegt sich neu ein. Die Mail gehoerte zum alten Eintrag:
  // der neue wartet, und bei ihm steht keine.
  const { haus, db, fertig } = baueHaus(MIT_VERSAND);
  const traegtEin = () => haus.wartelisteEintragen({ name: 'Nils Beispiel', email: 'nils@example.org', datum: MITTWOCH, personen: 2 });
  await waehrendDesVersands({ geschieht: async () => {}, versand: async () => {
    await haus.buche({ name: 'Kira Beispiel', date: MITTWOCH, time: '12:00', guests: 2, kontakt: { email: 'kira@example.org' } }, HEUTE, 'https://dienst.example.org');
    await traegtEin();
    await fertig();
  } });
  const [kira] = reservierungen(db);
  let anNils = 0;
  await waehrendDesVersands({ geschieht: async () => {}, versand: async () => {
    const netz = globalThis.fetch;
    globalThis.fetch = async (adresse, sendung) => {
      if (String(sendung?.body || '').includes('"nils@example.org"') && (anNils += 1) === 1) {
        await haus.mittagWartelisteAktion({ art: 'entfernen', datum: MITTWOCH, email: 'nils@example.org' });
        uhrAuf(`${HEUTE}T09:00:05Z`);
        await traegtEin();
      }
      return netz(adresse, sendung);
    };
    await haus.gastAbsage(kira.token);
    await fertig();
  } });
  uhrAuf(`${HEUTE}T09:00:00Z`);
  const steht = lieseEinstellung(db, 'warteliste').map(e => `${e.email}:${e.status}:${(e.mails || []).length}`).join();
  check('Mittag, ein Tisch wird frei: wer sich waehrend der Mail neu eintraegt, wartet - ohne die Mail von vorher', anNils === 1 && steht === 'nils@example.org:wartet:0', `${anNils} ${steht}`);
}
{
  // Ein Tag, der nie kommt: das Datum stammt vom Gast, wenn der Dienst den
  // Abend nicht kennt - und zu Mittag nahm er bis 22.12.2026 jedes an.
  const { haus, db, klingle, fertig } = baueHaus();
  await fertig();
  setzeEinstellung(db, 'eigeneKennungen', [ABEND]);
  const mitDatum = (vorname, datum) => haus.eventWartelisteEintragen({ name: `${vorname} Beispiel`, email: `${vorname.toLowerCase()}@example.org`, personen: 2, wege: [ABEND], ersatz: { [ABEND]: { titel: 'Testabend', datum } } }, 'gast', '');
  // Der Ticketdienst antwortet, aber mit nichts, was der Dienst lesen koennte.
  await waehrendDesVersands({ geschieht: async () => {}, versand: async () => {
    for (const [wer, datum] of [['Fern', '2999-01-01'], ['Knapp', '2029-01-11'], ['Weit', '2029-01-10']]) await mitDatum(wer, datum);
    await fertig();
  } });
  setzeEinstellung(db, 'warteliste', [['neunzig', '2027-04-11'], ['einundneunzig', '2027-04-12'], ['nie', '2999-01-02']].map(([wer, datum]) => ({ name: wer, email: `${wer}@example.org`, datum, personen: 2, status: 'wartet', eingetragen: `${HEUTE}T08:00:00Z` })));
  const wer = schluessel => lieseEinstellung(db, schluessel).map(e => e.email.split('@')[0]).join();
  await klingle();
  check('Fernes Datum: zu Mittag bleibt nur, wer so weit voraus auch buchen koennte', wer('warteliste') === 'neunzig', wer('warteliste'));
  check('Fernes Datum: abends wartet vorerst jeder', wer('eventWarteliste') === 'fern,knapp,weit', wer('eventWarteliste'));
  uhrAuf('2027-03-12T09:00:00Z');
  await klingle();
  check('Fernes Datum: am sechzigsten Tag sind noch alle da', wer('eventWarteliste') === 'fern,knapp,weit', wer('eventWarteliste'));
  uhrAuf('2027-03-13T09:00:00Z');
  await klingle();
  check('Fernes Datum: danach bleibt, wessen Abend glaubhaft ist - das Jahr 2999 ist es nicht', wer('eventWarteliste') === 'knapp,weit', wer('eventWarteliste'));
  uhrAuf(`${HEUTE}T09:00:00Z`);
}

// ---- 3o. Steht etwas zweimal da, gilt die Spalte -----------------------------------------
//
// Kennung und Tag stehen als Spalte da und noch einmal im Inhalt, bei einer
// Anmeldung Adresse und Schluessel. Gehen sie auseinander - eine aeltere
// Datei, eine Aenderung von Hand -, darf daraus nie eine verlorene
// Reservierung werden und keine Mail an die falsche Adresse. Bis 23.12.2026
// galt beim Lesen der Inhalt und beim Speichern auch: von zwei Zeilen mit
// derselben Kennung im Inhalt blieb nach dem naechsten Handgriff eine.
{
  const { haus, db, klingle, fertig } = baueHaus();
  await fertig();
  for (const id of ['a', 'b', 'c', 'd']) await haus.lege({ id, date: DIENSTAG, time: '12:00', guests: 2, name: `Gast ${id}`, status: 'offen', tableIds: [], arrived: null, left: null });
  aendereZeile(db, 'reservierungen', 'b', party => ({ ...party, id: 'a' }));
  aendereZeile(db, 'reservierungen', 'c', party => ({ ...party, date: '2026-01-01' }));
  aendereZeile(db, 'reservierungen', 'd', ({ id, date, ...rest }) => rest);
  const steht = () => db.prepare('SELECT id, tag, daten FROM reservierungen ORDER BY id').all().map(({ id, tag, daten }) => `${id}/${tag}/${JSON.parse(daten).name}/${JSON.parse(daten).arrived || 'offen'}`).join();
  const soll = angekommen => ['a', 'b', 'c', 'd'].map(id => `${id}/${DIENSTAG}/Gast ${id}/${id === angekommen ? '12:01' : 'offen'}`).join();
  check('Spalte gilt: das Haus sieht vier Reservierungen, jede mit ihrer Kennung an ihrem Tag',
    (await haus.stand()).parties.map(party => `${party.id}/${party.date}/${party.name}`).sort().join() === ['a', 'b', 'c', 'd'].map(id => `${id}/${DIENSTAG}/Gast ${id}`).join());
  check('Spalte gilt: der Bildschirm am Eingang sieht dieselben vier',
    (await haus.stand('schirm')).parties.map(party => `${party.id}/${party.date}/${party.name}`).sort().join() === ['a', 'b', 'c', 'd'].map(id => `${id}/${DIENSTAG}/Gast ${id}`).join());
  // Zwei Handgriffe: der erste an "a", der zweite an "b".
  let geworfen = '';
  try {
    await haus.aktion({ art: 'personen', id: 'a', guests: 3 });
    await haus.aktion({ art: 'ankunft', id: 'b', zeit: '12:01' });
  } catch (fehlerInnen) { geworfen = fehlerInnen.message; }
  check('Spalte gilt: ein Handgriff trifft genau die gemeinte Zeile, und keine geht verloren',
    geworfen === '' && steht() === soll('b') && reservierungen(db).map(party => party.guests).sort().join() === '2,2,2,3', `${geworfen} ${steht()}`);
  await klingle();
  check('Spalte gilt: auch nach dem Aufraeumen stehen alle vier da', steht() === soll('b'), steht());
  // "a" und "b" sind neu geschrieben, "c" (die dritte Zeile) noch nicht.
  const widerspruch = async () => widerspruchIn(await haus.sicherung());
  check('Spalte gilt: was angefasst wurde, sagt danach an beiden Stellen dasselbe', await widerspruch() === 'reservierungen_2_tag_widerspruch', await widerspruch());
  for (const id of ['c', 'd']) await haus.aktion({ art: 'ankunft', id, zeit: null });
  check('Spalte gilt: sind alle einmal angefasst, widerspricht sich nichts mehr', await widerspruch() === '' && steht() === soll('b'), await widerspruch());
  // Und "Tag leeren" mit Zurueckholen: der Papierkorb haelt beide fest.
  aendereZeile(db, 'reservierungen', 'b', party => ({ ...party, id: 'a' }));
  const geleert = await haus.leereTag(DIENSTAG);
  const zurueck = await haus.stelleTagWiederHer();
  check('Spalte gilt: auch aus dem Papierkorb kommen alle vier zurueck', geleert.geleert === 4 && zurueck.ok === true && steht() === soll('b'), steht());
}
{
  const { haus, db, fertig } = baueHaus();
  await haus.setzeTakeawayKarte('Testgericht mit Reis 12,50');
  for (const [name, telefon] of [['Vroni Beispiel', '0660 4444453'], ['Valentin Beispiel', '0660 4444454']]) {
    await haus.bestelleTakeaway({ name, telefon, datum: DIENSTAG, abholung: '12:30', posten: [{ id: 'g1', menge: 1 }] }, HEUTE, '20:00');
  }
  await fertig();
  const [vroni, valentin] = bestellungen(db);
  aendereZeile(db, 'takeaway', valentin.id, bestellung => ({ ...bestellung, id: vroni.id }));
  await haus.takeawayAktion({ art: 'fertig', id: valentin.id, zeit: '12:20', rolle: 'kueche' });
  await fertig();
  const steht = db.prepare('SELECT id, daten FROM takeaway').all().map(({ id, daten }) => `${id === vroni.id ? 'erste' : 'zweite'}:${JSON.parse(daten).name.split(' ')[0]}:${JSON.parse(daten).status}`).sort().join();
  check('Spalte gilt: dasselbe bei den Bestellungen', steht === 'erste:Vroni:offen,zweite:Valentin:fertig', steht);
}
{
  // Wanda hat sich abgemeldet. Eine zweite Zeile, angemeldet unter Willis
  // Adresse, nennt im Inhalt die von Wanda - auch nach dem Einspielen.
  const { haus, db, fertig } = baueHaus(MIT_VERSAND);
  await waehrendDesVersands({ geschieht: async () => {}, versand: async () => {
    for (const email of ['wanda@example.org', 'willi@example.org']) await haus.newsletterAnmeldung({ email, einwilligung: true, liste: 'mittagskarte' }, 'https://dienst.example.org');
    await fertig();
  } });
  const token = email => db.prepare('SELECT token FROM newsletter WHERE email = ?').get(email)?.token;
  for (const email of ['wanda@example.org', 'willi@example.org']) await haus.newsletterJa(token(email));
  const wandasToken = token('wanda@example.org');
  await haus.newsletterWeg(wandasToken);
  const willisToken = token('willi@example.org');
  const { daten } = db.prepare("SELECT daten FROM newsletter WHERE email = 'willi@example.org'").get();
  db.prepare("UPDATE newsletter SET daten = ? WHERE email = 'willi@example.org'").run(JSON.stringify({ ...JSON.parse(daten), email: 'wanda@example.org', token: wandasToken }));
  const eingespielt = await haus.wiederherstellen(await haus.sicherung(), { ersetzen: true });
  await haus.setzeMenueplan({ montag: HEUTE, preise: { mittag: '12,50' }, tage: Array.from({ length: 5 }, () => ({ gerichte: [{ name: 'Testgericht', beilage: 'Reis' }] })) });
  const { ergebnis, briefe } = await waehrendDesVersands({ geschieht: async () => {}, versand: () => haus.wochenkarteVersand('https://dienst.example.org') });
  check('Spalte gilt: die Mittagskarte geht an die angemeldete Adresse, nie an die abgemeldete - mit dem passenden Abmeldelink',
    eingespielt.ok === true && ergebnis.versendet === 1 && briefe.length === 1 && briefe[0].includes('willi@example.org') && !briefe[0].includes('wanda@example.org')
    && briefe[0].includes(`/newsletter/weg?t=${willisToken}`), `${JSON.stringify(ergebnis)} ${briefe.map(brief => brief.slice(0, 160)).join(' | ')}`);
  check('Spalte gilt: und dieser Link meldet genau sie ab', (await haus.newsletterWeg(willisToken)).ok === true && db.prepare('SELECT COUNT(*) AS n FROM newsletter').get().n === 0);
}

// ---- 3p. Eine Adresse, zwei Listen ------------------------------------------------------
//
// Die Mittagskarte und die Termine sind zwei Einwilligungen. Bis 23.12.2026 gab
// es je Adresse nur Platz fuer eine: die Anmeldung zu den Terminen warf den
// Abonnenten der Mittagskarte hinaus - auch wenn sie jemand anders abschickte,
// und auch, wenn sie nie bestaetigt wurde.
{
  const DIENST = 'https://dienst.example.org';
  const PLAN = { montag: HEUTE, preise: { mittag: '12,50' }, tage: Array.from({ length: 5 }, () => ({ gerichte: [{ name: 'Testgericht', beilage: 'Reis' }] })) };
  for (const [zuerst, dann] of [['mittagskarte', 'events'], ['events', 'mittagskarte']]) {
    const was = `${zuerst}, dann ${dann}`;
    uhrAuf(`${HEUTE}T09:00:00Z`);
    const { haus, db, env, klingle, fertig } = baueHaus(MIT_VERSAND);
    await fertig();
    // Anmelden, wie es die Seite tut - zurueck kommt der Schluessel aus der Mail.
    const meldeAn = async liste => {
      const { ergebnis, briefe } = await waehrendDesVersands({ geschieht: async () => {}, versand: async () => {
        const antwort = await haus.newsletterAnmeldung({ email: 'lea@example.org', einwilligung: true, liste }, DIENST);
        await fertig();
        return antwort;
      } });
      return { ...ergebnis, token: briefe[0]?.match(/newsletter\/ja\?t=([\w-]+)/)?.[1], brief: briefe[0] || '' };
    };
    const zahlen = async quelle => { const { bestaetigt, offen, events } = await quelle.newsletterZahlen(); return `${bestaetigt}/${offen}/${events}`; };
    const mittagsmails = async quelle => {
      setzeEinstellung(db, 'wochenkarteMarke', null);
      const { briefe } = await waehrendDesVersands({ geschieht: async () => {}, versand: () => quelle.wochenkarteVersand(DIENST) });
      return briefe;
    };
    await haus.setzeMenueplan(PLAN);
    const erste = await meldeAn(zuerst);
    await haus.newsletterJa(erste.token);
    const nurErste = zuerst === 'events' ? '1/0/1' : '1/0/0';
    check(`Zwei Listen (${was}): Vorbereitung - die erste ist bestaetigt`, await zahlen(haus) === nurErste, await zahlen(haus));
    // Die zweite Anmeldung, von wem auch immer. Bestaetigt wird sie nicht.
    const ungewollt = await meldeAn(dann);
    check(`Zwei Listen (${was}): die zweite Anmeldung laesst die erste stehen`,
      ungewollt.gefragt === true && await zahlen(haus) === nurErste.replace('/0/', '/1/') && (await mittagsmails(haus)).length === (zuerst === 'mittagskarte' ? 1 : 0), await zahlen(haus));
    check(`Zwei Listen (${was}): gefragt wird nach der richtigen`, haus.newsletterListe(ungewollt.token) === dann && haus.newsletterListe(erste.token) === zuerst);
    uhrAuf('2027-02-11T09:00:00Z');
    await klingle();
    check(`Zwei Listen (${was}): ohne Bestaetigung faellt nach dreissig Tagen nur die zweite weg`,
      await zahlen(haus) === nurErste && (await haus.newsletterJa(ungewollt.token)).ok === false, await zahlen(haus));
    // Muss der Dienst zurueck auf einen aelteren Stand: der liest nur die erste
    // Anmeldung der Zeile. Dort steht die bestaetigte, nicht die offene.
    const amAnfang = () => { const { status, liste } = JSON.parse(db.prepare('SELECT daten FROM newsletter').get().daten); return `${liste}:${status}`; };
    // Jetzt gewollt und bestaetigt.
    const zweite = await meldeAn(dann);
    check(`Zwei Listen (${was}): vorne in der Zeile steht, was bestaetigt ist`, amAnfang() === `${zuerst}:bestaetigt`, amAnfang());
    await haus.newsletterJa(zweite.token);
    check(`Zwei Listen (${was}): beide bestaetigt - eine Zeile, zwei Anmeldungen`,
      await zahlen(haus) === '2/0/1' && db.prepare('SELECT COUNT(*) AS n FROM newsletter').get().n === 1, await zahlen(haus));
    check(`Zwei Listen (${was}): sind beide bestaetigt, steht vorne die Mittagskarte - nur sie wird verschickt`, amAnfang() === 'mittagskarte:bestaetigt', amAnfang());
    check(`Zwei Listen (${was}): wer beide hat, bleibt bei beiden "schon"`, (await meldeAn(zuerst)).schon === true && (await meldeAn(dann)).schon === true && await zahlen(haus) === '2/0/1');
    const briefe = await mittagsmails(haus);
    const zurMittagskarte = zuerst === 'mittagskarte' ? erste.token : zweite.token;
    check(`Zwei Listen (${was}): die Mittagskarte kommt einmal, mit ihrem eigenen Abmeldelink`,
      briefe.length === 1 && briefe[0].includes(`/newsletter/weg?t=${zurMittagskarte}`), String(briefe.length));
    // Und zurueckgespielt in einen leeren Dienst.
    const datei = await haus.sicherung();
    const neu = baueHaus(MIT_VERSAND);
    const eingespielt = await neu.haus.wiederherstellen(datei, { ersetzen: true });
    check(`Zwei Listen (${was}): beide ueberstehen Sicherung und Rueckweg`,
      eingespielt.ok === true && widerspruchIn(datei) === '' && await zahlen(neu.haus) === '2/0/1' && neu.haus.newsletterListe(erste.token) === zuerst && neu.haus.newsletterListe(zweite.token) === dann, await zahlen(neu.haus));
    // Der Abmeldelink der zweiten: die Seite sagt, dass die ganze Adresse geht.
    const seite = await vonAussen(env, `/newsletter/weg?t=${zweite.token}`);
    const weg = await haus.newsletterWeg(zweite.token);
    check(`Zwei Listen (${was}): Abmelden loescht die Adresse ganz, wie es die Seite sagt`,
      seite.text.includes('keine Mittagskarte und keine Termine mehr') && weg.ok === true && await zahlen(haus) === '0/0/0' && (await haus.newsletterWeg(erste.token)).ok === false
      && db.prepare('SELECT COUNT(*) AS n FROM sperrliste').get().n === 1 && (await mittagsmails(haus)).length === 0, await zahlen(haus));
  }
  // Zwei offene Anmeldungen, ein Klick: bestaetigt ist nur die, nach der die
  // Mail gefragt hat.
  for (const [liste, erwartet] of [['mittagskarte', '1/1/0'], ['events', '1/1/1']]) {
    uhrAuf(`${HEUTE}T09:00:00Z`);
    const { haus, db } = baueHaus();
    for (const eine of ['mittagskarte', 'events']) await haus.newsletterAnmeldung({ email: 'lea@example.org', einwilligung: true, liste: eine }, '');
    const { weitere, ...erste } = JSON.parse(db.prepare('SELECT daten FROM newsletter').get().daten);
    await haus.newsletterJa([erste, ...weitere].find(eintrag => eintrag.liste === liste).token);
    const { bestaetigt, offen, events } = await haus.newsletterZahlen();
    check(`Zwei Listen, beide offen: ein Klick bestaetigt nur "${liste}"`, `${bestaetigt}/${offen}/${events}` === erwartet, `${bestaetigt}/${offen}/${events}`);
  }
  // Zwei offene Anmeldungen: beide fallen weg. Und eine Zeile von frueher, in
  // der nur eine steht, bleibt lesbar.
  uhrAuf(`${HEUTE}T09:00:00Z`);
  const { haus, db, klingle, fertig } = baueHaus();
  await fertig();
  for (const liste of ['mittagskarte', 'events']) await haus.newsletterAnmeldung({ email: 'lea@example.org', einwilligung: true, liste }, '');
  db.prepare("INSERT INTO newsletter (email, token, daten) VALUES ('alt@example.org', 'schluessel-alt', ?)").run(JSON.stringify({ email: 'alt@example.org', token: 'schluessel-alt', status: 'bestaetigt', angefragtAm: '2026-08-20T10:00:00Z' }));
  const davor = await haus.newsletterZahlen();
  uhrAuf('2027-02-11T09:00:00Z');
  await klingle();
  const danach = await haus.newsletterZahlen();
  check('Zwei Listen: zwei offene Anmeldungen einer Adresse fallen beide weg, ein Abonnent von frueher bleibt',
    davor.offen === 2 && davor.bestaetigt === 1 && danach.offen === 0 && danach.bestaetigt === 1 && db.prepare('SELECT email FROM newsletter').all().map(zeile => zeile.email).join() === 'alt@example.org', JSON.stringify([davor, danach]));
  check('Zwei Listen: und er kann die Termine dazunehmen', (await haus.newsletterAnmeldung({ email: 'alt@example.org', einwilligung: true, liste: 'events' }, '')).gefragt === true
    && (await haus.newsletterZahlen()).bestaetigt === 1 && haus.newsletterListe('schluessel-alt') === 'mittagskarte' && (await haus.newsletterZahlen()).offen === 1);
  // Nennt die zweite Anmeldung im Inhalt eine fremde Adresse, gilt auch fuer sie
  // die Spalte: bestaetigt wird bei "alt", und "fremd" bekommt keine Zeile.
  const { daten } = db.prepare("SELECT daten FROM newsletter WHERE email = 'alt@example.org'").get();
  const inhalt = JSON.parse(daten);
  db.prepare("UPDATE newsletter SET daten = ? WHERE email = 'alt@example.org'").run(JSON.stringify({ ...inhalt, weitere: [{ ...inhalt.weitere[0], email: 'fremd@example.org', token: 'schluessel-zwei' }] }));
  check('Zwei Listen: eine fremde Adresse im Inhalt der zweiten zaehlt nicht', (await haus.newsletterJa('schluessel-zwei')).ok === true && (await haus.newsletterZahlen()).bestaetigt === 2
    && db.prepare('SELECT email FROM newsletter').all().map(zeile => zeile.email).join() === 'alt@example.org');
  // Eine Zeile, die sich nicht lesen laesst, sperrt die Links der anderen nicht.
  for (const [n, kaputt] of ['{"email":"x', 'null'].entries()) {
    db.prepare("INSERT INTO newsletter (email, token, daten) VALUES ('a-kaputt@example.org', 'schluessel-kaputt', ?)").run(kaputt);
    let ist;
    try { ist = [haus.newsletterListe('schluessel-zwei'), (await haus.newsletterJa('schluessel-zwei')).ok, (await haus.newsletterWeg('schluessel-kaputt')).grund].join(); } catch (fehlerInnen) { ist = fehlerInnen.message; }
    check(`Zwei Listen: eine unlesbare Zeile (${n ? 'leer' : 'halb'}) sperrt niemanden aus`, ist === 'events,true,unbekannt', ist);
    db.prepare("DELETE FROM newsletter WHERE email = 'a-kaputt@example.org'").run();
  }
  // Und ein Link ohne Schluessel findet niemanden - auch nicht eine Zeile, in der keiner steht.
  db.prepare("INSERT INTO newsletter (email, token, daten) VALUES ('ohne@example.org', '', ?)").run(JSON.stringify({ email: 'ohne@example.org', token: '', status: 'bestaetigt', angefragtAm: '2026-08-20T10:00:00Z' }));
  check('Zwei Listen: ein leerer Link meldet niemanden ab', (await haus.newsletterWeg('')).grund === 'unbekannt' && (await haus.newsletterWeg(undefined)).grund === 'unbekannt' && (await haus.newsletterZahlen()).bestaetigt === 3);
  uhrAuf(`${HEUTE}T09:00:00Z`);
}

// ---- 3q. Was oft gefragt wird, liest nur seinen Tag --------------------------------------
//
// Im kostenlosen Tarif zaehlt jede gelesene Zeile gegen eine Tagesgrenze. Die
// Statusseite einer Bestellung fragt alle zwanzig Sekunden, solange der Gast
// wartet, die Reservierungsseite jede Minute, und bei jeder Aenderung bauen
// Kueche und Bildschirm ihren Stand neu: sie lesen deshalb nur den Tag, um den
// es geht, oder alles ab heute - nicht den Bestand von dreissig Tagen - und
// antworten dasselbe.
{
  const { haus, db, ctx, fertig } = baueHaus();
  await haus.setzeTakeawayKarte('Testgericht mit Reis 12,50');
  await fertig();
  for (let n = 0; n < 9; n += 1) {
    const time = ['11:30', '12:00', '12:30', '13:00'][n % 4];
    const gebucht = await haus.buche({ name: `Gast${n} Beispiel`, date: DIENSTAG, time, guests: 2, kontakt: { email: `gast${n}@example.org` } }, HEUTE, '');
    if (!gebucht.ok) check(`Nur der eigene Tag: Vorbereitung, Gast ${n} bekommt seinen Tisch`, false, JSON.stringify(gebucht));
  }
  await haus.bestelleTakeaway({ name: 'Tilda Beispiel', telefon: '0660 4444455', datum: HEUTE, abholung: '12:30', posten: [{ id: 'g1', menge: 1 }] }, HEUTE, '09:00');
  await fertig();
  const tilda = bestellungen(db)[0];
  const gemessen = async frage => {
    const echt = ctx.storage.sql.exec;
    let zeilen = 0;
    ctx.storage.sql.exec = (...ruf) => { const zeiger = echt(...ruf); zeilen += zeiger.toArray().length; return zeiger; };
    try { return { antwort: JSON.stringify(await frage()), zeilen }; } finally { ctx.storage.sql.exec = echt; }
  };
  const fragen = {
    'die freien Zeiten': [() => haus.frei(DIENSTAG, 2), '"ok":true'],
    'die Ampel': [() => haus.ampel(DIENSTAG, null), '"ok":true'],
    'der Stand der Bestellung': [() => haus.takeawayStatus(tilda.token), '"ok":true'],
    'die Abholzeiten auf der Takeaway-Karte': [() => haus.takeawayKarte(HEUTE, '09:00'), '"belegt":1'],
    'die Kueche': [() => haus.stand('kueche'), '"name":"Tilda Beispiel"'],
    // Neun Tische fuer morgen: ein Bildschirm, der ueber Nacht laeuft, hat sie schon.
    'der Bildschirm am Eingang': [() => haus.stand('schirm'), '"name":"Gast8 Beispiel"'],
    'die Zahl am App-Symbol': [() => haus.pushHausStand(), '"offen":1']
  };
  const leer = {};
  for (const [was, [frage]] of Object.entries(fragen)) leer[was] = await gemessen(frage);
  // Dazu der Bestand eines Monats: dieselben Tische zur selben Zeit, nur an anderen Tagen.
  for (let n = 0; n < 200; n += 1) {
    const tag = new Date(Date.parse(`${HEUTE}T12:00:00Z`) - (1 + n % 28) * 86400000).toISOString().slice(0, 10);
    const belegt = { ...reservierungen(db)[n % 9], id: `alt-${n}`, token: `alt-token-${n}`, date: tag };
    db.prepare('INSERT INTO reservierungen (id, tag, daten) VALUES (?, ?, ?)').run(belegt.id, tag, JSON.stringify(belegt));
    const bestellt = { ...tilda, id: `alt-${n}`, token: `alt-bestellung-${n}`, date: tag, nummer: 100 + n, status: 'abgeholt' };
    db.prepare('INSERT INTO takeaway (id, tag, daten) VALUES (?, ?, ?)').run(bestellt.id, tag, JSON.stringify(bestellt));
  }
  for (const [was, [frage, enthaelt]] of Object.entries(fragen)) {
    const voll = await gemessen(frage);
    check(`Nur der eigene Tag: ${was} - dieselbe Antwort, und nicht mehr gelesen als ohne den Monat davor`,
      voll.antwort === leer[was].antwort && voll.antwort.includes(enthaelt) && voll.zeilen === leer[was].zeilen && voll.zeilen > 0, `${leer[was].zeilen} -> ${voll.zeilen} ${voll.antwort.slice(0, 160)}`);
  }
  const wirt = await haus.stand('haus');
  check('Nur der eigene Tag: der Wirt sieht den Monat davor weiterhin', wirt.parties.length === 209 && wirt.takeaway.length === 201, `${wirt.parties.length} ${wirt.takeaway.length}`);
  const vonFrueher = await haus.takeawayStatus('alt-bestellung-7');
  check('Nur der eigene Tag: ein Link von frueher zeigt seine Bestellung trotzdem noch', vonFrueher.ok === true && vonFrueher.nummer === 107 && vonFrueher.status === 'abgeholt', JSON.stringify(vonFrueher));
  check('Nur der eigene Tag: ein erfundener Link zeigt keine', (await haus.takeawayStatus('gibt-es-nicht')).grund === 'unbekannt' && (await haus.takeawayStatus('')).grund === 'unbekannt');
}

// ---- 3r. Nach einem Umzug: wer sich beim alten Dienst abmeldet ---------------------------
//
// Links in schon verschickten Mails fuehren weiter zum alten Dienst. Das Skript
// abmeldungen-nachtragen.mjs nennt aus zwei Sicherungen die Links, mit denen das
// Haus sie im neuen nachtraegt - ohne den Bestand noch einmal zu ersetzen.
{
  const DIENST = 'https://neuer-dienst.example.org';
  const [alt, neu] = [baueHaus(), baueHaus()];
  await Promise.all([alt.fertig(), neu.fertig()]);
  for (const [email, liste] of [['lea@example.org', 'events'], ['lea@example.org', 'mittagskarte'], ['lukas@example.org', 'mittagskarte']]) await alt.haus.newsletterAnmeldung({ email, einwilligung: true, liste }, '');
  for (const [name, time, email] of [['Rosa', '12:00', 'rosa@example.org'], ['Rosa', '12:30', 'rosa@example.org'], ['Rudi', '12:00', 'rudi@example.org']]) await alt.haus.buche({ name: `${name} Beispiel`, date: DIENSTAG, time, guests: 2, kontakt: { email } }, HEUTE, '');
  await alt.fertig();
  const datei = async dienst => JSON.parse(JSON.stringify(await dienst.haus.sicherung()));
  check('Nach dem Umzug: Vorbereitung - der Bestand ist drueben', (await neu.haus.wiederherstellen(await datei(alt), { ersetzen: true })).ok === true);
  const nachzutragen = async () => {
    const ordner = await mkdtemp(join(tmpdir(), 'abmeldungen-'));
    try {
      await writeFile(join(ordner, 'alt.json'), JSON.stringify(await datei(alt)));
      await writeFile(join(ordner, 'neu.json'), JSON.stringify(await datei(neu)));
      const lauf = spawnSync(process.execPath, [fileURLToPath(new URL('abmeldungen-nachtragen.mjs', import.meta.url)), join(ordner, 'alt.json'), join(ordner, 'neu.json'), DIENST], { encoding: 'utf8' });
      return { links: lauf.stdout.match(/https:\S+/g) || [], ausgabe: lauf.stdout + lauf.stderr };
    } finally { await rm(ordner, { recursive: true }); }
  };
  check('Nach dem Umzug: hat niemand widersprochen, ist nichts nachzutragen', (await nachzutragen()).ausgabe.trim() === 'Nichts nachzutragen.');
  // Beim alten Dienst: Lea meldet sich ab, Rosa will keine Terminhinweise mehr.
  // Beim neuen bucht inzwischen jemand.
  const lea = JSON.parse(alt.db.prepare("SELECT daten FROM newsletter WHERE email = 'lea@example.org'").get().daten);
  const rosa = reservierungen(alt.db).filter(party => party.name === 'Rosa Beispiel').map(party => party.token);
  await alt.haus.newsletterWeg(lea.weitere[0].token);
  await alt.haus.keineTermine(rosa[1]);
  await neu.haus.buche({ name: 'Ruth Beispiel', date: DIENSTAG, time: '13:00', guests: 2, kontakt: { email: 'ruth@example.org' } }, HEUTE, '');
  await neu.fertig();
  const { links, ausgabe } = await nachzutragen();
  check('Nach dem Umzug: genannt werden genau die zwei, je Person ein Link beim neuen Dienst',
    links.length === 2 && links[0] === `${DIENST}/newsletter/weg?t=${lea.token}` && rosa.some(token => links[1] === `${DIENST}/termine/aus?t=${token}`), ausgabe);
  const geklickt = [];
  for (const link of links) {
    const { origin, pathname, searchParams } = new URL(link);
    geklickt.push((await dienst.fetch(new Request(origin + pathname, { method: 'POST', body: new URLSearchParams({ t: searchParams.get('t') }) }), neu.env)).status);
  }
  await neu.fertig();
  check('Nach dem Umzug: die Links gelten, danach ist nichts mehr offen - und die Buchung von inzwischen steht noch',
    geklickt.join() === '200,200' && (await nachzutragen()).links.length === 0 && reservierungen(neu.db).some(party => party.name === 'Ruth Beispiel')
    && neu.db.prepare('SELECT email FROM newsletter').all().map(zeile => zeile.email).join() === 'lukas@example.org', `${geklickt} ${reservierungen(neu.db).length}`);
}

// ---- 3s. Bestellt und reserviert ist, was es wirklich gibt --------------------------------
//
// Jeder Tag hat seine Karte, jede Woche ihren Plan, und der Mittag ist irgendwann
// vorbei. Was die Pruefung vom 27.12.2026 dazu fand: nach Bestellschluss ging das
// Gericht von heute fuer morgen in die Kueche; Vorbestellungen vom Wochenende
// behielten das Gericht der alten Woche, ohne dass es jemand erfuhr; die Mail "Das
// kochen wir diese Woche" kam im Urlaub; und um halb eins liess sich ein Tisch
// fuer 11:30 Uhr reservieren.
{
  const NAECHSTER_MONTAG = '2027-01-18';
  const gerichteAb = (montag, namen) => ({ montag, preise: { mittag: '12,50', vital: '13,50' },
    tage: namen.map(name => ({ gerichte: [{ name }] })), vital: [{ titel: 'vital', name: 'Salatteller' }], alacarte: [{ name: 'Burger', preis: '18,90' }] });
  const DIESE = gerichteAb(HEUTE, ['Gulasch', 'Schnitzel', 'Knoedel', 'Fisch', 'Nudeln']);
  const gast = { name: 'Uma Beispiel', telefon: '0660 4444460', abholung: '12:30' };
  {
    const { haus, db, fertig } = baueHaus();
    await haus.setzeMenueplan(DIESE);
    const bestellt = (id, mehr, jetzt = '10:00') => haus.bestelleTakeaway({ ...gast, posten: [{ id, menge: 1 }], ...mehr }, HEUTE, jetzt);
    const spaet = await bestellt('m1-1', {}, '13:50');
    check('Karte des Tages: das Montagsgericht geht nach Bestellschluss nicht fuer Dienstag in die Kueche',
      spaet.ok === false && spaet.grund === 'karte' && bestellungen(db).length === 0, JSON.stringify(spaet));
    const morgen = await bestellt('m2-1', { datum: DIENSTAG });
    check('Karte des Tages: das Dienstagsgericht schon', morgen.ok === true && bestellungen(db)[0].posten[0].name === 'mittagsgericht: Schnitzel', JSON.stringify(morgen));
    check('Karte des Tages: was die ganze Woche gilt, geht an jedem Tag',
      (await bestellt('v1', { datum: MITTWOCH })).ok === true && (await bestellt('a1', { datum: MITTWOCH })).ok === true);
    await fertig();
  }
  {
    // Am Samstag bestellt Uma fuer Montag - die Seite zeigt noch die Gerichte
    // der alten Woche. Am Sonntag veroeffentlicht das Haus die neue.
    uhrAuf('2027-01-16T09:00:00Z');
    const { haus, fertig } = baueHaus();
    await haus.setzeMenueplan(DIESE);
    const amSamstag = (name, id, mehr = {}) => haus.bestelleTakeaway({ ...gast, name, datum: NAECHSTER_MONTAG, posten: [{ id, menge: 1 }], ...mehr }, '2027-01-16', '10:00');
    const uma = await amSamstag('Uma Beispiel', 'm1-1');
    await amSamstag('Udo Beispiel', 'a1');
    await amSamstag('Ulla Beispiel', 'm2-1', { datum: '2027-01-19' });
    const antwort = await haus.setzeMenueplan(gerichteAb(NAECHSTER_MONTAG, ['Braten', 'Schnitzel', 'Knoedel', 'Fisch', 'Nudeln']));
    check('Neue Woche: das Haus erfaehrt, welche Vorbestellung nicht mehr zur Karte passt',
      antwort.ok === true && antwort.unpassend?.length === 1 && antwort.unpassend[0].name === 'Uma Beispiel' && antwort.unpassend[0].telefon === gast.telefon
      && antwort.unpassend[0].nummer === uma.nummer && antwort.unpassend[0].date === NAECHSTER_MONTAG, JSON.stringify(antwort.unpassend));
    // Eine Bestellung, die schon abgeholt ist, braucht keinen Anruf mehr.
    const id = (await haus.stand('haus')).takeaway.find(bestellung => bestellung.name === 'Uma Beispiel').id;
    await haus.takeawayAktion({ art: 'abgeholt', id, zeit: '12:20' });
    const nochmal = await haus.setzeMenueplan(gerichteAb(NAECHSTER_MONTAG, ['Braten', 'Schnitzel', 'Knoedel', 'Fisch', 'Nudeln']));
    check('Neue Woche: Erledigtes zaehlt nicht', nochmal.unpassend?.length === 0, JSON.stringify(nochmal.unpassend));
    await fertig();
    uhrAuf(`${HEUTE}T09:00:00Z`);
  }
  {
    // Der Plan fuer die kommende Woche ist schon veroeffentlicht, waehrend diese
    // Woche noch zu ist (Urlaub) oder noch gekocht wird.
    const { haus, fertig } = baueHaus();
    await haus.setzeMenueplan(DIESE);
    await haus.bestelleTakeaway({ ...gast, datum: DIENSTAG, posten: [{ id: 'm2-1', menge: 1 }] }, HEUTE, '10:00');
    const antwort = await haus.setzeMenueplan(gerichteAb(NAECHSTER_MONTAG, ['Braten', 'Strudel', 'Knoedel', 'Fisch', 'Nudeln']));
    check('Neue Woche zu frueh: was noch in der laufenden gekocht wird, ist kein Anruf', antwort.unpassend?.length === 0, JSON.stringify(antwort.unpassend));
    const fuerMorgen = await haus.takeawayKarte(HEUTE, '14:00');
    check('Neue Woche zu frueh: fuer morgen steht kein Gericht der kommenden Woche da',
      fuerMorgen.bestelltag === DIENSTAG && fuerMorgen.gruppen.map(gruppe => gruppe.id).join() === 'alacarte', JSON.stringify(fuerMorgen.gruppen?.map(gruppe => gruppe.id)));
    await fertig();
  }
  {
    // Am Montag ging das Gulasch gut. Am Dienstag gibt es keines - also steht
    // auf dem Zettel fuer Dienstag auch keines.
    const { haus, fertig } = baueHaus();
    await haus.setzeMenueplan(DIESE);
    await haus.bestelleTakeaway({ ...gast, posten: [{ id: 'm1-1', menge: 4 }] }, HEUTE, '10:00');
    await haus.bestelleTakeaway({ ...gast, name: 'Ute Beispiel', datum: DIENSTAG, posten: [{ id: 'm2-1', menge: 2 }] }, HEUTE, '10:00');
    const zettel = async () => (await haus.kuechenzettel(DIENSTAG)).zeilen.map(zeile => `${zeile.name} ${zeile.bestellt}`).sort().join(', ');
    const vorher = await zettel();
    check('Kuechenzettel: nur Gerichte, die es an dem Tag gibt', vorher === 'Burger 0, mittagsgericht: Schnitzel 2, vital: Salatteller 0', vorher);
    // Kocht das Haus am Dienstag doch etwas anderes, bleibt Bestelltes stehen.
    await haus.setzeMenueplan(gerichteAb(HEUTE, ['Gulasch', 'Strudel', 'Knoedel', 'Fisch', 'Nudeln']));
    const danach = await zettel();
    check('Kuechenzettel: was schon bestellt ist, verschwindet nicht mit dem Gericht',
      danach === 'Burger 0, mittagsgericht: Schnitzel 2, mittagsgericht: Strudel 0, vital: Salatteller 0', danach);
    await fertig();
  }
  {
    // Montags um 07:15: "Das kochen wir diese Woche".
    const { haus, db, fertig } = baueHaus(MIT_VERSAND);
    await waehrendDesVersands({ geschieht: async () => {}, versand: async () => {
      await haus.newsletterAnmeldung({ email: 'ursula@example.org', einwilligung: true, liste: 'mittagskarte' }, 'https://dienst.example.org');
      await fertig();
    } });
    await haus.newsletterJa(db.prepare('SELECT token FROM newsletter').get().token);
    await haus.setzeMenueplan(gerichteAb(NAECHSTER_MONTAG, ['Braten', 'Strudel', 'Knoedel', 'Fisch', 'Nudeln']));
    const montags = async zeit => { uhrAuf(zeit); return (await waehrendDesVersands({ geschieht: async () => {}, versand: () => haus.wochenkarteVersand('https://dienst.example.org') })).briefe.length; };
    const [zuFrueh, amMontag, nochmal] = [await montags(`${HEUTE}T06:15:00Z`), await montags(`${NAECHSTER_MONTAG}T06:15:00Z`), await montags('2027-01-25T06:15:00Z')];
    check('Wochenmail: sie kommt am Montag der Woche, um die es geht - nicht eine Woche davor, und nur einmal',
      zuFrueh === 0 && amMontag === 1 && nochmal === 0, `${zuFrueh} ${amMontag} ${nochmal}`);
    uhrAuf(`${HEUTE}T09:00:00Z`);
  }
  for (const automatik of [true, false]) {
    const was = automatik ? 'mit Tischautomatik' : 'ohne Tischautomatik';
    const { haus, db, env, fertig } = baueHaus();
    if (!automatik) setzeEinstellung(db, 'automatik', false);
    const frei = async datum => (await vonAussen(env, `/api/frei?datum=${datum}&personen=2`)).daten.zeiten.filter(zeit => zeit.frei).map(zeit => zeit.zeit).join();
    const bucht = async (date, time) => { const { daten } = await vonAussen(env, '/api/reservierung', { methode: 'POST', koerper: { name: `Gast ${time}`, date, time, guests: 2, kontakt: { email: 'gast@example.org' } } }); return daten.ok ? 'ok' : daten.grund; };
    const ALLE = '11:30,11:45,12:00,12:15,12:30,12:45,13:00,13:15,13:30';
    check(`Uhrzeit (${was}): morgens stehen fuer heute alle Zeiten da`, await frei(HEUTE) === ALLE, await frei(HEUTE));
    // 11:31 Uhr UTC ist 12:31 Uhr im Haus.
    uhrAuf(`${HEUTE}T11:31:00Z`);
    check(`Uhrzeit (${was}): um 12:31 nur noch, was kommt`, await frei(HEUTE) === '12:45,13:00,13:15,13:30', await frei(HEUTE));
    check(`Uhrzeit (${was}): fuer morgen aendert die Uhr nichts`, await frei(DIENSTAG) === ALLE, await frei(DIENSTAG));
    check(`Uhrzeit (${was}): ein Tisch fuer 11:30 geht um 12:31 nicht mehr, einer fuer 12:45 schon`,
      await bucht(HEUTE, '11:30') === 'uhrzeit' && await bucht(HEUTE, '12:45') === 'ok' && await bucht(DIENSTAG, '11:30') === 'ok');
    uhrAuf(`${HEUTE}T13:00:00Z`);
    check(`Uhrzeit (${was}): um 14:00 gibt es fuer heute keine Zeit mehr`,
      (await vonAussen(env, `/api/frei?datum=${HEUTE}&personen=2`)).daten.zeiten.length === 0);
    // Stellt das Haus die Zeiten um, bietet die Seite nur noch diese an.
    await haus.setzeOeffnung('11:30', '13:00');
    check(`Oeffnungszeiten (${was}): was das Haus einstellt, gilt auch fuer die angebotenen Zeiten`,
      await frei(DIENSTAG) === '11:30,11:45,12:00,12:15,12:30,12:45,13:00' && await bucht(DIENSTAG, '13:15') === 'uhrzeit', await frei(DIENSTAG));
    await fertig();
    uhrAuf(`${HEUTE}T09:00:00Z`);
  }
  {
    // Die Ampel ueber dem Formular und die Zeiten darin sagen dasselbe.
    const { haus, env, fertig } = baueHaus();
    const stufe = async () => (await vonAussen(env, `/api/ampel?datum=${HEUTE}`)).daten.stufe;
    const vorher = await stufe();
    await haus.setzeOeffnung('11:30', '13:00');
    uhrAuf(`${HEUTE}T12:10:00Z`);
    const nachDemMittag = await stufe();
    uhrAuf(`${HEUTE}T09:00:00Z`);
    await haus.setzeAnnahme({ datum: HEUTE, voll: true });
    check('Ampel: hat das Haus den Tag voll gemeldet oder ist die letzte Zeit vorbei, sagt sie nicht "gut Platz"',
      vorher === 'gruen' && nachDemMittag === 'vorbei' && await stufe() === 'vorbei', `${vorher} ${nachDemMittag} ${await stufe()}`);
    await fertig();
  }
  {
    // Vier Wochen Urlaub: der erste Kochtag danach liegt weiter weg als der
    // Vorlauf - vorgeschlagen wird er, also muss er auch gehen.
    const { haus, fertig } = baueHaus();
    await haus.setzeMenueplan(DIESE);
    for (let n = 0; n < 28; n += 1) {
      const tag = new Date(Date.parse(`${HEUTE}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
      if (![0, 6].includes(new Date(`${tag}T12:00:00Z`).getUTCDay())) await haus.setzeTagZu(tag, true);
    }
    const karte = await haus.takeawayKarte(HEUTE, '10:00');
    const gewaehlt = await haus.takeawayKarte(HEUTE, '10:00', karte.bestelltag);
    check('Langer Urlaub: der vorgeschlagene Tag laesst sich waehlen und liegt innerhalb der genannten Grenze',
      karte.bestelltag === '2027-02-08' && karte.spaeteste === '2027-02-08' && gewaehlt.wunschGrund === null, JSON.stringify([karte.bestelltag, karte.spaeteste, gewaehlt.wunschGrund]));
    check('Langer Urlaub: und bestellen',
      (await haus.bestelleTakeaway({ ...gast, datum: karte.bestelltag, posten: [{ id: 'm1-1', menge: 1 }] }, HEUTE, '10:00')).ok === true);
    await fertig();
  }
}

// ---- 3t. Zugesperrt heisst zugesperrt - und wer abgesagt wird, erfaehrt es ------------------
//
// Funde der Pruefung vom 27.12.2026: eine App, die ueber Nacht offen blieb,
// sperrte gestern statt heute; ging die Absage-Mail nicht hinaus, stand der Gast
// nirgends; fuer einen zugesperrten Tag liess sich weiter "ein Tisch ist frei"
// verschicken; die Wochenmail kam in einer Woche, in der gar nicht gekocht wird.
{
  const { haus, db, fertig } = baueHaus();
  const vorbei = await haus.setzeTagZu('2027-01-08', true);
  check('Zusperren: ein vergangener Tag geht nicht - sonst glaubt das Haus, es habe den heutigen gesperrt',
    vorbei.ok === false && vorbei.grund === 'vergangen' && !lieseEinstellung(db, 'geschlosseneTage'), JSON.stringify(vorbei));
  check('Zusperren: heute geht', (await haus.setzeTagZu(HEUTE, true)).ok === true && lieseEinstellung(db, 'geschlosseneTage').join() === HEUTE);
  await fertig();
}
{
  const HUBER = { name: 'Hubert Beispiel', kontakt: { email: 'hubert@example.org' } };
  const RUFT = { name: 'Rosa Beispiel', kontakt: { telefon: '0660 1234567' } };
  /** Zwei Gaeste am Dienstag, dann sagt das Haus den Tag ab. */
  const sagtAb = async (umgebung, wie = {}, grund = '') => {
    const { haus, db, fertig } = baueHaus(umgebung);
    await waehrendDesVersands({ geschieht: async () => {}, versand: async () => {
      for (const gast of [HUBER, RUFT]) await haus.buche({ ...gast, date: DIENSTAG, time: '12:00', guests: 2 }, HEUTE, '');
      await fertig();
    } });
    const { ergebnis, briefe } = await waehrendDesVersands({ geschieht: () => wie.geschieht?.(haus, db), erloschen: wie.erloschen || '', versand: () => haus.tagAbsage(DIENSTAG, grund) });
    await fertig();
    const hubert = reservierungen(db).find(party => party.name === HUBER.name);
    return { ergebnis, briefe, hubert, anrufen: (ergebnis.anrufen || []).map(gast => gast.name).sort().join() };
  };
  const geht = await sagtAb(MIT_VERSAND);
  check('Tagesabsage: geht die Mail hinaus, steht nur auf der Anrufliste, wer keine Adresse hat',
    geht.ergebnis.abgesagt === 2 && geht.anrufen === 'Rosa Beispiel' && geht.briefe.length === 1 && !('absageOffen' in geht.hubert), `${geht.anrufen} ${JSON.stringify(geht.hubert)}`);
  check('Tagesabsage: ohne eigenen Grund steht ein ehrlicher Satz da - und das Haus als Absender der Absage',
    geht.hubert.stornoGrund === 'Wir kochen an diesem Tag leider nicht mittags.' && geht.briefe[0].includes('Wir kochen an diesem Tag leider nicht mittags.'), geht.hubert.stornoGrund);
  const eigener = await sagtAb(MIT_VERSAND, {}, '  Wasserrohrbruch.  ');
  check('Tagesabsage: der eigene Grund bleibt der eigene', eigener.hubert.stornoGrund === 'Wasserrohrbruch.' && eigener.briefe[0].includes('Wasserrohrbruch.'), eigener.hubert.stornoGrund);
  const abgelehnt = await sagtAb(MIT_VERSAND, { erloschen: 'brevo' });
  const hubertAufDerListe = abgelehnt.ergebnis.anrufen.find(gast => gast.name === HUBER.name);
  check('Tagesabsage: nimmt der Versand die Mail nicht an, steht auch dieser Gast auf der Anrufliste',
    abgelehnt.anrufen === 'Hubert Beispiel,Rosa Beispiel' && hubertAufDerListe.email === HUBER.kontakt.email && abgelehnt.hubert.absageOffen === true, JSON.stringify(abgelehnt.ergebnis.anrufen));
  check('Tagesabsage: das weiss auch die Wirt-Ansicht - im selben Stand, den sie zurueckbekommt',
    abgelehnt.ergebnis.stand.parties.find(party => party.name === HUBER.name).absageOffen === true);
  const ohneVersand = await sagtAb({ MAILVERSAND_EINRICHTEN: 'ja' });
  check('Tagesabsage: ohne eingerichteten Versand sind alle anzurufen', ohneVersand.anrufen === 'Hubert Beispiel,Rosa Beispiel', ohneVersand.anrufen);
  const testdienst = await sagtAb({});
  check('Tagesabsage: vom Testdienst geht nie etwas hinaus, und er sagt trotzdem dasselbe wie das Original', testdienst.anrufen === 'Rosa Beispiel' && testdienst.briefe.length === 0, testdienst.anrufen);
  const { sendeMail } = await import('../server/src/mail.mjs');
  const ohneNetz = globalThis.fetch;
  globalThis.fetch = async (_, sendung) => { if (sendung.signal instanceof AbortSignal) throw new DOMException('zu lange', 'TimeoutError'); return new Response('{}', { status: 201 }); };
  const haengt = await sendeMail({ BREVO_KEY: 'test', BREVO_ABSENDER: 'haus@example.org' }, {});
  globalThis.fetch = ohneNetz;
  check('Tagesabsage: antwortet der Versand nicht, wartet das Haus nicht ewig - auch das ist ein Anruf', haengt.ok === false && haengt.grund === 'netz', JSON.stringify(haengt));
  // Waehrend die Mail unterwegs ist, nimmt ein zweites Geraet Hubert aus der Liste.
  const weg = await sagtAb(MIT_VERSAND, { geschieht: (haus, db) => haus.aktion({ art: 'entfernen', id: reservierungen(db).find(party => party.name === HUBER.name).id }) });
  check('Tagesabsage: wen das Haus waehrend des Versands entfernt, der kommt nicht zurueck', weg.hubert === undefined, JSON.stringify(weg.hubert));
}
{
  // Berta wartet auf einen Tisch am Dienstag. Dann sperrt das Haus zu.
  const { haus, fertig } = baueHaus(MIT_VERSAND);
  await haus.wartelisteEintragen({ name: 'Berta Beispiel', email: 'berta@example.org', datum: DIENSTAG, personen: 2 });
  const schreibt = () => waehrendDesVersands({ geschieht: async () => {}, versand: () => haus.mittagWartelisteAktion({ art: 'mail', datum: DIENSTAG, email: 'berta@example.org' }) });
  await haus.setzeTagZu(DIENSTAG, true);
  const zu = await schreibt();
  await haus.setzeTagZu(DIENSTAG, false);
  const offen = await schreibt();
  check('Warteliste Mittag: fuer einen zugesperrten Tag geht kein "ein Tisch ist frei" hinaus - auch nicht von Hand',
    zu.ergebnis.ok === false && zu.ergebnis.grund === 'geschlossen' && zu.briefe.length === 0 && offen.ergebnis.ok === true && offen.briefe.length === 1, JSON.stringify([zu.ergebnis, offen.ergebnis]));
  await fertig();
}
{
  const wochenplan = (montag, name) => ({ montag, preise: { mittag: '12,50', vital: '13,50' },
    tage: [name, 'Schnitzel', 'Knoedel', 'Fisch', 'Nudeln'].map(gericht => ({ gerichte: [{ name: gericht }] })), vital: [], alacarte: [] });
  {
    // Die ganze Woche ab 11.1. ist zu, der Plan gilt schon fuer sie.
    const { haus, db, fertig } = baueHaus(MIT_VERSAND);
    await waehrendDesVersands({ geschieht: async () => {}, versand: async () => {
      await haus.newsletterAnmeldung({ email: 'ursula@example.org', einwilligung: true, liste: 'mittagskarte' }, 'https://dienst.example.org');
      await fertig();
    } });
    await haus.newsletterJa(db.prepare('SELECT token FROM newsletter').get().token);
    await haus.setzeMenueplan(wochenplan(HEUTE, 'Gulasch'));
    for (const tag of ['2027-01-11', '2027-01-12', '2027-01-13', '2027-01-14', '2027-01-15']) await haus.setzeTagZu(tag, true);
    const montags = async zeit => { uhrAuf(zeit); return (await waehrendDesVersands({ geschieht: async () => {}, versand: () => haus.wochenkarteVersand('https://dienst.example.org') })).briefe.length; };
    const [zuWoche, offeneWoche] = [await montags(`${HEUTE}T06:15:00Z`), await montags('2027-01-18T06:15:00Z')];
    check('Wochenmail: ist die ganze Woche zu, wartet sie auf die erste offene', zuWoche === 0 && offeneWoche === 1, `${zuWoche} ${offeneWoche}`);
    uhrAuf(`${HEUTE}T09:00:00Z`);
  }
  {
    // Die App ist seit Freitagmittag offen. Am Abend legt der Dienst den Entwurf
    // fuer die kommende Woche an; am Sonntag wird im alten Formular die neue
    // Woche eingetragen und veroeffentlicht.
    const { haus, fertig } = baueHaus();
    uhrAuf('2027-01-15T19:30:00Z');
    await haus.setzeMenueplan(wochenplan(HEUTE, 'Gulasch'));
    await haus.legeEntwurfAn('2027-01-15');
    const amFreitag = await haus.setzeMenueplan(wochenplan(HEUTE, 'Gulasch mit Knoedel')).then(() => haus.menueplan());
    uhrAuf('2027-01-17T09:00:00Z');
    await haus.setzeMenueplan(wochenplan(HEUTE, 'Braten'));
    const amSonntag = await haus.menueplan();
    check('Entwurf: wird die laufende Woche noch berichtigt, bekommt er die Berichtigung mit',
      amFreitag.entwurf?.tage[0].gerichte[0].name === 'Gulasch mit Knoedel', JSON.stringify(amFreitag.entwurf?.tage[0]));
    check('Entwurf: was am Wochenende veroeffentlicht wird, ersetzt ihn - sonst laege die alte Woche weiter im Formular',
      amFreitag.entwurf?.montag === '2027-01-18' && amSonntag.entwurf === null && amSonntag.plan.montag === '2027-01-18' && amSonntag.plan.tage[0].gerichte[0].name === 'Braten',
      JSON.stringify([amFreitag.entwurf?.montag, amSonntag.entwurf?.montag, amSonntag.plan.montag]));
    await fertig();
    uhrAuf(`${HEUTE}T09:00:00Z`);
  }
}
{
  // Der Menueplan ist die Karte. Der Tageszettel verlangte trotzdem jeden Morgen
  // im Betreff nach einer, solange kein PDF hochgeladen war.
  const { haus, fertig } = baueHaus({ ...MIT_VERSAND, WIRT_MAIL: 'wirt@example.org' });
  const betreff = async () => JSON.parse((await waehrendDesVersands({ geschieht: async () => {}, versand: () => haus.tageszettel() })).briefe[0]).subject;
  const ohnePlan = await betreff();
  await haus.setzeMenueplan({ montag: HEUTE, preise: { mittag: '12,50', vital: '13,50' }, tage: [{ gerichte: [{ name: 'Gulasch' }] }], vital: [], alacarte: [] });
  const mitPlan = await betreff();
  check('Tageszettel: "KARTE FEHLT" steht nur da, wenn es weder Plan noch PDF gibt',
    ohnePlan.includes('KARTE FEHLT') && mitPlan.startsWith('Tageszettel') && !mitPlan.includes('KARTE FEHLT'), JSON.stringify([ohnePlan, mitPlan]));
  await fertig();
}
{
  // Ein frisch angelegter Dienst: gezaehlt wird schon beim Buchen.
  const { haus, db, fertig } = baueHaus();
  const bucht = (name, guests) => haus.buche({ name, date: DIENSTAG, time: '12:00', guests, kontakt: { email: `${name.split(' ')[0].toLowerCase()}@example.org` } }, HEUTE, '');
  await bucht('Zita Beispiel', 2);
  await bucht('Zeno Beispiel', 3);
  await fertig();
  const [erster, zweiter] = [(await haus.zahlen('2027-01')).summen, (await haus.zahlen('2027-01')).summen];
  check('Monatszahlen: der erste Blick zaehlt nichts doppelt', erster.reservierungen === 2 && erster.gaeste === 5 && zweiter.reservierungen === 2, JSON.stringify(erster));
  // Bestand aus der Zeit vor der Zaehlliste (oder aus einer Datei ohne sie).
  db.exec('DELETE FROM zahlen');
  db.exec("DELETE FROM einstellungen WHERE schluessel = 'zahlenGestartet'");
  const nachgezaehlt = (await haus.zahlen('2027-01')).summen;
  check('Monatszahlen: ist die Zaehlliste leer, wird einmal nachgezaehlt', nachgezaehlt.reservierungen === 2 && nachgezaehlt.gaeste === 5, JSON.stringify(nachgezaehlt));
}

// ---- 3u. Was die Seiten schicken, laesst der Browser auch hinaus ---------------------------
//
// Vor allem ausser einfachem Lesen fragt der Browser den Dienst, ob er diese
// Art von Anfrage von dieser Seite annimmt. "Woche vorruecken" geht als PUT
// hinaus, und PUT stand nicht auf der Liste: der Knopf sagte vom 04.09. bis
// 27.12.2026 in jedem Browser "Das hat nicht geklappt". Der Weg im Dienst war
// in Ordnung, deshalb fiel es keiner Pruefung auf. Hier wird darum gefragt,
// wie der Browser fragt - fuer alles, was in den Seiten steht.
{
  const { env, fertig } = baueHaus({ ALLOWED_ORIGINS: 'https://haus.example.org' });
  const ordner = new URL('../site/', import.meta.url);
  const quellen = await Promise.all((await readdir(ordner)).filter(name => /\.m?js$/.test(name)).map(name => readFile(new URL(name, ordner), 'utf8')));
  // GET, HEAD und POST laesst der Browser immer zu, die Liste gilt nur fuer den Rest.
  const arten = [...new Set(quellen.flatMap(text => [...text.matchAll(/\bmethode?: '([A-Z]+)'/g)].map(treffer => treffer[1])))]
    .filter(art => !['GET', 'HEAD', 'POST'].includes(art)).sort();
  const vorabfrage = herkunft => dienst.fetch(new Request('https://dienst.example.org/api/menueplan', { method: 'OPTIONS', headers: { Origin: herkunft } }), env);
  const eigene = await vorabfrage('https://haus.example.org');
  const erlaubt = was => String(eigene.headers.get(`access-control-allow-${was}`) || '').split(',').map(wert => wert.trim());
  check('Vorabfrage: jede Art von Anfrage, um die der Browser erst fragt, ist erlaubt',
    arten.includes('PUT') && arten.every(art => erlaubt('methods').includes(art)), `${arten.join()} gegen ${erlaubt('methods').join()}`);
  check('Vorabfrage: auch der Schluessel und die Inhaltsart duerfen mit', ['content-type', 'x-haus-token'].every(kopf => erlaubt('headers').includes(kopf)), erlaubt('headers').join());
  check('Vorabfrage: eine fremde Seite bekommt keine Erlaubnis', !(await vorabfrage('https://fremd.example.org')).headers.get('access-control-allow-origin'));
  await fertig();
}

mock.timers.reset();
check('Kein einziger Aufruf ins Netz', netzAufrufe === 0, String(netzAufrufe));

if (fehler) {
  console.error(`Generalprobe-Prüfung FEHLGESCHLAGEN: ${fehler} Punkt(e).`);
  process.exit(1);
}
console.log('Generalprobe-Prüfung OK: Schranke, Antworten der Probe, doppelte Buchung, Wiederbuchung nach Absage, Absage eines ganzen Mittags, die nächsten Abende in der Bestätigung, doppelte Bestellung (auch nach „dauert länger“), vollständige Sicherung, Gastprofil ohne Auskunft und ohne Anlegen, kein Profil im offenen Betrieb, Sicherung nur mit Schlüssel, unlesbare, unbrauchbare und veränderte Datei (Prüfsumme), Meldung an die Geräte erst nach dem Festschreiben, kein Gastprofil in der Reservierung, Buchung und Bestellung ohne Warten, gleichzeitige Buchungen, der Aufräum-Wecker, jede Löschfrist an ihrer Grenze, Widersprüche über das Einspielen hinweg, Änderungen während einer Mail, SMS, Meldung oder des Nachlesens beim Ticketdienst, Küche und Bildschirm nur mit ihrem Stand, Antworten auf der Warteliste erst nach Rückfrage, erneutes Eintragen, zwei Newsletter-Listen je Adresse, hergegebene Abende, Spalte vor Inhalt, die feste Stunde fürs Aufräumen (auch nach einem verlorenen Wecker), eine geschriebene Zeile je Tipp, gelesen nur der eigene Tag, Abmeldungen nach einem Umzug, die Vorabfrage des Browsers und die ganze Probe ohne Netz geprüft.');
