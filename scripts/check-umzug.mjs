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
// umgerechnet), ob der Dienst diese Herkunft annimmt, ob http:// und www.
// auf die neue Seite fuehren und ob Cloudflare nichts in die Seiten schreibt.
import { readFile } from 'node:fs/promises';
import { DOMAIN } from './seiten-fuer-google.mjs';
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

// ---- http und www -----------------------------------------------------------
//
// Die alte Seite schickt http:// auf https:// und www. auf die Hauptadresse
// (nachgesehen am 27.12.2026). Unter pages.dev macht Cloudflare das erste von
// selbst, unter einer eigenen Domain braucht es dafuer einen Schalter. Fehlt
// er, sieht die Seite unter http:// richtig aus, aber Programm, Reservierung
// und Bestellung scheitern: der Dienst nimmt nur https-Adressen an
// (ALLOWED_ORIGINS).
//
// www. darf auf die Hauptadresse umleiten oder selbst die neue Seite zeigen,
// der Dienst nimmt beides an. Es darf nur nicht beim alten Server
// liegenbleiben: der leitet zwar noch um, sein Zertifikat endet aber am
// 3. Maerz 2027. Woher die Antwort kommt, zeigt die Kopfzeile cf-ray.
if (SEITE.startsWith('https://')) {
  console.log('\nhttp und www');
  const hole = von => fetch(`${von}/events`, { redirect: 'manual', headers: { 'user-agent': 'Wirtschaft-Umzugspruefung' } });
  const http = SEITE.replace('https://', 'http://');
  try {
    const antwort = await hole(http);
    const ziel = antwort.headers.get('location') || `keine Umleitung (${antwort.status})`;
    zeile(ziel === `${SEITE}/events`, `${http}/events → ${ziel}`);
    if (ziel !== `${SEITE}/events`) console.log('     → In Cloudflare bei der Domain: SSL/TLS → Edge Certificates → „Always Use HTTPS“ einschalten');
  } catch (e) { zeile(false, `${http} nicht erreichbar (${e.message})`); }
  if (`${SEITE}/` === DOMAIN) {
    const www = SEITE.replace('https://', 'https://www.');
    try {
      const antwort = await hole(www);
      const ziel = antwort.headers.get('location') || '';
      const selbst = antwort.status === 200 && (await antwort.text()).includes(`<link rel="canonical" href="${SEITE}/events">`);
      const ok = antwort.headers.has('cf-ray') && (ziel === `${SEITE}/events` || selbst);
      zeile(ok, `${www}/events → ${ziel || (selbst ? 'zeigt die neue Seite' : `etwas anderes (${antwort.status})`)}${antwort.headers.has('cf-ray') ? '' : ', kommt aber noch vom alten Server'}`);
      if (!ok) console.log('     → In Cloudflare: Workers & Pages → Projekt der Seite → Custom domains → www.wirtschaft-dornbirn.at hinzufügen');
    } catch (e) { zeile(false, `${www} nicht erreichbar (${e.message})`); }
  }
}

// ---- Was Cloudflare in die Seiten schreibt ----------------------------------
//
// Unter einer eigenen Domain schaltet Cloudflare zwei Dinge von selbst ein.
// Der Schutz fuer Mailadressen ersetzt sichtbare Adressen durch einen
// Platzhalter, den erst ein Skript wieder lesbar macht - Impressum und
// Datenschutz erlauben aber kein Skript, und die Adresse dort ist Pflicht.
// Der Besucherzaehler schreibt ein Skript in jede Seite, obwohl die
// Datenschutzseite sagt: keine Analyse. Unter pages.dev gibt es beides nicht.
console.log('\nWas Cloudflare in die Seiten schreibt');
try {
  const lies = async pfad => (await fetch(SEITE + pfad, { headers: { 'user-agent': 'Wirtschaft-Umzugspruefung' } })).text();
  const [start, ...rechtliches] = await Promise.all(['/', '/impressum', '/datenschutz-sicherheit'].map(lies));
  const lesbar = rechtliches.every(text => text.includes('>willkommen@wirtschaft-dornbirn.at<')) && !/email-protection/.test([start, ...rechtliches].join(''));
  zeile(lesbar, `Mailadressen stehen ${lesbar ? '' : 'NICHT '}im Klartext da (Startseite, Impressum, Datenschutz)`);
  if (!lesbar) console.log('     → In Cloudflare bei der Domain: Security → Settings → „Email Address Obfuscation“ ausschalten');
  const zaehler = /cloudflareinsights/.test([start, ...rechtliches].join(''));
  zeile(!zaehler, zaehler ? 'Cloudflare zaehlt Besucher mit' : 'kein Besucherzaehler von Cloudflare');
  if (zaehler) console.log('     → In Cloudflare: Web Analytics → wirtschaft-dornbirn.at → ausschalten');
} catch (e) { zeile(false, `nicht pruefbar (${e.message})`); }

// ---- Sichtbarkeit bei Google ------------------------------------------------
//
// Die stillste Falle des ganzen Umzugs: ob Google die Seite sehen darf, sieht
// man ihr nicht an. Niemand merkt es, bis die Gaeste ausbleiben. Dieselbe
// Seite gibt es unter mehreren Adressen, und bei Google soll genau eine
// stehen - die Domain. Darum prueft das hier in BEIDE Richtungen:
//
//   - Unter der Domain darf nichts "noindex" sagen. In den Seiten faellt es
//     weg, wenn die echte Seite veroeffentlicht wird (npm run deploy:seite).
//     Wer nur `npm run ci` baut und dist/ von Hand hochlaedt, laesst es stehen.
//   - Unter pages.dev und neu. haelt eine Kopfzeile die Seite heraus
//     (X-Robots-Tag, site/_headers), auch nach dem Umzug.
//   - Die Sitemap nennt jede Seite unter der Adresse, die ohne Umweg
//     antwortet, und die Seite nennt dieselbe als ihre Hauptadresse. Google
//     kennt von der alten Seite nur /sitemap_index.xml - die fuehrt hierher.

const echteDomain = /^https:\/\/(www\.)?wirtschaft-dornbirn\.at$/.test(SEITE);
const perKopfzeile = /\.pages\.dev$|^neu\./.test(new URL(SEITE).hostname);
console.log('\nSichtbarkeit bei Google');
try {
  const start = await fetch(SEITE + '/');
  const inDerSeite = /<meta\s+name="robots"\s+content="[^"]*noindex/i.test(await start.text());
  const imKopf = /noindex/i.test(start.headers.get('x-robots-tag') || '');
  const robotsZu = /^\s*Disallow:\s*\/\s*$/m.test(await (await fetch(SEITE + '/robots.txt')).text());
  if (echteDomain) {
    zeile(!inDerSeite && !imKopf, 'Startseite ist fuer Google freigegeben (kein noindex, weder in der Seite noch in der Kopfzeile)');
    zeile(!robotsZu, 'robots.txt sperrt nicht die ganze Seite');
    if (inDerSeite || robotsZu) console.log('     → Das ist der Testbau. Die echte Seite veroeffentlicht: npm run deploy:seite');
    if (imKopf) console.log('     → site/_headers sperrt die Domain selbst. Dort duerfen nur pages.dev und neu. stehen.');
  } else {
    zeile(perKopfzeile ? imKopf : inDerSeite, `diese Adresse bleibt aus Google draussen (${[inDerSeite && 'noindex in der Seite', imKopf && 'Kopfzeile X-Robots-Tag'].filter(Boolean).join(' und ') || 'nichts haelt sie heraus'})`);
    if (perKopfzeile && !imKopf) console.log('     → Hier liegt ein Stand von vor dem 23.12.2026: Seite neu veroeffentlichen, dann traegt sie die Kopfzeile.');
    // Der Testbau sperrt zusaetzlich alles in robots.txt. Der echte Bau darf
    // das hier NICHT: eine Seite, die Google nicht abrufen darf, kann ihm
    // auch nicht sagen, dass sie draussen bleiben soll.
    zeile(robotsZu === inDerSeite, `robots.txt passt dazu (${robotsZu ? 'Testbau, sperrt alles' : 'echter Bau, Google darf nachsehen'})`);
  }

  const gelistet = [...(await (await fetch(SEITE + '/sitemap.xml')).text()).matchAll(/<loc>([^<]*)<\/loc>/g)].map(m => m[1]);
  const daneben = [];
  for (const adresse of gelistet) {
    const antwort = await fetch(SEITE + new URL(adresse).pathname, { redirect: 'manual' });
    const haupt = ((await antwort.text()).match(/<link rel="canonical" href="([^"]*)">/) || [])[1];
    if (antwort.status !== 200 || haupt !== adresse || !adresse.startsWith(DOMAIN)) daneben.push(`${adresse} (${antwort.status}, Hauptadresse ${haupt || 'fehlt'})`);
  }
  zeile(gelistet.length > 0 && !daneben.length, daneben.length
    ? `Sitemap: ${daneben.join(', ')}`
    : `Sitemap nennt ${gelistet.length} Seiten, jede antwortet ohne Umweg und nennt sich selbst als Hauptadresse`);
  const alt = await landet('/sitemap_index.xml');
  zeile(alt.ok && alt.ziel === '/sitemap.xml', `alte Sitemap-Adresse /sitemap_index.xml → ${alt.ziel} (${alt.status})`);
} catch (e) {
  zeile(false, `Sichtbarkeit nicht pruefbar (${e.message})`);
}

if (fehler) { console.error(`\nUmzugspruefung: ${fehler} Punkt(e) offen.`); process.exit(1); }
console.log(`\nUmzugspruefung OK: alle Seiten, alle ${alte.pfade.length} alten Adressen, QR-Ziele und Dienst passen fuer ${SEITE}.`);
