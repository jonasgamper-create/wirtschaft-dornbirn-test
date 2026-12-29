// Testseiten-Pruefung (29.10.2026): kann eine Probe vor dem Domainumzug
// jemals im echten Bestand landen?
//
// Der Testlauf vor dem Umzug (docs/vorgehen-webseite.md) stellt die fertige
// Seite unter einen Testnamen - neu.wirtschaft-dornbirn.at -, waehrend die
// alte Seite weiterlaeuft. Damit dort niemand aus Versehen einen echten Tisch
// belegt, gibt es ZWEI Schranken:
//
//   1. site/probe.js erkennt den Namen und spricht den Probe-Dienst an.
//   2. Der ECHTE Dienst nimmt eine Testadresse gar nicht erst an
//      (ALLOWED_ORIGINS), falls Schranke 1 ausfaellt.
//
// Diese Pruefung haelt beide fest - und prueft den Namensabgleich, indem sie
// ihn wirklich laufen laesst: an den echten Namen darf er nicht anschlagen.
//
// Seit 22.12.2026 laeuft hier auch der Umstell-Befehl des Umzugstags
// (scripts/umstellen.mjs) auf einer Kopie: danach muessen beide Schranken
// noch stehen, und keine Adresse, die heute erlaubt ist, darf fehlen.
//
// Und seit 27.12.2026: der Testseite ist nicht anzusehen, dass sie eine ist
// (Jonas: "das waere das original"). Kein Band, kein Wort davon, nirgends.
//
// Und was nur der Testdienst tut - das Programm aus der hinterlegten Liste der
// Seite dazunehmen -, darf ihn nicht anders antworten lassen als den echten.

import { spawnSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { mock } from 'node:test';
import vm from 'node:vm';
import { cloudflareSchalter, herkuenfte, liesRobots, sollAnnehmen } from './umzug-erwartung.mjs';

const probe = await readFile('site/probe.js', 'utf8');
const wrangler = await readFile('server/wrangler.jsonc', 'utf8');
const fehler = [];
const pruefe = (was, ok) => { if (!ok) fehler.push(was); };

// ---- Schranke 1: die Seite erkennt sich selbst -----------------------------

pruefe('site/probe.js prueft nicht mehr jeden Namensteil',
  /split\('\.'\)\.some\(teil => TESTWORT\.test\(teil\)\)/.test(probe));

// ---- Und zwar wirklich: die Datei laufen lassen --------------------------
//
// Ein Mustervergleich sagt nur, dass der Abgleich DASTEHT. Hier laeuft die
// Datei selbst, in einer Minimal-Umgebung, und wir sehen nach, was sie setzt.
// Ein `document` gibt es darin nicht: wer hier etwas auf die Seite schreiben
// will, faellt um.

function laufMit(hostname, suche = '', gemerkt = {}) {
  const fenster = {
    location: { hostname, search: suche, hash: '' },
    sessionStorage: { getItem: name => gemerkt[name] ?? null, setItem(name, wert) { gemerkt[name] = wert; } }
  };
  fenster.window = fenster;
  vm.runInContext(probe, vm.createContext(fenster));
  return fenster.WIRTSCHAFT_PROBE;
}

const FAELLE = [
  ['wirtschaft-dornbirn.at', '', false],
  ['www.wirtschaft-dornbirn.at', '', false],
  ['wirtschaft-dornbirn.pages.dev', '', false],
  ['067146d4.wirtschaft-dornbirn.pages.dev', '', false],
  ['wirtschaft-dornbirn-haus.pages.dev', '', false],
  ['jonasgamper-create.github.io', '', false],
  ['wirtschaft-dornbirn.at', '?probe=1', true],
  ['neu.wirtschaft-dornbirn.at', '', false],
  ['test.wirtschaft-dornbirn.at', '', true],
  ['staging.wirtschaft-dornbirn.at', '', true],
  ['probe-wirtschaft-dornbirn.pages.dev', '', true],
  ['f2afe30d.probe-wirtschaft-dornbirn.pages.dev', '', true],
  ['localhost', '', false]
];
for (const [host, suche, erwartet] of FAELLE) {
  let ergebnis;
  try { ergebnis = laufMit(host, suche); }
  catch (e) { pruefe(`probe.js laeuft nicht fuer ${host}: ${e.message}`, false); continue; }
  pruefe(`${host}${suche}: Probemodus ist ${ergebnis}, erwartet ${erwartet}`, ergebnis === erwartet);
}
const tab = {};
laufMit('wirtschaft-dornbirn.at', '?probe=1', tab);
pruefe('?probe=1 gilt beim Weiterklicken im selben Tab nicht mehr', laufMit('wirtschaft-dornbirn.at', '', tab) === true);

// ---- Der Testseite ist nichts anzusehen ------------------------------------
//
// Gesucht wird im fertigen Bau, ohne die Kommentare. Was mit grossem
// Anfangsbuchstaben am Wortanfang steht, liest jemand - Kennungen wie
// `istTestseite` oder 'testumgebung' nicht.
const TESTWORT = /\b(?:Test-?(?:seite|umgebung|betrieb|anfrage|dienst|steuerung|ansicht)|Test-Wirt|Probe-?(?:modus|betrieb|seite|dienst|umgebung))/g;
const ohneKommentar = text => text.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/(^|[\s;{}(),])\/\/[^\n]*/g, '$1');
const veroeffentlicht = (await readdir('dist', { recursive: true })).filter(datei => /\.(html|js|mjs|json|webmanifest)$/.test(datei));
pruefe('Der fertige Bau (dist/) ist leer', veroeffentlicht.length > 0);
for (const datei of veroeffentlicht) {
  const treffer = ohneKommentar(await readFile(path.join('dist', datei), 'utf8')).match(TESTWORT);
  pruefe(`dist/${datei} zeigt ein Testwort: ${[...new Set(treffer)].join(', ')}`, !treffer);
}

// ---- probe.js steht auf jeder Seite, und zwar als Erstes ---------------------
//
// Fehlte es, spraeche die Testseite dort den echten Dienst an - und niemand
// saehe es ihr an.
for (const datei of veroeffentlicht.filter(name => name.endsWith('.html'))) {
  const text = await readFile(path.join('dist', datei), 'utf8');
  const erstes = text.match(/<script\b[^>]*\bsrc="([^"?]+)/)?.[1];
  pruefe(`dist/${datei}: probe.js fehlt oder kommt nicht als Erstes`,
    (!erstes || erstes === 'probe.js') && (!text.includes('WIRTSCHAFT_HAUS') || text.includes('window.WIRTSCHAFT_PROBE = ')));
}

// ---- Ohne Testadresse wird kein produktiver Dienst verwendet --------------

const hausApi = (await readFile('site/haus-api.js', 'utf8')).replace(/^export /gm, '');
const anfrageApi = await readFile('site/anfrage-senden.js', 'utf8');
const echtUrl = 'https://echt.example';
const probeUrl = 'https://probe.example';
const apiFaelle = [
  { probemodus: true, daten: { api: echtUrl }, erwartet: '' },
  { probemodus: true, daten: { api: echtUrl, probe: probeUrl }, erwartet: probeUrl },
  { probemodus: false, daten: { api: echtUrl, probe: probeUrl }, erwartet: echtUrl }
];
for (const { probemodus, daten, erwartet } of apiFaelle) {
  const netz = async () => ({ json: async () => daten });
  for (const eingebettet of [false, true]) {
    const ktx = vm.createContext({
      window: { WIRTSCHAFT_PROBE: probemodus, WIRTSCHAFT_HAUS: eingebettet ? daten : undefined },
      fetch: netz
    });
    vm.runInContext(hausApi, ktx);
    pruefe('haus-api.js wählt den falschen Dienst', await ktx.apiAdresse() === erwartet);
  }
  const aufrufe = [];
  const window = { WIRTSCHAFT_PROBE: probemodus };
  vm.runInNewContext(anfrageApi, {
    window,
    fetch: async url => {
      aufrufe.push(url);
      return aufrufe.length === 1 ? netz() : { json: async () => ({ ok: true }) };
    }
  });
  const antwort = await window.wirtschaftAnfrage({});
  pruefe('Anfrage wird an den falschen Dienst gesendet',
    erwartet ? aufrufe[1] === `${erwartet}/api/anfrage` && antwort.ok : aufrufe.length === 1 && antwort.grund === 'aus');
}

for (const [datei, statusId, formId] of [
  ['agentur.js', 'agStatus', 'agenturForm'],
  ['feste-catering.js', 'inquiryStatus', 'eventInquiryForm']
]) {
  const quelltext = await readFile(`site/${datei}`, 'utf8');
  for (const [probemodus, ok] of [[true, true], [true, false], [false, true], [false, false]]) {
    let senden;
    let reset = 0;
    const status = {};
    const form = {
      addEventListener: (_, listener) => { senden = listener; },
      reset: () => { reset += 1; },
      querySelector: () => null
    };
    const fenster = { WIRTSCHAFT_PROBE: probemodus, location: { search: '', href: '' },
      addEventListener() {}, wirtschaftAnfrage: async () => ({ ok }) };
    const felder = { eventDate: { value: '2027-01-15' }, eventDateFlexible: null, khDialog: null };
    vm.runInNewContext(quelltext, {
      window: fenster, URLSearchParams,
      document: { querySelectorAll: () => [], getElementById: id => {
        if (id === formId) return form;
        if (id === statusId) return status;
        return Object.hasOwn(felder, id) ? felder[id] : { value: 'TEST', checked: true, validity: { valid: true } };
      } }
    });
    await senden({ preventDefault() {} });
    pruefe(`${datei}: falsches Verhalten beim Mail-Rückfall`,
      Boolean(fenster.location.href) === (!probemodus && !ok));
    pruefe(`${datei}: falscher Formularzustand nach der Anfrage`, reset === Number(ok));
    pruefe(`${datei}: die Testseite antwortet anders als das Original`, !probemodus ||
      status.textContent.includes(ok ? 'ist bei uns angekommen' : 'nicht geklappt'));
  }
}

// Und der Bestellweg des Takeaway: antwortet der Dienst nicht oder hat er keinen
// Plan, oeffnet das Original eine fertige Mail an das Haus. Die Testseite nicht.
const bestellweg = (await readFile('site/lieferservice.js', 'utf8')).replace(/^import .*$/m, '');
for (const [probemodus, ok] of [[true, true], [true, false], [false, true], [false, false]]) {
  const horcht = {};
  const info = { dataset: {} };
  const felder = { taJetztInfo: info, taNotweg: null, taZeiten: { querySelector: () => ({ dataset: { abholung: '12:00' } }) } };
  const fenster = { WIRTSCHAFT_PROBE: probemodus, location: { href: '' } };
  vm.runInNewContext(bestellweg, {
    window: fenster, apiAdresse: async () => probeUrl, bestelleTakeaway: async () => ({ ok }),
    document: {
      addEventListener: (was, tu) => { horcht[was] = tu; },
      querySelector: () => null,
      getElementById: id => (Object.hasOwn(felder, id) ? felder[id] : {
        value: { taMail: 'gast@example.org', taDatum: '2027-01-15' }[id] || 'TEST', checked: true, addEventListener: (_, tu) => { horcht[id] = tu; }
      })
    }
  });
  horcht['ta:summe']({ detail: { summe: 12.5, portionen: 1, positionen: [{ id: 'a1', name: 'Burger', preis: 12.5, menge: 1 }] } });
  horcht.taJetztBestellen();
  await new Promise(weiter => { setImmediate(weiter); });
  pruefe('lieferservice.js: falsches Verhalten beim Mail-Rückfall', fenster.location.href.startsWith('mailto:') === (!probemodus && !ok));
  pruefe(`lieferservice.js: die Bestellung endet ohne Auskunft (${info.textContent})`,
    info.textContent.includes(ok ? 'liegt in der Küche' : (probemodus ? 'nicht geklappt' : 'E-Mail-Programm')));
}

// ---- Schranke 2: der echte Dienst weist Testadressen ab ---------------------

/** Schranke 2 an einer wrangler.jsonc - der heutigen und der nach dem Umstellen. */
function pruefeSchranke2(text, wann = '') {
  const listen = herkuenfte(text);
  pruefe(`${wann}ALLOWED_ORIGINS steht nicht genau zweimal (gefunden: ${listen.length})`, listen.length === 2);
  if (listen.length !== 2) return null;
  const [echt, probeListe] = listen;
  const testnamen = /\/\/(test|probe|staging)[-.]/;
  for (const herkunft of echt) {
    pruefe(`${wann}Der ECHTE Dienst erlaubt eine Testadresse: ${herkunft}`, !testnamen.test(herkunft));
  }
  pruefe(`${wann}Der ECHTE Dienst erlaubt neu.wirtschaft-dornbirn.at nicht - das ist die echte neue Seite`,
    echt.includes('https://neu.wirtschaft-dornbirn.at'));
  pruefe(`${wann}Der Probe-Dienst erlaubt neu.wirtschaft-dornbirn.at - das gehoert zum echten Dienst`,
    !probeListe.includes('https://neu.wirtschaft-dornbirn.at'));
  pruefe(`${wann}Der Probe-Dienst erlaubt die kostenlose Testadresse nicht`,
    probeListe.includes('https://probe-wirtschaft-dornbirn.pages.dev'));
  return listen;
}
const heute = pruefeSchranke2(wrangler);

// ---- Der Umstell-Befehl des Umzugstags laesst beides stehen -------------------
//
// Genau der Aufruf aus docs/uebergabe-wirtschaft.md (Etappe 6, Teil C), auf
// einer Kopie der drei Dateien, die er anfasst. Bis 22.12.2026 ersetzte er
// beide Listen durch die neue Adresse allein: die Wirt-Ansicht unter der
// heutigen Adresse und die Testseite waeren vom Dienst abgeschnitten gewesen,
// und diese Pruefung danach rot.

const DATEIEN = ['site/data/haus.json', 'site/data/qr-ziele.json', 'server/wrangler.jsonc'];
const werkzeug = path.resolve('scripts/umstellen.mjs');
async function stelleUm(seite, { schreiben = true, laeufe = 1, wranglerVorher } = {}) {
  const ordner = await mkdtemp(path.join(tmpdir(), 'wirtschaft-umstellen-'));
  try {
    for (const datei of DATEIEN) {
      await mkdir(path.dirname(path.join(ordner, datei)), { recursive: true });
      await cp(datei, path.join(ordner, datei));
    }
    if (wranglerVorher) await writeFile(path.join(ordner, 'server/wrangler.jsonc'), wranglerVorher);
    let lauf;
    for (let n = 0; n < laeufe; n += 1) {
      lauf = spawnSync(process.execPath, [werkzeug, '--seite', seite, ...(schreiben ? ['--schreiben'] : [])], { cwd: ordner, encoding: 'utf8' });
    }
    const danach = {};
    for (const datei of DATEIEN) danach[datei] = await readFile(path.join(ordner, datei), 'utf8');
    return { status: lauf.status, ausgabe: `${lauf.stdout}${lauf.stderr}`, danach };
  } finally {
    await rm(ordner, { recursive: true, force: true });
  }
}
const vorher = {};
for (const datei of DATEIEN) vorher[datei] = await readFile(datei, 'utf8');
const gaesteSeiten = text => [...text.matchAll(/"GAESTE_SEITE": "([^"]*)"/g)].map(m => m[1]);

if (heute) {
  const ZIEL = 'https://wirtschaft-dornbirn.at';
  const umzug = await stelleUm(ZIEL);
  pruefe(`Umstellen auf ${ZIEL}: der Befehl bricht ab (${umzug.ausgabe.trim().slice(0, 120)})`, umzug.status === 0);
  const nachher = pruefeSchranke2(umzug.danach['server/wrangler.jsonc'], 'Nach dem Umstellen: ');
  if (nachher) {
    // Was heute erlaubt ist, bleibt erlaubt - allen voran die Adresse, unter
    // der das Haus die Wirt-Ansicht heute benutzt und auf die die gedruckten
    // QR-Codes zeigen. Verlangt wird sie hier nicht beim Namen: nach Etappe 7
    // ist sie mit Absicht herausgenommen, und diese Pruefung muss dann
    // weiter gruen sein (dritte Gegenpruefung).
    for (const [nr, wo] of [[0, 'Der ECHTE Dienst'], [1, 'Der Probe-Dienst']]) {
      const verloren = heute[nr].filter(herkunft => !nachher[nr].includes(herkunft));
      pruefe(`Nach dem Umstellen: ${wo} erlaubt nicht mehr, was er heute erlaubt: ${verloren.join(', ')}`, verloren.length === 0);
      pruefe(`Nach dem Umstellen: ${wo} erlaubt die neue Adresse nicht (mit und ohne www)`,
        nachher[nr].includes(ZIEL) && nachher[nr].includes('https://www.wirtschaft-dornbirn.at'));
    }
    // Und die Abnahme des Umzugstags erwartet dasselbe: check-umzug.mjs fragt
    // beide laufenden Dienste nach der neuen Adresse und verlangt, was diese
    // Regel sagt. Bis 22.12.2026 verlangte es vom Probe-Dienst das Gegenteil
    // dessen, was der Umstell-Befehl eintraegt.
    for (const adresse of [ZIEL, 'https://www.wirtschaft-dornbirn.at']) {
      pruefe(`Nach dem Umstellen: die Umzugspruefung erwartet fuer ${adresse} nicht, dass beide Dienste sie annehmen`,
        sollAnnehmen('Echtbetrieb', adresse, nachher[1]) && sollAnnehmen('Probe', adresse, nachher[1]));
    }
  }
  const seiten = gaesteSeiten(umzug.danach['server/wrangler.jsonc']);
  pruefe(`Nach dem Umstellen: die Links in den Mails zeigen nicht auf die neue Adresse, oder die der Testseite nicht mehr auf die Testseite (${seiten.join(', ')})`,
    seiten.length === 2 && seiten[0] === ZIEL && seiten[1] === 'https://probe-wirtschaft-dornbirn.pages.dev');
  const qr = JSON.parse(umzug.danach['site/data/qr-ziele.json']);
  pruefe(`Nach dem Umstellen: die QR-Ziele zeigen nicht auf die neue Adresse (${qr.events?.url}, ${qr.takeaway?.url})`,
    qr.events?.url === `${ZIEL}/events` && qr.takeaway?.url === `${ZIEL}/takeaway`);
  pruefe('Nach dem Umstellen: die Adressen der Dienste haben sich geaendert, obwohl nur die Seite umzieht',
    umzug.danach['site/data/haus.json'] === vorher['site/data/haus.json']);

  // Ohne --schreiben bleibt alles, wie es ist - vor dem Umzug ("Würde
  // ändern") genauso wie danach ("Alles steht schon so").
  const trocken = await stelleUm(ZIEL, { schreiben: false });
  pruefe('Umstellen ohne --schreiben: der Befehl hat trotzdem etwas geaendert',
    trocken.status === 0 && DATEIEN.every(datei => trocken.danach[datei] === vorher[datei]));
  // Ein zweiter Lauf aendert nichts mehr: der Befehl laesst sich gefahrlos wiederholen.
  const zweimal = await stelleUm(ZIEL, { laeufe: 2 });
  pruefe('Umstellen, zweimal hintereinander: der zweite Lauf aendert noch etwas',
    zweimal.status === 0 && /Alles steht schon so/.test(zweimal.ausgabe)
    && DATEIEN.every(datei => zweimal.danach[datei] === umzug.danach[datei]));

  // Eine Adresse, die noch nirgends steht: sie kommt dazu, nichts faellt weg.
  // Eingetragen wird sie so, wie der Browser sie als Herkunft schickt - klein
  // geschrieben, ohne Schraegstrich -, auch wenn sie anders getippt wurde:
  // der Dienst vergleicht buchstabengenau.
  const OHNE = 'https://beispiel.example.org';
  const MIT = 'https://www.beispiel.example.org';
  for (const [getippt, fremd, zwilling] of [[OHNE, OHNE, MIT], [MIT, MIT, OHNE],
    ['https://WWW.Beispiel.Example.org/', MIT, OHNE], ['HTTPS://Beispiel.Example.org/', OHNE, MIT]]) {
    const lauf = await stelleUm(getippt);
    const listen = herkuenfte(lauf.danach['server/wrangler.jsonc']);
    pruefe(`Umstellen auf ${getippt}: die neue Adresse und ihr Zwilling stehen nicht in beiden Listen`,
      lauf.status === 0 && listen.length === 2 && listen.every(liste => liste.includes(fremd) && liste.includes(zwilling)));
    pruefe(`Umstellen auf ${getippt}: eine Adresse von heute fehlt danach, oder es kam mehr dazu als die neue und ihr Zwilling`,
      listen.length === 2 && listen.every((liste, nr) => heute[nr].every(herkunft => liste.includes(herkunft))
        && liste.length === heute[nr].length + 2));
    const seiten = gaesteSeiten(lauf.danach['server/wrangler.jsonc']);
    const qr = JSON.parse(lauf.danach['site/data/qr-ziele.json']);
    pruefe(`Umstellen auf ${getippt}: Mail-Links oder QR-Ziele tragen die Adresse nicht so, wie der Browser sie schreibt (${seiten.join(', ')}, ${qr.events?.url})`,
      seiten.length === 2 && seiten[0] === fremd && seiten[1] === gaesteSeiten(vorher['server/wrangler.jsonc'])[1] && qr.events?.url === `${fremd}/events`);
  }
  for (const unsinn of ['http://beispiel.example.org', 'https://beispiel.example.org/pfad', 'https://beispiel.example.org:8443', 'beispiel.example.org']) {
    const lauf = await stelleUm(unsinn);
    pruefe(`Umstellen auf ${unsinn}: der Befehl nimmt das an oder aendert etwas`,
      lauf.status === 1 && DATEIEN.every(datei => lauf.danach[datei] === vorher[datei]));
  }

  // Nach Etappe 7 (docs/uebergabe-wirtschaft.md) sind die alten Adressen von
  // Hand aus der ERSTEN Liste genommen. Der Befehl darf sie bei einem
  // spaeteren Lauf nicht zurueckbringen, und beide Schranken stehen weiter.
  const ALT = ['https://wirtschaft-dornbirn.pages.dev', 'https://wirtschaft-dornbirn-haus.pages.dev', 'https://jonasgamper-create.github.io'];
  const nachEtappe7 = umzug.danach['server/wrangler.jsonc'].replace(/"ALLOWED_ORIGINS": "([^"]*)"/,
    (ganz, liste) => `"ALLOWED_ORIGINS": "${liste.split(',').filter(eintrag => !ALT.includes(eintrag.trim())).join(',')}"`);
  const spaeter = await stelleUm(ZIEL, { wranglerVorher: nachEtappe7 });
  const listenSpaeter = pruefeSchranke2(spaeter.danach['server/wrangler.jsonc'], 'Nach Etappe 7: ');
  pruefe('Nach Etappe 7: das Beispiel nimmt die alten Adressen nicht aus der ersten Liste (und nur aus ihr)',
    herkuenfte(nachEtappe7).length === 2 && ALT.every(alt => !herkuenfte(nachEtappe7)[0].includes(alt))
    && herkuenfte(nachEtappe7)[1].join() === herkuenfte(umzug.danach['server/wrangler.jsonc'])[1].join());
  pruefe('Nach Etappe 7: ein weiterer Lauf des Umstell-Befehls bricht ab oder aendert die Listen',
    spaeter.status === 0 && spaeter.danach['server/wrangler.jsonc'] === nachEtappe7);
  pruefe('Nach Etappe 7: die neue Adresse erreicht den echten Dienst nicht mehr',
    Boolean(listenSpaeter) && listenSpaeter[0].includes(ZIEL) && listenSpaeter[0].includes('https://www.wirtschaft-dornbirn.at'));
}

// ---- Was die Umzugspruefung von den beiden Diensten erwartet -------------------
//
// check-umzug.mjs fragt die laufenden Dienste; die Regel dazu steht in
// umzug-erwartung.mjs. Hier ist sie an den Adressen festgehalten, um die es
// geht - gemessen an der Liste, die heute im Repository steht.

if (heute) {
  for (const [adresse, echterDienst, probeDienst] of [
    ['https://probe-wirtschaft-dornbirn.pages.dev', false, true], // die Sandkiste
    ['https://test.wirtschaft-dornbirn.at', false, true],
    ['https://wirtschaft-dornbirn.pages.dev', true, true], // die echte Seite heute, ?probe=1 laeuft dort
    ['https://wirtschaft-dornbirn.at', true, true], // die echte Seite nach dem Umzug
    ['https://www.wirtschaft-dornbirn.at', true, true],
    ['https://neu.wirtschaft-dornbirn.at', true, false], // echt, steht bewusst nicht bei der Probe
    ['https://wirtschaft-dornbirn-haus.pages.dev', true, false] // das Projekt des Hauses, bevor die Domain dazukommt
  ]) {
    pruefe(`Umzugspruefung: der ECHTE Dienst soll ${adresse} ${echterDienst ? 'annehmen' : 'abweisen'} - die Regel sagt das Gegenteil`,
      sollAnnehmen('Echtbetrieb', adresse, heute[1]) === echterDienst);
    pruefe(`Umzugspruefung: der Probe-Dienst soll ${adresse} ${probeDienst ? 'annehmen' : 'abweisen'} - die Regel sagt das Gegenteil`,
      sollAnnehmen('Probe', adresse, heute[1]) === probeDienst);
  }
  // Keine Adresse, die ein Dienst heute erlaubt, darf nach der Regel als
  // "muss abweisen" gelten - sonst waere die Abnahme gegen diese Adresse rot.
  for (const [nr, art] of [[0, 'Echtbetrieb'], [1, 'Probe']]) {
    const widerspruch = heute[nr].filter(adresse => adresse.startsWith('https://') && !sollAnnehmen(art, adresse, heute[1]));
    pruefe(`Umzugspruefung: ${art} erlaubt Adressen, die er nach der Regel abweisen soll: ${widerspruch.join(', ')}`, widerspruch.length === 0);
  }
}

// ---- Woran die Umzugspruefung die Schalter bei Cloudflare erkennt --------------
//
// Die Schalter gibt es erst unter der eigenen Domain. Ausprobieren laesst sich
// das vorher nirgends, darum stehen die Merkmale hier als Beispiele (gelesen in
// der Cloudflare-Doku am 29.12.2026): jeder Fehler muss genau SEINEN Schalter
// nennen, und die richtige Seite darf keinen.
{
  const TESTBAU = '\nUser-agent: *\nDisallow: /\n';
  const ECHTER_BAU = 'User-agent: *\nAllow: /\nDisallow: /tischplan/\nSitemap: https://wirtschaft-dornbirn.at/sitemap.xml\n';
  const BLOCK = '# BEGIN Cloudflare Managed content\n\nUser-Agent: *\nContent-signal: search=yes, ai-train=no, use=reference\nAllow: /\n\n'
    + 'User-agent: Google-Extended\nDisallow: /\n\nUser-agent: GPTBot\nDisallow: /\n\n# END Cloudflare Managed Content\n\n';
  for (const [was, text, zu, fremd] of [
    ['der Testbau', TESTBAU, true, false],
    ['der echte Bau', ECHTER_BAU, false, false],
    ['der echte Bau mit dem Block von Cloudflare', BLOCK + ECHTER_BAU, false, true],
    ['der Testbau mit dem Block von Cloudflare', BLOCK + TESTBAU, true, true],
    ['eine Sperre nur fuer Google', `User-agent: Googlebot\nDisallow: /\n\n${ECHTER_BAU}`, true, true],
    ['eine Sperre fuer mehrere Namen auf einmal', 'User-agent: *\nUser-agent: GPTBot\nDisallow: /\n', true, true],
    ['eine leere Datei', '', false, false]
  ]) {
    const gelesen = liesRobots(text);
    pruefe(`Umzugspruefung: robots.txt, ${was}: gelesen als ${JSON.stringify(gelesen)}, richtig waere ${JSON.stringify({ zu, fremd })}`,
      gelesen.zu === zu && gelesen.fremd === fremd);
  }

  const rechtsseite = '<a href="mailto:willkommen@wirtschaft-dornbirn.at">willkommen@wirtschaft-dornbirn.at</a>';
  const richtig = { seiten: ['<h1>„wirtschaft“</h1>', rechtsseite, rechtsseite], robots: ECHTER_BAU, stil: 'public, max-age=0, must-revalidate' };
  const rote = lage => cloudflareSchalter({ ...richtig, ...lage }).filter(schalter => !schalter.ok).map(schalter => schalter.hilfe).join(' | ');
  pruefe(`Umzugspruefung: bei richtigen Schaltern ist einer rot: ${rote({})}`, rote({}) === '');
  for (const [lage, schalter] of [
    [{ seiten: ['<a href="/cdn-cgi/l/email-protection#1a">[email&#160;protected]</a>', rechtsseite, rechtsseite] }, 'Email Address Obfuscation'],
    [{ seiten: [richtig.seiten[0], '<h1>Impressum</h1>', rechtsseite] }, 'Email Address Obfuscation'],
    [{ seiten: [richtig.seiten[0], rechtsseite, '<h1>Datenschutz</h1>'] }, 'Email Address Obfuscation'],
    [{ seiten: ['<script defer src="https://static.cloudflareinsights.com/beacon.min.js"></script>', rechtsseite, rechtsseite] }, 'Web Analytics'],
    [{ seiten: ['<script src="/cdn-cgi/challenge-platform/scripts/jsd/main.js"></script>', rechtsseite, rechtsseite] }, 'Bot Fight Mode'],
    [{ seiten: ['', '', ''], robots: '', stil: '', gebremst: true }, 'Bot Fight Mode'],
    [{ robots: BLOCK + ECHTER_BAU }, 'Bot Preference Sync'],
    [{ stil: 'public, max-age=14400, must-revalidate' }, 'Browser Cache TTL']
  ]) {
    pruefe(`Umzugspruefung: statt genau „${schalter}“ nennt sie: ${rote(lage) || 'nichts'}`, rote(lage).includes(schalter) && !rote(lage).includes(' | '));
  }
}

// ---- Was das Haus aus dem Programm nimmt, bleibt auch im Testdienst weg --------
//
// Bis 24.12.2026 kam so ein Abend dort ueber die hinterlegte Liste sofort
// zurueck: am Testdienst sah "Entfernt." aus wie ein Fehler. Die Uhr steht auf
// dem Tag des letzten Abends, damit das Beispiel zu jeder Zeit einen hat.
{
  const { termine } = JSON.parse(await readFile('site/data/termine.json', 'utf8'));
  const letzter = termine.reduce((spaetester, termin) => (termin.date > spaetester.date ? termin : spaetester));
  mock.timers.enable({ apis: ['Date'], now: Date.parse(`${letzter.date}T09:00:00Z`) });
  const { baueHaus } = await import('./dienst-im-speicher.mjs');
  globalThis.fetch = async ziel => new Response(String(ziel).endsWith(`/events/${letzter.id}`)
    ? `window.event = ${JSON.stringify({ id: 1, name: letzter.title, startAt: `${letzter.date}T20:00:00+01:00`, canTicketsBePurchased: true })};` : '{}');
  const { haus, db, fertig } = baueHaus({ TERMINE_PROBE_ABGLEICH: 'ja' });
  await fertig();
  db.prepare("INSERT INTO einstellungen (schluessel, wert) VALUES ('eigeneKennungen', ?)").run(JSON.stringify([letzter.id]));
  const wieViele = async () => { const { kennungen } = await haus.termine(); await fertig(); return kennungen; };
  const vorher = await wieViele();
  const entfernt = await haus.kennungEntfernen(letzter.id);
  const danach = await wieViele();
  pruefe(`Testdienst: ein hergegebener Abend kommt ueber die hinterlegte Liste zurueck (${vorher} -> ${danach})`, entfernt.ok === true && danach === vorher - 1);
  const wieder = await haus.kennungAufnehmen({ link: `https://www.ticketist.io/events/${letzter.id}` });
  pruefe('Testdienst: ein hergegebener Abend laesst sich nicht wieder aufnehmen', wieder.ok === true && !wieder.schon && await wieViele() === vorher);
  mock.timers.reset();
}

if (fehler.length) {
  console.error('Testseiten-Prüfung FEHLGESCHLAGEN:');
  for (const f of fehler) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log(`Testseiten-Prüfung OK: ${FAELLE.length} Adressen wirklich durch probe.js geschickt, `
  + `kein Testwort in ${veroeffentlicht.length} veröffentlichten Dateien, Dienstwahl ohne Produktionsrückfall, beide Anfrageformulare, `
  + 'der Umstell-Befehl des Umzugstags und hergegebene Abende im Testdienst geprüft.');
