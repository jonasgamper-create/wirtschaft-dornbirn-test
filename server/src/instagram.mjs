// Eigener Speicher und eigener Wecker. Kein Zugriff auf Tischplan, Gastdaten
// oder Postausgang. Nur dieser Dienst spricht mit Instagram.
import { DurableObject } from 'cloudflare:workers';

const KONTEN = {
  wirtschaft_dornbirn: 'INSTAGRAM_TOKEN_WIRTSCHAFT',
  emmaundeugen: 'INSTAGRAM_TOKEN_EMMA'
};
const STUNDE = 3600_000;
const TAG = 24 * STUNDE;
const API = 'https://graph.instagram.com/v27.0';
const MAX_BILD = 1536 * 1024;
const bytes = text => new TextEncoder().encode(text);
const sha256 = daten => crypto.subtle.digest('SHA-256', daten);

async function lade(url, token) {
  const antwort = await fetch(url, {
    // Die verwendete Workers-Version unterstuetzt nur manual und follow.
    // Jede Weiterleitung endet hier mit !ok, auch beim Abruf der Bilder.
    redirect: 'manual', signal: AbortSignal.timeout(10000),
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
  if (!antwort.ok) throw new Error('Abruf fehlgeschlagen');
  return antwort;
}

// Ein erneuerter Zugang wird nur verschluesselt abgelegt. Das urspruengliche
// Worker-Secret bleibt der Schluessel. Wird es ersetzt, gilt der neue Zugang.
async function zugang(kv, konto, secret) {
  const name = `zugang:${konto}`;
  const schluessel = await crypto.subtle.importKey('raw', await sha256(bytes(secret)), 'AES-GCM', false, ['encrypt', 'decrypt']);
  let alt = kv.get(name);
  let token = secret;
  if (alt?.daten) {
    try {
      const klar = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: alt.iv }, schluessel, alt.daten);
      token = new TextDecoder().decode(klar);
    } catch { alt = null; }
  }
  if (!alt) {
    kv.put(name, { erneuern: Date.now() + TAG });
  } else if (Date.now() >= alt.erneuern) {
    try {
      // Meta verlangt hier GET mit Query. Keine URL oder Fehlermeldung
      // protokollieren, Query-Strings sind in beiden Umgebungen ausgeblendet.
      const url = new URL('https://graph.instagram.com/refresh_access_token');
      url.searchParams.set('grant_type', 'ig_refresh_token');
      url.searchParams.set('access_token', token);
      const neu = await (await lade(url)).json();
      if (!neu.access_token || !(neu.expires_in > 86400)) throw new Error();
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const daten = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, schluessel, bytes(neu.access_token));
      kv.put(name, { iv, daten, erneuern: Date.now() + Math.min(28 * TAG, neu.expires_in * 500) });
      token = neu.access_token;
    } catch { return { token, warnung: true }; }
  }
  return { token };
}

async function vorschaubild(adresse) {
  const url = new URL(adresse);
  if (url.protocol !== 'https:' || url.port || url.username || url.password ||
      !/\.(cdninstagram\.com|fbcdn\.net)$/.test(url.hostname)) throw new Error('Bildquelle');
  const antwort = await lade(url);
  const typ = antwort.headers.get('content-type')?.split(';')[0];
  const teile = [];
  let laenge = 0;
  for await (const teil of antwort.body) {
    laenge += teil.byteLength;
    if (laenge > MAX_BILD) throw new Error('Bild zu gross');
    teile.push(teil);
  }
  const daten = await new Blob(teile).arrayBuffer();
  const kopf = new Uint8Array(daten, 0, 12);
  const passt = (ab, ...werte) => werte.every((wert, i) => kopf[ab + i] === wert);
  if (!(typ === 'image/jpeg' && passt(0, 255, 216, 255) ||
        typ === 'image/png' && passt(0, 137, 80, 78, 71, 13, 10, 26, 10) ||
        typ === 'image/webp' && passt(0, 82, 73, 70, 70) && passt(8, 87, 69, 66, 80))) throw new Error('Bildformat');
  const hash = Array.from(new Uint8Array(await sha256(daten)), b => b.toString(16).padStart(2, '0')).join('');
  return { hash, typ, daten };
}

async function einlesen(storage, konto, secret) {
  const { kv } = storage;
  const { token, warnung } = await zugang(kv, konto, secret);
  const ich = await (await lade(`${API}/me?fields=user_id,username`, token)).json();
  if (ich.username?.toLowerCase() !== konto || !/^\d+$/.test(ich.user_id)) throw new Error('Falsches Konto');
  const felder = 'media_type,media_url,thumbnail_url,permalink,timestamp,caption';
  const { data } = await (await lade(`${API}/${ich.user_id}/media?fields=${felder}&limit=25`, token)).json();
  if (!Array.isArray(data) || !data.length) throw new Error('Keine Beiträge');

  const beitraege = [];
  const bilder = new Map();
  for (const medium of data.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))) {
    const ziel = /^https:\/\/(?:www\.)?instagram\.com\/(?:([a-z0-9._]+)\/)?(p|reel|tv)\/([\w-]{4,64})\/?(?:\?.*)?$/i.exec(medium.permalink);
    const zeit = Date.parse(medium.timestamp);
    if (!ziel || !Number.isFinite(zeit) || (ziel[1] && ziel[1].toLowerCase() !== konto)) throw new Error('Beitragslink');
    const [, , art, code] = ziel;
    if (beitraege.some(e => e.code === code)) continue;
    const bild = await vorschaubild(medium.media_type === 'VIDEO' ? medium.thumbnail_url : medium.media_url);
    const pfad = `/api/instagram/bild/${konto}/${bild.hash}`;
    bilder.set(pfad, bild);
    const alt = String(medium.caption || '').replace(/\s+/g, ' ').trim().slice(0, 180);
    beitraege.push({ code, zeit, bild: pfad, link: `https://www.instagram.com/${art}/${code}/`, alt: alt || `Instagram-Beitrag von @${konto}` });
    if (beitraege.length === 6) break;
  }
  // Erst wenn ALLE Vorschauen vorliegen, ersetzt der neue Stand den alten.
  storage.transactionSync(() => {
    const vorher = kv.get(konto);
    for (const { bild } of vorher?.beitraege || []) if (!bilder.has(bild)) kv.delete(bild);
    for (const [pfad, bild] of bilder) if (!vorher?.beitraege.some(e => e.bild === pfad)) kv.put(pfad, bild);
    kv.put(konto, { beitraege, updatedAt: new Date(Date.now()).toISOString(), status: warnung ? 'verlaengerung' : 'ok' });
  });
}

export class Instagram extends DurableObject {
  #aktiv() {
    return Object.keys(KONTEN).filter(konto => this.env[KONTEN[konto]]);
  }

  async stand() {
    const { storage } = this.ctx;
    const aktiv = this.#aktiv();
    let naechster = await storage.getAlarm();
    // Ein einmaliger Abruf nach dem Deploy startet den Wecker. Weitere
    // Besucher lesen ausschliesslich den gespeicherten Stand.
    if (!naechster || storage.kv.get('aktiv') !== aktiv.join()) {
      storage.kv.put('aktiv', aktiv.join());
      naechster = Date.now() + 1000;
      await storage.setAlarm(naechster);
    }
    const konten = [];
    const liste = [];
    for (const konto of aktiv) {
      const stand = storage.kv.get(konto);
      konten.push({ konto, status: stand?.status || 'wartet', updatedAt: stand?.updatedAt || null });
      liste.push(...(stand?.beitraege || []));
    }
    const codes = new Set();
    const beitraege = liste.sort((a, b) => b.zeit - a.zeit)
      .filter(e => !codes.has(e.code) && codes.add(e.code)).slice(0, 6)
      .map(({ bild, link, alt }) => ({ bild, link, alt }));
    return { konten, beitraege, naechsterLauf: new Date(naechster).toISOString(), bisherOhneAbruf: !storage.kv.get('gestartet') };
  }

  bild(pfad) {
    return this.#aktiv().some(konto => pfad.startsWith(`/api/instagram/bild/${konto}/`))
      ? this.ctx.storage.kv.get(pfad) || null : null;
  }

  async alarm() {
    const { storage } = this.ctx;
    const { kv } = storage;
    const aktiv = this.#aktiv();
    // Vor dem Netzaufruf nachstellen. Auch ohne Seitenbesuch, auch am
    // Wochenende. 04:00 UTC liegt vor dem taeglichen Programmabgleich.
    const takt = 4 * STUNDE;
    const naechster = (Math.floor(Date.now() / takt) + 1) * takt;
    await storage.setAlarm(naechster);
    for (const konto of Object.keys(KONTEN)) {
      if (!aktiv.includes(konto)) {
        if (kv.get(konto)) {
          for (const { bild } of kv.get(konto).beitraege) kv.delete(bild);
          kv.delete(konto);
        }
        kv.delete(`zugang:${konto}`);
        continue;
      }
      try {
        await einlesen(storage, konto, this.env[KONTEN[konto]]);
        if (!kv.get('gestartet')) kv.put('gestartet', true);
      } catch {
        const alt = kv.get(konto) || { beitraege: [] };
        kv.put(konto, { ...alt, status: 'fehler' });
        await storage.setAlarm(Math.min(naechster, Date.now() + STUNDE));
      }
    }
  }
}

export async function instagramAntwort(pfad, methode, env, kopf) {
  const headers = { ...kopf, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
  if (methode !== 'GET') return new Response(null, { status: 405, headers });
  const liste = pfad === '/api/instagram';
  if (!liste && !/^\/api\/instagram\/bild\/(wirtschaft_dornbirn|emmaundeugen)\/[a-f0-9]{64}$/.test(pfad)) {
    return new Response(null, { status: 404, headers });
  }
  try {
    let raum = env.INSTAGRAM;
    try { raum = raum.jurisdiction('eu'); } catch { /* lokale Laufzeit */ }
    const feed = raum.getByName('wirtschaft-dornbirn');
    if (liste) return Response.json(await feed.stand(), { headers });
    const bild = await feed.bild(pfad);
    if (!bild) return new Response(null, { status: 404, headers });
    return new Response(bild.daten, { headers: {
      ...headers, 'Content-Type': bild.typ, 'Cache-Control': 'public, max-age=14400, immutable'
    } });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
