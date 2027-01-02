// Nur der Hausdienst kontaktiert Instagram. Der Browser bekommt Beitrag und
// Vorschau als Paar. Im Ausfall bleibt der letzte lesbare Stand erhalten.
import { apiAdresse } from './haus-api.js?v=cb396279';

const band = document.querySelector('#instagram .insta-band');
const notiz = document.querySelector('#instagram .insta-note');
const beitragslink = /^https:\/\/www\.instagram\.com\/(?:(?:wirtschaft_dornbirn|emmaundeugen)\/)?(?:p|reel|tv)\/[\w-]{4,64}\/$/;
const vorschau = /^\/api\/instagram\/bild\/(?:wirtschaft_dornbirn|emmaundeugen)\/[a-f0-9]{64}$/;
const archiv = /^assets\/insta\/[\w-]+\.(?:webp|jpg|png)$/;
const datum = new Intl.DateTimeFormat('de-AT', { dateStyle: 'long', timeZone: 'Europe/Vienna' });
let angezeigt = '';
let archivstand;
let zuletzt = 0;

async function hole(url) {
  const antwort = await fetch(url, { cache: 'no-store', credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(6000) });
  if (!antwort.ok) throw new Error();
  return antwort.json();
}

function zeige(stand) {
  const { beitraege, zeit, dienst } = stand;
  if (!Number.isFinite(zeit) || !Array.isArray(beitraege) || !beitraege.length || beitraege.length > 6 ||
      !beitraege.every(e => beitragslink.test(e?.link) && (dienst ? vorschau : archiv).test(e.bild))) return;
  const kennung = JSON.stringify(stand);
  if (kennung === angezeigt) return;
  const karten = beitraege.map(e => {
    const weg = document.createElement('a');
    weg.href = e.link;
    weg.target = '_blank';
    weg.rel = 'noopener noreferrer';
    const bild = document.createElement('img');
    bild.width = bild.height = 600;
    bild.loading = 'lazy';
    bild.decoding = 'async';
    bild.referrerPolicy = 'no-referrer';
    bild.alt = e.alt || 'Beitrag auf Instagram öffnen';
    bild.addEventListener('error', () => {
      if (!weg.isConnected) return;
      if (dienst && archivstand) zeige(archivstand);
      else {
        weg.textContent = 'Beitrag auf Instagram öffnen ↗';
        angezeigt = '';
      }
    }, { once: true });
    bild.src = dienst + e.bild;
    weg.append(bild);
    return weg;
  });
  band.replaceChildren(...karten);
  angezeigt = kennung;
  notiz.textContent = `${stand.hinweis} ${datum.format(zeit)}. erst beim klick öffnet sich der beitrag auf instagram.`;
}

async function aktualisiere() {
  if (document.hidden || Date.now() - zuletzt < 15 * 60_000) return;
  zuletzt = Date.now();
  try {
    const dienst = await apiAdresse();
    if (!dienst) return;
    const { konten, beitraege } = await hole(`${dienst}/api/instagram`);
    const daten = konten.filter(e => e.updatedAt).map(e => Date.parse(e.updatedAt));
    if (!daten.length) {
      if (!konten.length && archivstand) zeige(archivstand);
      return;
    }
    const zeit = Math.min(...daten);
    const hinweis = konten.some(e => e.status === 'fehler' || !e.updatedAt) ? 'letzter verfügbarer stand vom' : 'stand vom';
    zeige({ beitraege, zeit, dienst, hinweis });
  } catch { /* Auch offline bleiben die bisherigen Links benutzbar. */ }
}

if (band && notiz) {
  // Das HTML bleibt auch ohne JavaScript oder bei einem fehlenden Archiv benutzbar.
  hole('data/instagram.json').then(({ beitraege, updatedAt }) => {
    archivstand = { beitraege, zeit: Date.parse(updatedAt), dienst: '', hinweis: 'aus dem archiv vom' };
    if (!angezeigt) zeige(archivstand);
  }).catch(() => {});
  aktualisiere();
  document.addEventListener('visibilitychange', aktualisiere);
  window.addEventListener('pageshow', aktualisiere);
  window.setInterval(aktualisiere, 15 * 60_000);
}
