// Goldene Testfaelle fuer den Menueplan: eintragen, glaetten, in die
// Takeaway-Karte uebersetzen, die Woche beschriften. Laeuft in Node - es ist
// dieselbe Logik, die im Worker laeuft. Dazu: die hinterlegte Ersatzwoche und
// die QR-Ziele der Faltkarte muessen stimmen, denn die werden gedruckt.

import { access, readFile } from 'node:fs/promises';
import path from 'node:path';
import { mock } from 'node:test';
import { fileURLToPath } from 'node:url';
import { istFeiertag, naechsterMittag, tagPlus } from '../site/feiertage.mjs';
import {
  allergenCodes, alsZahl, datumPlus, fortgeschrieben, normalisiereMenueplan, tagIndex, takeawayAusPlan, wochenText
} from '../server/src/menueplan.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const check = (name, bedingung, detail = '') => {
  if (bedingung) return;
  errors.push(`Menüplan: ${name}${detail ? ` - ${detail}` : ''}`);
};

// ---- 1. Eintrag des Wirts -> gespeicherter Plan --------------------------

const roh = {
  montag: '2026-08-31',
  preise: { mittag: '15,90', vital: '' },
  tage: [
    { gerichte: [{ name: '  Cordon bleu  vom Schwein ', beilage: 'Schnittlauchkartoffeln | Salat', allergene: 'A, c, G, l, m, x' }] },
    { gerichte: [{ name: 'Kalbsleber', beilage: 'Kartoffelrösti', allergene: 'a f' }, { name: 'Älpler Käshörnle', beilage: '', allergene: '', preis: '16,90' }] },
    { gerichte: [] },
    { gerichte: [{ name: 'T', beilage: 'zu kurz - fällt weg' }] },
    { gerichte: [{ name: 'Rindsstreifen', beilage: 'Basmatireis', allergene: '(f, l, m, n)' }] }
  ],
  vital: [
    { titel: 'vital', name: 'Lachsschnitte', beilage: 'Mango-Bulgur', allergene: 'a, c' },
    { titel: '', name: 'Maultaschen', beilage: '', allergene: 'g' }
  ],
  alacarte: [
    { name: 'Pommes frites', preis: '5,00' },
    { name: 'Ohne Preis', preis: '' },
    { name: 'Burger', beilage: 'Pommes', preis: 18.9, allergene: 'a, c, g' }
  ]
};
const ergebnis = normalisiereMenueplan(roh, '2026-08-31T08:00:00Z');
check('Plan wird angenommen', ergebnis.ok === true, JSON.stringify(ergebnis));
const plan = ergebnis.plan;
check('Preis mit Komma wird gelesen', plan.preise.mittag === 15.9);
check('Vital ohne Preis erbt den Mittagspreis', plan.preise.vital === 15.9);
check('Name wird geglaettet', plan.tage[0].gerichte[0].name === 'Cordon bleu vom Schwein');
check('Unbekannte Allergene fallen weg, Reihenfolge bleibt', plan.tage[0].gerichte[0].allergene === 'a, c, g, l, m');
check('Zweites Gericht mit eigenem Preis', plan.tage[1].gerichte[1].preis === 16.9);
check('Gericht ohne eigenen Preis bekommt die Vorgabe', plan.tage[1].gerichte[0].preis === 15.9);
check('Vital ohne eigenen Preis bekommt die Vital-Vorgabe', plan.vital[0].preis === 15.9);
check('Leerer Tag bleibt leer', plan.tage[2].gerichte.length === 0);
check('Zu kurzer Name faellt weg', plan.tage[3].gerichte.length === 0);
check('Allergene in Klammern gehen auch', plan.tage[4].gerichte[0].allergene === 'f, l, m, n');
check('Vital ohne Titel heisst vital-gericht', plan.vital[1].titel === 'vital-gericht');
check('A la carte ohne Preis faellt weg', plan.alacarte.length === 2 && plan.alacarte[1].name === 'Burger');
check('Stand wird uebernommen', plan.stand === '2026-08-31T08:00:00Z');
check('Ohne Angabe ist alles zum Mitnehmen freigegeben',
  plan.tage[0].gerichte[0].takeaway === true && plan.alacarte[0].takeaway === true);
check('takeaway:false wird uebernommen',
  normalisiereMenueplan({ ...roh, alacarte: [{ name: 'Nur im Haus', preis: '9,90', takeaway: false }] })
    .plan.alacarte[0].takeaway === false);
check('Fenster, Hinweis, Fussnote kommen als Vorgabe, wenn nicht mitgeschickt',
  plan.fenster === '11:30 bis 13:00 uhr' && plan.hinweis === 'diese gerichte ändern sich wöchentlich.'
  && plan.alacarteFenster === '11:30 bis 13:00 uhr' && plan.fussnote.startsWith('takeaway:'));
const ohneZeilen = normalisiereMenueplan({ ...roh, fenster: '', hinweis: '  ', fussnote: '' }).plan;
check('Leer mitgeschickt bleibt leer (wer die Zeile nicht will, loescht sie)',
  ohneZeilen.fenster === '' && ohneZeilen.hinweis === '' && ohneZeilen.fussnote === '');
check('Eigener Text wird uebernommen', normalisiereMenueplan({ ...roh, fenster: '11:30 bis 14:00 uhr' }).plan.fenster === '11:30 bis 14:00 uhr');

check('Kein Montag wird abgelehnt', normalisiereMenueplan({ ...roh, montag: '2026-09-01' }).grund === 'kein_montag');
check('Ohne Datum abgelehnt', normalisiereMenueplan({ ...roh, montag: '' }).grund === 'montag');
check('Ohne Preis abgelehnt', normalisiereMenueplan({ ...roh, preise: {} }).grund === 'preis');
check('Ohne ein einziges Gericht abgelehnt', normalisiereMenueplan({ ...roh, tage: [] }).grund === 'leer');
check('Nichts hineingeben sprengt nichts', normalisiereMenueplan(null).ok === false);

// ---- 2. Der Plan als Takeaway-Karte --------------------------------------

const montag = takeawayAusPlan(plan, '2026-08-31');
check('Montag: nur das Montagsgericht', montag.gruppen[0].id === 'tag-1' && montag.gruppen[0].gerichte.length === 1);
check('Montag: Gruppenpreis am Tagesgericht', montag.gruppen[0].gerichte[0].preis === 15.9);
check('Montag: Allergene als Codes', JSON.stringify(montag.gruppen[0].gerichte[0].allergene) === '["A","C","G","L","M"]');
check('Montag: dann vital, dann a la carte', montag.gruppen.map(g => g.id).join(',') === 'tag-1,vital,alacarte');
check('Gruppen tragen das Zeitfenster der Karte', montag.gruppen[0].fenster === '11:30 bis 13:00 uhr' && montag.gruppen[2].fenster === '11:30 bis 13:00 uhr');
check('Vital traegt seinen Titel im Namen', montag.gruppen[1].gerichte[0].name === 'vital: Lachsschnitte');
check('Tagesgericht traegt den Praefix der Karte', montag.gruppen[0].gerichte[0].name === 'mittagsgericht: Cordon bleu vom Schwein');

const dienstag = takeawayAusPlan(plan, '2026-09-01');
check('Dienstag: zwei Gerichte zur Wahl', dienstag.gruppen[0].gerichte.length === 2 && dienstag.gruppen[0].hinweis === 'zur wahl');
check('Dienstag: eigener Preis schlaegt Gruppenpreis', dienstag.gruppen[0].gerichte[1].preis === 16.9);
check('Mittwoch ohne Gericht: keine Tagesgruppe', takeawayAusPlan(plan, '2026-09-02').gruppen[0].id === 'vital');
check('Samstag: keine Tagesgruppe', takeawayAusPlan(plan, '2026-09-05').gruppen[0].id === 'vital');
check('Naechste Woche Montag: dasselbe Montagsgericht', takeawayAusPlan(plan, '2026-09-07').gruppen[0].id === 'tag-1');
// Veroeffentlicht das Haus die neue Woche schon am Freitag, gelten ihre
// Gerichte erst ab ihrem Montag. Bis 27.12.2026 liess sich am Freitag das
// Freitagsgericht der kommenden Woche "fuer heute" bestellen.
check('Freitag davor: kein Gericht der kommenden Woche, nur a la carte',
  takeawayAusPlan(plan, '2026-08-28').gruppen.map(g => g.id).join(',') === 'alacarte',
  JSON.stringify(takeawayAusPlan(plan, '2026-08-28').gruppen.map(g => g.id)));

const alles = takeawayAusPlan(plan);
const kennungen = alles.gerichte.map(g => g.id);
check('Ohne Datum: alle Tage, vital, a la carte', kennungen.join(',') === 'm1-1,m2-1,m2-2,m5-1,v1,v2,a1,a2');
check('Kennungen sind eindeutig', new Set(kennungen).size === kennungen.length);
check('Kennung des Tagesgerichts ist am Tag dieselbe wie im Ganzen', montag.gerichte[0].id === 'm1-1');
check('Leerer Plan: leere Karte', takeawayAusPlan(null).gerichte.length === 0);

// ---- 2b. Der Haken "auch zum mitnehmen" ----------------------------------
//
// Der gefaehrlichste Fehler waere eine verrutschte Kennung: nimmt der Wirt
// einen Haken weg, muessen die anderen Gerichte ihre Kennung BEHALTEN -
// sonst zeigt eine laufende Bestellung ploetzlich auf ein anderes Gericht.

const halb = normalisiereMenueplan({
  ...roh,
  tage: [
    { gerichte: [{ name: 'Nur im Haus', takeaway: false }] },
    { gerichte: [{ name: 'Kalbsleber', takeaway: false }, { name: 'Käshörnle', preis: '16,90' }] },
    { gerichte: [] }, { gerichte: [] },
    { gerichte: [{ name: 'Rindsstreifen' }] }
  ],
  vital: [{ titel: 'vital', name: 'Lachs', takeaway: false }, { titel: 'vegi', name: 'Maultaschen' }],
  alacarte: [{ name: 'Suppe', preis: '5,30', takeaway: false }, { name: 'Burger', preis: '18,90' }]
}).plan;
const halbeKarte = takeawayAusPlan(halb);
check('Nicht angehakte Gerichte fehlen im Takeaway',
  !halbeKarte.gerichte.some(g => /Nur im Haus|Kalbsleber|Lachs|Suppe/.test(g.name)),
  JSON.stringify(halbeKarte.gerichte.map(g => g.name)));
check('Angehakte Gerichte behalten ihre Kennung trotz Luecke davor',
  halbeKarte.gerichte.map(g => g.id).join(',') === 'm2-2,m5-1,v2,a2',
  halbeKarte.gerichte.map(g => g.id).join(','));
check('Ein Tag ohne freigegebenes Gericht hat keine Gruppe',
  !halbeKarte.gruppen.some(gruppe => gruppe.id === 'tag-1'));
check('Montag einzeln abgefragt: keine Tagesgruppe, aber vital und a la carte',
  takeawayAusPlan(halb, '2026-08-31').gruppen.map(g => g.id).join(',') === 'vital,alacarte');
check('Die Karte selbst zeigt weiter ALLES - der Haken gilt nur fuers Takeaway',
  halb.tage[0].gerichte.length === 1 && halb.vital.length === 2 && halb.alacarte.length === 2);

// ---- 3. Woche und Datum --------------------------------------------------

check('Woche wird ausgeschrieben', wochenText(plan) === '31. august – 04. september', wochenText(plan));
check('Datum plus vier Tage', datumPlus('2026-08-31', 4) === '2026-09-04');
check('Jahreswechsel', wochenText({ montag: '2026-12-28' }) === '28. dezember – 01. jänner');
check('Tagindex Montag 0, Freitag 4, Sonntag -1',
  tagIndex('2026-08-31') === 0 && tagIndex('2026-09-04') === 4 && tagIndex('2026-09-06') === -1);
check('Zahl aus Text', alsZahl('12,50') === 12.5 && alsZahl('abc') === null && alsZahl(0) === null);
check('Allergencodes aus freiem Text', allergenCodes('(a, c, g)').join('') === 'ACG');

// ---- 3b. Der Wochenwechsel am Freitagabend --------------------------------

const { montagDanach, naechsteWoche } = await import('../server/src/menueplan.mjs');
check('Montag nach einem Freitag ist der naechste Montag', montagDanach('2026-09-04') === '2026-09-07');
check('Montag nach einem Montag ist der Montag darauf', montagDanach('2026-08-31') === '2026-09-07');
check('Montag nach einem Sonntag ist der Tag danach', montagDanach('2026-09-06') === '2026-09-07');
const weiter = naechsteWoche(plan, '2026-09-04T20:00:00Z');
check('Die naechste Woche beginnt sieben Tage spaeter', weiter.montag === '2026-09-07');
check('Die Gerichte bleiben stehen', JSON.stringify(weiter.tage) === JSON.stringify(plan.tage));
check('A la carte bleibt stehen', weiter.alacarte.length === plan.alacarte.length);
check('Der Stand ist neu', weiter.stand === '2026-09-04T20:00:00Z');
check('Ohne Plan kein Entwurf', naechsteWoche(null) === null);

// ---- 4. Die hinterlegte Ersatzwoche ---------------------------------------
//
// Ohne Dienst zeigt die Webseite diese Datei. Sie muss durch dieselbe
// Pruefung wie ein Eintrag des Wirts - sonst zeigt die Seite ohne Dienst
// eine Karte, die der Dienst ablehnen wuerde.

const datei = JSON.parse(await readFile(path.join(root, 'site/data/menueplan.json'), 'utf8'));
const dateiPlan = normalisiereMenueplan(datei, datei.stand);
check('Ersatzwoche ist gueltig', dateiPlan.ok === true, JSON.stringify(dateiPlan));
check('Ersatzwoche hat alle fuenf Tage', dateiPlan.ok && dateiPlan.plan.tage.every(t => t.gerichte.length >= 1));
check('Ersatzwoche hat vital und vegetarisch', dateiPlan.ok && dateiPlan.plan.vital.length === 2);
check('Ersatzwoche hat a la carte', dateiPlan.ok && dateiPlan.plan.alacarte.length >= 8);
check('Ersatzwoche ist so gespeichert, wie sie geglaettet wird',
  dateiPlan.ok && JSON.stringify(dateiPlan.plan) === JSON.stringify(datei),
  'site/data/menueplan.json weicht von der geglaetteten Form ab - npm run sync:menueplan');

// ---- 5. Die QR-Ziele der Faltkarte ----------------------------------------
//
// Gedruckt heisst dauerhaft. Beide Ziele muessen auf der eigenen Domain
// liegen, und die erzeugten Codes muessen da sein.

const ziele = JSON.parse(await readFile(path.join(root, 'site/data/qr-ziele.json'), 'utf8'));
for (const name of ['events', 'takeaway']) {
  const ziel = ziele[name]?.url || '';
  // Die eigene Domain oder die Seite selbst - nie ein fremder Dienst.
  check(`QR-Ziel ${name} liegt auf der eigenen Seite`,
    // Eigene Domain, oder bis zum Umzug die Seite auf Cloudflare Pages
    // (github.io endet mit der Uebertragung des Repositorys, 01.10.).
    /^https:\/\/([\w-]+\.)*wirtschaft-dornbirn\.at\//.test(ziel) || /^https:\/\/wirtschaft-dornbirn\.pages\.dev\//.test(ziel), ziel);
  check(`QR-Ziel ${name} hat einen Text`, typeof ziele[name]?.text === 'string' && ziele[name].text.length > 5);
  try {
    const svg = await readFile(path.join(root, `site/assets/qr/${name}.svg`), 'utf8');
    check(`QR-Code ${name} ist ein SVG`, svg.startsWith('<svg'));
    check(`QR-Code ${name} traegt sein Ziel als Kommentar`, svg.includes(`<!-- ${ziel} -->`),
      'Ziel geaendert? npm run sync:qr');
  } catch {
    check(`QR-Code ${name} liegt bereit`, false, 'npm run sync:qr');
  }
}
for (const seite of ['site/mittagskarte.html', 'site/mittagskarte.js', 'site/menuekarte-falten.html']) {
  try { await access(path.join(root, seite)); } catch { check(`${seite} liegt bereit`, false); }
}
// Seit 29.12.2026: Gaeste lesen die Karte am Telefon in einer Spalte. Das
// Blatt, wie es aus dem Drucker kommt, zeigt dort nur die Wirt-Ansicht.
{
  const [html, js, wirt] = await Promise.all(['site/mittagskarte.html', 'site/mittagskarte.js', 'site/wirt.js']
    .map(seite => readFile(path.join(root, seite), 'utf8')));
  check('Am Telefon steht die Karte in einer Spalte', html.includes('<body class="lesen">')
    && /@media screen and \(max-width:1000px\)\{[^@]*\.lesen \.page\{display:block;width:auto/.test(html));
  const alsBlatt = /if \((\/.+\/)\.test\(location\.search\)\) document\.body\.classList\.remove\('lesen'\)/.exec(js)?.[1];
  const wege = [...wirt.matchAll(/mittagskarte\.html(\?\w+=)/g)].map(m => m[1]);
  check('Die Wirt-Ansicht zeigt das Blatt, wie es gedruckt wird', wege.length === 2 && Boolean(alsBlatt)
    && wege.every(w => new RegExp(alsBlatt.slice(1, -1)).test(`${w}1`)), wege.join(' '));
}

// ---- Die Woche schreibt sich fort (Jonas, 17.09.) -------------------------
// Bleibt der Plan liegen, sehen die Gaeste dieselben Gerichte mit dem Datum
// der laufenden Woche - und nie mehr "07. - 11. september" am 18.
{
  const alt = { ...plan, montag: '2026-09-07' };
  const f1 = fortgeschrieben(alt, '2026-09-18');                 // Freitag, eine Woche spaeter
  check('Vergangene Woche rueckt auf die laufende vor', f1.montag === '2026-09-14', f1.montag);
  check('Die Gerichte bleiben dieselben', f1.tage[0].gerichte[0].name === alt.tage[0].gerichte[0].name);
  check('Der urspruengliche Montag bleibt bekannt', f1.fortgeschriebenSeit === '2026-09-07');
  check('Der gespeicherte Plan wird nicht angefasst', alt.montag === '2026-09-07');
  const f2 = fortgeschrieben(alt, '2026-10-01');                 // drei Wochen spaeter
  check('Mehrere Wochen auf einmal', f2.montag === '2026-09-28', f2.montag);
  const f3 = fortgeschrieben({ ...plan, montag: '2026-09-14' }, '2026-09-18');
  check('Laufende Woche bleibt unveraendert', f3.montag === '2026-09-14' && !f3.fortgeschriebenSeit);
  const f4 = fortgeschrieben(alt, '2026-09-19');                 // Samstag: die kommende Woche zaehlt
  check('Am Wochenende gilt schon die kommende Woche', f4.montag === '2026-09-21', f4.montag);
  check('Ohne Plan kommt nichts', fortgeschrieben(null, '2026-09-18') === null);
}

// ---- An geschlossenen Tagen steht kein Gericht (27.12.2026) ----------------
// Die Karte, wie sie der Gast sieht: der echte Zeichner aus site/menuekarte.mjs
// auf einem Blatt, das nur den Text behaelt. Montag, 28.12.2026, 9 Uhr; Freitag
// der Woche ist Neujahr.
{
  const blatt = () => ({
    zeilen: [], append(...neu) { this.zeilen.push(...neu); },
    set textContent(text) { this.zeilen = text ? [text] : []; },
    get textContent() { return this.zeilen.map(z => z.textContent ?? z).join(' '); }
  });
  const quelle = (await readFile(path.join(root, 'site/menuekarte.mjs'), 'utf8')).replace(/^import .*$/gm, '').replace(/^export /gm, '');
  const { zeichneWoche } = new Function('istFeiertag', 'naechsterMittag', 'tagPlus', 'document', `${quelle}; return { zeichneWoche };`)(
    istFeiertag, naechsterMittag, tagPlus, { createElement: blatt });
  mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-28T09:00:00+01:00') });
  const karte = geschlossen => {
    const ziel = blatt();
    zeichneWoche(ziel, { ...plan, montag: '2026-12-28', geschlossen });
    return ziel.textContent;
  };
  const normal = karte([]);
  check('Am Feiertag steht kein Gericht', normal.includes('freitag:  mittags geschlossen') && !normal.includes('Rindsstreifen'), normal);
  check('An den anderen Tagen steht es', normal.includes('Cordon bleu') && normal.includes('Kalbsleber') && normal.includes('Lachsschnitte'));
  const einTag = karte(['2026-12-29']);
  check('Am zugesperrten Tag steht keines', einTag.includes('dienstag:  mittags geschlossen') && !/Kalbsleber|Käshörnle/.test(einTag) && einTag.includes('Cordon bleu'), einTag);
  const urlaub = karte(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-04', '2027-01-05', '2027-01-07', '2027-01-08']);
  check('Im Urlaub steht nur, wann es weitergeht', urlaub.endsWith('mittags geschlossen ab montag, 11. jänner, kochen wir wieder.') && !urlaub.includes('€'), urlaub);
  check('Die hinterlegte Ersatzwoche bleibt, wie sie ist', karte(undefined).includes('Rindsstreifen'));
  mock.timers.reset();
}

// Bis 27.12.2026 kannte das Formular die Vorschau nicht: nach dem
// Veroeffentlichen stand fuer immer "Wird veröffentlicht …" da.
{
  const wirt = await readFile(path.join(root, 'site/wirt.js'), 'utf8');
  check('Das Formular bekommt die Vorschau mit, die es danach neu laedt',
    /function verdrahteFormular\(ladeVorschau\)/.test(wirt) && !/verdrahteFormular\(\)/.test(wirt));
}

// Zusperren von-bis, und wer dann zu verstaendigen ist: die echten Funktionen
// der Wirt-Ansicht gegen einen Dienst, der nur eine Liste fuehrt.
{
  const wirt = await readFile(path.join(root, 'site/wirt.js'), 'utf8');
  const stueck = wirt.slice(wirt.indexOf('async function holeFrisch('), wirt.indexOf('/** Die Meldung nach dem Zusperren.'));
  const zu = new Set();
  let ausfallAb = '';
  const gast = { date: '2027-01-20', time: '12:00', guests: 2, status: 'offen', kontakt: { email: 'gast@example.org' } };
  const abgesagt = { ...gast, status: 'storniert', stornoGrund: 'Betriebsurlaub' };
  const { setzeTage, zuGaeste } = new Function('setzeTagZu', 'holeStand', 'hausToken', 'male', 'kurzTag', 'sag', 'heuteDatum',
    `let stand; let geschlossene = []; const uebernimmGeschlossene = tage => { geschlossene = tage; }; ${stueck}; return { setzeTage, zuGaeste };`)(
    async (_, tag, an) => {
      if (ausfallAb && tag >= ausfallAb) return null;
      if (an) zu.add(tag); else zu.delete(tag);
      return { ok: true, tage: [...zu].sort() };
    },
    async () => ({ stand: { parties: [
      gast, { ...gast, arrived: '12:01' }, { ...gast, date: '2027-01-25' },
      abgesagt, { ...abgesagt, absageOffen: true }, { ...abgesagt, date: '2027-01-25', kontakt: { telefon: '0660 0000000' } },
      { ...abgesagt, date: '2027-01-15', absageOffen: true }, { ...abgesagt, stornoGrund: null, kontakt: null }
    ] } }),
    () => '', () => {}, tag => tag, () => {}, () => '2027-01-18');
  const woche = ['2027-01-18', '2027-01-19', '2027-01-20', '2027-01-21', '2027-01-22'];
  check('Der Urlaub sperrt jeden Tag, nicht nur den ersten', await setzeTage(woche, true) === true && [...zu].join() === woche.join(), [...zu].join());
  const { absagen, anrufen } = zuGaeste();
  check('Abzusagen ist genau, wer an einem zugesperrten Tag noch kaeme', absagen.length === 1 && absagen[0] === gast, JSON.stringify(absagen));
  // Ohne Mail abgesagt, oder die Mail ging nicht hinaus. Nicht: wer selbst abgesagt
  // hat, wen die Mail erreicht hat, und was vorbei ist.
  check('Anzurufen ist genau, wen die Absage nicht erreicht hat', anrufen.map(eintrag => eintrag.date).join() === '2027-01-20,2027-01-25', JSON.stringify(anrufen));
  check('Oeffnen oeffnet alle', await setzeTage(woche, false) === true && zu.size === 0, [...zu].join());
  ausfallAb = '2027-01-20';
  check('Bricht die Verbindung mittendrin ab, sagt die Ansicht nicht, es sei alles zu', await setzeTage(woche, true) === false && zuGaeste().absagen.length === 0);
  check('Abgesagte stehen nicht unter den erwarteten', /const heute = amTag\.filter\(party => party\.status !== 'storniert'\)/.test(wirt));

  const karte = (await readFile(path.join(root, 'site/menuekarte.mjs'), 'utf8')).replace(/^import .*$/gm, '').replace(/^export /gm, '');
  const { ladePlan } = new Function('holeMenueplan', 'holeGeschlossen', `${karte}; return { ladePlan };`)(
    async () => ({ ok: true, plan }), async () => ({ ok: true, tage: woche }));
  check('Die Karte bekommt die geschlossenen Tage vom Dienst', (await ladePlan()).plan.geschlossen?.join() === woche.join());
}

// Das Tageskaestchen im Takeaway zeigt genau, was der Dienst an dem Tag
// verkauft. Bis 29.12.2026 stand nur das erste Gericht da, auch wenn es zwei
// gab, und auch eines, das es nur am Tisch gibt.
{
  const seite = await readFile(path.join(root, 'site/takeaway.js'), 'utf8');
  const stueck = seite.slice(seite.indexOf('async function zeigeWochengerichte('), seite.indexOf('/** Wird von zeigeTage() gesetzt'));
  const gericht = (name, takeaway = true) => ({ name, beilage: '', allergene: '', takeaway });
  const woche = {
    montag: '2027-01-11', preise: { mittag: 12.5, vital: 13.5 }, fenster: '', alacarte: [], alacarteFenster: '',
    tage: [[gericht('gulasch')], [gericht('kalbsleber'), gericht('käshörnle')], [gericht('backhendl', false), gericht('lasagne')], [gericht('fondue', false)], []]
      .map(gerichte => ({ gerichte })),
    vital: [{ titel: 'vital-gericht', ...gericht('lachs') }, { titel: 'vegi-gericht', ...gericht('maultaschen', false) }]
  };
  const element = () => ({ dataset: {}, kinder: [], append(...kinder) { this.kinder.push(...kinder); } });
  const zeige = new Function('holeMenueplan', 'document', 'alsPreis', `${stueck}; return zeigeWochengerichte;`)(
    async () => ({ ok: true, plan: woche }), { createElement: element }, wert => `€ ${wert}`);
  const knoepfe = Array.from({ length: 5 }, element);
  await zeige(knoepfe, '2027-01-11');
  knoepfe.forEach((knopf, i) => {
    const steht = knopf.kinder.map(zeile => zeile.kinder.map(teil => teil.textContent).join(' ')).join(', ');
    const verkauft = takeawayAusPlan(woche, `2027-01-${11 + i}`).gruppen.flatMap(gruppe => gruppe.gerichte)
      .map(eintrag => `${eintrag.name.replace(/^[\w-]+: /, '')} € ${eintrag.preis}`).join(', ');
    check(`Takeaway, Tag ${i + 1}: im Kaestchen steht, was es zu bestellen gibt`, steht === verkauft && steht.includes('lachs'), `${steht} / ${verkauft}`);
  });
  const zu = Object.assign(element(), { dataset: { zu: '' } });
  await zeige([zu], '2027-01-11');
  check('Takeaway: an einem geschlossenen Tag steht nichts', zu.kinder.length === 0);
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`Menüplan-Prüfung OK: Eintrag, Takeaway-Karte, Tageskästchen, Woche, Ersatzwoche, Fortschreibung, geschlossene Tage und QR-Ziele geprüft (${kennungen.length} Kennungen).`);
