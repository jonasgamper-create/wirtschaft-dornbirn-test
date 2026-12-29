// Umstellen in einem Zug (01.10.): alle Adressen, die sich bei der Uebergabe
// oder beim Domainumzug aendern, an EINER Stelle. Ohne --schreiben zeigt es
// nur, was es aendern wuerde.
//
//   node scripts/umstellen.mjs \
//     --seite https://wirtschaft-dornbirn.at \
//     --dienst https://wirtschaft-reservierung.<konto>.workers.dev \
//     --probe https://wirtschaft-reservierung-probe.<konto>.workers.dev \
//     --wirt-mail veranstaltungen@wirtschaft-dornbirn.at \
//     --takeaway-mail service@wirtschaft-dornbirn.at \
//     --anfrage-mail uri@eugen.family \
//     [--schreiben]
//
// Danach: npm run ci, Pull Request, Dienst neu ausrollen (beide Umgebungen),
// npm run check:umzug gegen die neue Seite.
//
// --seite setzt die Adresse der Gaesteseite (Links in Mails, QR-Ziele) und
// nimmt sie in die erlaubten Herkuenfte beider Dienste auf. Was dort schon
// steht, bleibt stehen. check-testseite.mjs laesst genau diesen Aufruf auf
// einer Kopie laufen und prueft das Ergebnis.
import { readFile, writeFile } from 'node:fs/promises';

const arg = name => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : undefined; };
const schreiben = process.argv.includes('--schreiben');
// Eine Adresse so, wie der Browser sie als Herkunft schickt: klein
// geschrieben, ohne Schraegstrich am Ende. Der Dienst vergleicht Herkuenfte
// buchstabengenau - bis 22.12.2026 kam "https://WWW.Beispiel.at/" so in die
// Liste, wie es getippt war, samt einem Zwilling "https://www.WWW.Beispiel.at";
// beide haetten nie gepasst (dritte Gegenpruefung).
const adresse = name => {
  const roh = arg(name)?.replace(/\/+$/, '');
  if (!roh) return undefined;
  let herkunft = null;
  if (/^https:\/\/[a-z0-9.-]+$/i.test(roh)) {
    try { herkunft = new URL(roh).origin; } catch { /* keine lesbare Adresse */ }
  }
  if (!herkunft) { console.error(`--${name} muss eine https-Adresse ohne Pfad sein: ${roh}`); process.exit(1); }
  return herkunft;
};
const seite = adresse('seite');
const dienst = adresse('dienst');
const probe = adresse('probe');
const wirtMail = arg('wirt-mail');
const anfrageMail = arg('anfrage-mail');
const takeawayMail = arg('takeaway-mail');
if (!seite && !dienst && !probe && !wirtMail && !anfrageMail && !takeawayMail) {
  console.error('Nichts zu tun. Aufruf siehe Kopf von scripts/umstellen.mjs.');
  process.exit(1);
}
for (const [n, w] of [['wirt-mail', wirtMail], ['anfrage-mail', anfrageMail], ['takeaway-mail', takeawayMail]]) {
  if (w && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(w)) { console.error(`--${n} ist keine Mailadresse: ${w}`); process.exit(1); }
}

const aenderungen = [];
const datei = async (pfad, aendere) => {
  const vorher = await readFile(pfad, 'utf8');
  const nachher = aendere(vorher);
  if (nachher !== vorher) {
    aenderungen.push(pfad);
    if (schreiben) await writeFile(pfad, nachher);
  }
};

// site/data/haus.json - von hier liest die Seite die Dienstadressen
await datei('site/data/haus.json', text => {
  const d = JSON.parse(text);
  if (dienst) d.api = dienst;
  if (probe) d.probe = probe;
  return JSON.stringify(d, null, 2) + '\n';
});

// server/wrangler.jsonc - beide Umgebungen; DIENST_BASIS je Umgebung
await datei('server/wrangler.jsonc', text => {
  let t = text;
  if (seite) {
    const name = new URL(seite).hostname;
    const neu = [seite, `https://${name.startsWith('www.') ? name.slice(4) : `www.${name}`}`];
    // Die neue Adresse kommt DAZU - was heute erlaubt ist, bleibt erlaubt.
    // Bis 22.12.2026 ersetzte dieser Schritt beide Listen durch die neue
    // Adresse allein. Am Umzugstag haette das zweierlei abgeschnitten: die
    // Wirt-Ansicht unter der Adresse, die das Haus heute benutzt (und die
    // gedruckten QR-Codes, die dorthin zeigen), und die Testseite vom
    // Testdienst. `npm run ci` waere danach rot gewesen (check:testseite) -
    // gefunden beim Trockenlauf der Generalprobe. Eine alte Adresse wieder
    // herauszunehmen ist ein eigener, bewusster Schritt von Hand, wenn kein
    // Geraet und keine gedruckte Karte sie mehr braucht
    // (docs/uebergabe-wirtschaft.md, Etappe 7).
    t = t.replace(/"ALLOWED_ORIGINS": "([^"]*)"/g, (ganz, bisher) => {
      const liste = bisher.split(',').map(eintrag => eintrag.trim()).filter(Boolean);
      const fehlt = neu.filter(adresse => !liste.includes(adresse));
      return fehlt.length ? `"ALLOWED_ORIGINS": "${[...fehlt, ...liste].join(',')}"` : ganz;
    });
    // Nur der echte Dienst (die erste Stelle): die Links in den Mails der
    // Testseite fuehren weiter auf die Testseite.
    t = t.replace(/"GAESTE_SEITE": "[^"]*"/, `"GAESTE_SEITE": "${seite}"`);
  }
  let n = 0;
  t = t.replace(/"DIENST_BASIS": "[^"]*"/g, treffer => {
    n += 1;
    if (n === 1 && dienst) return `"DIENST_BASIS": "${dienst}"`;
    if (n === 2 && probe) return `"DIENST_BASIS": "${probe}"`;
    return treffer;
  });
  if (wirtMail) t = t.replace(/"WIRT_MAIL": "[^"]*"/g, `"WIRT_MAIL": "${wirtMail}"`);
  if (anfrageMail) t = t.replace(/"ANFRAGE_MAIL": "[^"]*"/g, `"ANFRAGE_MAIL": "${anfrageMail}"`);
  // TAKEAWAY_MAIL (seit 27.10.2026) wandert mit WIRT_MAIL, solange nichts
  // anderes verlangt wird: wer die eine umstellt, meint beide.
  if (takeawayMail) t = t.replace(/"TAKEAWAY_MAIL": "[^"]*"/g, `"TAKEAWAY_MAIL": "${takeawayMail}"`);
  return t;
});

// site/data/qr-ziele.json - erst nach dem Umzug neu drucken
if (seite) {
  await datei('site/data/qr-ziele.json', text => {
    const d = JSON.parse(text);
    if (d.events) d.events.url = `${seite}/events`;
    if (d.takeaway) d.takeaway.url = `${seite}/takeaway`;
    return JSON.stringify(d, null, 2) + '\n';
  });
}

console.log(aenderungen.length ? `${schreiben ? 'Geändert' : 'Würde ändern'}: ${aenderungen.join(', ')}` : 'Alles steht schon so.');
if (!schreiben && aenderungen.length) console.log('Mit --schreiben ausführen, dann npm run ci, PR, Dienst ausrollen, npm run check:umzug.');
