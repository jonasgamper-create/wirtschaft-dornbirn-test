// Vorspann fuer die Generalprobe ohne Netz:
//
//   HAUS_TOKEN=trockenlauf node --import ./scripts/generalprobe-trocken.mjs scripts/generalprobe.mjs --mit-wiederherstellung
//
// Das Skript laeuft unveraendert. Nur `fetch` geht hier nicht ins Netz,
// sondern an den Dienst im Arbeitsspeicher (dienst-im-speicher.mjs). So prueft
// `npm run ci` bei jeder Aenderung, dass die Probe selbst noch funktioniert -
// und was sie wirklich aufruft, statt nur ihren Text zu lesen
// (check-generalprobe.mjs). Am Ende stehen zwei Zeilen auf der Ausgabe:
// "AUFRUFE" mit jedem Aufruf und der Antwort des Dienstes darauf, "BESTAND"
// mit dem, was im Dienst liegen geblieben ist: Zeilen in irgendeiner Tabelle
// ausser den Einstellungen und den Monatszahlen, Einstellungen mit einer nicht
// leeren Liste, und Zeilen mit Name, Adresse oder Nummer der Probe.
//
// DIENST_OHNE_PRUEFSUMME=1 spielt einen Dienst nach, dessen Sicherung noch
// keine Pruefsumme traegt - der Stand vor dem 22.12.2026.
// JEMAND_WARTET=1: am ersten Tag, den die Probe naehme, steht schon jemand auf
// der Warteliste. POST_UNLESBAR=1: beim Aufraeumen gibt der Dienst seinen
// Postausgang nicht heraus.

import { readFileSync } from 'node:fs';
import { istFeiertag } from '../site/feiertage.mjs';
import { baueHaus, dienst } from './dienst-im-speicher.mjs';

// Dieselben Einstellungen wie der Testdienst bei Cloudflare - nur sieht er hier
// nicht nach den Terminen der Eventseite: das ginge ins Netz.
const { vars } = JSON.parse(readFileSync(new URL('../server/wrangler.jsonc', import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, '')).env.probe;
const { haus, db, env } = baueHaus({ ...vars, TERMINE_PROBE_ABGLEICH: '', HAUS_TOKEN: process.env.HAUS_TOKEN });
// Ohne Karte gaebe es nichts zu bestellen. Der Plan darf alt sein: der Dienst
// schreibt ihn auf die laufende Woche fort.
await haus.setzeMenueplan({
  montag: '2026-08-31',
  preise: { mittag: '12,50' },
  tage: Array.from({ length: 5 }, () => ({ gerichte: [{ name: 'Testgericht', beilage: 'Reis' }] }))
});

if (process.env.JEMAND_WARTET === '1') {
  // Heute im Haus, nicht in UTC - so rechnet die Probe.
  const tag = new Date(`${new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Vienna' })}T12:00:00Z`);
  const datum = () => tag.toISOString().slice(0, 10);
  tag.setUTCDate(tag.getUTCDate() + 7);
  while ([0, 6].includes(tag.getUTCDay()) || istFeiertag(datum())) tag.setUTCDate(tag.getUTCDate() + 1);
  await dienst.fetch(new Request('https://dienst.example.org/api/warteliste', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Dora Beispiel', email: 'dora@example.org', datum: datum(), personen: 2, einwilligung: true })
  }), env, { waitUntil() {}, passThroughOnException() {} });
}

const aufrufe = [];
globalThis.fetch = async (adresse, wahl = {}) => {
  const ruf = `${wahl.method || 'GET'} ${adresse}`;
  if (process.env.POST_UNLESBAR === '1' && ruf.endsWith('/api/mail/versand') && aufrufe.some(aufruf => /^POST \S+\/api\/sicherung/.test(aufruf))) {
    return new Response('{"ok":false}', { status: 500 });
  }
  let antwort = await dienst.fetch(new Request(adresse, wahl), env, { waitUntil() {}, passThroughOnException() {} });
  aufrufe.push(`${ruf} ${antwort.status}`);
  if (process.env.DIENST_OHNE_PRUEFSUMME === '1' && /^GET \S+\/api\/sicherung$/.test(ruf) && antwort.status === 200) {
    const { pruefsumme, ...ohne } = await antwort.json();
    antwort = new Response(JSON.stringify(ohne), { status: 200, headers: antwort.headers });
  }
  return antwort;
};
process.on('exit', () => {
  const alles = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all()
    .flatMap(({ name }) => db.prepare(`SELECT * FROM ${name}`).all().map(zeile => ({ name, zeile })));
  console.log(`AUFRUFE ${JSON.stringify(aufrufe)}`);
  console.log(`BESTAND ${JSON.stringify({
    zeilen: alles.filter(({ name }) => !['einstellungen', 'zahlen', 'postausgang'].includes(name)).length,
    mails: alles.filter(({ name }) => name === 'postausgang').length,
    listen: alles.filter(({ name, zeile }) => name === 'einstellungen' && JSON.parse(zeile.wert)?.length && Array.isArray(JSON.parse(zeile.wert))).map(({ zeile }) => zeile.schluessel),
    spuren: alles.filter(({ zeile }) => /TEST Generalprobe|generalprobe-|000 0000/.test(JSON.stringify(zeile))).length
  })}`);
});
