// Der taegliche Abgleich hat keinen Meta-Zugang. Er sieht genau, was die
// Gaesteseite bekommt. Ein altes Archiv ist kein erfolgreicher Abruf.
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const haus = JSON.parse(await readFile(new URL('../site/data/haus.json', import.meta.url), 'utf8'));
const dienst = process.env.DIENST || haus.probe;
const seite = process.env.SEITE || 'https://probe-wirtschaft-dornbirn.pages.dev';
const stunde = 3600_000;

async function hole(pfad) {
  const antwort = await fetch(dienst + pfad, {
    headers: { Origin: new URL(seite).origin }, redirect: 'error', signal: AbortSignal.timeout(15000)
  });
  assert(antwort.ok, `Instagram-Dienst antwortet mit HTTP ${antwort.status}`);
  assert.equal(antwort.headers.get('access-control-allow-origin'), new URL(seite).origin, 'Die Seite darf den Dienst nicht lesen');
  return antwort;
}

async function pruefeArchiv() {
  const laden = async pfad => {
    const antwort = await fetch(seite + '/' + pfad, { redirect: 'error', signal: AbortSignal.timeout(15000) });
    assert(antwort.ok, `Archivdatei ${pfad} nicht erreichbar`);
    return antwort;
  };
  const html = await (await laden('')).text();
  const archiv = await (await laden('data/instagram.json')).json();
  assert(html.includes('instagram-feed.js') && archiv.beitraege.length === 6, 'Instagram-Streifen unvollständig');
  for (const { bild, link } of archiv.beitraege) {
    assert(/^assets\/insta\/[\w-]+\.webp$/.test(bild) && /^https:\/\/www\.instagram\.com\/(?:wirtschaft_dornbirn|emmaundeugen)\/(?:p|reel|tv)\/[\w-]+\/$/.test(link), 'Archivpfad oder Link ungültig');
    assert(html.includes(`href="${link}" target="_blank" rel="noopener noreferrer"><img src="${bild}"`), 'Bild und Link im Archiv weichen von der Startseite ab');
    const antwort = await laden(bild);
    assert(antwort.headers.get('content-type')?.startsWith('image/webp') && (await antwort.arrayBuffer()).byteLength > 100, 'Archivbild fehlt');
  }
  console.log(`Sechs Bild-Link-Paare im Archiv vom ${archiv.updatedAt} geprüft.`);
}

async function pruefe() {
  const { konten, beitraege, naechsterLauf, bisherOhneAbruf } = await (await hole('/api/instagram')).json();
  const bisDann = Date.parse(naechsterLauf) - Date.now();
  assert(bisDann > -5 * 60_000 && bisDann <= 4 * stunde + 60000, 'Der nächste Hintergrundlauf fehlt oder ist überfällig');
  console.log(`Nächster Lauf geplant für ${naechsterLauf}`);
  if (!konten.length) {
    await pruefeArchiv();
    if (bisherOhneAbruf && process.argv.includes('--mit-archiv')) {
      console.warn('::warning::Nur Archiv geprüft. Für neue Beiträge fehlt die erste Freigabe bei Meta.');
      return;
    }
  }
  assert(konten.some(e => e.konto === 'wirtschaft_dornbirn'), 'Lesezugriff für @wirtschaft_dornbirn fehlt. Siehe docs/instagram.md');
  for (const { konto, status, updatedAt } of konten) {
    assert(status === 'ok', `@${konto} meldet ${status}. Letzter Abruf: ${updatedAt || 'noch keiner'}`);
    const alter = Date.now() - Date.parse(updatedAt);
    assert(alter >= -60000 && alter <= 5 * stunde, `@${konto} hat keinen aktuellen Abruf`);
    console.log(`@${konto} abgerufen am ${updatedAt}`);
  }
  assert(beitraege.length > 0 && beitraege.length <= 6, 'Unerwartete Anzahl Beiträge');
  const links = new Set();
  for (const { bild, link, alt } of beitraege) {
    assert(/^https:\/\/www\.instagram\.com\/(?:p|reel|tv)\/[\w-]{4,64}\/$/.test(link) && !links.has(link) && alt, 'Beitragslink oder Bildbeschreibung fehlt oder ist doppelt');
    links.add(link);
    assert(/^\/api\/instagram\/bild\/(?:wirtschaft_dornbirn|emmaundeugen)\/[a-f0-9]{64}$/.test(bild), 'Fremder Bildpfad');
    const antwort = await hole(bild);
    const daten = await antwort.arrayBuffer();
    const hash = Buffer.from(await crypto.subtle.digest('SHA-256', daten)).toString('hex');
    assert(/^image\/(jpeg|webp|png)$/.test(antwort.headers.get('content-type')) && daten.byteLength > 12 && bild.endsWith('/' + hash), 'Vorschau fehlt oder passt nicht zum gespeicherten Stand');
  }
  console.log(`Instagram-Abgleich OK für ${links.size} Beiträge mit eigenen Vorschaubildern und direkten Links.`);
}

try {
  await pruefe();
} catch (fehler) {
  console.error(`Instagram-Abgleich offen – ${fehler.message}`);
  process.exitCode = 1;
}
