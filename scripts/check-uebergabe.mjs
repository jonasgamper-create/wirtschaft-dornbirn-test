// Uebergabe-Pruefung (01.10.): was haengt noch an Jonas oder an einer
// Testadresse? Zeigt eine Ampel je Punkt. Bricht nie ab (ausser --streng),
// weil "offen" vor der Uebergabe der Normalfall ist.
import { readFile } from 'node:fs/promises';

const streng = process.argv.includes('--streng');
const lies = p => readFile(p, 'utf8');
const haus = JSON.parse(await lies('site/data/haus.json'));
const wrangler = await lies('server/wrangler.jsonc');
const qr = await lies('site/data/qr-ziele.json');
const ticketist = await lies('server/src/ticketist.mjs');

const punkte = [
  ['Dienst im Konto des Kunden (haus.json)', !/jonas-gamper\.workers\.dev/.test(JSON.stringify(haus))],
  ['Dienst-Variablen ohne Jonas-Konto (DIENST_BASIS)', !/jonas-gamper\.workers\.dev/.test(wrangler)],
  // Positiv geprueft statt nach einer privaten Adresse gesucht: das
  // Repository ist oeffentlich, eine Adresse hat hier nichts verloren.
  ['Tageszettel an das Haus, nicht an Jonas (WIRT_MAIL)', (() => {
    const werte = [...wrangler.matchAll(/"WIRT_MAIL": "([^"]*)"/g)].map(m => m[1]);
    return werte.length > 0 && werte.every(w => /@(wirtschaft-dornbirn\.at|eugen\.family)$/.test(w));
  })()],
  ['Bestellmeldung an den Service (TAKEAWAY_MAIL)', /"TAKEAWAY_MAIL": "service@wirtschaft-dornbirn\.at"/.test(wrangler)],
  ['Seite unter der eigenen Domain (GAESTE_SEITE)', /"GAESTE_SEITE": "https:\/\/(www\.)?wirtschaft-dornbirn\.at"/.test(wrangler)],
  // Bleibt nach dem Umzug bewusst offen: scripts/umstellen.mjs nimmt keine
  // Adresse heraus. Von Hand, wenn kein Geraet des Hauses und keine gedruckte
  // Karte die alte Adresse mehr braucht (docs/uebergabe-wirtschaft.md, Etappe 7).
  ['Keine Test- oder GitHub-Adresse mehr erlaubt (ALLOWED_ORIGINS)', !/pages\.dev|github\.io/.test((wrangler.match(/"ALLOWED_ORIGINS": "([^"]*)"/) || [])[1] || '')],
  // Nur die Ziele zaehlen. Bis 22.12.2026 wurde die ganze Datei durchsucht -
  // und ihr Hinweistext nennt die frueheren Adressen (github.io, pages.dev):
  // der Punkt waere auch nach dem Umzug fuer immer offen geblieben.
  ['QR-Codes zeigen auf die eigene Domain', (() => {
    const ziele = Object.entries(JSON.parse(qr)).filter(([name]) => !name.startsWith('_')).map(([, ziel]) => String(ziel?.url || ''));
    return ziele.length > 0 && ziele.every(url => /^https:\/\/(www\.)?wirtschaft-dornbirn\.at\//.test(url));
  })()],
  ['Quelle neuer Abende ist nicht die abgeloeste WordPress-Eventseite', !/'https:\/\/wirtschaft-dornbirn\.at\/event\/'/.test(ticketist)]
];

console.log('Übergabe-Prüfung – was noch an Jonas oder an Testadressen hängt\n');
for (const [was, ok] of punkte) console.log(`  ${ok ? '✓ erledigt' : '○ offen   '}  ${was}`);
const offen = punkte.filter(([, ok]) => !ok).length;
console.log(`\n${offen ? `${offen} von ${punkte.length} Punkten offen` : 'Alles übergeben.'} – Ablauf: docs/uebergabe-wirtschaft.md`);
console.log('Nicht im Code prüfbar: Geheimnisse (HAUS_TOKEN, BREVO_KEY, BREVO_ABSENDER, VAPID_PRIVAT) neu erzeugt? Konten übertragen? Siehe Abnahme.');
if (streng && offen) process.exit(1);
