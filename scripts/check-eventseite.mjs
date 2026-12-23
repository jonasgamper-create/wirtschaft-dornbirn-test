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
//   - ein Eintrag, der kein Abend ist, verdraengt nichts und sprengt nichts -
//     beim Dienst nicht und in der hinterlegten Liste nicht
//   - laesst sich aus einem Abend des Dienstes keine Kachel bauen, gilt der
//     hinterlegte Stand - nicht "konnten nicht geladen werden"
//   - jeder Abruf hat eine Frist, auch der der hinterlegten Dateien
//   - "es steht nichts an" sagt die Seite nur, wenn eine Quelle das gesagt
//     hat; hat sie nichts erreicht, scheitert holeTermine() - und die Seite
//     zeigt die Telefonnummer (dritte Gegenpruefung)
//   - ein Weg ohne Adresse beim Ticketdienst bekommt keinen Knopf
//
// Was hier NICHT laeuft: der Abruf der Medienliste, das Einsetzen der
// Kacheln in die Seite und der Fehlertext selbst - das braucht einen Browser
// und ist am 22.12.2026 dort nachgesehen (docs/generalprobe-januar-2027.md).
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
  [{ ok: 'false', termine: FRISCH.termine }, 'meldet ok als Text statt als Ja'],
  [{ ok: 1, termine: FRISCH.termine }, 'meldet ok als Zahl'],
  [{ termine: FRISCH.termine }, 'schickt eine Liste ohne ok'],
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
  [abend({ date: '2027-02-31' }), 'der 31. Februar'],
  [abend({ date: '2027-02-29' }), 'der 29. Februar in einem Jahr ohne Schalttag'],
  [abend({ preise: [null] }), 'eine Preiszeile ohne Inhalt'],
  [abend({ preise: ['ab 39'] }), 'eine Preiszeile als Text'],
  [abend({ varianten: [null] }), 'ein zweiter Weg ohne Inhalt'],
  [abend({ varianten: [{ id: 'abend-x-spaet', label: 'spaet', preise: [null] }] }), 'ein zweiter Weg mit einer Preiszeile ohne Inhalt'],
  [abend({ varianten: [{ id: 'abend-x-spaet', label: 'spaet', preise: {} }] }), 'ein zweiter Weg mit Preisen als Objekt'],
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
  check('Den 29. Februar gibt es im Schaltjahr, Silvester und Neujahr auch',
    istAbend(abend({ date: '2028-02-29' })) && istAbend(abend({ date: '2026-12-31' })) && istAbend(abend({ date: '2027-01-01' })));
  check('Ein Abend mit zwei Wegen und Preisen auf beiden ist ein Abend', istAbend(abend({
    preise: [{ name: 'dinner & comedy', preis: 59, frei: 3 }],
    varianten: [{ id: 'abend-x-spaet', label: 'comedy only', ticketUrl: weg('abend-x-spaet'), preise: [{ name: 'stehplatz', preis: 19, frei: 0 }] }]
  })));
  for (const [eintrag, was] of KEIN_ABEND) {
    check(`Kein Abend: ${was}`, istAbend(eintrag) === false);
    // Allein: der hinterlegte Stand gilt. Neben einem guten: nur der gute bleibt.
    const allein = await seite({ dienst: { ok: true, termine: [eintrag] }, datei: HINTERLEGT }).holeTermine();
    check(`Kein Abend (${was}), allein vom Dienst: der hinterlegte Stand gilt`, kennungen(allein) === HINTERLEGTE, kennungen(allein));
    const daneben = await seite({ dienst: { ok: true, termine: [eintrag, FRISCH.termine[1]] }, datei: HINTERLEGT }).holeTermine();
    check(`Kein Abend (${was}), neben einem guten: der gute steht da, nichts bricht`, kennungen(daneben) === 'abend-c', kennungen(daneben));
  }
  // Dieselbe Regel fuer die hinterlegte Liste selbst - ob der Dienst fehlt
  // oder antwortet. Bis 22.12.2026 warf ein hinterlegter Abend mit
  // `varianten: [null]` beim Zusammenfuehren, obwohl der Dienst gesund war,
  // und einer mit `preise: [null]` erst beim Zeichnen (dritte Gegenpruefung).
  for (const [eintrag, was] of KEIN_ABEND) {
    const datei = { termine: [eintrag, ...HINTERLEGT.termine] };
    let ohneDienst;
    try { ohneDienst = await seite({ dienst: undefined, datei }).holeTermine(); } catch (fehlerInnen) { ohneDienst = [{ id: `geworfen: ${fehlerInnen.message}` }]; }
    check(`Kein Abend (${was}) in der hinterlegten Liste, kein Dienst: er faellt heraus, die anderen bleiben`, kennungen(ohneDienst) === HINTERLEGTE, kennungen(ohneDienst));
    let mitDienst;
    try { mitDienst = await seite({ dienst: FRISCH, datei }).holeTermine(); } catch (fehlerInnen) { mitDienst = [{ id: `geworfen: ${fehlerInnen.message}` }]; }
    check(`Kein Abend (${was}) in der hinterlegten Liste, Dienst gesund: sein Stand gilt, mit unseren Bildern`,
      kennungen(mitDienst) === 'abend-a,abend-c' && mitDienst[0].bild === 'assets/events/abend-a.webp', kennungen(mitDienst));
  }
}

// ---- 4. Der Form nach ein Abend - aber es laesst sich keine Kachel bauen ---------------
//
// Die Formpruefung sieht Listen und Zeilen, nicht jeden Wert darin. Was sie
// durchlaesst und der Zeichner trotzdem nicht kann, faengt die Probe aufs
// Exempel: jede Kachel wird einmal gebaut, bevor sie gilt.
const spaet = (mehr = {}) => ({ id: 'abend-x-spaet', label: 'comedy only', ticketUrl: weg('abend-x-spaet'), ...mehr });
const KEINE_KACHEL = [
  [abend({ preise: [{ name: 7, preis: 39, frei: 2 }], varianten: [spaet()] }), 'eine Kategorie mit einer Zahl als Namen, bei zwei Wegen'],
  [abend({ varianten: [spaet({ label: 7, preise: [{ name: 'stehplatz', preis: 19, frei: 3 }] })] }), 'ein zweiter Weg mit einer Zahl als Namen'],
  [abend({ id: 'abend-a', varianten: [spaet({ label: 7, preise: [{ name: 'stehplatz', preis: 19, frei: 3 }] })] }), 'dasselbe bei einem Abend, den wir kennen']
];
for (const [eintrag, was] of KEINE_KACHEL) {
  const s = seite({ dienst: { ok: true, termine: [FRISCH.termine[1], eintrag] }, datei: HINTERLEGT });
  check(`Keine Kachel (${was}): der Eintrag sieht der Form nach wie ein Abend aus`, s.istAbend(eintrag) === true);
  let wirft = false;
  try { s.kachel(eintrag, 0); } catch { wirft = true; }
  check(`Keine Kachel (${was}): der Zeichner kann ihn wirklich nicht`, wirft);
  let liste;
  try { liste = await s.holeTermine(); } catch (fehlerInnen) { liste = [{ id: `geworfen: ${fehlerInnen.message}` }]; }
  check(`Keine Kachel (${was}), vom Dienst: der hinterlegte Stand gilt, nichts bricht`, kennungen(liste) === HINTERLEGTE, kennungen(liste));
  // Steht so ein Abend in der hinterlegten Liste und der Dienst fehlt, faellt
  // er allein heraus - die anderen stehen da.
  let ersatz;
  try { ersatz = await seite({ dienst: undefined, datei: { termine: [{ ...eintrag, id: 'abend-kaputt' }, ...HINTERLEGT.termine] } }).holeTermine(); }
  catch (fehlerInnen) { ersatz = [{ id: `geworfen: ${fehlerInnen.message}` }]; }
  check(`Keine Kachel (${was}), in der hinterlegten Liste ohne Dienst: er faellt heraus, die anderen bleiben`, kennungen(ersatz) === HINTERLEGTE, kennungen(ersatz));
}

// ---- 5. Die hinterlegte Liste fehlt oder haengt -----------------------------------------
//
// "Nichts erreicht" ist nicht "nichts los". Hat keine Quelle geantwortet,
// scheitert holeTermine(), und die Seite zeigt "konnten gerade nicht geladen
// werden" mit der Telefonnummer. Eine leere Liste - "Gerade steht kein
// Termin fest" - gibt es nur, wenn eine Quelle wirklich nichts gemeldet hat.
const ausgang = async fall => {
  try { const liste = await seite(fall).holeTermine(); return Array.isArray(liste) ? `liste:${kennungen(liste)}` : 'keine Liste'; }
  catch { return 'gescheitert'; }
};
const NUR_KAPUTT = { termine: [abend({ varianten: {} }), null] };
for (const [datei, was] of [[undefined, 'nicht erreichbar'], [HAENGT, 'haengt'], [KEIN_JSON, 'ist kein JSON'], [{ termine: {} }, 'traegt keine Liste'],
  [NUR_KAPUTT, 'traegt nur Unbrauchbares']]) {
  const mitDienst = await ausgang({ dienst: FRISCH, datei });
  check(`Hinterlegte Liste ${was}: das Programm des Dienstes steht trotzdem da`, mitDienst === 'liste:abend-a,abend-c', mitDienst);
  for (const [dienst, wasDienst] of [[undefined, 'der Dienst ist nicht erreichbar'], [HAENGT, 'der Dienst haengt'], [{ ok: false }, 'der Dienst meldet einen Fehler'],
    [{ ok: true, termine: [null, abend({ date: '' })] }, 'der Dienst schickt nur Unbrauchbares'],
    [{ ok: true, termine: [KEINE_KACHEL[0][0]] }, 'aus dem Abend des Dienstes wird keine Kachel']]) {
    const nichts = await ausgang({ dienst, datei });
    check(`Hinterlegte Liste ${was} und ${wasDienst}: die Seite weiss es nicht und sagt das (kein "kein Termin")`, nichts === 'gescheitert', nichts);
  }
  const leer = await ausgang({ dienst: { ok: true, termine: [] }, datei });
  check(`Hinterlegte Liste ${was}, der Dienst meldet ein leeres Programm: es steht wirklich nichts an`, leer === 'liste:', leer);
}
{
  const leereDatei = await ausgang({ dienst: undefined, datei: { termine: [] } });
  check('Hinterlegte Liste ist leer, kein Dienst: es steht nichts an (die Datei sagt es)', leereDatei === 'liste:', leereDatei);
}

// ---- 5b. Ein Weg ohne Adresse beim Ticketdienst --------------------------------------------
{
  const { kachel } = seite({});
  const mitAdresse = kachel(abend(), 0);
  check('Ein Abend mit Adresse: der Knopf oeffnet sie', mitAdresse.includes(`data-buchen="${weg('abend-x')}"`));
  for (const [ticketUrl, was] of [[undefined, 'ohne Adresse'], ['', 'mit leerer Adresse'], ['javascript:alert(1)', 'mit einer Adresse, die keine https-Adresse ist'],
    ['/events/abend-x', 'mit einer Adresse ohne Rechner']]) {
    const html = kachel(abend({ ticketUrl }), 0);
    check(`Ein Abend ${was}: kein Ticketknopf, kein "undefined", der Kalender bleibt`,
      !html.includes('data-buchen') && !html.includes('undefined') && !html.includes('javascript:') && html.includes('data-kalender="abend-x"'), html.match(/data-buchen="[^"]*"/)?.[0] || '');
  }
  const zweiterOhne = kachel(abend({ preise: [{ name: 'dinner & comedy', preis: 59, frei: 3 }], varianten: [spaet({ ticketUrl: undefined })] }), 0);
  check('Zwei Wege, der zweite ohne Adresse: nur der erste hat einen Knopf',
    (zweiterOhne.match(/data-buchen=/g) || []).length === 1 && !zweiterOhne.includes('data-buchen="undefined"'));
  const ausverkauftOhne = kachel(abend({ ticketUrl: undefined, preise: [{ name: 'sitzplatz', preis: 39, frei: 0 }] }), 0);
  check('Ausverkauft und ohne Adresse: "ausverkauft" und die Warteliste stehen da',
    ausverkauftOhne.includes('kachel-ausverkauft') && ausverkauftOhne.includes('data-warteliste="abend-x"') && !ausverkauftOhne.includes('data-buchen'));
  const start = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();
  const vorverkauf = kachel(abend({ verkaufsstart: start }), 0);
  check('Vorverkauf mit Adresse: der Link fuehrt zum Ticketdienst', vorverkauf.includes(`href="${weg('abend-x')}"`) && vorverkauf.includes('kachel-vorverkauf'));
  const vorverkaufOhne = kachel(abend({ verkaufsstart: start, ticketUrl: undefined }), 0);
  check('Vorverkauf ohne Adresse: kein Link ins Leere', !vorverkaufOhne.includes('kachel-vorverkauf') && !vorverkaufOhne.includes('undefined'));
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
