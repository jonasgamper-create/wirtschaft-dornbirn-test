// Umzugspruefung (01.10.): landet jede Adresse der alten Seite auf der neuen
// Seite an einer sinnvollen Stelle - und spricht der Dienst mit ihr?
//
//   npm run check:umzug                                   # gegen die Testadresse
//   SEITE=https://neu.wirtschaft-dornbirn.at npm run check:umzug   # Generalprobe
//   SEITE=https://wirtschaft-dornbirn.at npm run check:umzug       # nach dem Umschalten
//
// Geprueft werden: alle alten Adressen (site/data/alte-adressen.json, aus der
// Sitemap der WordPress-Seite), ob die alten Eventadressen bei ihrem Abend
// landen, die Hauptseiten, die QR-Ziele (auf die gepruefte Seite
// umgerechnet) und ob der Dienst diese Herkunft annimmt.
import { readFile } from 'node:fs/promises';
import { herkuenfte, istTestname, sollAnnehmen } from './umzug-erwartung.mjs';

const SEITE = (process.env.SEITE || 'https://wirtschaft-dornbirn.pages.dev').replace(/\/+$/, '');
const haus = JSON.parse(await readFile(new URL('../site/data/haus.json', import.meta.url), 'utf8'));
const alte = JSON.parse(await readFile(new URL('../site/data/alte-adressen.json', import.meta.url), 'utf8'));
const qr = JSON.parse(await readFile(new URL('../site/data/qr-ziele.json', import.meta.url), 'utf8'));

let fehler = 0;
const zeile = (ok, text) => { if (!ok) fehler += 1; console.log(`${ok ? '  ✓' : '  ✗'} ${text}`); };

async function landet(pfad) {
  try {
    const antwort = await fetch(SEITE + pfad, { redirect: 'follow', headers: { 'user-agent': 'Wirtschaft-Umzugspruefung' } });
    const ziel = antwort.url;
    const fremd = !ziel.startsWith(SEITE);
    const text = fremd ? '' : await antwort.text();
    const leer = /Seite nicht gefunden/i.test(text.slice(0, 4000));
    return { ok: antwort.status < 400 && !leer, status: antwort.status, ziel: ziel.replace(SEITE, '') || '/', fremd };
  } catch (e) {
    return { ok: false, status: 'Netz', ziel: String(e.message) };
  }
}

console.log(`Umzugspruefung gegen ${SEITE}\n`);
console.log('Hauptseiten');
for (const p of ['/', '/events', '/tischreservierung', '/takeaway', '/feste-catering', '/agentur', '/mittagskarte', '/impressum', '/datenschutz-sicherheit', '/tischplan/wirt.html']) {
  const r = await landet(p);
  zeile(r.ok, `${p} → ${r.status}`);
}

console.log(`\nAlte Adressen (${alte.pfade.length})`);
const abendZiele = [];
for (const p of alte.pfade) {
  const r = await landet(p);
  zeile(r.ok, `${p} → ${r.ziel} (${r.status})${r.fremd ? ' extern' : ''}`);
  if (/^\/event\/[^/]+\/?$/.test(p)) abendZiele.push(p);
}

// Eine Testadresse erkennt sich am Namen (siehe site/probe.js). Daran haengt
// weiter unten, welcher Dienst diese Seite annehmen muss - und hier, in
// welchem Programm die alten Abende gesucht werden.
const istTestadresse = istTestname(new URL(SEITE).hostname);

// ---- Alte Eventadressen: landen sie bei ihrem Abend? ------------------------
//
// Wer einen alten Link auf einen einzelnen Abend hat (Suchmaschine, Mail,
// Plakat), soll bei der Kachel dieses Abends landen und nicht am Anfang des
// ganzen Programms. Dafuer traegt die Weiterleitung den Abend in der Adresse
// (/events#abend=<kennung>, site/_redirects), und events.js bringt die
// Kachel ins Bild. Abende, die vorbei sind, stehen nicht mehr im Programm:
// das ist kein Fehler, die Seite zeigt dann das Programm von oben. Darum
// zaehlt die zweite Zeile nur und laesst die Pruefung nicht scheitern.
//
// Gelesen wird die Weiterleitung selbst, ohne ihr zu folgen: was hinter dem
// Doppelkreuz steht, geht beim Folgen verloren (fetch gibt es nicht zurueck).
//
// Verlangt wird je Adresse GENAU ihr Abend, nicht irgendeiner: bis 22.12.2026
// genuegte "traegt einen Abend" - eine Weiterleitung auf den falschen Abend
// waere durchgegangen (Gegenpruefung). In der Regel heisst der Abend beim
// Ticketdienst wie die alte Adresse; die zwei Ausnahmen stehen hier und in
// site/_redirects (Abgleich mit der alten Seite, 22.12.2026).
const ANDERE_KENNUNG = { 'genussroute-2026': 'genussroute', 'stefanvoegel-2027': 'stefan-voegel' };
console.log(`\nAlte Eventadressen (${abendZiele.length}) → Kachel des Abends`);
const mitAbend = [];
for (const pfad of abendZiele) {
  const name = pfad.split('/')[2];
  const abend = ANDERE_KENNUNG[name] || name;
  let status = 0;
  let ziel = '';
  try {
    const antwort = await fetch(SEITE + pfad, { redirect: 'manual', headers: { 'user-agent': 'Wirtschaft-Umzugspruefung' } });
    status = antwort.status;
    ziel = antwort.headers.get('location') || '';
  } catch { /* zaehlt unten als "falsch" */ }
  // Die Zieladresse darf ganz oder ab dem Schraegstrich dastehen - gelesen
  // wird sie wie im Browser, gegen die Adresse, von der sie kommt.
  let richtig = false;
  try {
    const voll = new URL(ziel, SEITE + pfad);
    richtig = status === 301 && voll.origin === new URL(SEITE).origin && voll.pathname === '/events'
      && voll.search === '' && voll.hash === `#abend=${abend}`;
  } catch { /* keine lesbare Zieladresse */ }
  mitAbend.push({ pfad, ziel, status, abend, richtig });
}
const falsch = mitAbend.filter(a => !a.richtig);
zeile(!falsch.length, falsch.length
  ? `nicht bei ihrem Abend: ${falsch.map(a => `${a.pfad} → ${a.ziel || 'keine Weiterleitung'} (${a.status || 'Netz'}, erwartet 301 auf /events#abend=${a.abend})`).join(', ')}`
  : `alle ${mitAbend.length} leiten dauerhaft (301) auf /events#abend=<ihr Abend> – jede auf genau ihren`);
try {
  const dienst = String((istTestadresse ? haus.probe : haus.api) || '').replace(/\/+$/, '');
  const antwort = await fetch(`${dienst}/api/termine`);
  const programm = await antwort.json();
  // Nur ein Programm ist ein Programm: eine Fehlermeldung ohne Liste liess
  // bis 22.12.2026 alle 34 Adressen als "nicht mehr im Programm" dastehen.
  if (!antwort.ok || programm?.ok !== true || !Array.isArray(programm.termine)) {
    throw new Error(`Antwort ${antwort.status} ohne Programm`);
  }
  // Kennung → Tag des Abends; ein zweiter Ticketweg gehoert zum selben Abend.
  const tagVon = new Map(programm.termine.flatMap(t => [[t.id, t.date], ...(t.varianten || []).map(v => [v.id, t.date])]));
  const heute = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Vienna' });
  // Gezaehlt wird nur, was richtig weiterleitet: eine Adresse, die woanders
  // landet, springt zu keiner Kachel - sie steht oben als Fehler.
  const richtige = mitAbend.filter(a => a.richtig);
  // Nur ein KOMMENDER Abend hat eine Kachel, zu der die Seite springt
  // (events.js). Ein Abend der letzten Woche steht unten unter "schon
  // gelaufen"; dorthin springt sie nicht, sie zeigt das Programm von oben.
  const kommend = richtige.filter(a => tagVon.has(a.abend) && tagVon.get(a.abend) >= heute);
  const geradeVorbei = richtige.filter(a => tagVon.has(a.abend) && tagVon.get(a.abend) < heute);
  const nichtMehr = richtige.filter(a => !tagVon.has(a.abend));
  if (falsch.length) console.log(`  · Die folgenden Zahlen gelten für die ${richtige.length} richtig weitergeleiteten Adressen.`);
  console.log(`  · ${kommend.length} davon sind kommende Abende: die Seite springt zu ihrer Kachel`);
  if (geradeVorbei.length) console.log(`  · ${geradeVorbei.length} sind gerade vorbei (stehen unter „schon gelaufen“, die Seite zeigt das Programm von oben): ${geradeVorbei.map(a => a.abend).join(', ')}`);
  if (nichtMehr.length) console.log(`  · ${nichtMehr.length} stehen nicht mehr im Programm (länger vorbei oder umbenannt, die Seite zeigt das Programm von oben): ${nichtMehr.map(a => a.abend).join(', ')}`);
} catch (e) {
  console.log(`  · Programm des Dienstes nicht lesbar (${e.message}) – Treffer nicht gezaehlt`);
}

console.log('\nQR-Ziele (auf diese Seite umgerechnet)');
for (const [name, ziel] of Object.entries(qr).filter(([k]) => !k.startsWith('_'))) {
  const pfad = new URL(ziel.url).pathname.replace(/^\/wirtschaft-dornbirn-test/, '');
  const r = await landet(pfad);
  zeile(r.ok, `${name}: ${pfad} → ${r.ziel} (${r.status})`);
}

// Eine Testadresse muss vom ECHTEN Dienst abgewiesen werden - das ist die
// zweite Schranke gegen eine Probe, die im echten Bestand landet - und vom
// Probe-Dienst angenommen. Eine echte Adresse muss der echte Dienst annehmen.
// Den Probe-Dienst misst die Pruefung bei ihr an seiner eigenen Liste in
// server/wrangler.jsonc: die echten Adressen stehen dort absichtlich, damit
// ?probe=1 auf der echten Seite laeuft. Die Regel steht in
// umzug-erwartung.mjs; check-testseite.mjs haelt sie mit Beispielen fest.

const probeListe = herkuenfte(await readFile(new URL('../server/wrangler.jsonc', import.meta.url), 'utf8'))[1] || [];
const probeAufEchterSeite = art => art === 'Probe' && !istTestadresse;

console.log('\nDienst');
for (const [art, adresse] of [['Echtbetrieb', haus.api], ['Probe', haus.probe]]) {
  if (!adresse) continue;
  try {
    const antwort = await fetch(`${adresse.replace(/\/+$/, '')}/api/gesundheit`, { headers: { origin: SEITE } });
    const erlaubt = antwort.headers.get('access-control-allow-origin');
    const nimmtAn = erlaubt === SEITE;
    if (sollAnnehmen(art, SEITE, probeListe)) {
      zeile(antwort.ok && nimmtAn,
        `${art}: erreichbar ${antwort.status}, nimmt ${SEITE} ${nimmtAn
          ? `an${probeAufEchterSeite(art) ? ' (so laeuft ?probe=1 auf dieser Seite)' : ''}`
          : 'NICHT an – ALLOWED_ORIGINS ergaenzen und neu ausrollen'}`);
    } else {
      zeile(!nimmtAn,
        `${art}: weist ${SEITE} ${nimmtAn
          ? `NICHT ab – ${probeAufEchterSeite(art) ? 'in seiner Liste in server/wrangler.jsonc steht die Adresse nicht: neu ausrollen' : 'das waere die falsche Richtung'}`
          : `ab (${probeAufEchterSeite(art) ? 'steht nicht in seiner Liste, ?probe=1 laeuft hier nicht' : 'richtig so'})`}`);
    }
  } catch (e) {
    zeile(false, `${art}: nicht erreichbar (${e.message})`);
  }
}

// ---- Sichtbarkeit bei Google ------------------------------------------------
//
// Die stillste Falle des ganzen Umzugs: Solange die Seite nicht unter der
// echten Domain liegt, traegt JEDE Seite "noindex" und robots.txt sperrt
// alles. Das ist richtig - ein zweiter Abzug der Seite soll nicht neben dem
// Original im Suchergebnis stehen.
//
// Umgelegt wird das erst im Build, und zwar nur mit PUBLIC_ENV=production
// (scripts/build-public.mjs). Vergisst das jemand am Umzugstag, geht die
// Seite live und ist fuer Google unsichtbar. Niemand merkt es, bis die
// Gaeste ausbleiben.
//
// Darum prueft das hier in BEIDE Richtungen: auf einer Testadresse muss die
// Sperre stehen, auf der echten Domain muss sie weg sein.

const echteDomain = /^https:\/\/(www\.)?wirtschaft-dornbirn\.at$/.test(SEITE);
console.log('\nSichtbarkeit bei Google');
try {
  const seite = await (await fetch(SEITE + '/')).text();
  const robots = await (await fetch(SEITE + '/robots.txt')).text();
  const gesperrt = /<meta\s+name="robots"\s+content="[^"]*noindex/i.test(seite);
  const robotsZu = /^\s*Disallow:\s*\/\s*$/m.test(robots);
  if (echteDomain) {
    zeile(!gesperrt, 'Startseite ist fuer Google freigegeben (kein noindex)');
    zeile(!robotsZu, 'robots.txt sperrt nicht die ganze Seite');
    if (gesperrt || robotsZu) {
      console.log('     → Der Build lief ohne PUBLIC_ENV=production.');
      console.log('       Richtig: PUBLIC_ENV=production npm run deploy:seite');
    }
  } else {
    zeile(gesperrt, 'Testadresse traegt noindex (darf nicht im Suchergebnis stehen)');
    zeile(robotsZu, 'Testadresse sperrt per robots.txt');
  }
} catch (e) {
  zeile(false, `Sichtbarkeit nicht pruefbar (${e.message})`);
}

if (fehler) { console.error(`\nUmzugspruefung: ${fehler} Punkt(e) offen.`); process.exit(1); }
console.log(`\nUmzugspruefung OK: alle Seiten, alle ${alte.pfade.length} alten Adressen, QR-Ziele und Dienst passen fuer ${SEITE}.`);
