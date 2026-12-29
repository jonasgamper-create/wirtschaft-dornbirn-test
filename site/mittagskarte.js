// Die Mittagskarte - EIN A4-Blatt, gefaltet, vier Seiten (Wunsch vom 04.09.).
// Dieselbe Seite fuer Gaeste zum Ansehen und fuer den Tisch zum Drucken: Vorderseite mit Logo und Woche, innen links
// die Wochengerichte und rechts A la carte - gegliedert wie die Mittagskarte
// des Hauses -, hinten zwei QR-Codes. Gesetzt aus demselben Menueplan wie
// Takeaway und Mittagskarte - eine Quelle, drei Blaetter.
//
// Die QR-Texte kommen aus data/qr-ziele.json, die Codes selbst liegen als
// fertige SVG-Dateien im Repo (scripts/build-qr.mjs) - gedruckt heisst
// dauerhaft, deshalb haengt hier nichts an einer Bibliothek im Browser.

import { ladePlan, legende, wochenText, zeichneAlacarte, zeichneFussnote, zeichneWoche } from './menuekarte.mjs?v=9b008833';

const byId = id => document.getElementById(id);

// Drucken ist Sache des Hauses (Jonas, 08.09.): der Knopf erscheint nur auf
// einem Geraet, das den Hausschluessel hat - also aus der Wirt-Ansicht
// heraus. Gaeste sehen die Karte, aber keinen Druckknopf; die Gerichte
// stehen ohnehin auf der Mittagstisch- und der Takeaway-Seite.
const imHaus = (() => {
  try { return Boolean(localStorage.getItem('wirtschaft-haus-token')); } catch { return false; }
})();
// iOS erzwingt beim Drucken eigene Raender: im Querformat ist der
// bedruckbare Bereich knapp unter 173 mm hoch (im Simulator am 04.09.
// gemessen). Ein Blatt von 196 mm wird dort in vier Seiten zerlegt. Am
// Telefon und am iPad bleibt deshalb die kleinere, gepruefte Groesse -
// am Rechner, wo wirklich gedruckt wird, nutzt die Karte das ganze Blatt.
const amApfelGeraet = /iPad|iPhone|iPod/.test(navigator.platform)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (amApfelGeraet) {
  const wurzel = document.documentElement.style;
  wurzel.setProperty('--druck-breite', '225mm');
  wurzel.setProperty('--druck-hoehe', '159mm');
  wurzel.setProperty('--druck-schrift', '7.16pt');
}

// Bis 1000 px Breite steht die Karte in einer Spalte zum Lesen. Das gefaltete
// Blatt sieht dort nur, wer aus der Wirt-Ansicht kommt: er will wissen, was
// aus dem Drucker kommt.
if (/[?&](blatt|vorschau)=/.test(location.search)) document.body.classList.remove('lesen');

/**
 * Das Blatt so verkleinern, dass es ins Fenster passt - nie vergroessern.
 */
const passeZoomAn = () => {
  // 40 px fuer den Rand des Behaelters links und rechts.
  const platz = document.documentElement.clientWidth - 40;
  // Nicht kleiner als 45 Prozent: am Telefon waere das Blatt sonst auf
  // 29 Prozent geschrumpft (322 px breit) und niemand koennte pruefen,
  // was er da druckt. Unterhalb dieser Grenze darf die Seite lieber
  // seitlich scrollen - dafuer traegt der Behaelter overflow-x.
  const zoom = Math.min(1, Math.max(0.45, platz / 1123));
  byId('blaetter').style.setProperty('--blatt-zoom', String(Math.floor(zoom * 1000) / 1000));
};
passeZoomAn();
addEventListener('resize', passeZoomAn, { passive: true });

const druckKnopf = byId('drucken');
if (imHaus) {
  druckKnopf.hidden = false;
  druckKnopf.addEventListener('click', () => window.print());
  const hinweis = byId('druckHinweis');
  if (hinweis) hinweis.hidden = false;
}

// Der Browser schreibt seine Kopfzeile aus dem Titel des Fensters. Der
// Titel nennt sonst Woche und Haus - im Ausdruck steht dann eine Zeile
// Kleingedrucktes ueber dem Blatt. Waehrend des Druckens heisst die Seite
// deshalb nur "menükarte"; danach traegt sie ihren Namen wieder, damit
// Lesezeichen und Tab-Leiste stimmen.
let titelVorherigen = '';
addEventListener('beforeprint', () => {
  titelVorherigen = document.title;
  document.title = 'menükarte';
});
addEventListener('afterprint', () => {
  if (titelVorherigen) document.title = titelVorherigen;
});

fetch('data/qr-ziele.json', { cache: 'no-store' })
  .then(antwort => antwort.json())
  .then(ziele => {
    if (ziele?.events?.text) byId('qrEventsText').textContent = ziele.events.text;
    if (ziele?.takeaway?.text) byId('qrTakeawayText').textContent = ziele.takeaway.text;
  })
  .catch(() => { /* die Texte im HTML stimmen als Vorgabe */ });

(async () => {
  const { plan, quelle } = await ladePlan('', { pdfErlaubt: false });
  if (quelle === 'datei' && !imHaus) {
    // Die Beispielwoche ist fuer das Haus. Gaeste lasen sie bis 27.12.2026 als
    // echte Karte, samt Datum vom August, sobald der Dienst kurz ausfiel.
    byId('blaetter').hidden = true;
    byId('meldung').hidden = false;
    return;
  }
  if (plan && quelle === 'datei') {
    // Noch kein Plan veroeffentlicht: die Vorschau zeigt die hinterlegte
    // Woche, damit man das Blatt sieht - gedruckt werden sollte sie so nicht.
    const hinweis = document.getElementById('leisteHinweis');
    if (hinweis) {
      hinweis.textContent = 'Noch kein Menüplan veröffentlicht – das ist die hinterlegte Beispielwoche. Erst in der Wirt-Ansicht veröffentlichen, dann drucken.';
      hinweis.dataset.art = 'hinweis';
    }
  }
  if (!plan) {
    byId('woche').textContent = 'Die Karte lässt sich gerade nicht laden – bitte den Menüplan in der Wirt-Ansicht veröffentlichen.';
    return;
  }
  const woche = wochenText(plan);
  document.title = `Mittagskarte ${woche} · Wirtschaft Dornbirn`;
  document.querySelectorAll('[data-woche]').forEach(el => { el.textContent = woche; });
  zeichneWoche(byId('woche'), plan);
  zeichneAlacarte(byId('alacarte'), plan);
  zeichneFussnote(byId('fuss'), plan);
  const text = legende(plan);
  if (text) {
    byId('legende').textContent = `allergene: ${text}`;
    byId('legende').hidden = false;
  }
  passeAnsBlattAn();
})();

/**
 * Die Faltkarte hat eine feste Groesse - was nicht draufpasst, wird beim
 * Drucken abgeschnitten. Mit der Karte vom 04.09. blieben rechts noch fuenf
 * Pixel Luft; eine Zeile mehr, und das letzte Gericht waere lautlos
 * verschwunden.
 *
 * Deshalb misst die Seite sich selbst und verkleinert die Schrift in kleinen
 * Schritten, bis beide Haelften passen - hoechstens bis 80 Prozent, darunter
 * waere die Karte am Tisch nicht mehr lesbar. Reicht auch das nicht, sagt
 * die Leiste es, statt still abzuschneiden.
 */
function passeAnsBlattAn() {
  const haelften = [...document.querySelectorAll('#innen .haelfte')];
  const innen = document.getElementById('innen');

  /**
   * Gemessen wird in Layout-Pixeln: die Seite IST im Layout ein A4-Blatt
   * (1123 x 794), auch wenn sie am Bildschirm verkleinert dargestellt wird.
   * clientHeight und scrollHeight liefern beide diese Layout-Werte -
   * getBoundingClientRect dagegen die verkleinerte Darstellung, was die
   * Messung von der Fensterbreite abhaengig gemacht haette. In der
   * Lesefassung liegt kein Blatt da: fuer die Messung kurz hinlegen, sonst
   * waere ein Ausdruck vom Telefon unten abgeschnitten.
   */
  // Nicht nur die Haelfte messen, auch jede Gruppe darin: die Gruppe ist ein
  // Flex-Kind mit min-height:0 und darf schrumpfen - ihre Zeilen laufen dann
  // ueber die Fusszeile, waehrend die Haelfte selbst nie "zu voll" wird
  // (gesehen 22.09.: a la carte 696 von 649 px, Schrift blieb bei 100 %).
  const zuVoll = () => haelften.some(h => h.scrollHeight > h.clientHeight + 1
    || [...h.querySelectorAll('.gruppe')].some(g => g.scrollHeight > g.clientHeight + 1));
  let stufe = 1;
  const messen = () => {
    const lesen = document.body.classList.contains('lesen');
    const stelle = scrollY;
    document.body.classList.remove('lesen');
    // Bis 72 Prozent darf die Schrift schrumpfen. Das ist auf A5 immer noch
    // gut lesbar (7 statt 10 pt fuer die Gerichtsnamen) und faengt eine
    // laengere Woche ab, ohne dass jemand etwas tun muss.
    // Nicht die Schriftgroesse selbst setzen, sondern die Stufe: im Druck ist
    // das Blatt kleiner als am Bildschirm und rechnet mit einem eigenen
    // Ausgangswert. Eine feste Punktzahl aus der Bildschirmmessung haette
    // ihn ueberschrieben - die gedruckte Karte waere um ein Viertel zu gross
    // aus dem Drucker gekommen.
    while (zuVoll() && stufe > 0.72) {
      stufe = Math.round((stufe - 0.02) * 100) / 100;
      innen.style.setProperty('--karte-stufe', String(stufe));
    }
    const hinweis = document.getElementById('leisteHinweis');
    if (imHaus && zuVoll() && hinweis) {
      hinweis.textContent = 'Achtung: Die Karte ist zu lang für ein Blatt. Bitte in der Wirt-Ansicht ein paar Gerichte '
        + 'entfernen – sonst fehlt beim Drucken das Ende.';
      hinweis.dataset.art = 'warnung';
    }
    // Kommt die Schrift spaet, liest schon jemand: an derselben Stelle weiter.
    if (lesen) {
      document.body.classList.add('lesen');
      scrollTo(0, stelle);
    }
  };

  // Kein requestAnimationFrame: liegt die Seite im Hintergrund (Vorschau,
  // zweiter Tab), laeuft die Bildschleife nicht - die Karte bliebe dann
  // ungemessen und liefe beim Drucken ueber. Schriften abwarten, dann messen.
  const start = () => setTimeout(messen, 60);
  if (document.fonts?.ready) document.fonts.ready.then(start);
  else start();
}
