import { access, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { adresseVon, GESPERRT_PER_KOPFZEILE, NICHT_FUER_GOOGLE } from './seiten-fuer-google.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, 'dist');
const required = ['index.html', 'app.js', 'styles.css', 'truck-motion.js', 'data/events.json', 'wirtschaft-events.ics', 'sitemap.xml', 'datenschutz-sicherheit.html', 'impressum.html'];
// Der Tischplan ist eine interne Einteilungsansicht: Gäste sehen ihn nicht und
// wählen keinen Tisch. Weder Renderer noch Zuweisungsregeln noch Stammdaten
// gehören in ein öffentlich ausgeliefertes Bundle.
const forbidden = ['gastgeber.html', 'gastgeber.js', 'gastgeber.css', 'gastgeber-mobile-fix.css', 'inventory-store.js', 'table-assignment.mjs', 'floorplan-layout.mjs', 'floorplan.js', 'floorplan.css', 'kundenplan.html', 'kundenplan.js', 'screen.html', 'screen.js', 'screen.css', 'plan-history.mjs', 'entwuerfe.html', 'drafts.css', 'entwuerfe.css', 'ticketing-cinematic.css', 'truck-experience.css'];
// Verschachtelte Pfade fängt die Verzeichnisprüfung unten nicht ab.
const forbiddenPaths = ['data/floorplan.json'];
// Bewusst veröffentlicht: die beiden gebauten Einzeldateien unter eigenem,
// nicht verlinktem Pfad. Sie tragen keine Daten - Belegung und Namen entstehen
// erst im Browser dessen, der sie öffnet.
const expectedPaths = ['tischplan/index.html', 'tischplan/kunde.html', 'tischplan/screen.html'];

for (const file of required) await access(path.join(output, file));
const files = await readdir(output);
for (const file of files) {
  if (forbidden.includes(file) || file.startsWith('gastgeber') || file.startsWith('entwurf-')) {
    throw new Error(`Interne Datei im öffentlichen Build: ${file}`);
  }
}
for (const file of forbiddenPaths) {
  let present = true;
  try { await access(path.join(output, file)); } catch { present = false; }
  if (present) throw new Error(`Interne Datei im öffentlichen Build: ${file}`);
}

for (const file of expectedPaths) {
  await access(path.join(output, file));
  const html = await readFile(path.join(output, file), 'utf8');
  if (!/name="robots" content="noindex/.test(html)) throw new Error(`${file} muss noindex tragen`);
  // Keine Namen, keine Belegung, keine Reservierungen in der ausgelieferten Datei.
  for (const muster of [/"parties"\s*:\s*\[\s*\{/, /"seatNames"\s*:\s*\[\s*"[^"]/, /"blockedTables"\s*:\s*\[\s*"/]) {
    if (muster.test(html)) throw new Error(`${file} enthält gespeicherte Daten - es darf nur der leere Raum ausgeliefert werden`);
  }
}

// In der Testumgebung sperrt robots.txt ohnehin alles; in Produktion muss der
// Tischplan ausdrücklich ausgeschlossen sein.
const robots = await readFile(path.join(output, 'robots.txt'), 'utf8').catch(() => '');
const gesperrt = /^\s*Disallow:\s*\/\s*$/m.test(robots) || robots.includes('Disallow: /tischplan/');
if (robots && !gesperrt) throw new Error('robots.txt muss /tischplan/ ausschließen');

console.log(`Public-Build-Prüfung OK (inklusive ${expectedPaths.length} nicht verlinkter Tischplan-Seiten).`);

// ---- Was Google finden soll --------------------------------------------------
//
// Bis 23.12.2026 nannte die Sitemap vier von neun Seiten - Programm, Karte,
// Takeaway, Reservierung und Agentur fehlten -, und nur die Startseite sagte,
// welche ihrer Adressen die richtige ist. Gefunden im Trockenlauf des
// Umzugstags. Seitdem gilt: jede Seite fuer Gaeste steht in der Sitemap und
// nennt genau diese Adresse als ihre Hauptadresse; alle anderen Adressen
// derselben Seite haelt eine Kopfzeile heraus.
{
  const lies = name => readFile(path.join(output, name), 'utf8');
  const seiten = files.filter(name => name.endsWith('.html') && !NICHT_FUER_GOOGLE.includes(name));
  const soll = seiten.map(adresseVon).sort();
  const gelistet = [...(await lies('sitemap.xml')).matchAll(/<loc>([^<]*)<\/loc>/g)].map(m => m[1]).sort();
  if (gelistet.join() !== soll.join()) {
    throw new Error(`sitemap.xml nennt nicht genau die Seiten für Gäste. Fehlt: ${soll.filter(a => !gelistet.includes(a)).join(', ') || 'nichts'}. Zu viel: ${gelistet.filter((a, i) => !soll.includes(a) || gelistet.indexOf(a) !== i).join(', ') || 'nichts'}`);
  }
  const versteckt = html => /<meta name="robots" content="[^"]*noindex/.test(html);
  const gesperrt = [];
  for (const name of seiten) {
    const html = await lies(name);
    const haupt = [...html.matchAll(/<link rel="canonical" href="([^"]*)">/g)].map(m => m[1]);
    if (haupt.join() !== adresseVon(name)) throw new Error(`${name}: als Hauptadresse (canonical) steht "${haupt.join(', ')}", erwartet ${adresseVon(name)}`);
    if (versteckt(html)) gesperrt.push(name);
  }
  for (const name of NICHT_FUER_GOOGLE) {
    if (!versteckt(await lies(name))) throw new Error(`${name} gehört in kein Suchergebnis und muss noindex tragen`);
  }
  // Alle oder keine, und robots.txt passend dazu: der Testbau sperrt alles,
  // der echte Bau nichts. Eine Mischung waere unter der Domain unsichtbar.
  const allesZu = /^\s*Disallow:\s*\/\s*$/m.test(robots);
  if (gesperrt.length !== (allesZu ? seiten.length : 0)) {
    throw new Error(`robots.txt sperrt ${allesZu ? 'alles' : 'nicht alles'}, noindex tragen aber ${gesperrt.length} von ${seiten.length} Seiten: ${gesperrt.join(', ')}`);
  }
  const kopfzeilen = await lies('_headers');
  for (const muster of GESPERRT_PER_KOPFZEILE) {
    if (!kopfzeilen.includes(`\n${muster}\n  X-Robots-Tag: noindex\n`)) throw new Error(`_headers hält ${muster} nicht aus Google heraus`);
  }
  if ((kopfzeilen.match(/^\s+X-Robots-Tag:/gmi) || []).length !== GESPERRT_PER_KOPFZEILE.length) {
    throw new Error('_headers sperrt mehr Adressen für Google als vorgesehen - die Domain darf nicht dabei sein');
  }
  // Der Schalter steckt im Befehl, nicht im Kopf: wer spaeter eine kleine
  // Aenderung veroeffentlicht und ihn vergisst, naehme die Seite still aus
  // dem Suchergebnis.
  const { scripts } = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
  if (!scripts['deploy:seite'].startsWith('PUBLIC_ENV=production npm run ci && ')) {
    throw new Error('deploy:seite muss mit PUBLIC_ENV=production bauen, sonst ist die Seite unter der Domain für Google unsichtbar');
  }
  console.log(`Google OK: ${seiten.length} Seiten in der Sitemap, jede mit ihrer Hauptadresse; dieser Bau ${allesZu ? 'sperrt alles (Testbau)' : 'ist unter der Domain sichtbar'}.`);
}

// Die veroeffentlichten Tischplan-Seiten sind Einzeldateien mit eigener CSP.
// Sie wurde einmal uebersehen: die Quelldatei war richtig gesetzt, die
// ausgelieferte Seite stand auf connect-src 'none' und der Dienst war
// stillschweigend blockiert. Seitdem wird beides gegeneinander geprueft.
{
  const { readFile: lies } = await import('node:fs/promises');
  const haus = JSON.parse(await lies(new URL('../site/data/haus.json', import.meta.url), 'utf8'));
  const adresse = String(haus.api || '').trim().replace(/\/+$/, '');
  for (const datei of ['index.html', 'screen.html', 'kunde.html']) {
    const seite = await lies(new URL(`../dist/tischplan/${datei}`, import.meta.url), 'utf8');
    const csp = (seite.match(/connect-src ([^;"]*)/) || [])[1] || '';
    if (!adresse) {
      if (csp.trim() !== "'none'") {
        throw new Error(`dist/tischplan/${datei}: ohne Dienst muss connect-src 'none' sein, ist "${csp}"`);
      }
      continue;
    }
    const { origin, host, protocol } = new URL(adresse);
    const draht = `${protocol === 'https:' ? 'wss' : 'ws'}://${host}`;
    if (!csp.includes(origin) || !csp.includes(draht)) {
      throw new Error(`dist/tischplan/${datei}: connect-src "${csp}" enthaelt nicht ${origin} und ${draht}`);
    }
    if (!seite.includes('WIRTSCHAFT_HAUS')) {
      throw new Error(`dist/tischplan/${datei}: die Adresse des Dienstes ist nicht eingebettet`);
    }
  }
  console.log(`Tischplan-Einzeldateien OK: connect-src passt zu ${adresse || 'keinem Dienst'}.`);
}
