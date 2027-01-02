// Echte Worker-Routen und Wecker, ausschliesslich simulierte Meta-Antworten.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dienst } from './dienst-im-speicher.mjs';
const { Instagram } = await import('../server/src/index.js');
const archiv = JSON.parse(readFileSync('site/data/instagram.json', 'utf8'));
const probe = 'https://probe-wirtschaft-dornbirn.pages.dev';
for (const seite of ['index', 'events', 'agentur', 'tischreservierung', 'feste-catering', 'takeaway']) {
  const html = readFileSync(`dist/${seite}.html`, 'utf8');
  assert.match(html, /type="module" src="instagram-feed\.js\?v=/);
  for (const { link, bild } of archiv.beitraege) {
    assert(html.includes(`href="${link}" target="_blank" rel="noopener noreferrer"><img src="${bild}"`), seite);
    assert(readFileSync('dist/' + bild).length > 100);
  }
  if (html.includes('Content-Security-Policy')) assert.match(html, /img-src [^;]+-probe\.[^;]+\/api\/instagram\/bild\//);
}

let zeit = Date.parse('2027-01-02T03:12:00Z');
Date.now = () => zeit;
let wecker;
const storage = {
  kv: Object.assign(new Map(), { put: Map.prototype.set }),
  getAlarm: async () => wecker,
  setAlarm: async termin => { wecker = termin; },
  transactionSync: arbeit => arbeit()
};
const env = { ALLOWED_ORIGINS: probe, INSTAGRAM: { getByName: () => feed } };
const feed = new Instagram({ storage }, env);
const anfrage = (pfad = '/api/instagram', method = 'GET') =>
  dienst.fetch(new Request('https://test.invalid' + pfad, { method, headers: { Origin: probe } }), env);
const stand = async () => {
  const antwort = await anfrage();
  assert.equal(antwort.status, 200);
  assert.equal(antwort.headers.get('access-control-allow-origin'), probe);
  const text = await antwort.text();
  assert.doesNotMatch(text, /MUSTER|cdninstagram|fbcdn|access_token|zugang:|graph\.instagram/);
  return JSON.parse(text);
};

let fehler = '';
let neu = false;
let aufrufe = 0;
let erneuert = false;
const bild = readFileSync('site/' + archiv.beitraege[0].bild);
const medium = n => ({
  media_type: n === 7 ? 'VIDEO' : n === 6 ? 'CAROUSEL_ALBUM' : 'IMAGE',
  media_url: n === 7 ? 'https://video.invalid/unzulaessig' : `https://img.cdninstagram.com/${n}`,
  thumbnail_url: 'https://video.fbcdn.net/vorschau',
  permalink: `https://www.instagram.com/${n === 7 ? 'reel' : 'p'}/Bild_${n}/?igsh=test`,
  caption: `Anlass ${n}`, timestamp: `2026-12-0${n}T12:05:00+0100`
});
globalThis.fetch = async (adresse, optionen) => {
  const url = new URL(adresse);
  aufrufe++;
  assert.equal(optionen.redirect, 'manual');
  if (fehler === 'umleitung') return Response.redirect('https://fremd.invalid/');
  if (url.hostname !== 'graph.instagram.com') {
    assert(!optionen.headers.Authorization);
    assert.match(url.hostname, /^(img\.cdninstagram\.com|video\.fbcdn\.net)$/);
    if (fehler === 'bild' && url.pathname === '/6') return new Response('kaputt', { status: 500 });
    return new Response(bild, { headers: { 'content-type': 'image/webp' } });
  }
  if (url.pathname === '/refresh_access_token') {
    const alt = url.searchParams.get('access_token');
    if (fehler === 'erneuern') return new Response(null, { status: 401 });
    erneuert = true;
    return Response.json({ access_token: alt + '-neu', expires_in: 60 * 86400 });
  }
  const emma = optionen.headers.Authorization.includes('EMMA');
  assert.equal(optionen.headers.Authorization, 'Bearer MUSTER-' + (emma ? 'EMMA' : 'HAUS') + (erneuert ? '-neu' : ''));
  if (url.pathname.endsWith('/me')) {
    return Response.json({ user_id: emma ? '22' : '11', username: emma ? 'emmaundeugen' : fehler === 'konto' ? 'fremd' : 'wirtschaft_dornbirn' });
  }
  assert(url.pathname.endsWith(emma ? '/22/media' : '/11/media'));
  if (fehler === 'netz') throw new Error('MUSTER');
  const data = (emma ? [5, 8] : [1, 3, 5, 4, 2, 6, 7]).map(medium);
  if (!emma && neu) data.push(medium(9));
  if (fehler === 'link') data.at(-1).permalink = 'https://www.instagram.com.evil.invalid/p/falsch/';
  if (fehler === 'quelle') data.at(-1).media_url = 'https://img.cdninstagram.com.evil.invalid/bild';
  return Response.json({ data: fehler === 'leer' ? [] : data });
};

assert.equal((await anfrage('/api/instagram', 'POST')).status, 405);
assert.equal((await anfrage('/api/instagram/bild/zugang:wirtschaft_dornbirn')).status, 404);
assert.deepEqual((await stand()).konten, []);
assert((await stand()).bisherOhneAbruf);
await feed.alarm();
assert.equal(aufrufe, 0);
assert.equal(wecker, Date.parse('2027-01-02T04:00:00Z'));
env.INSTAGRAM_TOKEN_WIRTSCHAFT = 'MUSTER-HAUS';
assert.equal((await stand()).konten[0].status, 'wartet');
assert(wecker <= zeit + 1000);
await feed.alarm();
const erster = await stand();
assert.deepEqual(erster.beitraege.map(e => e.alt), [7, 6, 5, 4, 3, 2].map(n => 'Anlass ' + n));
assert.equal(erster.beitraege[0].link, 'https://www.instagram.com/reel/Bild_7/');
const vorBesuch = aufrufe;
const foto = await anfrage(erster.beitraege[0].bild);
assert.deepEqual(Buffer.from(await foto.arrayBuffer()), bild);
await stand();
assert.equal(aufrufe, vorBesuch, 'Seitenbesuch darf keinen Meta-Aufruf auslösen');

zeit += 4 * 3600000;
neu = true;
for (fehler of ['netz', 'konto', 'link', 'quelle', 'leer', 'bild', 'umleitung']) {
  await feed.alarm();
  const aktuell = await stand();
  assert.equal(aktuell.konten[0].status, 'fehler', fehler);
  assert.deepEqual(aktuell.beitraege, erster.beitraege);
  assert.equal(aktuell.konten[0].updatedAt, erster.konten[0].updatedAt);
  assert(wecker > zeit && wecker <= zeit + 3600000);
}
fehler = '';
env.INSTAGRAM_TOKEN_EMMA = 'MUSTER-EMMA';
await feed.alarm();
const beide = await stand();
assert.deepEqual(beide.beitraege.map(e => e.alt), [9, 8, 7, 6, 5, 4].map(n => 'Anlass ' + n));
assert(beide.konten.every(e => e.status === 'ok'));
fehler = 'konto';
await feed.alarm();
assert.deepEqual((await stand()).konten.map(e => e.status), ['fehler', 'ok']);
zeit += 25 * 3600000;
fehler = 'erneuern';
await feed.alarm();
assert((await stand()).konten.every(e => e.status === 'verlaengerung'));
fehler = '';
await feed.alarm();
await feed.alarm();
assert(erneuert && (await stand()).konten.every(e => e.status === 'ok'));
assert(!JSON.stringify([...storage.kv]).includes('MUSTER'));
delete env.INSTAGRAM_TOKEN_EMMA;
assert.equal((await anfrage(beide.beitraege[1].bild)).status, 404);
await feed.alarm();
assert(!storage.kv.has('zugang:emmaundeugen'));
assert.equal((await stand()).konten.length, 1);
delete env.INSTAGRAM_TOKEN_WIRTSCHAFT;
await feed.alarm();
assert.equal((await stand()).bisherOhneAbruf, false, 'Nach einem erfolgreichen Abruf darf ein fehlender Zugang nicht mehr als Erststart gelten');
console.log('Instagram OK – sechs Seiten, Wecker, Bilder, Reels, Reihenfolge, zwei Konten, Ausfälle, Erneuerung und Entzug geprüft.');
