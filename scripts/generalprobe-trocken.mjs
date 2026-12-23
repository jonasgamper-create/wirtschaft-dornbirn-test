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
// mit dem, was im Dienst liegen geblieben ist.
//
// DIENST_OHNE_PRUEFSUMME=1 spielt einen Dienst nach, dessen Sicherung noch
// keine Pruefsumme traegt - der Stand vor dem 22.12.2026.

import { baueHaus, dienst } from './dienst-im-speicher.mjs';

const { haus, db, env } = baueHaus({ HAUS_TOKEN: process.env.HAUS_TOKEN });
// Ohne Karte gaebe es nichts zu bestellen. Der Plan darf alt sein: der Dienst
// schreibt ihn auf die laufende Woche fort.
await haus.setzeMenueplan({
  montag: '2026-08-31',
  preise: { mittag: '12,50' },
  tage: Array.from({ length: 5 }, () => ({ gerichte: [{ name: 'Testgericht', beilage: 'Reis' }] }))
});

const aufrufe = [];
globalThis.fetch = async (adresse, wahl = {}) => {
  const ruf = `${wahl.method || 'GET'} ${adresse}`;
  let antwort = await dienst.fetch(new Request(adresse, wahl), env, { waitUntil() {}, passThroughOnException() {} });
  aufrufe.push(`${ruf} ${antwort.status}`);
  if (process.env.DIENST_OHNE_PRUEFSUMME === '1' && /^GET \S+\/api\/sicherung$/.test(ruf) && antwort.status === 200) {
    const { pruefsumme, ...ohne } = await antwort.json();
    antwort = new Response(JSON.stringify(ohne), { status: 200, headers: antwort.headers });
  }
  return antwort;
};
process.on('exit', () => {
  const zeilen = tabelle => db.prepare(`SELECT COUNT(*) AS n FROM ${tabelle}`).get().n;
  const anfragen = db.prepare("SELECT wert FROM einstellungen WHERE schluessel = 'anfragen'").get();
  console.log(`AUFRUFE ${JSON.stringify(aufrufe)}`);
  console.log(`BESTAND ${JSON.stringify({ reservierungen: zeilen('reservierungen'), bestellungen: zeilen('takeaway'), anfragen: anfragen ? JSON.parse(anfragen.wert).length : 0 })}`);
});
