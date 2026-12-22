// Pruefung der Eventseite: woher das Programm kommt, wenn etwas nicht stimmt.
//
// site/events.js holt die Abende beim Dienst und haelt eine hinterlegte Liste
// (data/termine.json) als Ersatz bereit. Diese Pruefung laesst den echten Code
// der Seite laufen - vom Anfang der Datei bis einschliesslich holeTermine(),
// mit der echten Kachel - und spielt ihm Antworten vor. Ohne Browser, ohne
// Netz.
//
// Was hier feststeht (Generalprobe 22.12.2026 und ihre Gegenpruefung):
//   - antwortet der Dienst sauber, gilt sein Stand, mit unseren Bildern
//   - antwortet er gar nicht, falsch oder haengt er, gilt der hinterlegte
//   - ein Eintrag, der kein Abend ist, verdraengt nichts und sprengt nichts
//   - laesst sich aus einem Abend des Dienstes keine Kachel bauen, gilt der
//     hinterlegte Stand - nicht "konnten nicht geladen werden"
//   - jeder Abruf hat eine Frist, auch der der hinterlegten Dateien
//
// Alle Abende und Adressen hier sind erfunden.

import { readFile } from 'node:fs/promises';

let fehler = 0;
let beispiele = 0;
const check = (was, ok, detail = '') => {
  beispiele += 1;
  if (!ok) { fehler += 1; console.error(`  ✗ ${was}${detail ? ` - ${detail}` : ''}`); }
};

const quelle = await readFile(new URL('../site/events.js', import.meta.url), 'utf8');
const anfang = quelle.indexOf("  'use strict';");
const ende = quelle.indexOf('  /** Kennung beim Ticketdienst aus einem Ticketweg');
// Die Kachel fragt nach den Wegen eines Abends. Die Funktion steht weiter
// unten in der Datei, zwischen Teilen, die einen Browser brauchen.
const wegeAb = quelle.indexOf('  function wegeVon(termin) {');
const wegeBis = quelle.indexOf('\n  }\n', wegeAb) + 5;
if (!quelle.startsWith('(() => {') || anfang < 0 || ende < anfang || wegeAb < ende || wegeBis < wegeAb) {
  console.error('Eventseiten-Prüfung FEHLGESCHLAGEN: der Teil von events.js bis holeTermine() ist nicht auffindbar.');
  process.exit(1);
}
// Der Anfang der Seite, so wie er im Browser laeuft - nur dass document,
// window, fetch und die Uhr von dieser Pruefung kommen.
const baue = new Function('document', 'window', 'fetch', 'setTimeout', 'AbortController',
  `${quelle.slice(anfang, ende)}\n${quelle.slice(wegeAb, wegeBis)}\n  return { holeTermine, kachel, istAbend: typeof istAbend === 'function' ? istAbend : () => null };`);

const HAENGT = Symbol('haengt');
const KEIN_JSON = Symbol('kein JSON');
const DIENST = 'https://dienst.example.org';
const TESTDIENST = 'https://dienst-probe.example.org';

/** Die Seite mit vorgespielten Antworten. `undefined` heisst: nicht erreichbar. */
function seite({ dienst, datei, haus = { api: DIENST, probe: TESTDIENST }, probe = false }) {
  const aufrufe = [];
  const fristen = [];
  const antwortFuer = adresse => {
    if (adresse.startsWith('data/termine.json')) return datei;
    if (adresse.startsWith('data/haus.json')) return haus;
    if (adresse.endsWith('/api/termine')) return dienst;
    return undefined;
  };
  const holen = (adresse, optionen = {}) => {
    aufrufe.push(String(adresse));
    const wert = antwortFuer(String(adresse));
    if (wert === HAENGT) {
      return new Promise((_, ablehnen) => optionen.signal?.addEventListener('abort', () => ablehnen(new Error('abgebrochen'))));
    }
    if (wert === KEIN_JSON) return Promise.resolve({ json: async () => { throw new SyntaxError('kein JSON'); } });
    if (wert === undefined) return Promise.reject(new Error('nicht erreichbar'));
    return Promise.resolve({ json: async () => JSON.parse(JSON.stringify(wert)) });
  };
  // Die Frist laeuft sofort ab - aber erst nach allem, was schon geantwortet hat.
  const uhr = (arbeit, ms) => { fristen.push(ms); setImmediate(arbeit); };
  const teile = baue({ getElementById: () => ({}) }, { WIRTSCHAFT_PROBE: probe }, holen, uhr, AbortController);
  return { ...teile, aufrufe, fristen };
}

const weg = kennung => `https://tickets.example.org/events/${kennung}`;
const HINTERLEGT = {
  termine: [
    { id: 'abend-a', title: 'Abend A', date: '2027-01-15', zeit: '19:00', bild: 'assets/events/abend-a.webp', bild2x: 'assets/events/abend-a@2x.webp',
      preise: [{ name: 'sitzplatz', preis: 39, frei: 4 }], ticketUrl: weg('abend-a') },
    { id: 'abend-b', title: 'Abend B', date: '2027-01-22', zeit: '20:00', bild: 'assets/events/abend-b.webp', preise: [], ticketUrl: weg('abend-b') }
  ]
};
const FRISCH = {
  ok: true,
  termine: [
    { id: 'abend-a', title: 'Abend A neu', date: '2027-01-15', zeit: '19:30', preise: [{ name: 'sitzplatz', preis: 42, frei: 0 }], ticketUrl: weg('abend-a') },
    { id: 'abend-c', title: 'Abend C', date: '2027-02-05', zeit: '20:00', ticketUrl: weg('abend-c') }
  ]
};
const kennungen = liste => liste.map(termin => termin.id).join(',');
const HINTERLEGTE = 'abend-a,abend-b';

// ---- 1. Der Dienst antwortet sauber ----------------------------------------------
{
  const s = seite({ dienst: FRISCH, datei: HINTERLEGT });
  const liste = await s.holeTermine();
  check('Dienst antwortet: sein Stand gilt', kennungen(liste) === 'abend-a,abend-c', kennungen(liste));
  check('Dienst antwortet: Titel, Zeit und Preise kommen von ihm',
    liste[0].title === 'Abend A neu' && liste[0].zeit === '19:30' && liste[0].preise[0].preis === 42 && liste[0].preise[0].frei === 0);
  check('Dienst antwortet: die Bilder kommen von uns',
    liste[0].bild === 'assets/events/abend-a.webp' && liste[0].bild2x === 'assets/events/abend-a@2x.webp');
  check('Dienst antwortet: gefragt wird der echte Dienst', s.aufrufe.includes(`${DIENST}/api/termine`) && !s.aufrufe.some(a => a.startsWith(TESTDIENST)));
  check('Jeder der drei Abrufe hat eine Frist von sechs Sekunden',
    s.aufrufe.length === 3 && s.fristen.length === 3 && s.fristen.every(ms => ms === 6000), `${s.aufrufe.length}/${s.fristen.join(',')}`);
  check('Aus jedem Abend laesst sich eine Kachel bauen', liste.every((termin, index) => s.kachel(termin, index).includes('event-kachel')));

  const imProbemodus = seite({ dienst: FRISCH, datei: HINTERLEGT, probe: true });
  await imProbemodus.holeTermine();
  check('Im Probemodus fragt die Seite den Testdienst',
    imProbemodus.aufrufe.includes(`${TESTDIENST}/api/termine`) && !imProbemodus.aufrufe.some(a => a.startsWith(DIENST)));
}

// ---- 2. Der Dienst antwortet nicht, falsch oder gar nicht -------------------------
const OHNE_DIENST = [
  [undefined, 'nicht erreichbar'],
  [HAENGT, 'haengt, statt abzulehnen'],
  [KEIN_JSON, 'antwortet ohne JSON'],
  [{ ok: false, grund: 'fehler' }, 'meldet einen Fehler'],
  [{ ok: true }, 'antwortet ohne Liste'],
  [{ ok: true, termine: {} }, 'schickt ein Objekt statt einer Liste'],
  [{ ok: true, termine: [] }, 'schickt eine leere Liste'],
  [null, 'antwortet mit nichts']
];
for (const [dienst, was] of OHNE_DIENST) {
  const liste = await seite({ dienst, datei: HINTERLEGT }).holeTermine();
  check(`Dienst ${was}: der hinterlegte Stand gilt`, kennungen(liste) === HINTERLEGTE, kennungen(liste));
}
{
  const ohneAdresse = await seite({ dienst: FRISCH, datei: HINTERLEGT, haus: { api: '' } }).holeTermine();
  check('Keine Adresse des Dienstes hinterlegt: der hinterlegte Stand gilt', kennungen(ohneAdresse) === HINTERLEGTE);
  const hausHaengt = await seite({ dienst: FRISCH, datei: HINTERLEGT, haus: HAENGT }).holeTermine();
  check('Die Datei mit der Adresse des Dienstes haengt: der hinterlegte Stand gilt', kennungen(hausHaengt) === HINTERLEGTE);
}

// ---- 3. Ein Eintrag, der kein Abend ist ---------------------------------------------
const abend = (mehr = {}) => ({ id: 'abend-x', title: 'Abend X', date: '2027-03-05', zeit: '20:00', ticketUrl: weg('abend-x'), ...mehr });
const KEIN_ABEND = [
  [abend({ varianten: {} }), 'zweite Wege als Objekt statt als Liste'],
  [abend({ preise: {} }), 'Preise als Objekt statt als Liste'],
  [abend({ preise: 'ab 39' }), 'Preise als Text'],
  [abend({ date: '2027-13-45' }), 'ein Datum, das es nicht gibt'],
  [abend({ date: '05.03.2027' }), 'ein Datum in anderer Schreibweise'],
  [abend({ date: 20270305 }), 'ein Datum als Zahl'],
  [abend({ date: '' }), 'ohne Datum'],
  [abend({ id: '' }), 'ohne Kennung'],
  [abend({ id: 7 }), 'mit einer Zahl als Kennung'],
  [abend({ title: undefined }), 'ohne Titel'],
  [abend({ title: '   ' }), 'mit leerem Titel'],
  [null, 'ein leerer Eintrag'],
  ['abend-x', 'nur ein Text'],
  [[], 'eine Liste']
];
{
  const { istAbend } = seite({});
  check('Ein vollstaendiger Abend ist ein Abend', istAbend(abend()) && istAbend(abend({ preise: [], varianten: [] }))
    && istAbend(abend({ preise: null, varianten: null })));
  for (const [eintrag, was] of KEIN_ABEND) {
    check(`Kein Abend: ${was}`, istAbend(eintrag) === false);
    // Allein: der hinterlegte Stand gilt. Neben einem guten: nur der gute bleibt.
    const allein = await seite({ dienst: { ok: true, termine: [eintrag] }, datei: HINTERLEGT }).holeTermine();
    check(`Kein Abend (${was}), allein vom Dienst: der hinterlegte Stand gilt`, kennungen(allein) === HINTERLEGTE, kennungen(allein));
    const daneben = await seite({ dienst: { ok: true, termine: [eintrag, FRISCH.termine[1]] }, datei: HINTERLEGT }).holeTermine();
    check(`Kein Abend (${was}), neben einem guten: der gute steht da, nichts bricht`, kennungen(daneben) === 'abend-c', kennungen(daneben));
  }
  // Dieselbe Regel fuer die hinterlegte Liste selbst.
  const gemischt = await seite({ dienst: undefined, datei: { termine: [abend({ varianten: {} }), ...HINTERLEGT.termine] } }).holeTermine();
  check('Ein kaputter Eintrag in der hinterlegten Liste faellt heraus, die anderen bleiben', kennungen(gemischt) === HINTERLEGTE, kennungen(gemischt));
}

// ---- 4. Der Form nach ein Abend - aber es laesst sich keine Kachel bauen ---------------
const KEINE_KACHEL = [
  [abend({ preise: [null] }), 'eine Preiszeile ohne Inhalt'],
  [abend({ varianten: [null] }), 'ein zweiter Weg ohne Inhalt'],
  [abend({ id: 'abend-a', varianten: [null] }), 'ein zweiter Weg ohne Inhalt bei einem Abend, den wir kennen']
];
for (const [eintrag, was] of KEINE_KACHEL) {
  const s = seite({ dienst: { ok: true, termine: [FRISCH.termine[1], eintrag] }, datei: HINTERLEGT });
  check(`Keine Kachel (${was}): der Eintrag sieht der Form nach wie ein Abend aus`, s.istAbend(eintrag) === true);
  let liste;
  try { liste = await s.holeTermine(); } catch (fehlerInnen) { liste = [{ id: `geworfen: ${fehlerInnen.message}` }]; }
  check(`Keine Kachel (${was}): der hinterlegte Stand gilt, nichts bricht`, kennungen(liste) === HINTERLEGTE, kennungen(liste));
}

// ---- 5. Die hinterlegte Liste fehlt oder haengt -----------------------------------------
for (const [datei, was] of [[undefined, 'nicht erreichbar'], [HAENGT, 'haengt'], [KEIN_JSON, 'ist kein JSON'], [{ termine: {} }, 'traegt keine Liste']]) {
  const liste = await seite({ dienst: FRISCH, datei }).holeTermine();
  check(`Hinterlegte Liste ${was}: das Programm des Dienstes steht trotzdem da`, kennungen(liste) === 'abend-a,abend-c', kennungen(liste));
  const nichts = await seite({ dienst: undefined, datei }).holeTermine();
  check(`Hinterlegte Liste ${was} und kein Dienst: eine leere Liste, kein Fehler`, Array.isArray(nichts) && nichts.length === 0);
}

// ---- 6. Die echten Daten -----------------------------------------------------------------
{
  const echt = JSON.parse(await readFile(new URL('../site/data/termine.json', import.meta.url), 'utf8'));
  const s = seite({ dienst: undefined, datei: echt });
  const liste = await s.holeTermine();
  check('Die hinterlegte Liste des Hauses: jeder Eintrag ist ein Abend', echt.termine.length > 0 && liste.length === echt.termine.length,
    `${liste.length} von ${echt.termine.length}`);
  let kacheln = 0;
  try { kacheln = liste.filter((termin, index) => s.kachel(termin, index).includes('event-kachel')).length; } catch { kacheln = -1; }
  check('Die hinterlegte Liste des Hauses: aus jedem Abend wird eine Kachel', kacheln === liste.length, String(kacheln));
}

if (fehler) {
  console.error(`Eventseiten-Prüfung FEHLGESCHLAGEN: ${fehler} Punkt(e).`);
  process.exit(1);
}
console.log(`Eventseiten-Prüfung OK: Stand des Dienstes, hinterlegter Stand bei Ausfall und bei kaputten Einträgen, Fristen und echte Daten geprüft (${beispiele} Beispiele).`);
