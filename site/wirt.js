// Die einfache Wirt-Ansicht, gebaut wie die besten Service-Apps: drei Zahlen
// oben, darunter EINE chronologische Liste des Tages - Reservierungen und
// Abholungen gemischt, je Zeile ein grosser Statusknopf. Sie rechnet nichts
// selbst aus, was der Dienst besser weiss: Tische vergibt der Server, damit
// zwei Handys nie denselben letzten Tisch erwischen.

import {
  apiAdresse, bleibVerbunden, hausToken, holeKarteInfo, holeKuechenzettel, holeMenueplan, holeStand, karteAdresse,
  loescheMenueplan, rueckeWocheVor, sendeMenueplan,
  leereTag, legeEinfach, loescheKarte, schluesselAusAdresse, sendeAktion, sendePlan,
  sendeKarte, sendeLaufkunde, sendeTakeawayAktion, sendeTakeawayKarte,
  holeEigeneEvents, holeGeschlossen, holeOeffnung, legeEigenesEvent, loescheEigenesEvent, sageTagAb, sendeTischsperre, setzeOeffnung, setzeTagZu,
  holeHausPush, holePushSchluessel, meldeHausPushAb, meldeHausPushAn,
  legeZeitsperre, loescheZeitsperre, setzeAnnahme,
  setzeFertigWer, setzeToken,
  stelleTagWiederHer,
  holeTermine, legeEventWartelisteEintrag, sendeEventWartelisteAktion,
  frischeWarteliste, gibAbendHer, nimmAbendAuf, sendeMittagWartelisteAktion,
  holeHinweis, setzeHinweis, sendeAnfrageAktion,
  brecheMailversandAb, holeMailversand, mailversandZurueck, pruefeMailversand, schickeJetzt, seheMailversandNach, stelleMailversandUm
} from './haus-api.js?v=cb396279';
import { liesMenueplan, stellePlanWoche, zeichneMenueplan, zeigeTageslage } from './wirt-menueplan.mjs?v=6828d7ee';
import { liesAnsicht, setzeHeuteZahl, setzeWartelisteZahl, verdrahteReiter, wendeAn, zeichneEinstellungen } from './wirt-ansicht.mjs?v=f17ee0d8';
import { istOffenerTag, mittageZwischen, naechsterOffenerTag, zeitraeume } from './feiertage.mjs?v=e093f2cb';
import { buildFloorplan } from './floorplan-layout.mjs?v=7911e18a';
import { planMitTischen, setzeAnzahl, zaehleGroessen } from './tisch-anzahlen.mjs?v=11ecb06c';
import { durationFor, occupiesAt } from './table-assignment.mjs?v=2dead16d';

const byId = id => document.getElementById(id);
const pad = zahl => String(zahl).padStart(2, '0');
// Welchen Tag die Liste zeigt. Normal: heute. Mit ?tag=2026-09-07 in der
// Adresse einen anderen Tag - so sieht der Wirt am Freitag die
// Vorbestellungen fuer Montag, und so laesst sich die Ansicht pruefen, wenn
// die Wirtschaft zu hat. Die Uhrzeit bleibt die echte: "ueberfaellig" und
// "frei gegen" rechnen mit der Wanduhr, nicht mit dem gewaehlten Tag.
const datumPlus = (datum, tage) => {
  const d = new Date(`${datum}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + tage);
  return d.toISOString().slice(0, 10);
};
const heuteDatum = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
// Zugesperrte Tage kennt nur der Dienst; bis er antwortet, gelten Werktage.
let geschlossene = [];
let zuAbruf = 0;
// Wie viele Handgriffe beim Zusperren laufen oder warten (nacheinander, unten).
let zuOffen = 0;

/** Holt die zugesperrten Tage. Kommt inzwischen etwas Neueres, zaehlt nur das. */
async function ladeGeschlossene() {
  zuAbruf += 1;
  const nummer = zuAbruf;
  const antwort = await holeGeschlossen();
  if (nummer === zuAbruf && !zuOffen) uebernimmGeschlossene(antwort?.tage || geschlossene);
}

/** Malt alles neu, was an den zugesperrten Tagen haengt - wenn sich etwas geaendert hat. */
function uebernimmGeschlossene(tage) {
  zuAbruf += 1;
  const bekannt = byId('tagWahl').children.length && String(tage) === String(geschlossene);
  geschlossene = tage;
  if (bekannt) return;
  maleTagleiste();
  schreibTagZeile();
  male();
  zeigeTageslage(byId('planForm'), heuteDatum(), geschlossene);
}

/**
 * Der Leittag: der Tag, um den es gerade geht. Bis 15:00 ist das heute
 * (wenn heute gekocht wird), danach der naechste offene Tag - der Mittag ist
 * vorbei, und was jetzt hereinkommt, ist fuer morgen (Jonas, 06.09.). Am
 * Wochenende und an Feiertagen zeigt die App so nie ins Leere.
 *
 * Wird mitten im Mittag zugesperrt, bleibt heute stehen, solange noch jemand
 * sitzt, kommt oder abholt - sonst waeren "Fertig" und "Abgeholt" weg.
 */
const SPRUNG_UM = '15:00';
const leitTag = () => {
  const d = new Date();
  const heute = heuteDatum();
  const zeit = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const nochWer = geschlossene.includes(heute) && [...(stand?.parties || []), ...(stand?.takeaway || [])]
    .some(eintrag => eintrag.date === heute && !eintrag.left && !['storniert', 'abgeholt'].includes(eintrag.status));
  if (zeit < SPRUNG_UM && (istOffenerTag(heute, geschlossene) || nochWer)) return heute;
  return naechsterOffenerTag(datumPlus(heute, 1), geschlossene);
};

// '' heisst Leittag. Ein anderer Tag kommt aus der Adresse oder aus der
// Tagesleiste und steht danach auch in der Adresse - so ueberlebt die Wahl
// ein Neuladen, und ein Link "zeig mir Montag" laesst sich weitergeben.
let gewaehlterTag = (() => {
  const wert = new URLSearchParams(window.location.search).get('tag') || '';
  // Vorbei ist vorbei: beim Neuladen stuende sonst gestern als "heute" da.
  return /^\d{4}-\d{2}-\d{2}$/.test(wert) && wert >= heuteDatum() ? wert : '';
})();
const jetzt = () => {
  const d = new Date();
  return {
    datum: gewaehlterTag || leitTag(),
    zeit: `${pad(d.getHours())}:${pad(d.getMinutes())}`
  };
};

let stand = null;
let korbSeit = null;

start();

async function start() {
  schluesselAusAdresse();
  if (!(await apiAdresse())) {
    byId('verbindungText').textContent = 'Kein Dienst eingetragen';
    byId('zahlErwartet').textContent = '–';
    return;
  }

  // Kein Schluessel: anmelden statt einer Ansicht, die sich nur nicht
  // verbinden kann. Vom Homescreen ist das der Regelfall - iOS gibt einer
  // installierten App einen eigenen Speicher, und der Link mit #k= wurde
  // in Safari geoeffnet.
  if (!hausToken()) { zeigeAnmelden(); return; }

  schreibTagZeile();
  verdrahteTagwahl();

  // Erst der letzte bekannte Stand, dann der offene Draht. So steht sofort
  // etwas da, auch wenn der Draht eine Sekunde braucht.
  const [erster] = await Promise.all([holeStand(hausToken()), ladeGeschlossene()]);
  // Der gespeicherte Schluessel gilt nicht mehr - der Hausschluessel wurde
  // geaendert (17.11.2026). Ohne das hier haengt die App endlos bei
  // "verbinde neu", und eine Homescreen-App hat keine Adresszeile fuer den
  // neuen Link. Also wieder anmelden lassen. Der alte Wert bleibt liegen, bis
  // ein neuer angenommen ist: ein kurzer Aussetzer beim Ausrollen sperrt so
  // niemanden dauerhaft aus.
  if (erster?.grund === 'token') { zeigeAnmelden(); return; }
  if (erster?.stand) { stand = erster.stand; male(); }

  bleibVerbunden(hausToken() || 'offen', neuerStand => {
    stand = neuerStand;
    male();
    // Vielleicht hat ein anderes Geraet zugesperrt oder den Menueplan geaendert.
    ladeGeschlossene();
    ladePlan();
    frischeMailAusgang();
  }, zustand => {
    byId('verbindung').dataset.zustand = zustand;
    byId('verbindungText').textContent = zustand === 'verbunden' ? 'Live verbunden' : 'Getrennt – verbinde neu …';
  });

  // Die Uhr laeuft weiter, auch wenn nichts passiert: nach der Essenszeit
  // wird ein Tisch von selbst frei, und die Zahlen muessen mitgehen.
  setInterval(male, 60 * 1000);

  verdrahteHeuteListe();
  verdrahteBlatt();
  verdrahteNeueReservierung();
  verdrahteLaufkundschaft();
  verdrahteTagLeeren();
  verdrahteAnsicht();
  verdrahteKarten();
  verdrahteMenueplan();
  verdrahteZettel();
  verdrahteFertigWer();
  verdrahteEigeneEvents();
  verdrahteSperren();
  verdrahteZu();
  verdrahteOeffnung();
  verdrahteHinweis();
  verdrahteMailversand();
  verdrahteBestand();
  verdrahtePush();
  verdrahteAnnahme();
  verdrahteUnterreiter();
  verdrahteWarteliste();
  verdrahteAbende();
}

// ---- Online-Reservierungen: Tag voll, Zeiten blockieren --------------------
//
// Das Reservierungsmodell seit 06.09.: keine Tischautomatik, die Grenze
// setzt der Wirt. Alles bezieht sich auf den gewaehlten Tag der Leiste.
// Der Stand kommt ueber den Draht, deshalb malt male() den Kasten mit.

function zeichneAnnahme() {
  const kasten = byId('annahmeStand');
  if (!kasten || !stand) return;
  const datum = jetzt().datum;
  const annahme = stand.annahme || { voll: [], sperren: [] };
  const voll = annahme.voll.includes(datum);
  const tagText = new Date(`${datum}T12:00:00`).toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'long' });
  const sperrenHeute = annahme.sperren.filter(sp => sp.datum === datum).length;
  const kurz = byId('annahmeKurz');
  if (kurz) {
    kurz.textContent = voll ? 'voll gemeldet' : sperrenHeute ? `${sperrenHeute} ${sperrenHeute === 1 ? 'Zeit' : 'Zeiten'} blockiert` : 'online offen';
    kurz.dataset.zustand = voll ? 'voll' : sperrenHeute ? 'teils' : 'offen';
  }
  byId('annahmeVoll').textContent = voll ? 'Wieder annehmen' : 'Tag voll melden';
  byId('annahmeVoll').classList.toggle('rot', voll);
  kasten.textContent = voll
    ? `Voll gemeldet: online kommt für ${tagText} keine Reservierung mehr an. Gäste lesen „alles belegt, bitte anrufen“.`
    : `Online werden für ${tagText} Reservierungen angenommen. Was du selbst einträgst, geht immer.`;

  const liste = byId('sperrenListe');
  liste.textContent = '';
  for (const sperre of annahme.sperren.filter(sp => sp.datum === datum)) {
    const li = document.createElement('li');
    const text = document.createElement('span');
    text.textContent = `${sperre.von}–${sperre.bis} blockiert`;
    const weg = document.createElement('button');
    weg.type = 'button';
    weg.className = 'knopf leise klein';
    weg.textContent = 'aufheben';
    weg.addEventListener('click', async () => {
      weg.disabled = true;
      const antwort = await loescheZeitsperre(hausToken(), sperre);
      if (!antwort?.ok) { weg.disabled = false; sag('annahmeInfo', 'Das hat nicht geklappt – bitte noch einmal.', 'fehler'); }
    });
    li.append(text, weg);
    liste.append(li);
  }
}

function verdrahteAnnahme() {
  const knopf = byId('annahmeVoll');
  const form = byId('sperreForm');
  if (!knopf || !form) return;
  knopf.addEventListener('click', async () => {
    knopf.disabled = true;
    const datum = jetzt().datum;
    const voll = !(stand?.annahme?.voll || []).includes(datum);
    const antwort = await setzeAnnahme(hausToken(), { datum, voll });
    knopf.disabled = false;
    if (!antwort?.ok) return sag('annahmeInfo', 'Das hat nicht geklappt – bitte noch einmal.', 'fehler');
    sag('annahmeInfo', voll ? 'Gemeldet – online ist der Tag zu.' : 'Online wieder offen.', 'gut');
  });
  form.addEventListener('submit', async ereignis => {
    ereignis.preventDefault();
    const von = byId('sperreVon').value;
    const bis = byId('sperreBis').value;
    if (!von || !bis || von >= bis) return sag('annahmeInfo', 'Bitte eine Zeit von–bis wählen, bis nach von.', 'fehler');
    const antwort = await legeZeitsperre(hausToken(), { datum: jetzt().datum, von, bis });
    if (!antwort?.ok) return sag('annahmeInfo', 'Das hat nicht geklappt – bitte noch einmal.', 'fehler');
    form.reset();
    sag('annahmeInfo', `${von}–${bis} blockiert – online nicht mehr wählbar.`, 'gut');
  });
}

// ---- Klingeln bei neuer Bestellung -----------------------------------------
//
// Web Push fuers Haus, gebaut wie die Abholmeldung des Gastes (takeaway.js):
// der Service Worker wirt-sw.js liegt neben dieser Seite, die Anmeldung geht
// mit dem Hausschluessel an den Dienst, und die Meldung selbst holt sich der
// Worker dort - ueber Apple und Google laeuft nur ein leeres Anklopfen.
//
// iOS erlaubt Meldungen nur der App vom Homescreen. Im Safari-Tab gibt es
// dort keinen Knopf, sondern den Hinweis - ein Knopf, der nichts tut, waere
// schlimmer als keiner.

const SW_DATEI = 'wirt-sw.js?v=96460eb3';

const schluesselAlsBytes = text => {
  const roh = atob(text.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(text.length / 4) * 4, '='));
  return Uint8Array.from(roh, zeichen => zeichen.charCodeAt(0));
};

async function verdrahtePush() {
  const an = byId('pushAn');
  const aus = byId('pushAus');
  const hinweis = byId('pushHinweis');
  if (!an || !aus) return;
  const sagPush = (text, art = '') => sag('pushInfo', text, art);

  const istIos = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const installiert = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const kann = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

  if (!kann || (istIos && !installiert)) {
    an.hidden = true;
    hinweis.textContent = istIos
      ? 'Auf dem iPhone klingelt nur die App vom Homescreen: in Safari auf „Teilen“ und „Zum Home-Bildschirm“ tippen, dann dort anmelden.'
      : 'Dieser Browser kann keine Meldungen im Hintergrund zeigen.';
    return;
  }

  const zeige = angemeldet => { an.hidden = angemeldet; aus.hidden = !angemeldet; };

  // Steht dieses Geraet schon auf der Liste? Der Browser weiss es.
  try {
    const worker = await navigator.serviceWorker.getRegistration(SW_DATEI);
    const anmeldung = await worker?.pushManager.getSubscription();
    zeige(Boolean(anmeldung));
  } catch { zeige(false); }

  an.addEventListener('click', async () => {
    an.disabled = true;
    try {
      // Die Erlaubnis MUSS aus einem echten Tippen kommen.
      const erlaubnis = await Notification.requestPermission();
      if (erlaubnis !== 'granted') {
        an.disabled = false;
        return sagPush('Ohne Erlaubnis kein Klingeln – die Liste hier zeigt Neues trotzdem, solange die App offen ist.', 'warnung');
      }
      const schluessel = await holePushSchluessel();
      if (!schluessel?.schluessel) throw new Error('kein Schluessel');

      const worker = await navigator.serviceWorker.register(SW_DATEI);
      await navigator.serviceWorker.ready;
      const anmeldung = await worker.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: schluesselAlsBytes(schluessel.schluessel)
      });
      const gespeichert = await meldeHausPushAn(hausToken(), {
        endpunkt: anmeldung.endpoint,
        geraet: navigator.platform || ''
      });
      if (!gespeichert?.ok) throw new Error(gespeichert?.grund || 'abgelehnt');

      (worker.active || navigator.serviceWorker.controller)?.postMessage({
        art: 'merke',
        daten: {
          token: hausToken(),
          api: await apiAdresse(),
          seite: `${location.origin}${location.pathname}`,
          symbol: new URL('assets/icons/favicon-180.png', location.href).href
        }
      });
      zeige(true);
      sagPush(`Passt – dieses Gerät klingelt. ${gespeichert.anzahl > 1 ? `Insgesamt ${gespeichert.anzahl} Geräte.` : ''}`.trim(), 'gut');
    } catch {
      sagPush('Das hat nicht geklappt. Bitte noch einmal – oder die App vom Homescreen öffnen.', 'fehler');
    }
    an.disabled = false;
  });

  aus.addEventListener('click', async () => {
    aus.disabled = true;
    try {
      const worker = await navigator.serviceWorker.getRegistration(SW_DATEI);
      const anmeldung = await worker?.pushManager.getSubscription();
      const endpunkt = anmeldung?.endpoint || '';
      await anmeldung?.unsubscribe();
      (worker?.active || navigator.serviceWorker.controller)?.postMessage({ art: 'vergiss' });
      if (endpunkt) await meldeHausPushAb(hausToken(), endpunkt);
    } catch { /* Abmelden darf nie haengen bleiben */ }
    aus.disabled = false;
    zeige(false);
    sagPush('Erledigt – dieses Gerät klingelt nicht mehr.', 'gut');
  });

  // Wie viele Geraete im Haus klingeln - eine Zeile, die den Zustand erklaert.
  const stand = await holeHausPush(hausToken());
  if (stand?.ok && stand.anzahl > 0) {
    hinweis.textContent = `${stand.anzahl === 1 ? 'Ein Gerät' : `${stand.anzahl} Geräte`} im Haus ${stand.anzahl === 1 ? 'klingelt' : 'klingeln'} bei neuer Bestellung oder Reservierung.`;
  }
}

/**
 * Meldet der Wirt fertig? Die Einstellung kommt vom Dienst - dieselbe Quelle
 * wie in der Kueche, damit der Knopf nie an zwei Stellen gleichzeitig steht
 * oder an keiner. Kein Wert heisst Kueche, so war es vor dem Schalter.
 */
const wirtDarfFertig = () => {
  const wer = stand?.fertigWer || 'kueche';
  return wer === 'wirt' || wer === 'beide';
};

/**
 * Der Schalter fuer die Zustaendigkeit. Drei Knoepfe statt eines Haekchens,
 * weil es drei Faelle sind und keiner davon "an oder aus" heisst.
 */
function verdrahteFertigWer() {
  const wahl = document.querySelector('.fertig-wahl');
  if (!wahl) return;

  // Nicht "male" nennen: so heisst schon die Funktion, die die ganze
  // Tagesliste zeichnet - und die wird hier gebraucht.
  const zeichne = () => {
    if (wahl.dataset.aendert) return;
    const wer = stand?.fertigWer || 'kueche';
    for (const knopf of wahl.querySelectorAll('[data-wer]')) {
      knopf.setAttribute('aria-pressed', String(knopf.dataset.wer === wer));
    }
  };
  zeichne();
  setInterval(zeichne, 4000);

  wahl.addEventListener('click', async event => {
    const knopf = event.target.closest('[data-wer]');
    if (!knopf) return;
    const gewuenscht = knopf.dataset.wer;
    wahl.dataset.aendert = '1';
    sag('fertigInfo', 'Einen Moment …');
    const antwort = await setzeFertigWer(hausToken(), gewuenscht);
    delete wahl.dataset.aendert;
    if (!antwort?.ok) {
      zeichne();
      return sag('fertigInfo', 'Das hat nicht geklappt – bitte noch einmal.', 'fehler');
    }
    // Der Draht bringt den neuen Stand, aber der Knopf soll sofort umspringen -
    // und die Tagesliste braucht ihn auch, damit "Essen fertig" erscheint.
    if (stand) stand.fertigWer = gewuenscht;
    zeichne();
    male();
    sag('fertigInfo', {
      kueche: 'Die Küche meldet fertig. Am Tresen siehst du den Stand, aber ohne Knopf.',
      wirt: 'Du meldest fertig. Der Küchenbildschirm zeigt nur noch an, was läuft.',
      beide: 'Küche und Tresen dürfen fertigmelden – wer zuerst drückt, zählt.'
    }[gewuenscht], 'gut');
  });
}


/**
 * Der Kuechenzettel. Er beantwortet die Frage vor dem Einkauf: wie viel
 * kochen wir heute? Erst beim Aufklappen geholt - im Mittagslaerm braucht
 * niemand eine Zahl, nach der er nicht gefragt hat.
 */
function verdrahteZettel() {
  const kasten = byId('zettelKasten');
  if (!kasten) return;

  async function male() {
    if (!kasten.open) return;
    const antwort = await holeKuechenzettel(hausToken(), jetzt().datum);
    const liste = byId('zettelListe');
    liste.textContent = '';
    if (!antwort?.ok) {
      byId('zettelKopf').textContent = 'Die Zahlen sind gerade nicht erreichbar.';
      byId('zettelFuss').textContent = '';
      return;
    }
    if (!antwort.zeilen.length) {
      byId('zettelKopf').textContent = 'Noch keine Gerichte veröffentlicht – trag oben die Karte ein.';
      byId('zettelFuss').textContent = '';
      return;
    }
    byId('zettelKopf').textContent = `${antwort.erwarteteGaeste} Gäste erwartet, `
      + `${antwort.bestelltGesamt} Portion(en) schon als Takeaway bestellt.`;
    for (const zeile of antwort.zeilen) {
      const eintrag = document.createElement('li');
      const name = document.createElement('b');
      name.textContent = zeile.name;
      const zahl = document.createElement('span');
      zahl.className = 'zettel-zahl';
      zahl.textContent = `${zeile.empfohlen}`;
      const dazu = document.createElement('small');
      // Was Tatsache ist, steht getrennt von dem, was gerechnet wurde.
      dazu.textContent = zeile.bestellt
        ? `davon ${zeile.bestellt} fix bestellt · ${zeile.anteil} % Anteil bisher`
        : `${zeile.anteil} % Anteil bisher`;
      eintrag.append(zahl, name, dazu);
      liste.append(eintrag);
    }
    byId('zettelFuss').textContent = antwort.ausErfahrung
      ? `Verteilung aus ${antwort.grundlage} bisher bestellten Portionen. Ein Richtwert, keine Bestellung.`
      : 'Noch keine Erfahrungswerte – bis dahin gleichmäßig verteilt. Je mehr Takeaway läuft, desto genauer wird der Zettel.';
  }

  kasten.addEventListener('toggle', male);
  // Offen gelassen heisst mitlaufen: kommt eine Bestellung herein, stimmt
  // die Zahl sonst schon nach zehn Minuten nicht mehr.
  setInterval(male, 2 * 60 * 1000);
}

// ---- Neue Buchungen hoerbar machen -----------------------------------------
//
// Im Mittagslaerm geht Stilles unter: eine neu eingegangene Online-Buchung
// klingt kurz und leuchtet in der Liste, bis ihre Zeile angetippt wird.
// Der Ton braucht eine erste Beruehrung der Seite - Browserregel, keine Wahl.

const gesehen = new Set();
const neue = new Set();
let erstesMal = true;
let tonKontext = null;

document.addEventListener('pointerdown', () => {
  if (!tonKontext && window.AudioContext) tonKontext = new AudioContext();
  tonKontext?.resume?.();
}, { once: true });

function klingle() {
  if (!tonKontext || tonKontext.state !== 'running') return;
  const oszillator = tonKontext.createOscillator();
  const laut = tonKontext.createGain();
  oszillator.frequency.value = 880;
  laut.gain.setValueAtTime(0.0001, tonKontext.currentTime);
  laut.gain.exponentialRampToValueAtTime(0.12, tonKontext.currentTime + 0.02);
  laut.gain.exponentialRampToValueAtTime(0.0001, tonKontext.currentTime + 0.35);
  oszillator.connect(laut).connect(tonKontext.destination);
  oszillator.start();
  oszillator.stop(tonKontext.currentTime + 0.4);
}

/** Merkt sich, was schon da war - alles Neue leuchtet und klingt. */
function merkeNeue(heute, takeaway) {
  const alle = [...heute.map(p => p.id), ...takeaway.map(b => b.id)];
  if (erstesMal) {
    alle.forEach(id => gesehen.add(id));
    erstesMal = false;
    return;
  }
  let frisch = 0;
  for (const id of alle) {
    if (gesehen.has(id)) continue;
    gesehen.add(id);
    neue.add(id);
    frisch += 1;
  }
  if (frisch) klingle();
}

function sag(wo, text, art = '') {
  const ziel = byId(wo);
  ziel.textContent = text;
  if (art) ziel.dataset.art = art; else delete ziel.dataset.art;
}

// ---- Welcher Tag -------------------------------------------------------------
//
// Heute und die naechsten offenen Tage als Leiste. Am Freitag sieht die
// Kueche damit die Vorbestellungen fuer Montag; an einem Samstag zeigt die
// Ansicht nicht ins Leere, sondern einen Tipp weiter den Montag.

function schreibTagZeile() {
  const datum = jetzt().datum;
  const heute = heuteDatum();
  const wann = datum === heute ? 'Heute Mittag ·' : datum === datumPlus(heute, 1) ? 'Morgen Mittag ·' : 'Mittag am';
  byId('tagZeile').textContent = `${wann} ${new Date(`${datum}T12:00:00`).toLocaleDateString('de-AT', {
    weekday: 'long', day: 'numeric', month: 'long'
  })}`;
}

// Fuenf offene Tage ab dem Leittag - eine Arbeitswoche, Montag bis
// Freitag. Bis 15:00 steht der heutige Tag vorne, danach der naechste.
function maleTagleiste() {
  const leiste = byId('tagWahl');
  const start = leitTag();
  const tage = [{ datum: start }];
  let cursor = start;
  while (tage.length < 5) {
    const naechster = naechsterOffenerTag(datumPlus(cursor, 1), geschlossene);
    if (!naechster || naechster === cursor) break;
    tage.push({ datum: naechster });
    cursor = naechster;
  }
  // Ein Tag aus der Adresse, der nicht in der Leiste steht, bekommt einen
  // eigenen Knopf - sonst zeigte die Liste einen Tag, den keine Leiste nennt.
  if (gewaehlterTag && !tage.some(t => t.datum === gewaehlterTag)) tage.push({ datum: gewaehlterTag });

  leiste.textContent = '';
  const gezeigt = jetzt().datum;
  for (const tag of tage) {
    const knopf = document.createElement('button');
    knopf.type = 'button';
    knopf.className = 'tag-chip';
    knopf.dataset.datum = tag.datum;
    // Ein Knopf, eine Zeile: Wochentag und Datum, "mo 07.09." - fuenf
    // davon nebeneinander, klein genug fuer 390 px (Jonas, 06.09.: alle
    // Tage in einer Zeile, nichts gestapelt). Beides sind eigene Elemente:
    // der Wochentag traegt die Farbe, das Datum steht ruhiger daneben.
    // Zusammengesetzt statt aus der Landessprache geholt - `toLocaleDate`
    // liefert je nach Browser "Mo., 07.09." oder "Mo, 07.09.", und das
    // Wegschneiden der Punkte machte daraus "mo 0709.".
    const teile = tagesTeile(tag.datum);
    const wochentag = document.createElement('b');
    wochentag.textContent = teile.wochentag;
    const datumsteil = document.createElement('span');
    datumsteil.textContent = teile.datum;
    knopf.append(wochentag, datumsteil);
    if (tag.datum === heuteDatum()) knopf.dataset.heute = '';
    if (!istOffenerTag(tag.datum, geschlossene)) knopf.dataset.zu = '';
    knopf.setAttribute('aria-pressed', String(tag.datum === gezeigt));
    leiste.append(knopf);
  }
}

// Fuer welchen Tag zuletzt gemalt wurde.
let gemalterTag = heuteDatum();
let gemalterLeittag = '';

/**
 * Um 15:00 springt die Leiste auf den naechsten Tag, um Mitternacht beginnt ein
 * neuer - auch wenn die App seit gestern offen ist. Bis 27.12.2026 blieben dann
 * "heute", der Knopf "kein mittag" und das Feld "Von" am alten Tag stehen, und
 * wer zusperrte, sperrte gestern. Laeuft vor jedem Malen, also jede Minute.
 */
function folgeDemTag() {
  const heute = heuteDatum();
  const vorher = gemalterLeittag;
  const neuerTag = heute !== gemalterTag;
  if (!neuerTag && leitTag() === vorher) return;
  // Was gestern jemand gewaehlt hat und vorbei ist, bleibt nicht stehen.
  if (neuerTag && gewaehlterTag < heute) waehleTag('');
  gemalterTag = heute;
  gemalterLeittag = leitTag();
  maleTagleiste();
  schreibTagZeile();
  // Im Formular zum Zusperren steht der Leittag, bis dort jemand etwas anderes
  // eintraegt. Eben zugesperrt, bleibt er stehen: ein zweiter Tipp sperrt sonst
  // gleich den naechsten Tag mit.
  const von = byId('zuVon');
  von.min = heute;
  if (von.value < heute || (!geschlossene.includes(vorher) && von.value === vorher && byId('zuBis').value === vorher)) stelleZeitraum(gemalterLeittag);
  if (!neuerTag) return;
  delete byId('planForm').dataset.gewaehlt;
  planFolgt();
  ladeGeschlossene();
  ladePlan();
}

/** Merkt sich den Tag, auch in der Adresse. Der Leittag braucht keine Wahl. */
function waehleTag(datum) {
  gewaehlterTag = datum === leitTag() ? '' : datum;
  const adresse = new URL(window.location.href);
  if (gewaehlterTag) adresse.searchParams.set('tag', gewaehlterTag);
  else adresse.searchParams.delete('tag');
  window.history.replaceState(null, '', adresse);
}

function verdrahteTagwahl() {
  const leiste = byId('tagWahl');
  if (!leiste) return;
  // Im Hintergrund steht die Uhr der App still: beim Zurueckkommen sofort nachsehen.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) male(); });

  leiste.addEventListener('click', ereignis => {
    const knopf = ereignis.target.closest('.tag-chip');
    if (!knopf) return;
    waehleTag(knopf.dataset.datum);
    for (const k of leiste.querySelectorAll('.tag-chip')) {
      k.setAttribute('aria-pressed', String(k.dataset.datum === jetzt().datum));
    }
    schreibTagZeile();
    male();
  });
}

const WOCHENTAGE_KURZ = ['so', 'mo', 'di', 'mi', 'do', 'fr', 'sa'];

/** Wochentag und Datum eines Tages, getrennt: { wochentag: 'fr', datum: '11.09.' } */
function tagesTeile(datum) {
  const tag = new Date(`${datum}T12:00:00`);
  const zwei = zahl => String(zahl).padStart(2, '0');
  return {
    wochentag: WOCHENTAGE_KURZ[tag.getDay()],
    datum: `${zwei(tag.getDate())}.${zwei(tag.getMonth() + 1)}.`
  };
}

const kurzTag = datum => {
  const teile = tagesTeile(datum);
  return `${teile.wochentag} ${teile.datum}`;
};

// ---- Wischen zum Abhaken ----------------------------------------------------
//
// Eine Zeile nach rechts wischen loest ihren Hauptknopf aus - dasselbe wie
// Tippen, nur schneller, wenn die Haende nass sind. Der Knopf bleibt: Wischen
// sieht man nicht, den Knopf schon. Erledigtes und Zeilen ohne Knopf wischen
// nicht. Ein Wischen darf nicht als Tippen enden und das Blatt aufmachen -
// deshalb der Merker am Element, den der Klick danach abfaengt.

const WISCH_SCHWELLE = 96;

function verdrahteWischen(liste) {
  let start = null;
  liste.addEventListener('pointerdown', ereignis => {
    if (ereignis.pointerType === 'mouse' && ereignis.button !== 0) return;
    const li = ereignis.target.closest('li');
    if (!li || li.dataset.erledigt !== undefined || ereignis.target.closest('button')) return;
    if (!li.querySelector('.knopf:not(.leise)')) return;
    start = { li, x: ereignis.clientX, y: ereignis.clientY, dx: 0, laeuft: false, id: ereignis.pointerId };
  }, { passive: true });

  liste.addEventListener('pointermove', ereignis => {
    if (!start || ereignis.pointerId !== start.id) return;
    const dx = ereignis.clientX - start.x;
    const dy = ereignis.clientY - start.y;
    // Erst entscheiden, ob es ein Wischen ist: mehr seitwaerts als hoch.
    if (!start.laeuft) {
      if (Math.abs(dx) < 10) return;
      if (Math.abs(dy) > Math.abs(dx)) { start = null; return; }
      start.laeuft = true;
      start.li.dataset.wischt = '';
    }
    start.dx = Math.max(0, dx);
    start.li.style.setProperty('--wisch', `${start.dx}px`);
    start.li.style.setProperty('--wisch-anteil', String(Math.min(1, start.dx / WISCH_SCHWELLE)));
  }, { passive: true });

  const ende = ereignis => {
    if (!start || (ereignis && ereignis.pointerId !== start.id)) return;
    const { li, dx, laeuft } = start;
    start = null;
    if (!laeuft) return;
    delete li.dataset.wischt;
    li.style.removeProperty('--wisch');
    li.style.removeProperty('--wisch-anteil');
    if (dx >= WISCH_SCHWELLE) {
      li.dataset.erledigtWisch = '';
      li.querySelector('.knopf:not(.leise)')?.click();
      // Einmal gewischt - der Hinweis hat seinen Dienst getan.
      try { localStorage.setItem('wirtschaft-wisch-gelernt', '1'); } catch { /* privater Modus */ }
      const hinweis = byId('wischHinweis');
      if (hinweis) hinweis.hidden = true;
    }
    // ERST klicken, DANN den Merker setzen: der Abfaenger unten laeuft in
    // der Capture-Phase und haette sonst auch diesen eigenen Klick
    // geschluckt - das Wischen sah fertig aus und tat nichts. Der Klick,
    // den der Finger beim Loslassen erzeugt, kommt erst danach.
    li.dataset.gewischt = '';
    setTimeout(() => { delete li.dataset.gewischt; }, 350);
  };
  liste.addEventListener('pointerup', ende);
  liste.addEventListener('pointercancel', ende);
  liste.addEventListener('click', ereignis => {
    const li = ereignis.target.closest('li');
    if (li?.dataset.gewischt !== undefined) { ereignis.stopPropagation(); ereignis.preventDefault(); }
  }, true);
}

// ---- Unterreiter: links Reservierungen, rechts Takeaway --------------------
//
// Beides bleibt in EINER Liste im DOM; der Unterreiter blendet nur aus. So
// bleibt die Sortierung nach Zeit, und die Zahl am Reiter unten zaehlt
// weiter alles. Die Wahl haelt, bis man wechselt - beim Aufsperren links.

let unterreiter = 'reservierung';

/**
 * Ab Tablet quer stehen beide Listen nebeneinander - dann gibt es nichts
 * umzuschalten, und die Umschaltleiste ist weg (CSS). Darunter zeigt der
 * Unterreiter eine Spalte, die andere liegt daneben und ist ausgeblendet.
 */
const BREIT = matchMedia('(min-width: 900px)');
const beideSpalten = () => BREIT.matches;

function zeichneUnterreiter(eintraege, erledigte, nu) {
  const zaehl = (feld, art) => feld.filter(li => li.dataset.art === art).length;
  const setz = (id, n) => { const el = byId(id); if (!el) return; el.textContent = n ? String(n) : ''; el.hidden = !n; };
  setz('zahlReservierungen', zaehl(eintraege, 'reservierung'));
  setz('zahlTakeaway', zaehl(eintraege, 'takeaway'));
  // Nebeneinander gibt es keine Umschaltleiste mehr - dann tragen die
  // Ueberschriften der Spalten die Zahlen.
  setz('spalteZahlRes', zaehl(eintraege, 'reservierung'));
  setz('spalteZahlTa', zaehl(eintraege, 'takeaway'));
  for (const knopf of document.querySelectorAll('.unter-knopf')) {
    knopf.setAttribute('aria-selected', String(knopf.dataset.art === unterreiter));
  }
  // Welche Spalte am Telefon vorne liegt. Breit ist beides zu sehen; das
  // Merkmal bleibt trotzdem gesetzt, damit beim Verkleinern nichts fehlt.
  for (const spalten of [byId('tagSpalten'), byId('archivSpalten')]) {
    if (spalten) spalten.dataset.zeigt = unterreiter;
  }

  // Leere Spalte: der Satz gehoert in die Spalte, nicht unter beide.
  for (const li of document.querySelectorAll('.tag-spalten li.leer')) li.remove();
  const wann = nu.datum === heuteDatum() ? 'Heute' : 'An diesem Tag';
  const spalten = [
    { art: 'reservierung', liste: byId('heuteListe'), was: 'Reservierungen' },
    { art: 'takeaway', liste: byId('heuteListeTa'), was: 'Bestellungen' }
  ];
  for (const { art, liste, was } of spalten) {
    if (zaehl(eintraege, art)) continue;
    const leer = document.createElement('li');
    leer.className = 'leer';
    leer.dataset.art = art;
    leer.textContent = zaehl(erledigte, art)
      ? 'Alles erledigt – der Rest steht unten im Verlauf.'
      : `${wann} keine ${was}. Neue erscheinen hier von selbst.`;
    liste.append(leer);
  }

  const sichtbar = beideSpalten()
    ? eintraege.length
    : zaehl(eintraege, unterreiter);
  const hinweis = byId('wischHinweis');
  if (hinweis) {
    let gelernt = false;
    try { gelernt = localStorage.getItem('wirtschaft-wisch-gelernt') === '1'; } catch { /* privater Modus */ }
    hinweis.hidden = gelernt || sichtbar === 0;
  }

  const archiv = byId('archiv');
  if (archiv) {
    const imVerlauf = beideSpalten() ? erledigte.length : zaehl(erledigte, unterreiter);
    archiv.hidden = !imVerlauf;
    byId('archivTitel').textContent = `Verlauf · erledigt (${imVerlauf})`;
  }
}

function verdrahteUnterreiter() {
  // Dreht jemand das Tablet oder zieht das Fenster schmal, wechselt die
  // Ansicht zwischen "beide nebeneinander" und "eine, umgeschaltet".
  BREIT.addEventListener('change', () => male());
  const leiste = byId('unterReiter');
  if (!leiste) return;
  leiste.addEventListener('click', ereignis => {
    const knopf = ereignis.target.closest('.unter-knopf');
    if (!knopf || knopf.dataset.art === unterreiter) return;
    unterreiter = knopf.dataset.art;
    male();
  });
}

// ---- Auslastung: Plaetze gegen Reservierungen ------------------------------
//
// Keine Tischzuweisung, nur die Summe: wie viele Plaetze hat das Haus laut
// Standardplan, wie viele Personen haben fuer den gewaehlten Tag
// reserviert. Das ist die Grundlage fuer "Tag voll melden" - eine Zahl,
// kein Grundriss.

function zeichneAuslastung(plan, heute, nu) {
  const text = byId('auslastungText');
  if (!text) return;
  const gesperrt = new Set(stand.blockedTables || []);
  const tische = (plan?.tables || []).filter(t => !gesperrt.has(t.id));
  const plaetze = tische.reduce((summe, t) => summe + (Number(t.seats) || 0), 0);
  const personen = heute
    .filter(party => party.status !== 'storniert' && !party.left)
    .reduce((summe, party) => summe + (Number(party.guests) || 0), 0);
  const anteil = plaetze ? Math.min(100, Math.round(personen / plaetze * 100)) : 0;
  byId('auslastungTag').textContent = `${nu.datum === heuteDatum() ? 'Heute' : new Date(`${nu.datum}T12:00:00`).toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'long' })} · Reservierungen gegen die Plätze im Haus`;
  text.textContent = `${personen}\u00a0${personen === 1 ? 'Person' : 'Personen'} reserviert · ${plaetze}\u00a0Plätze · ${anteil}\u00a0%`;
  const balken = byId('auslastungBalken');
  if (balken) { balken.style.width = `${anteil}%`; balken.dataset.stufe = anteil >= 90 ? 'voll' : anteil >= 70 ? 'eng' : ''; }
  // Die Tische nach Groesse: "2× 8er, 6× 4er" - Standard, nichts zugewiesen.
  const nachGroesse = new Map();
  for (const t of tische) { const n = Number(t.seats) || 0; nachGroesse.set(n, (nachGroesse.get(n) || 0) + 1); }
  const teile = [...nachGroesse.entries()].sort((a, b) => b[0] - a[0]).map(([seats, n]) => `${n}× ${seats}er`);
  byId('auslastungTische').textContent = tische.length
    ? `${tische.length} Tische laut Standardplan: ${teile.join(', ')}. Ändern unter „Tische & Stühle“.`
    : 'Noch keine Tische eingetragen – unter „Tische & Stühle“ anlegen.';
}

// ---- Der Tag als eine Liste ------------------------------------------------

function verdrahteHeuteListe() {
  // Dieselben Griffe in Tagesliste und Archiv - "Zurueck" und "Doch nicht"
  // holen Erledigtes wieder nach oben.
  const behandle = async event => {
    const knopf = event.target.closest('[data-aktion]');
    if (!knopf) return;
    knopf.disabled = true;
    const { aktion, id } = knopf.dataset;
    const nu = jetzt();
    if (aktion === 'ankunft') await sendeAktion(hausToken(), { art: 'ankunft', id, zeit: nu.zeit });
    if (aktion === 'abgang') await sendeAktion(hausToken(), { art: 'abgang', id, zeit: nu.zeit });
    if (aktion === 'zurueck') await sendeAktion(hausToken(), { art: 'abgang', id, zeit: null });
    if (aktion === 'fertig') await sendeTakeawayAktion(hausToken(), { art: 'fertig', id, zeit: nu.zeit, rolle: 'haus' });
    if (aktion === 'abgeholt') await sendeTakeawayAktion(hausToken(), { art: 'abgeholt', id, zeit: nu.zeit });
    if (aktion === 'doch-nicht') await sendeTakeawayAktion(hausToken(), { art: 'offen', id });
    // Die Antwort kommt ueber den Draht zurueck und malt die Liste neu.
  };
  for (const id of ['heuteListe', 'heuteListeTa', 'archivListe', 'archivListeTa']) {
    byId(id)?.addEventListener('click', behandle);
  }
  verdrahteWischen(byId('heuteListe'));
  verdrahteWischen(byId('heuteListeTa'));
}

/**
 * Eine Zeile der Tagesliste. Links die Zeit, in der Mitte wer und was,
 * rechts genau ein Knopf - der naechste sinnvolle Schritt und sonst nichts.
 */
function zeile({ zeit, titel, info, knopfText, aktion, id, erledigt = false, leiseKnopf = false, ton = '', notiz = null, partyId = null, gast = null, zweiterKnopf = null, art = 'reservierung', ausklapp = '' }) {
  const li = document.createElement('li');
  li.dataset.art = art;
  if (erledigt) li.dataset.erledigt = '';
  if (ton) li.dataset.ton = ton;
  // Reservierungszeilen oeffnen das Aktionsblatt; neu Eingegangenes leuchtet,
  // bis es einmal angetippt wurde.
  if (partyId) li.dataset.party = partyId;
  if (neue.has(id)) li.dataset.neu = '';
  const zeitEl = document.createElement('span');
  zeitEl.className = 'zeit';
  zeitEl.textContent = zeit;
  const wer = document.createElement('div');
  wer.className = 'wer';
  const b = document.createElement('b');
  b.textContent = titel;
  const s = document.createElement('span');
  s.textContent = info;
  wer.append(b, s);
  if (notiz) {
    const wunsch = document.createElement('span');
    wunsch.className = 'wunsch';
    wunsch.textContent = `♡ ${notiz}`;
    wer.append(wunsch);
  }
  // Stammgast: nur bei mehr als einem Besuch - beim ersten waere "1. Besuch"
  // keine Auskunft, sondern Fuellsel. Die Unvertraeglichkeit steht daneben,
  // weil sie in der Kueche zaehlt, nicht in der Statistik.
  if (gast && (gast.besuche > 1 || gast.unvertraeglichkeit)) {
    const kennung = document.createElement('span');
    kennung.className = 'stammgast';
    const teile = [];
    if (gast.besuche > 1) teile.push(`${gast.besuche}. Besuch`);
    if (gast.unvertraeglichkeit) teile.push(gast.unvertraeglichkeit);
    kennung.textContent = `★ ${teile.join(' · ')}`;
    wer.append(kennung);
  }
  // Die ganze Bestellung steht nicht in der Zeile, sondern eine Zeile
  // tiefer - erst auf Tippen. Sonst ist jede Bestellung vier Zeilen hoch
  // und am Telefon passen drei auf den Bildschirm (Jonas, 08.09.).
  if (ausklapp) {
    li.dataset.aufklappbar = '';
    const alles = document.createElement('span');
    alles.className = 'posten';
    alles.textContent = ausklapp;
    alles.hidden = true;
    wer.append(alles);
  }
  li.append(zeitEl, wer);
  // Ein zweiter Knopf ist die Ausnahme, nicht die Regel: er steht nur beim
  // Takeaway, wenn der Wirt fertigmeldet. Dann sind es wirklich zwei Schritte -
  // erst ist das Essen fertig, dann holt es jemand ab.
  if (zweiterKnopf) {
    const vor = document.createElement('button');
    vor.type = 'button';
    vor.className = 'knopf leise';
    vor.dataset.aktion = zweiterKnopf.aktion;
    vor.dataset.id = id;
    vor.textContent = zweiterKnopf.text;
    li.append(vor);
  }
  if (knopfText) {
    const knopf = document.createElement('button');
    knopf.type = 'button';
    knopf.className = leiseKnopf ? 'knopf leise' : 'knopf';
    knopf.dataset.aktion = aktion;
    knopf.dataset.id = id;
    knopf.textContent = knopfText;
    li.append(knopf);
  }
  return li;
}

/** Alles neu malen: die eine Wahrheit ist der Stand des Dienstes. */
function male() {
  folgeDemTag();
  if (!stand?.floorplan) return;
  maleSperren();
  maleBestand();
  const plan = buildFloorplan(stand.floorplan);
  const policy = stand.floorplan.policy || {};
  const nu = jetzt();
  const at = `${nu.datum}T${nu.zeit}`;
  const dauer = party => durationFor(party.guests, policy);

  // Wer abgesagt hat, kommt nicht: er zaehlt nirgends mit und steht nur noch
  // im Verlauf. Bis 27.12.2026 stand er weiter als "erwartet" in der Liste.
  const amTag = (stand.parties || []).filter(party => party.date === nu.datum);
  const heute = amTag.filter(party => party.status !== 'storniert');
  const takeaway = (stand.takeaway || []).filter(bestellung => bestellung.date === nu.datum);
  merkeNeue(heute, takeaway);

  // Wer sitzt gerade, was ist belegt.
  const belegt = new Set();
  let imHaus = 0;
  for (const party of heute) {
    if (!party.tableIds?.length) continue;
    if (!occupiesAt(party, { at, minutes: dauer(party) })) continue;
    imHaus += party.guests;
    for (const id of party.tableIds) belegt.add(id);
  }
  const gesperrt = new Set(stand.blockedTables || []);
  const offen = plan.tables.filter(table => !gesperrt.has(table.id));
  const freie = offen.filter(table => !belegt.has(table.id));

  // Die drei Zahlen.
  const erwartete = heute.filter(party => !party.arrived && !party.left);
  byId('zahlErwartet').textContent = String(erwartete.length);
  byId('subErwartet').textContent = erwartete.length
    ? `${erwartete.reduce((sum, party) => sum + party.guests, 0)} Personen`
    : 'nichts offen';
  byId('zahlImHaus').textContent = String(imHaus);
  byId('subImHaus').textContent = imHaus ? 'sitzen an Tischen' : 'noch leer';
  byId('zahlFrei').textContent = `${freie.length}`;
  const offeneAbholungen = takeaway.filter(bestellung => bestellung.status === 'offen').length;
  byId('subFrei').textContent = `von ${offen.length} Tischen`
    + (offeneAbholungen ? ` · ${offeneAbholungen} Abholung${offeneAbholungen === 1 ? '' : 'en'} offen` : '');

  // Rueckgaengig-Balken beim Leeren-Knopf. Nach zwei Minuten verschwindet er
  // von selbst - das Wiederherstellen beim Dienst geht still noch laenger.
  const korb = stand.papierkorb;
  if (korb && !korbSeit) {
    korbSeit = Date.now();
    setTimeout(male, 2 * 60 * 1000 + 500);
  }
  if (!korb) korbSeit = null;
  const korbZeigen = Boolean(korb) && Date.now() - korbSeit < 2 * 60 * 1000;
  byId('korbBalken').hidden = !korbZeigen;
  if (korbZeigen) {
    byId('korbText').textContent = `Tag geleert – ${korb.anzahl} ${korb.anzahl === 1 ? 'Eintrag' : 'Einträge'} im Papierkorb.`;
  }

  // Die Tagesliste: Reservierungen und Abholungen gemischt, nach Zeit.
  // Erledigtes wandert ins eingeklappte Archiv - anschaubar, aber aus dem Weg.
  const eintraege = [];
  const erledigte = [];
  for (const party of heute) {
    const zeitVon = party.time;
    // Keine Tischnummer in der Liste (Jonas, 06.09.): wer reserviert hat
    // und wie viele - das zaehlt. Den Tisch hat der Wirt im Kopf; wer ihn
    // doch eintragen will, findet ihn im Blatt der Reservierung.
    const [stunde, minute] = zeitVon.split(':').map(Number);
    const bis = stunde * 60 + minute + dauer(party);
    const bisText = `${pad(Math.floor(bis / 60) % 24)}:${pad(bis % 60)}`;
    // Geschuetzte Leerzeichen: "2 P." bricht sonst zwischen Zahl und P.
    const personen = `${party.guests}\u00a0P.`;

    if (party.left) {
      erledigte.push(zeile({
        zeit: zeitVon, id: party.id, partyId: party.id, notiz: party.notiz, gast: party.gast,
        titel: `${party.name} ·\u00a0${personen}`,
        info: `fertig um ${party.left}`,
        knopfText: 'wieder offen', aktion: 'zurueck', erledigt: true, leiseKnopf: true
      }));
    } else if (party.arrived) {
      eintraege.push(zeile({
        zeit: zeitVon, id: party.id, partyId: party.id, notiz: party.notiz, gast: party.gast,
        titel: `${party.name} ·\u00a0${personen}`,
        info: `im Haus seit ${party.arrived} · bis gegen ${bisText}`,
        knopfText: 'Fertig', aktion: 'abgang', ton: 'da'
      }));
    } else {
      // Ueberfaellig gibt es nur am heutigen Tag: eine Reservierung fuer
      // Montag ist am Freitagabend nicht "ueberfaellig", nur weil die
      // Wanduhr schon nach zwoelf steht.
      const ueberfaellig = nu.datum === heuteDatum() && zeitVon < nu.zeit && !party.arrived;
      eintraege.push(zeile({
        zeit: zeitVon, id: party.id, partyId: party.id, notiz: party.notiz, gast: party.gast,
        titel: `${party.name} ·\u00a0${personen}`,
        info: ueberfaellig ? 'überfällig' : 'erwartet',
        knopfText: 'Da', aktion: 'ankunft', ton: ueberfaellig ? 'spaet' : ''
      }));
    }
  }
  for (const party of amTag.filter(eintrag => eintrag.status === 'storniert')) {
    erledigte.push(zeile({
      zeit: party.time, id: party.id, titel: `${party.name} ·\u00a0${party.guests}\u00a0P.`,
      info: party.stornoGrund ? 'vom Haus abgesagt' : 'hat abgesagt', erledigt: true
    }));
  }
  for (const bestellung of takeaway) {
    const posten = bestellung.posten || [];
    const essen = posten.map(eintrag => `${eintrag.menge}× ${eintrag.name}`).join(', ');
    const summe = `€\u00a0${Number(bestellung.summe).toFixed(2).replace('.', ',')}`;
    // Kurzform fuer die Zeile: wie viel, was es kostet, und das Gericht mit
    // den meisten Portionen - beim Namen genuegt das Wort vor dem
    // Doppelpunkt ("mittagsgericht: hausgemachte lasagne" -> "lasagne").
    const portionen = posten.reduce((summe, eintrag) => summe + (Number(eintrag.menge) || 0), 0);
    const groesster = posten.slice().sort((a, b) => (b.menge || 0) - (a.menge || 0))[0];
    const kurzName = groesster
      ? String(groesster.name).split(':').pop().trim().split(' ').slice(-2).join(' ')
      : '';
    const kurz = [
      `${portionen} ${portionen === 1 ? 'Portion' : 'Portionen'}`,
      summe,
      kurzName + (posten.length > 1 ? ' u. a.' : '')
    ].filter(Boolean).join(' · ');
    if (bestellung.status === 'abgeholt') {
      erledigte.push(zeile({
        zeit: bestellung.abholzeit, id: bestellung.id,
        // Ohne das Wort "Takeaway": es steht ueber der Spalte und in der
        // Umschaltleiste. In der Zeile kostete es am Telefon eine ganze
        // Zeile Hoehe.
        titel: `Nr. ${bestellung.nummer} · ${bestellung.name}`,
        info: `${kurz}${bestellung.abgeholtUm ? ` · abgeholt ${bestellung.abgeholtUm}` : ''}`,
        ausklapp: essen,
        knopfText: 'wieder offen', aktion: 'doch-nicht', erledigt: true, leiseKnopf: true, art: 'takeaway'
      }));
    } else {
      // Der Stand steht immer in der Zeile, egal wer fertigmeldet. Ob das
      // Essen schon am Tresen liegt, ist die Frage, die der Wirt beantworten
      // koennen muss, wenn der Gast vor ihm steht.
      const istFertig = bestellung.status === 'fertig';
      const lage = istFertig
        ? `● fertig${bestellung.fertigSeit ? ` seit ${bestellung.fertigSeit}` : ''}`
        : '○ in der Küche';
      eintraege.push(zeile({
        zeit: bestellung.abholzeit, id: bestellung.id,
        titel: `Nr. ${bestellung.nummer} · ${bestellung.name}`,
        info: `${lage} · ${kurz}`,
        ausklapp: essen,
        // Fertigmelden nur, wenn der Wirt dafuer zustaendig ist - und nur
        // solange es noch nicht gemeldet ist.
        zweiterKnopf: wirtDarfFertig() && !istFertig ? { text: 'Essen fertig', aktion: 'fertig' } : null,
        knopfText: 'Abgeholt', aktion: 'abgeholt', ton: 'takeaway', art: 'takeaway'
      }));
    }
  }
  const nachZeit = (a, b) => a.querySelector('.zeit').textContent.localeCompare(b.querySelector('.zeit').textContent);
  eintraege.sort(nachZeit);
  erledigte.sort(nachZeit);

  const liste = byId('heuteListe');
  const listeTa = byId('heuteListeTa');
  liste.textContent = '';
  listeTa.textContent = '';
  for (const eintrag of eintraege) {
    (eintrag.dataset.art === 'takeaway' ? listeTa : liste).append(eintrag);
  }

  zeichneAnnahme();
  zeichneAuslastung(plan, heute, nu);
  // Wie viel noch offen ist - auch sichtbar, wenn gerade die Karte offen ist.
  setzeHeuteZahl(eintraege.length);
  // Und am App-Symbol auf dem Homescreen: beim Entsperren sieht man die
  // Zahl, ohne die App aufzumachen. Nur die installierte App darf das;
  // im Browser-Tab tut der Aufruf still nichts.
  if ('setAppBadge' in navigator) {
    (eintraege.length ? navigator.setAppBadge(eintraege.length) : navigator.clearAppBadge()).catch(() => {});
  }

  const archivListe = byId('archivListe');
  const archivListeTa = byId('archivListeTa');
  archivListe.textContent = '';
  archivListeTa.textContent = '';
  for (const eintrag of erledigte) {
    (eintrag.dataset.art === 'takeaway' ? archivListeTa : archivListe).append(eintrag);
  }
  // ERST wenn beide Listen stehen: der Unterreiter blendet auch im
  // Verlauf aus. Vorher lief er, bevor der Verlauf befuellt war - dort
  // stand dann eine Reservierung unter Takeaway.
  zeichneUnterreiter(eintraege, erledigte, nu);
  maleWarteliste();
  maleMittagWarteliste();
  maleAbende();
  maleAnfragen();
  maleZu();
}

// ---- Warteliste der ausverkauften Abende -----------------------------------
//
// Die Gruppen kommen fertig ueber den Draht (stand.eventWarteliste): je Weg
// beim Ticketdienst eine Gruppe mit Stand (ausverkauft / wieder buchbar)
// und den Wartenden in der Reihenfolge ihrer Eintragung. Die Ansicht
// rechnet nichts - sie zeigt, und jeder Knopf ist ein Aufruf beim Dienst.

const WARTE_STATUS = {
  wartet: 'wartet',
  informiert: 'verständigt',
  gebucht: 'hat gebucht',
  kein_bedarf: 'kein bedarf mehr'
};

const stempel = iso => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.toLocaleDateString('de-AT', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace(/\.$/, '')} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const wartePlural = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;

// Welche Gruppen der Wirt aufgeklappt hat - sonst klappt jeder neue Stand
// alles wieder so, wie es die Regel will.
const warteOffen = new Map();

function maleWarteliste() {
  const wurzel = byId('warteGruppen');
  const hinweis = byId('warteHinweis');
  if (!wurzel || !stand) return;
  const gruppen = Array.isArray(stand.eventWarteliste) ? stand.eventWarteliste : [];

  const wartend = gruppen.reduce((n, g) => n + (g.wartend || 0), 0);
  const zuTun = gruppen.filter(g => g.buchbar === true).reduce((n, g) => n + (g.wartend || 0), 0);
  setzeWartelisteZahl(zuTun);
  if (hinweis) {
    hinweis.textContent = !gruppen.length
      ? 'Gerade ist kein Abend ausverkauft. Sobald der Ticketdienst einen meldet, steht er hier – mit allen, die sich auf der Eventseite eintragen.'
      : zuTun
        ? `${wartePlural(zuTun, 'Person wartet', 'Personen warten')} auf einen Abend, für den es wieder Karten gibt – jetzt verständigen.`
        : `${wartePlural(wartend, 'Person wartet', 'Personen warten')} auf ${wartePlural(gruppen.filter(g => g.eintraege?.length).length, 'Abend', 'Abende')}. Sobald es wieder Karten gibt, klingelt es hier und die Gruppe wird gold.`;
  }

  // Der Abgleich mit den eigenen Eventseiten (01.10.): eine Zeile, die sagt,
  // ob alles auf der Webseite steht - und wenn nicht, was fehlt.
  const abgleichZeile = byId('warteAbgleich');
  const ab = stand.abgleich;
  if (abgleichZeile && ab?.zeit) {
    const um = new Date(ab.zeit).toLocaleString('de-AT', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    abgleichZeile.hidden = false;
    abgleichZeile.dataset.art = ab.dauerhaft?.length ? 'warnung' : 'gut';
    abgleichZeile.textContent = ab.dauerhaft?.length
      ? `Abgleich ${um}: ${ab.dauerhaft.length} ${ab.dauerhaft.length === 1 ? 'Abend fehlt' : 'Abende fehlen'} auf der Webseite – ${ab.dauerhaft.join(', ')}. Bitte bei Ticketist prüfen.`
      : `Abgleich ${um}: alle ${ab.aufSeiten} Ticketwege eurer Eventseiten stehen auf der Webseite (${ab.kommend} kommende).`;
  }

  wurzel.textContent = '';
  for (const gruppe of gruppen) {
    const kasten = document.createElement('details');
    kasten.className = 'warte-gruppe';
    kasten.dataset.weg = gruppe.weg;
    kasten.dataset.buchbar = gruppe.buchbar === true ? 'ja' : gruppe.buchbar === false ? 'nein' : 'unklar';
    // Aufgeklappt, wenn jemand wartet oder Karten da sind; ein ausverkaufter
    // Abend ohne Wartende bleibt zu - er steht nur da, damit man weiss, dass
    // die Liste existiert.
    const regel = Boolean(gruppe.eintraege?.length) || gruppe.buchbar === true;
    kasten.open = warteOffen.has(gruppe.weg) ? warteOffen.get(gruppe.weg) : regel;
    kasten.addEventListener('toggle', () => warteOffen.set(gruppe.weg, kasten.open));

    const summary = document.createElement('summary');
    const wann = document.createElement('span');
    wann.className = 'warte-wann';
    wann.textContent = gruppe.datum
      ? new Date(`${gruppe.datum}T12:00:00`).toLocaleDateString('de-AT', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace(/\.$/, '') + (gruppe.zeit ? ` · ${gruppe.zeit}` : '')
      : 'offen';
    const titel = document.createElement('span');
    titel.className = 'warte-titel';
    titel.textContent = gruppe.titel + (gruppe.haus === 'kulturhaus' ? ' · kulturhaus' : '');
    const standZeile = document.createElement('span');
    standZeile.className = 'warte-stand';
    // Zurueckgekommene Karten stehen zuerst: sie sind das, was der Wirt
    // wissen muss. Der Ticketdienst meldet sie nicht eigens - die Zahl der
    // verkauften Karten ist gefallen, und laut Kategorien ist auch etwas
    // frei (der Dienst zaehlt sie nur dann, seit 10.11.2026).
    const lage = gruppe.zurueck > 0
      ? `${wartePlural(gruppe.zurueck, 'karte zurück', 'karten zurück')}`
      : gruppe.buchbar === true ? 'wieder karten da'
        : gruppe.buchbar === false ? 'ausverkauft' : 'stand unbekannt';
    const teile = [
      lage,
      gruppe.eintraege?.length
        ? `${wartePlural(gruppe.wartend, 'wartet', 'warten')}${gruppe.informiert ? `, ${gruppe.informiert} verständigt` : ''}${gruppe.personen ? ` · ${wartePlural(gruppe.personen, 'karte', 'karten')}` : ''}`
        : 'noch niemand'
    ];
    standZeile.textContent = teile.join(' · ');
    if (gruppe.zurueck > 0) standZeile.classList.add('warte-zurueck');
    const pfeil = document.createElement('i');
    pfeil.className = 'warte-pfeil';
    pfeil.setAttribute('aria-hidden', 'true');
    summary.append(wann, titel, standZeile, pfeil);
    kasten.append(summary);

    const inhalt = document.createElement('div');
    if (gruppe.wartend > 1 || (gruppe.wartend === 1 && gruppe.buchbar === true)) {
      const alle = document.createElement('div');
      alle.className = 'warte-alle';
      const text = document.createElement('p');
      text.className = 'hinweis';
      text.textContent = gruppe.buchbar === true
        ? 'Alle Wartenden bekommen dieselbe Mail: Karten sind da, hier der Link.'
        : 'Der Abend ist noch ausverkauft – verständigen geht trotzdem, etwa bei Rückläufern an der Kasse.';
      // Ein Satz fuer die Mail, freiwillig: "Bitte bis Freitag buchen, dann
      // gehen die Karten an die Naechsten." Ohne Frist wartet mancher ewig.
      const hinweis = document.createElement('input');
      hinweis.type = 'text';
      hinweis.maxLength = 300;
      hinweis.className = 'warte-hinweis-feld';
      hinweis.placeholder = 'Satz für die Mail (freiwillig), z. B. bitte bis Freitag buchen';
      const knopf = document.createElement('button');
      knopf.type = 'button';
      knopf.className = gruppe.buchbar === true ? 'knopf' : 'knopf leise';
      knopf.textContent = `alle ${gruppe.wartend} verständigen`;
      knopf.addEventListener('click', async () => {
        if (!window.confirm(`${gruppe.wartend} ${gruppe.wartend === 1 ? 'Person' : 'Personen'} per Mail verständigen, dass es für „${gruppe.titel}“ wieder Karten gibt?`)) return;
        knopf.disabled = true;
        const antwort = await sendeEventWartelisteAktion(hausToken(), { art: 'mail_alle', weg: gruppe.weg, hinweis: hinweis.value.trim() });
        knopf.disabled = false;
        zeigeMailErgebnis(antwort);
      });
      alle.append(text, hinweis, knopf);
      inhalt.append(alle);
    }

    const liste = document.createElement('ul');
    liste.className = 'haus-liste warte-liste';
    if (!gruppe.eintraege?.length) {
      const leer = document.createElement('li');
      leer.className = 'leer';
      leer.textContent = 'Noch niemand eingetragen. Der Knopf „auf die warteliste“ steht auf der Eventseite.';
      liste.append(leer);
    }
    for (const eintrag of gruppe.eintraege || []) liste.append(warteZeile(eintrag, gruppe));
    inhalt.append(liste);
    kasten.append(inhalt);
    wurzel.append(kasten);
  }
}

function zeigeMailErgebnis(antwort) {
  if (antwort?.ok) {
    sag('warteInfo', antwort.gesendet > 1
      ? `${antwort.gesendet} Mails sind hinausgegangen.`
      : 'Die Mail ist hinausgegangen – der Zeitpunkt steht in der Zeile.', 'gut');
    return;
  }
  const gruende = {
    nicht_eingerichtet: 'Kein Mailversand eingerichtet – der Versuch steht in der Zeile. Bitte anrufen.',
    abgelehnt: 'Der Mailversand hat die Nachricht abgelehnt – der Versuch steht in der Zeile.',
    netz: 'Keine Verbindung zum Mailversand – gleich noch einmal.',
    unbekannt: 'Diesen Eintrag gibt es nicht mehr.',
    token: 'Kein Zugang – bitte den Einrichtungslink neu öffnen.'
  };
  sag('warteInfo', gruende[antwort?.grund] || 'Das hat nicht geklappt.', 'fehler');
}

function warteZeile(eintrag, gruppe) {
  const li = document.createElement('li');
  li.dataset.status = eintrag.status;
  li.dataset.id = eintrag.id;

  const wer = document.createElement('div');
  wer.className = 'wer';
  const name = document.createElement('b');
  name.textContent = `${eintrag.name} · ${wartePlural(eintrag.personen, 'karte', 'karten')}`;
  const wann = document.createElement('span');
  wann.textContent = `eingetragen ${stempel(eintrag.eingetragen)}${eintrag.quelle === 'wirt' ? ' (vom Haus)' : ''}`;
  const kontakt = document.createElement('span');
  kontakt.textContent = [eintrag.email, eintrag.telefon].filter(Boolean).join(' · ');
  wer.append(name, wann, kontakt);

  // Der Verlauf: jede Mail mit Zeit und Ergebnis, dann die Rueckmeldung.
  const verlauf = document.createElement('span');
  verlauf.className = 'verlauf';
  const mails = eintrag.mails || [];
  const teile = mails.map(m => m.ok
    ? `Mail ${stempel(m.um)}`
    : `Mail ${stempel(m.um)} nicht zugestellt (${m.grund === 'nicht_eingerichtet' ? 'kein Versand eingerichtet' : m.grund || 'Fehler'})`);
  if (eintrag.rueckmeldung) {
    teile.push(`Rückmeldung ${stempel(eintrag.rueckmeldung.um)} ${eintrag.rueckmeldung.von === 'gast' ? 'per Mail-Link' : 'vom Haus'}: ${WARTE_STATUS[eintrag.rueckmeldung.art] || eintrag.rueckmeldung.art}`);
  } else if (mails.some(m => m.ok)) {
    teile.push('noch keine Rückmeldung');
  }
  if (teile.length) {
    const i = document.createElement('i');
    i.textContent = teile.join(' · ');
    verlauf.append(i);
    wer.append(verlauf);
  }
  if (eintrag.notiz) {
    const notiz = document.createElement('span');
    notiz.className = 'notiz';
    notiz.textContent = `Notiz: ${eintrag.notiz}`;
    wer.append(notiz);
  }

  const knoepfe = document.createElement('div');
  knoepfe.className = 'warte-knoepfe';
  const knopf = (text, klasse, aktion) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = klasse;
    b.textContent = text;
    b.addEventListener('click', aktion);
    return b;
  };
  const tu = async (befehl, meldung) => {
    const antwort = await sendeEventWartelisteAktion(hausToken(), { id: eintrag.id, ...befehl });
    if (befehl.art === 'mail') return zeigeMailErgebnis(antwort);
    if (!antwort?.ok) return sag('warteInfo', antwort?.grund === 'token' ? 'Kein Zugang – bitte den Einrichtungslink neu öffnen.' : 'Das hat nicht geklappt.', 'fehler');
    if (meldung) sag('warteInfo', meldung, 'gut');
  };

  const offen = eintrag.status === 'wartet' || eintrag.status === 'informiert';
  if (offen) {
    knoepfe.append(knopf(mails.some(m => m.ok) ? 'nochmal verständigen' : 'verständigen',
      gruppe.buchbar === true ? 'knopf' : 'knopf leise', () => tu({ art: 'mail' })));
    knoepfe.append(knopf('hat gebucht', 'knopf leise', () => tu({ art: 'gebucht' }, `${eintrag.name}: hat gebucht.`)));
    knoepfe.append(knopf('kein bedarf', 'knopf leise', () => tu({ art: 'kein_bedarf' }, `${eintrag.name}: kein Bedarf mehr.`)));
  } else {
    knoepfe.append(knopf('zurück auf wartend', 'knopf leise', () => tu({ art: 'wartet' }, `${eintrag.name} wartet wieder.`)));
  }
  knoepfe.append(knopf('notiz', 'knopf leise', () => {
    if (li.querySelector('.warte-notiz-form')) return;
    const form = document.createElement('form');
    form.className = 'warte-notiz-form';
    const feld = document.createElement('input');
    feld.type = 'text';
    feld.maxLength = 140;
    feld.value = eintrag.notiz || '';
    feld.placeholder = 'z. B. hat angerufen, will nur Kategorie 1';
    const ok = document.createElement('button');
    ok.type = 'submit';
    ok.className = 'knopf';
    ok.textContent = 'speichern';
    form.append(feld, ok);
    form.addEventListener('submit', ereignis => {
      ereignis.preventDefault();
      tu({ art: 'notiz', notiz: feld.value.trim() }, 'Notiz gespeichert.');
    });
    li.append(form);
    feld.focus();
  }));
  knoepfe.append(knopf('entfernen', 'knopf leise', () => {
    if (!window.confirm(`${eintrag.name} von der Warteliste nehmen? Adresse und Telefonnummer sind dann weg.`)) return;
    tu({ art: 'entfernen' }, `${eintrag.name} ist von der Liste.`);
  }));

  li.append(wer, knoepfe);
  return li;
}

/**
 * Das Formular fuers Telefon: der Gast ruft an, der Wirt traegt ihn ein.
 * Die Abende kommen vom Dienst - ausverkaufte zuerst, damit der richtige
 * oben steht; die anderen darunter, denn wer anruft, will manchmal auch
 * fuer einen Abend warten, den die Seite noch als buchbar zeigt (letzte
 * Karte weg, Stand noch nicht nachgezogen).
 */
async function fuelleWarteAbende() {
  const wahl = byId('warteNeuWeg');
  if (!wahl) return;
  const antwort = await holeTermine();
  const termine = antwort?.termine || [];
  const gruppen = Array.isArray(stand?.eventWarteliste) ? stand.eventWarteliste : [];
  const ausverkauft = new Set(gruppen.filter(g => g.buchbar === false).map(g => g.weg));
  const heute = heuteDatum();
  const wege = [];
  for (const termin of termine) {
    if (!termin.date || termin.date < heute) continue;
    const zweiWege = Boolean(termin.varianten?.length);
    wege.push({ id: termin.id, titel: termin.title, datum: termin.date, zeit: termin.zeit || '', haus: termin.haus });
    for (const v of termin.varianten || []) {
      wege.push({ id: v.id, titel: `${termin.title} · ${v.label}`, datum: termin.date, zeit: v.zeit || '', haus: termin.haus });
    }
    void zweiWege;
  }
  wege.sort((a, b) => Number(ausverkauft.has(b.id)) - Number(ausverkauft.has(a.id)) || a.datum.localeCompare(b.datum) || a.zeit.localeCompare(b.zeit));
  wahl.textContent = '';
  for (const weg of wege) {
    const option = document.createElement('option');
    option.value = weg.id;
    const tag = new Date(`${weg.datum}T12:00:00`).toLocaleDateString('de-AT', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace(/\.$/, '');
    option.textContent = `${tag}${weg.zeit ? ` ${weg.zeit}` : ''} · ${weg.titel}${weg.haus === 'kulturhaus' ? ' (Kulturhaus)' : ''}${ausverkauft.has(weg.id) ? ' · ausverkauft' : ''}`;
    wahl.append(option);
  }
  if (!wege.length) {
    const option = document.createElement('option');
    option.value = '';
    option.textContent = 'Keine Abende bekannt – Termine werden noch geladen';
    wahl.append(option);
  }
}

function verdrahteWarteliste() {
  const form = byId('warteNeuForm');
  const zeigen = byId('warteNeuZeigen');
  if (!form || !zeigen) return;

  // Von selbst sieht der Dienst alle zwoelf Stunden nach. Wer jetzt wissen
  // will, ob Karten zurueckgekommen sind - weil jemand angerufen hat oder
  // weil eine Absage kam -, drueckt hier. Nachgesehen wird nur bei den
  // Abenden, um die es geht.
  const nachsehen = byId('warteNachsehen');
  nachsehen?.addEventListener('click', async () => {
    nachsehen.disabled = true;
    const vorher = (stand?.eventWarteliste || []).reduce((n, g) => n + (g.zurueck || 0), 0);
    sag('warteInfo', 'Sehe beim Ticketdienst nach …');
    const antwort = await frischeWarteliste(hausToken());
    nachsehen.disabled = false;
    if (!antwort?.ok) {
      return sag('warteInfo', antwort?.grund === 'token'
        ? 'Kein Zugang – bitte den Einrichtungslink neu öffnen.'
        : 'Der Ticketdienst war gerade nicht erreichbar.', 'fehler');
    }
    const jetzt = (antwort.gruppen || []).reduce((n, g) => n + (g.zurueck || 0), 0);
    const offen = (antwort.gruppen || []).filter(g => g.buchbar === true).length;
    const neu = antwort.neueAbende || [];
    const neuSatz = neu.length
      ? `${neu.length} ${neu.length === 1 ? 'neuer Abend' : 'neue Abende'} auf der Seite. `
      : '';
    sag('warteInfo', neuSatz + (jetzt > vorher
      ? `${jetzt - vorher} ${jetzt - vorher === 1 ? 'Karte ist' : 'Karten sind'} zurückgekommen.`
      : offen
        ? `${antwort.geprueft} Abende nachgesehen – bei ${offen} gibt es Karten.`
        : `${antwort.geprueft} Abende nachgesehen – alles unverändert ausverkauft.`),
      neu.length || jetzt > vorher || offen ? 'gut' : '');
  });
  zeigen.addEventListener('click', async () => {
    form.hidden = !form.hidden;
    if (!form.hidden) { await fuelleWarteAbende(); byId('warteNeuName').focus(); }
  });
  byId('warteNeuWeg2').addEventListener('click', () => { form.hidden = true; });
  form.addEventListener('submit', async ereignis => {
    ereignis.preventDefault();
    const eintrag = {
      wege: [byId('warteNeuWeg').value],
      name: byId('warteNeuName').value.trim(),
      email: byId('warteNeuMail').value.trim(),
      telefon: byId('warteNeuTelefon').value.trim(),
      personen: Number(byId('warteNeuPersonen').value)
    };
    sag('warteInfo', 'Einen Moment …');
    const antwort = await legeEventWartelisteEintrag(hausToken(), eintrag);
    if (!antwort?.ok) {
      const gruende = {
        name: 'Der Name braucht mindestens zwei Zeichen.',
        mail: 'Die E-Mail-Adresse sieht nicht richtig aus.',
        personen: 'Karten: 1 bis 10.',
        weg: 'Bitte einen Abend wählen.',
        vergangen: 'Dieser Abend ist vorbei.',
        voll: 'Die Liste für diesen Abend ist voll.',
        token: 'Kein Zugang – bitte den Einrichtungslink neu öffnen.'
      };
      return sag('warteInfo', gruende[antwort?.grund] || 'Das hat nicht geklappt.', 'fehler');
    }
    if (!antwort.neu?.length && antwort.schon?.length) {
      sag('warteInfo', 'Diese Adresse steht für den Abend schon auf der Liste.');
    } else {
      sag('warteInfo', `${eintrag.name} steht auf der Warteliste.`, 'gut');
      byId('warteNeuName').value = '';
      byId('warteNeuMail').value = '';
      byId('warteNeuTelefon').value = '';
      form.hidden = true;
    }
  });
}

// ---- Warteliste Mittagstisch -----------------------------------------------
//
// Ist ein Mittag voll, traegt sich der Gast auf der Reservierungsseite ein.
// Sagt jemand ab, verstaendigt der Dienst von selbst den aeltesten Eintrag,
// der von der Personenzahl her passt. Was fehlte, war der Blick darauf: wer
// wartet ueberhaupt, seit wann, und ist die Mail angekommen.
//
// Der Wirt kann hier auch selbst verstaendigen - ein Tisch wird frei, ohne
// dass online jemand abgesagt hat, und das weiss nur er.

function maleMittagWarteliste() {
  const wurzel = byId('mittagWarteGruppen');
  const hinweis = byId('mittagWarteHinweis');
  if (!wurzel || !stand) return;
  const gruppen = Array.isArray(stand.mittagWarteliste) ? stand.mittagWarteliste : [];
  const wartend = gruppen.reduce((n, g) => n + (g.wartend || 0), 0);

  if (hinweis) {
    hinweis.textContent = !gruppen.length
      ? 'Gerade wartet niemand auf einen Tisch. Eintragen kann sich ein Gast, sobald ein Mittag voll gemeldet ist.'
      : `${wartePlural(wartend, 'Person wartet', 'Personen warten')} auf einen Tisch. `
        + 'Wird online abgesagt, verständigt der Dienst von selbst den Ältesten, der passt.';
  }

  wurzel.textContent = '';
  for (const gruppe of gruppen) {
    const kasten = document.createElement('details');
    kasten.className = 'warte-gruppe';
    kasten.dataset.buchbar = 'nein';
    kasten.open = gruppe.wartend > 0;

    const summary = document.createElement('summary');
    const wann = document.createElement('span');
    wann.className = 'warte-wann';
    wann.textContent = new Date(`${gruppe.datum}T12:00:00`)
      .toLocaleDateString('de-AT', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace(/\.$/, '');
    const titel = document.createElement('span');
    titel.className = 'warte-titel';
    titel.textContent = 'Mittagstisch';
    const standZeile = document.createElement('span');
    standZeile.className = 'warte-stand';
    standZeile.textContent = [
      `${wartePlural(gruppe.wartend, 'wartet', 'warten')}${gruppe.informiert ? `, ${gruppe.informiert} verständigt` : ''}`,
      gruppe.personen ? wartePlural(gruppe.personen, 'person', 'personen') : ''
    ].filter(Boolean).join(' · ');
    const pfeil = document.createElement('i');
    pfeil.className = 'warte-pfeil';
    pfeil.setAttribute('aria-hidden', 'true');
    summary.append(wann, titel, standZeile, pfeil);
    kasten.append(summary);

    const inhalt = document.createElement('div');
    const liste = document.createElement('ul');
    liste.className = 'haus-liste warte-liste';
    for (const eintrag of gruppe.eintraege) liste.append(mittagZeile(eintrag));
    inhalt.append(liste);
    kasten.append(inhalt);
    wurzel.append(kasten);
  }
}

function mittagZeile(eintrag) {
  const li = document.createElement('li');
  li.dataset.status = eintrag.status === 'informiert' ? 'informiert' : 'wartet';

  const wer = document.createElement('div');
  wer.className = 'wer';
  const name = document.createElement('b');
  name.textContent = `${eintrag.name} · ${wartePlural(eintrag.personen, 'person', 'personen')}`;
  const wann = document.createElement('span');
  wann.textContent = `eingetragen ${stempel(eintrag.eingetragen)}`;
  const kontakt = document.createElement('span');
  kontakt.textContent = eintrag.email;
  wer.append(name, wann, kontakt);

  // Derselbe Verlauf wie bei den Abenden: jede Mail mit Zeit und ob sie
  // hinausging. Bis 23.12.2026 schrieb die Automatik hier nur informiertUm -
  // Eintraege von damals haben keine Mails, darum zaehlt beides.
  const teile = (eintrag.mails || []).map(m => m.ok
    ? `Mail ${stempel(m.um)}`
    : `Mail ${stempel(m.um)} nicht zugestellt (${m.grund === 'nicht_eingerichtet' ? 'kein Versand eingerichtet' : m.grund || 'Fehler'})`);
  if (!teile.length && eintrag.informiertUm) teile.push(`verständigt ${stempel(eintrag.informiertUm)}`);
  if (teile.length) {
    const verlauf = document.createElement('span');
    verlauf.className = 'verlauf';
    const i = document.createElement('i');
    i.textContent = teile.join(' · ');
    verlauf.append(i);
    wer.append(verlauf);
  }

  const knoepfe = document.createElement('div');
  knoepfe.className = 'warte-knoepfe';
  const tu = async (art, meldung) => {
    const antwort = await sendeMittagWartelisteAktion(hausToken(), { art, datum: eintrag.datum, email: eintrag.email });
    if (art === 'mail') {
      if (antwort?.ok) return sag('mittagWarteInfo', 'Die Mail ist hinausgegangen – der Zeitpunkt steht in der Zeile.', 'gut');
      const gruende = {
        nicht_eingerichtet: 'Kein Mailversand eingerichtet – der Versuch steht in der Zeile. Bitte anrufen.',
        abgelehnt: 'Der Mailversand hat die Nachricht abgelehnt – der Versuch steht in der Zeile.',
        netz: 'Keine Verbindung zum Mailversand – gleich noch einmal.',
        geschlossen: 'An diesem Tag ist mittags zu – es ging keine Mail hinaus.'
      };
      return sag('mittagWarteInfo', gruende[antwort?.grund] || 'Das hat nicht geklappt.', 'fehler');
    }
    if (!antwort?.ok) return sag('mittagWarteInfo', 'Das hat nicht geklappt.', 'fehler');
    if (meldung) sag('mittagWarteInfo', meldung, 'gut');
  };
  const knopf = (text, klasse, aktion) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = klasse;
    b.textContent = text;
    b.addEventListener('click', aktion);
    return b;
  };

  if (eintrag.status === 'informiert') {
    knoepfe.append(knopf('zurück auf wartend', 'knopf leise', () => tu('wartet', `${eintrag.name} wartet wieder.`)));
  } else {
    knoepfe.append(knopf('ein tisch ist frei', 'knopf', () => {
      if (!window.confirm(`${eintrag.name} verständigen, dass ein Tisch frei geworden ist?`)) return;
      tu('mail');
    }));
  }
  knoepfe.append(knopf('entfernen', 'knopf leise', () => {
    if (!window.confirm(`${eintrag.name} von der Warteliste nehmen? Die Adresse ist dann weg.`)) return;
    tu('entfernen', `${eintrag.name} ist von der Liste.`);
  }));

  li.append(wer, knoepfe);
  return li;
}

// ---- Abende vom Ticketdienst aufnehmen -------------------------------------
//
// Der Grundstock der Abende steht im Dienst; ein neuer kommt mit einem
// eingefuegten Link dazu. Das ist die Stelle, die garantiert, dass ein
// kuenftiger Abend ueberall auftaucht - Eventseite, Kalender, Warteliste -
// ohne dass jemand Programmcode aendern und veroeffentlichen muss.

function maleAbende() {
  const liste = byId('abendListe');
  if (!liste || !stand) return;
  const eigene = Array.isArray(stand.eigeneKennungen) ? stand.eigeneKennungen : [];
  liste.textContent = '';
  if (!eigene.length) {
    const leer = document.createElement('li');
    leer.className = 'leer';
    leer.textContent = 'Noch keiner selbst aufgenommen. Die Abende des Programms kennt der Dienst schon.';
    liste.append(leer);
    return;
  }
  // Was der Dienst inzwischen ueber den Abend weiss, steht in der
  // Warteliste-Uebersicht - sonst genuegt die Kennung.
  const bekannt = new Map((stand.eventWarteliste || []).map(g => [g.weg, g]));
  for (const kennung of eigene) {
    const li = document.createElement('li');
    const wann = document.createElement('span');
    wann.className = 'event-wann';
    const gruppe = bekannt.get(kennung);
    wann.textContent = gruppe?.datum
      ? new Date(`${gruppe.datum}T12:00:00`).toLocaleDateString('de-AT', { weekday: 'short', day: '2-digit', month: 'short' })
      : 'aufgenommen';
    const was = document.createElement('span');
    was.className = 'event-was';
    was.textContent = gruppe?.titel || kennung;
    const weg = document.createElement('button');
    weg.type = 'button';
    weg.className = 'knopf leise';
    weg.textContent = 'Entfernen';
    weg.addEventListener('click', async () => {
      if (!window.confirm(`„${was.textContent}“ nicht mehr anzeigen?`)) return;
      weg.disabled = true;
      const antwort = await gibAbendHer(hausToken(), kennung);
      weg.disabled = false;
      if (!antwort?.ok) {
        return sag('abendInfo', antwort?.grund === 'fest'
          ? 'Dieser Abend gehört zum Grundstock und bleibt.'
          : 'Das hat nicht geklappt.', 'fehler');
      }
      sag('abendInfo', 'Entfernt.', 'gut');
    });
    li.append(wann, was, weg);
    liste.append(li);
  }
}

function verdrahteAbende() {
  const form = byId('abendForm');
  if (!form) return;
  form.addEventListener('submit', async ereignis => {
    ereignis.preventDefault();
    const link = byId('abendLink').value.trim();
    if (!link) return;
    sag('abendInfo', 'Einen Moment – der Abend wird beim Ticketdienst gelesen …');
    const antwort = await nimmAbendAuf(hausToken(), link);
    if (!antwort?.ok) {
      const gruende = {
        link: 'Das sieht nicht nach einem Ticketist-Link aus. Beispiel: https://www.ticketist.io/events/kulis-03-2026',
        unbekannt: 'Diesen Abend kennt der Ticketdienst nicht. Stimmt der Link?',
        token: 'Kein Zugang – bitte den Einrichtungslink neu öffnen.'
      };
      return sag('abendInfo', gruende[antwort?.grund] || 'Das hat nicht geklappt.', 'fehler');
    }
    if (antwort.schon) return sag('abendInfo', 'Diesen Abend kennt der Dienst schon.');
    const t = antwort.termin || {};
    const tag = t.datum ? new Date(`${t.datum}T12:00:00`).toLocaleDateString('de-AT', { weekday: 'long', day: '2-digit', month: 'long' }) : '';
    sag('abendInfo', `„${t.titel}“ am ${tag} steht jetzt auf der Eventseite`
      + `${t.buchbar === false ? ' – er ist ausverkauft, die Warteliste ist offen.' : '.'}`, 'gut');
    byId('abendLink').value = '';
  });
}

// ---- Das Aktionsblatt: Zeile antippen, Blatt geht auf ----------------------
//
// Tisch aendern zeigt nur passende freie Tische zur Zeit der Reservierung -
// die Automatik schlaegt vor, der Wirt hat das letzte Wort. Dazu Personenzahl
// und Notiz, jeweils ein Feld, ein Knopf.

let blattId = null;

const minutenVon = zeit => {
  const [stunde, minute] = String(zeit || '0:0').split(':').map(Number);
  return stunde * 60 + minute;
};

function verdrahteBlatt() {
  const blatt = byId('blatt');

  const oeffne = event => {
    if (event.target.closest('[data-aktion]')) return;
    const li = event.target.closest('li[data-party]');
    if (!li) return;
    neue.delete(li.dataset.party);
    delete li.dataset.neu;
    blattId = li.dataset.party;
    sag('blattErgebnis', '');
    fuelleBlatt();
    blatt.showModal();
  };
  for (const id of ['heuteListe', 'heuteListeTa', 'archivListe', 'archivListeTa']) {
    byId(id)?.addEventListener('click', oeffne);
    // Takeaway-Zeilen haben kein Blatt: sie klappen auf und zeigen die
    // ganze Bestellung. Ein Knopf oder ein Wischen faengt den Tipp vorher ab.
    byId(id)?.addEventListener('click', event => {
      if (event.target.closest('[data-aktion]')) return;
      const li = event.target.closest('li[data-aufklappbar]');
      if (!li || li.dataset.gewischt !== undefined) return;
      const alles = li.querySelector('.posten');
      if (!alles) return;
      alles.hidden = !alles.hidden;
      li.toggleAttribute('data-offen', !alles.hidden);
    });
  }

  byId('blattZu').addEventListener('click', () => blatt.close());
  blatt.addEventListener('click', event => { if (event.target === blatt) blatt.close(); });

  // Nach jeder Aktion kommt der frische Stand direkt zurueck - Blatt und
  // Liste malen sofort neu, ohne auf den Draht zu warten.
  async function tuUndZeige(befehl, meldung) {
    sag('blattErgebnis', 'Einen Moment …');
    const antwort = await sendeAktion(hausToken(), befehl);
    if (!antwort?.ok) {
      return sag('blattErgebnis', 'Das hat nicht geklappt – bitte noch einmal.', 'fehler');
    }
    if (antwort.stand) { stand = antwort.stand; male(); }
    fuelleBlatt();
    sag('blattErgebnis', meldung, 'gut');
  }

  byId('blattTische').addEventListener('click', event => {
    const knopf = event.target.closest('[data-tisch-ids]');
    if (!knopf) return;
    if (knopf.dataset.tischIds === 'ohne') {
      return tuUndZeige({ art: 'tisch', id: blattId, tableIds: [] }, 'Tisch freigegeben – die Gruppe steht ohne Tisch.');
    }
    tuUndZeige({ art: 'tisch', id: blattId, tableIds: knopf.dataset.tischIds.split(',') },
      `Umgesetzt auf Tisch ${knopf.dataset.nummer}.`);
  });

  byId('blattPersonenForm').addEventListener('submit', event => {
    event.preventDefault();
    const anzahl = Math.trunc(Number(byId('blattPersonen').value));
    if (!Number.isFinite(anzahl) || anzahl < 1 || anzahl > 24) {
      return sag('blattErgebnis', 'Bitte 1 bis 24 Personen eintragen.', 'fehler');
    }
    tuUndZeige({ art: 'personen', id: blattId, guests: anzahl }, `Personenzahl auf ${anzahl} geändert.`);
  });

  byId('blattNotizForm').addEventListener('submit', event => {
    event.preventDefault();
    const text = byId('blattNotiz').value.trim();
    tuUndZeige({ art: 'notiz', id: blattId, text }, text ? 'Notiz gespeichert.' : 'Notiz entfernt.');
  });
}

function fuelleBlatt() {
  const party = (stand?.parties || []).find(eintrag => eintrag.id === blattId);
  if (!party) { byId('blatt').close(); return; }
  const plan = buildFloorplan(stand.floorplan);
  const policy = stand.floorplan.policy || {};
  const dauer = wer => durationFor(wer.guests, policy);

  byId('blattName').textContent = `${party.name} · ${party.guests}\u00a0P. · ${party.time}\u00a0Uhr`;
  const aktuelle = party.tableIds?.length
    ? `Tisch ${party.tableIds.map(id => plan.tables.find(t => t.id === id)?.number ?? '?').join(' + ')}`
    : 'noch ohne Tisch';
  byId('blattInfo').textContent = aktuelle
    + (party.kontakt?.telefon ? ` · ${party.kontakt.telefon}` : '')
    + (party.quelle === 'online' ? ' · online gebucht' : '');
  const notizZeile = byId('blattNotizZeile');
  notizZeile.hidden = !party.notiz;
  notizZeile.textContent = party.notiz ? `Wunsch des Gastes: ${party.notiz}` : '';
  byId('blattPersonen').value = String(party.guests);
  byId('blattNotiz').value = party.notiz || '';

  // Freie Tische im Zeitfenster dieser Reservierung. Zwei Fenster stossen
  // sich, wenn keines vor dem anderen endet.
  const start = minutenVon(party.time);
  const ende = start + dauer(party);
  const belegt = new Set();
  for (const andere of stand.parties || []) {
    if (andere.id === party.id || andere.date !== party.date || !andere.tableIds?.length) continue;
    const andererStart = minutenVon(andere.time);
    let andereEnde = andererStart + dauer(andere);
    if (andere.left) andereEnde = Math.min(andereEnde, minutenVon(andere.left));
    if (andererStart < ende && start < andereEnde) {
      for (const id of andere.tableIds) belegt.add(id);
    }
  }
  const gesperrt = new Set(stand.blockedTables || []);
  const aktuelleIds = new Set(party.tableIds || []);
  const passtFrei = id => !gesperrt.has(id) && !belegt.has(id) && !aktuelleIds.has(id);

  // Einzeltische und zusammengeschobene Tische in einer Liste, die beste
  // Groesse zuerst - grosse Gruppen bekommen so denselben Ein-Tipp-Weg.
  const nummerVon = id => plan.tables.find(entry => entry.id === id)?.number ?? '?';
  const einzelne = plan.tables
    .filter(tisch => passtFrei(tisch.id) && tisch.seats >= party.guests)
    .map(tisch => ({
      ids: [tisch.id],
      nummer: String(tisch.number),
      seats: tisch.seats,
      text: `Tisch ${tisch.number} · ${tisch.seats} Pl.${plan.levels.length > 1 ? ` · ${tisch.levelName}` : ''}`
    }));
  const kombis = (plan.combos || [])
    .filter(kombi => kombi.seats >= party.guests
      && party.guests >= (kombi.minGuests || 1)
      && kombi.tableIds.every(passtFrei))
    .map(kombi => ({
      ids: kombi.tableIds,
      nummer: kombi.tableIds.map(nummerVon).join(' + '),
      seats: kombi.seats,
      text: `Tisch ${kombi.tableIds.map(nummerVon).join(' + ')} · ${kombi.seats} Pl.`
    }));
  const kandidaten = [...einzelne, ...kombis]
    .sort((a, b) => (a.seats - party.guests) - (b.seats - party.guests) || a.ids.length - b.ids.length)
    .slice(0, 12);

  const kasten = byId('blattTische');
  kasten.textContent = '';
  for (const kandidat of kandidaten) {
    const knopf = document.createElement('button');
    knopf.type = 'button';
    knopf.dataset.tischIds = kandidat.ids.join(',');
    knopf.dataset.nummer = kandidat.nummer;
    knopf.textContent = kandidat.text;
    kasten.append(knopf);
  }
  if (party.tableIds?.length) {
    const ohne = document.createElement('button');
    ohne.type = 'button';
    ohne.className = 'leise';
    ohne.dataset.tischIds = 'ohne';
    ohne.textContent = 'Ohne Tisch';
    kasten.append(ohne);
  }
  if (!kandidaten.length) {
    const hinweis = document.createElement('p');
    hinweis.className = 'blatt-leer';
    hinweis.textContent = 'Zur gewünschten Zeit ist nichts Passendes frei – auch nicht zusammengeschoben. Früher oder später am Mittag ist eher Platz.';
    kasten.prepend(hinweis);
  }
}

// ---- Telefonische Reservierung ---------------------------------------------

function verdrahteNeueReservierung() {
  const form = byId('neuForm');
  byId('neuZeigen').addEventListener('click', () => {
    form.hidden = !form.hidden;
    if (!form.hidden) {
      // Heute vorbelegen - wer fuer einen anderen Tag reserviert, stellt um.
      const nu = jetzt();
      const tag = byId('neuTag');
      tag.value = tag.value || nu.datum;
      tag.min = nu.datum;
      // Naechste Viertelstunde vorschlagen - meistens ist es "gleich".
      const d = new Date();
      const minuten = Math.min(13 * 60 + 30, Math.max(11 * 60 + 30, Math.ceil((d.getHours() * 60 + d.getMinutes() + 15) / 15) * 15));
      byId('neuZeit').value = `${pad(Math.floor(minuten / 60))}:${pad(minuten % 60)}`;
      byId('neuName').focus();
    }
  });
  byId('neuWeg').addEventListener('click', () => { form.hidden = true; });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const name = byId('neuName').value.trim();
    const date = byId('neuTag').value;
    const time = byId('neuZeit').value;
    const guests = Number(byId('neuPersonen').value);
    if (name.length < 2 || !date || !time || !guests) {
      return sag('neuErgebnis', 'Name, Tag, Uhrzeit und Personenzahl eintragen – mehr braucht es nicht.', 'fehler');
    }
    // Der Gast staende sonst nirgends: geschlossene Tage ueberspringt die Leiste.
    if (!istOffenerTag(date, geschlossene)) return sag('neuErgebnis', 'An diesem Tag ist mittags zu.', 'fehler');
    sag('neuErgebnis', 'Einen Moment …');
    const antwort = await legeEinfach(hausToken(), {
      name, date, time, guests,
      telefon: byId('neuTelefon').value.trim() || null
    });
    if (!antwort?.ok) {
      return sag('neuErgebnis', 'Das hat nicht geklappt – bitte noch einmal.', 'fehler');
    }
    form.hidden = true;
    byId('neuName').value = '';
    byId('neuTelefon').value = '';
    byId('neuPersonen').value = '2';
    byId('neuTag').value = '';
    // Ein anderer Tag taucht nicht in der heutigen Liste auf - das muss die
    // Meldung sagen, sonst sieht das Eintragen wie verschluckt aus.
    const heute = jetzt().datum;
    const wann = date === heute ? `um ${time}` : `am ${new Date(`${date}T12:00:00`).toLocaleDateString('de-AT', {
      weekday: 'long', day: 'numeric', month: 'long'
    })} um ${time}`;
    const wohin = antwort.tisch ? `Tisch ${antwort.tisch}` : 'noch ohne Tisch, in der großen Einteilung zuteilen';
    sag('neuErgebnis', `Eingetragen: ${name}, ${guests} P. ${wann} – ${wohin}.`
      + (date === heute ? '' : ' Erscheint am Tag selbst in der Liste.'), 'gut');
  });
}

// ---- Laufkundschaft --------------------------------------------------------

function verdrahteLaufkundschaft() {
  byId('laufErgebnis').textContent = '';

  async function setze(personen, sperre) {
    if (sperre) sperre.disabled = true;
    sag('laufErgebnis', 'Einen Moment …');
    const antwort = await sendeLaufkunde(hausToken(), personen);
    if (sperre) sperre.disabled = false;
    if (antwort?.ok) {
      sag('laufErgebnis', `${personen} ${personen === 1 ? 'Person' : 'Personen'} an Tisch ${antwort.tisch}`
        + `${antwort.etage ? ` (${antwort.etage})` : ''} – belegt bis ${antwort.bis} Uhr.`, 'gut');
      return;
    }
    sag('laufErgebnis', antwort?.grund === 'voll'
      ? 'Gerade ist kein passender Tisch frei. Oben nachsehen, wer bald fertig ist.'
      : 'Das hat nicht geklappt – bitte noch einmal drücken.', 'fehler');
  }

  document.querySelector('.lauf-knoepfe').addEventListener('click', event => {
    const knopf = event.target.closest('[data-personen]');
    if (knopf) setze(Number(knopf.dataset.personen), knopf);
  });

  // Die grosse Gesellschaft: bis 20 eintippen, derselbe Weg dahinter.
  byId('laufMehr').addEventListener('submit', event => {
    event.preventDefault();
    const feld = byId('laufZahl');
    const personen = Math.trunc(Number(feld.value));
    if (!Number.isFinite(personen) || personen < 1 || personen > 20) {
      return sag('laufErgebnis', 'Bitte eine Zahl von 1 bis 20 eintragen.', 'fehler');
    }
    feld.value = '';
    setze(personen, event.submitter);
  });
}

// ---- Tag leeren mit Rueckgaengig -------------------------------------------

function verdrahteTagLeeren() {
  byId('tagLeeren').addEventListener('click', async () => {
    const knopf = byId('tagLeeren');
    knopf.disabled = true;
    const antwort = await leereTag(hausToken());
    knopf.disabled = false;
    if (!antwort?.ok) return sag('laufErgebnis', 'Leeren hat nicht geklappt – bitte noch einmal.', 'fehler');
    if (!antwort.geleert) return sag('laufErgebnis', 'Heute war nichts zu leeren.', '');
    // Der Balken kommt ueber den Draht (Stand enthaelt den Papierkorb).
  });
  byId('korbZurueck').addEventListener('click', async () => {
    const knopf = byId('korbZurueck');
    knopf.disabled = true;
    const antwort = await stelleTagWiederHer(hausToken());
    knopf.disabled = false;
    if (!antwort?.ok) {
      byId('korbText').textContent = antwort?.grund === 'abgelaufen'
        ? 'Die 15 Minuten sind vorbei – der Tag bleibt geleert.'
        : 'Da war nichts wiederherzustellen.';
      return;
    }
    byId('korbBalken').hidden = true;
  });
}

// ---- Welche Abschnitte, in welcher Reihenfolge -------------------------------
//
// Die gespeicherte Ansicht gilt SOFORT, noch bevor der Dienst antwortet:
// sonst blitzen ausgeblendete Kaesten beim Laden kurz auf.

function verdrahteAnsicht() {
  wendeAn(liesAnsicht());
  // Die Leiste zuletzt: sie ruft wendeAn selbst noch einmal auf und setzt
  // dabei den offenen Reiter.
  verdrahteReiter(liesAnsicht);
  const form = byId('ansichtForm');
  if (form) zeichneEinstellungen(form);
}

// ---- Anmelden ---------------------------------------------------------------
//
// Der Schluessel steht im Link des Hauses hinter #k= und wird beim ersten
// Aufruf gespeichert. Auf dem Homescreen greift das nicht: iOS fuehrt fuer
// eine installierte App einen eigenen Speicher. Also einmal einfuegen.

function zeigeAnmelden() {
  document.body.classList.add('ohne-schluessel');
  const kasten = byId('anmeldeKasten');
  const form = byId('anmeldeForm');
  const ergebnis = byId('anmeldeErgebnis');
  if (!kasten || !form) return;
  kasten.hidden = false;
  byId('verbindung').hidden = true;

  form.addEventListener('submit', async ereignis => {
    ereignis.preventDefault();
    const wert = byId('anmeldeFeld').value.trim();
    if (wert.length < 8) { ergebnis.textContent = 'Der Schlüssel ist zu kurz.'; return; }
    ergebnis.textContent = 'Prüfe …';
    // Erst fragen, dann speichern: ein falscher Schluessel im Speicher
    // wuerde die App bei jedem Start stumm scheitern lassen.
    const antwort = await holeStand(wert);
    if (!antwort?.stand) {
      ergebnis.textContent = 'Der Schlüssel passt nicht. Bitte aus dem Link des Hauses kopieren.';
      return;
    }
    setzeToken(wert);
    window.location.reload();
  });
}

// ---- Menueplan der Woche ----------------------------------------------------
//
// Einmal eintragen, dreimal da: Takeaway auf der Webseite, Mittagskarte zum
// Ansehen und Speichern, Faltkarte fuer den Tisch. Der Dienst prueft und
// nennt, was fehlt - das Formular hier rechnet nichts selbst.

const PLAN_GRUENDE = {
  montag: 'Bitte den Montag der Woche eintragen.',
  kein_montag: 'Das Datum ist kein Montag – bitte den Montag der Woche wählen.',
  preis: 'Bitte den Preis der Mittagsgerichte eintragen, zum Beispiel 15,90.',
  leer: 'Bitte mindestens ein Tagesgericht eintragen.',
  gelassen: 'Nicht veröffentlicht – auf der Webseite bleibt alles, wie es ist.',
  token: 'Dieses Gerät ist nicht angemeldet.',
  aus: 'Kein Dienst eingetragen.',
  netz: 'Keine Verbindung – bitte gleich noch einmal.'
};

async function verdrahteMenueplan() {
  const form = byId('planForm');
  if (!form) return;
  // Die Karten-Seiten liegen neben der Wirt-Ansicht - oder eine Ebene
  // hoeher, wenn sie als Einzeldatei unter /tischplan/ laeuft.
  const wurzel = /\/tischplan\//.test(location.pathname) ? '../' : '';
  byId('planAnsehen').href = `${wurzel}mittagskarte.html?blatt=1`;
  // Die Vorschau laedt erst beim Aufklappen und nach jedem Veroeffentlichen
  // neu - sie zeigt immer die Karte, die die Gaeste sehen, nie den Entwurf.
  const vorschau = byId('planVorschau');
  const vorschauKasten = byId('planVorschauKasten');
  const ladeVorschau = () => {
    if (!vorschau || !vorschauKasten?.open) return;
    vorschau.src = `${wurzel}mittagskarte.html?vorschau=${Date.now()}`;
  };
  vorschauKasten?.addEventListener('toggle', ladeVorschau);

  // Ohne Verbindung ist nicht "kein Plan": dann wartet das Formular, statt leer
  // dazustehen und jemanden die Woche noch einmal tippen zu lassen.
  let antwort = await holeMenueplan();
  while (!antwort?.ok) {
    byId('planStand').textContent = 'Keine Verbindung – der Menüplan kommt, sobald der Dienst wieder antwortet.';
    await new Promise(weiter => setTimeout(weiter, 5000));
    antwort = await holeMenueplan();
  }
  if (!antwort.plan) sag('planInfo', 'Noch kein Plan veröffentlicht. Montag, Preis und Gerichte eintragen, dann veröffentlichen.');
  zeigePlan(antwort);
  verdrahteFormular(ladeVorschau);
}

/**
 * Zeichnet das Formular und stellt es auf die Woche, in der gekocht wird.
 *
 * Freitagabend legt der Dienst den Entwurf fuer die kommende Woche bereit. Er
 * hat Vorrang im Formular: das ist die Woche, an der jetzt gearbeitet wird. Auf
 * der Webseite steht solange weiter die bestaetigte Karte.
 */
function zeigePlan({ plan, entwurf = null }) {
  const form = byId('planForm');
  // Eine von Hand gewaehlte Woche bleibt, auch nach dem Veroeffentlichen: sonst
  // laege unter dem Finger ein anderer Tag.
  const montag = () => form.querySelector('[data-feld="montag"]');
  const gewaehlt = form.dataset.gewaehlt && montag().value;
  zeichneMenueplan(form, entwurf || plan);
  stellePlanWoche(form, heuteDatum(), geschlossene);
  if (gewaehlt) {
    montag().value = gewaehlt;
    montag().dispatchEvent(new Event('change', { bubbles: true }));
  }
  byId('planWeg').hidden = !plan;
  zeigePlanStand({ plan, entwurf });
}

/**
 * Holt nach, was ein anderes Geraet veroeffentlicht oder der Dienst ueber Nacht
 * bereitgelegt hat. Bis 27.12.2026 standen auf einem Tablet, das uebers
 * Wochenende offen blieb, am Montag die alten Gerichte unter den neuen Daten, und
 * eine Preisaenderung veroeffentlichte sie wieder. Was hier jemand eingetragen
 * oder als Woche gewaehlt hat, bleibt stehen.
 */
async function ladePlan() {
  const gleich = lage => JSON.stringify([lage.plan, lage.entwurf]);
  const darf = () => planLage && !document.body.classList.contains('plan-offen');
  if (!darf()) return;
  planAbruf += 1;
  const nummer = planAbruf;
  const antwort = await holeMenueplan();
  if (antwort?.ok && nummer === planAbruf && darf() && gleich(antwort) !== gleich(planLage)) zeigePlan(antwort);
}

/** Die Knoepfe des Menueplan-Kastens. Einmal verdrahtet, nicht je Neuzeichnen. */
function verdrahteFormular(ladeVorschau) {
  const form = byId('planForm');
  if (form.dataset.verdrahtet) return;
  form.dataset.verdrahtet = '1';

  // Ungespeichertes darf nicht still verloren gehen: sobald der Wirt etwas
  // aendert, faehrt unten eine Leiste mit dem Veroeffentlichen-Knopf mit.
  // Ohne sie tippt man die Woche ein, scrollt weiter - und die Karte auf der
  // Webseite steht unveraendert da, ohne dass es irgendwo auffaellt.
  //
  // Nur eine andere Woche zu waehlen ist noch keine Aenderung: so sperrt man
  // auch einen einzelnen Tag in vier Wochen zu.
  const merkeAenderung = event => {
    if (!event.target.matches('[data-feld="montag"]')) document.body.classList.add('plan-offen');
  };
  form.addEventListener('input', merkeAenderung);
  form.addEventListener('change', merkeAenderung);
  form.addEventListener('click', event => {
    if (event.target.closest('.plan-pfeil, .plan-weg, .knopf.klein:not(.plan-sperre)')) merkeAenderung(event);
  });
  form.addEventListener('change', event => {
    if (!event.target.matches('[data-feld="montag"]')) return;
    form.dataset.gewaehlt = '1';
    form.querySelector('.plan-wann').hidden = true;
    zeigeTageslage(form, heuteDatum(), geschlossene);
  });
  // "kein mittag" am Wochentag: wirkt sofort und gehoert nicht zum Plan -
  // deshalb keine Leiste "noch nicht veroeffentlicht". Mehrere Tage schnell
  // hintereinander gehen auch. Gemeldet wird erst nach dem letzten: sonst springt
  // die Seite zur Gaesteliste, waehrend der Finger schon beim naechsten Tag ist.
  const gewollt = new Map();
  form.addEventListener('click', event => {
    const knopf = event.target.closest('.plan-sperre');
    if (!knopf) return;
    const block = knopf.closest('.plan-tag');
    const tag = block.dataset.datum;
    const zu = !block.classList.contains('plan-tag-zu');
    nacheinander(knopf, async () => {
      await setzeTage([tag], zu);
      gewollt.set(tag, zu);
      if (zuOffen > 1) return;
      const tage = [...gewollt.keys()].sort();
      const geklappt = datum => geschlossene.includes(datum) === gewollt.get(datum);
      const neuZu = tage.filter(datum => gewollt.get(datum) && geklappt(datum));
      const lagen = tage.filter(datum => !geklappt(datum)).map(datum => form.querySelector(`[data-datum="${datum}"] .plan-lage`));
      gewollt.clear();
      sag('zuInfo', '');
      for (const lage of lagen.filter(Boolean)) {
        lage.hidden = false;
        lage.textContent = 'Das hat nicht geklappt – bitte noch einmal.';
        lage.dataset.art = 'fehler';
      }
      if (neuZu.length && meldeZu(neuZu)) {
        // Auch wenn das Haus den Kasten sonst ausgeblendet hat.
        byId('zuKasten').hidden = false;
        byId('zuKasten').open = true;
        byId('zuKasten').scrollIntoView();
      }
    }, true);
  });
  byId('planLeisteSetzen')?.addEventListener('click', () => byId('planSetzen').click());

  // Die Woche von Hand vorruecken - denselben Weg geht der Dienst
  // Freitagabend von selbst. Der Knopf hilft, wenn der Wirt frueher
  // anfangen will oder ein Freitag einmal ausgefallen ist.
  byId('planWoche')?.addEventListener('click', async () => {
    if (document.body.classList.contains('plan-offen')
      && !window.confirm('Im Menüplan gibt es Änderungen, die noch nicht veröffentlicht sind. Sie gehen dabei verloren. Trotzdem vorrücken?')) return;
    sag('planInfo', 'Woche wird vorgerückt …');
    const antwort = await rueckeWocheVor(hausToken());
    if (!antwort?.ok) return sag('planInfo', 'Das hat nicht geklappt.', 'fehler');
    if (antwort.grund === 'schon_aktuell') return sag('planInfo', 'Der Plan steht schon auf der laufenden Woche.', 'gut');
    if (antwort.grund === 'kein_plan') return sag('planInfo', 'Es gibt noch keinen Plan, den man vorrücken könnte.', 'fehler');
    if (antwort.grund === 'entwurf_liegt_schon') return sag('planInfo', 'Ein Entwurf für die kommende Woche liegt schon bereit.', 'gut');
    sag('planInfo', 'Entwurf für die kommende Woche liegt bereit – bitte prüfen und veröffentlichen.', 'gut');
    document.body.classList.remove('plan-offen');
    delete form.dataset.gewaehlt;
    ladePlan();
  });

  byId('planSetzen').addEventListener('click', async () => {
    const neu = liesMenueplan(form);
    // Auf der Webseite steht immer genau eine Woche, die neue ab sofort. Wird
    // davor noch gekocht, fehlen dort die Gerichte dieser Tage.
    const davor = neu.montag > leitTag()
      ? mittageZwischen(leitTag(), datumPlus(neu.montag, -1)).filter(tag => !geschlossene.includes(tag)) : [];
    if (davor.length && !window.confirm(`Auf der Webseite steht dann sofort die Woche ab ${kurzTag(neu.montag)} `
      + `Für ${spanne(davor)} stehen dort keine Tagesgerichte mehr. Jetzt schon veröffentlichen?`)) return;
    sag('planInfo', 'Wird veröffentlicht …');
    // Was jetzt noch getippt wuerde, ginge mit der Antwort verloren.
    form.inert = byId('planSetzen').disabled = true;
    // Waehrend hier jemand tippte, kann ein anderes Geraet veroeffentlicht haben.
    const dort = await holeMenueplan();
    const antwort = dort?.ok && dort.plan?.stand !== planLage.plan?.stand
      && !window.confirm('Auf der Webseite hat sich der Menüplan inzwischen geändert. Mit „OK“ gilt, was hier steht.')
      ? { grund: 'gelassen' } : await sendeMenueplan(hausToken(), neu);
    form.inert = byId('planSetzen').disabled = false;
    if (!antwort?.ok) {
      return sag('planInfo', PLAN_GRUENDE[antwort?.grund] || 'Das hat nicht geklappt – bitte noch einmal.', 'fehler');
    }
    // Was noch unterwegs ist, kennt den neuen Plan nicht.
    planAbruf += 1;
    document.body.classList.remove('plan-offen');
    byId('planWeg').textContent = 'Plan entfernen';
    zeigePlan(antwort);
    ladeVorschau();
    zeigeKarte();
    // Am Wochenende bestellt, als noch die alten Gerichte da standen: das kann
    // nur jemand am Telefon klaeren.
    const anrufen = antwort.unpassend || [];
    if (anrufen.length) {
      return sag('planInfo', 'Veröffentlicht. Bitte anrufen – bestellt ist ein Gericht, das es an dem Tag nicht mehr gibt: '
        + `${anrufen.map(({ name, nummer, date, telefon }) => `${name} (Takeaway Nr.\u00a0${nummer}, ${kurzTag(date)}) ${telefon}`).join(' · ')}`, 'fehler');
    }
    const tagesgerichte = antwort.plan.tage.reduce((summe, tag) => summe + tag.gerichte.length, 0);
    sag('planInfo', `Veröffentlicht: ${tagesgerichte} Tagesgericht(e), ${antwort.plan.vital.length} vital, `
      + `${antwort.plan.alacarte.length} à la carte – Takeaway, Mittagskarte und Faltkarte sind auf dem neuen Stand.`, 'gut');
  });

  // Entfernen in zwei Klicks: der erste fragt, der zweite tut es. Ein
  // versehentlich geleerter Plan hiesse eine leere Takeaway-Karte.
  const weg = byId('planWeg');
  weg.addEventListener('click', async () => {
    if (!weg.dataset.sicher) {
      weg.dataset.sicher = '1';
      weg.textContent = 'Wirklich entfernen?';
      setTimeout(() => { delete weg.dataset.sicher; weg.textContent = 'Plan entfernen'; }, 6000);
      return;
    }
    delete weg.dataset.sicher;
    weg.textContent = 'Plan entfernen';
    const antwort = await loescheMenueplan(hausToken());
    sag('planInfo', antwort?.ok
      ? 'Plan entfernt – Takeaway und Mittagskarte fallen auf PDF und Textliste zurück.'
      : 'Entfernen hat nicht geklappt.', antwort?.ok ? 'gut' : 'fehler');
    if (antwort?.ok) {
      planAbruf += 1;
      weg.hidden = true;
      zeigePlanStand({ plan: null, entwurf: planLage.entwurf });
    }
    zeigeKarte();
  });
}

// Was auf der Webseite steht und welcher Entwurf bereitliegt. Leer, bis der
// Dienst geantwortet hat.
let planLage = null;
let planAbruf = 0;

/**
 * Der Stand oben im Kasten: fuer welche Woche der Plan gilt und wie viele
 * Gerichte davon zum Mitnehmen freigegeben sind. Eine Zeile, die beim
 * Hinschauen die Frage beantwortet "steht die Woche schon?".
 */
function zeigePlanStand(lage = planLage) {
  const zeile = byId('planStand');
  if (!zeile || !lage) return;
  planLage = lage;
  const { plan } = lage;
  // Ist in der Woche des Entwurfs mittags zu, steht das Formular schon weiter -
  // dann ist es nicht mehr dieser Entwurf.
  const entwurf = byId('planForm').querySelector('[data-feld="montag"]').value === lage.entwurf?.montag ? lage.entwurf : null;
  const kurz = datum => new Date(`${datum}T12:00:00`).toLocaleDateString('de-AT', { day: 'numeric', month: 'long' });
  if (entwurf) {
    const bis = new Date(`${entwurf.montag}T12:00:00`);
    bis.setDate(bis.getDate() + 4);
    const bisText = bis.toLocaleDateString('de-AT', { day: 'numeric', month: 'long' });
    zeile.textContent = `Entwurf für ${kurz(entwurf.montag)} – ${bisText}: die Gerichte der Vorwoche stehen als Vorlage da. `
      + 'Anpassen und veröffentlichen – bis dahin '
      + (plan?.fortgeschriebenSeit ? 'stehen auf der Webseite die alten Gerichte, schon mit dem neuen Datum.'
        : `steht auf der Webseite ${plan ? `die Woche ab ${kurz(plan.montag)}.` : 'noch nichts.'}`);
    zeile.dataset.art = 'entwurf';
    return;
  }
  if (!plan) {
    zeile.textContent = 'Noch nicht veröffentlicht – auf der Webseite steht noch kein Menüplan.';
    zeile.dataset.art = 'offen';
    return;
  }
  const tage = plan.tage.flatMap(tag => tag.gerichte);
  const alle = [...tage, ...plan.vital, ...plan.alacarte];
  const mit = alle.filter(gericht => gericht.takeaway !== false).length;
  // Die Preisspanne der Menues auf einen Blick: "alle 15,90" beruhigt,
  // "14,90 bis 17,90" sagt, dass es sich zu pruefen lohnt.
  const menuePreise = [...tage, ...plan.vital].map(g => g.preis).filter(p => typeof p === 'number');
  const euro = p => p.toFixed(2).replace('.', ',');
  const spanne = menuePreise.length
    ? (Math.min(...menuePreise) === Math.max(...menuePreise)
      ? ` · Menüs alle €\u00a0${euro(menuePreise[0])}`
      : ` · Menüs €\u00a0${euro(Math.min(...menuePreise))} bis ${euro(Math.max(...menuePreise))}`)
    : '';
  const bis = new Date(`${plan.montag}T12:00:00`);
  bis.setDate(bis.getDate() + 4);
  zeile.textContent = `Veröffentlicht für ${kurz(plan.montag)} – `
    + `${bis.toLocaleDateString('de-AT', { day: 'numeric', month: 'long' })} · `
    + `${alle.length} Gerichte, davon ${mit} zum Mitnehmen${spanne}.`;
  zeile.dataset.art = 'gut';
}

// ---- Mittagskarte und Takeaway-Karte ---------------------------------------

function verdrahteKarten() {
  zeigeKarte();
  byId('karteDatei').addEventListener('change', async event => {
    const datei = event.target.files?.[0];
    event.target.value = '';
    if (!datei) return;
    sag('karteInfo', 'Lade hoch …');
    const antwort = await sendeKarte(hausToken(), datei);
    sag('karteInfo', antwort?.ok
      ? 'Die neue Karte ist da und steht ab sofort auf der Webseite.'
      : 'Hochladen hat nicht geklappt. Ist es ein PDF?', antwort?.ok ? 'gut' : 'fehler');
    zeigeKarte();
  });
  byId('karteWeg').addEventListener('click', async () => {
    sag('karteInfo', 'Entferne …');
    const antwort = await loescheKarte(hausToken());
    sag('karteInfo', antwort?.ok ? 'Karte entfernt.' : 'Entfernen hat nicht geklappt.', antwort?.ok ? 'gut' : 'fehler');
    zeigeKarte();
  });

  // Takeaway-Karte: vorbefuellt vom Dienst, nie ueberschrieben beim Tippen.
  const feld = byId('taKarteText');
  feld.addEventListener('input', () => { feld.dataset.beruehrt = '1'; });
  const fuelleVor = () => {
    if (!feld.dataset.beruehrt && typeof stand?.takeawayKarteText === 'string') {
      feld.value = stand.takeawayKarteText;
    }
  };
  fuelleVor();
  setInterval(fuelleVor, 5000);
  byId('taKarteSetzen').addEventListener('click', async () => {
    sag('taKarteInfo', 'Wird veröffentlicht …');
    const antwort = await sendeTakeawayKarte(hausToken(), feld.value);
    if (!antwort?.ok) return sag('taKarteInfo', 'Das hat nicht geklappt – bitte noch einmal.', 'fehler');
    sag('taKarteInfo', antwort.gerichte.length
      ? `Veröffentlicht: ${antwort.gerichte.length} Gericht(e) sind jetzt bestellbar.`
      : 'Karte geleert – die Seite nimmt keine Bestellungen mehr an.', 'gut');
  });
}

async function zeigeKarte() {
  const info = await holeKarteInfo();
  const da = Boolean(info?.ok && info.da);
  byId('karteAnsehen').hidden = !da;
  byId('karteWeg').hidden = !da;
  if (!da) { byId('karteStand').textContent = 'Noch keine Karte hochgeladen.'; return; }
  // Aus dem Menueplan ist die Karte eine Seite der Webseite - von der
  // Einzeldatei unter /tischplan/ aus eine Ebene hoeher (wie planAnsehen).
  const eineHoeher = info.art === 'plan' && /\/tischplan\//.test(location.pathname);
  byId('karteAnsehen').href = `${eineHoeher ? '../' : ''}${await karteAdresse(info)}`;
  const von = new Date(info.stand);
  byId('karteStand').textContent = Number.isNaN(von.getTime())
    ? 'Eine Karte ist hinterlegt.'
    : `Aktuelle Karte vom ${von.toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'long' })}.`;
}


// ---- Eigene Termine --------------------------------------------------------
//
// Der Wirt setzt an, die Startseite zeigt. Die Liste hier ist dieselbe, die
// der Gast sieht - nach Datum sortiert, Vergangenes weg. Loeschen ist ein
// Klick, denn ein falscher Termin auf der Gaesteseite ist schlimmer als ein
// fehlender.

async function maleEigeneEvents() {
  const liste = byId('eventListe');
  if (!liste) return;
  const antwort = await holeEigeneEvents();
  liste.textContent = '';
  const events = antwort?.events || [];
  if (!events.length) {
    const leer = document.createElement('li');
    leer.className = 'leer';
    leer.textContent = 'Noch nichts angesetzt.';
    liste.append(leer);
    return;
  }
  for (const event of events) {
    const li = document.createElement('li');
    const wann = document.createElement('span');
    wann.className = 'event-wann';
    const datum = new Date(`${event.date}T12:00:00`);
    wann.textContent = datum.toLocaleDateString('de-AT', { weekday: 'short', day: '2-digit', month: 'short' })
      + (event.beginn ? ` · ${event.beginn}` : '');
    const was = document.createElement('span');
    was.className = 'event-was';
    was.textContent = event.title + (event.type && event.type !== 'Termin im Haus' ? ` – ${event.type}` : '');
    const weg = document.createElement('button');
    weg.type = 'button';
    weg.className = 'knopf leise';
    weg.textContent = 'Entfernen';
    weg.addEventListener('click', async () => {
      weg.disabled = true;
      const geloescht = await loescheEigenesEvent(hausToken(), event.id);
      if (!geloescht?.ok) { weg.disabled = false; return sag('eventInfo', 'Löschen hat nicht geklappt.', 'fehler'); }
      sag('eventInfo', `„${event.title}“ ist entfernt.`);
      maleEigeneEvents();
    });
    li.append(wann, was, weg);
    liste.append(li);
  }
}

function verdrahteEigeneEvents() {
  const form = byId('eventForm');
  if (!form) return;
  maleEigeneEvents();
  form.addEventListener('submit', async ereignis => {
    ereignis.preventDefault();
    const event = {
      titel: byId('eventTitel').value.trim(),
      datum: byId('eventDatum').value,
      zeit: byId('eventZeit').value,
      untertitel: byId('eventUntertitel').value.trim(),
      link: byId('eventLink').value.trim()
    };
    sag('eventInfo', 'Einen Moment …');
    const antwort = await legeEigenesEvent(hausToken(), event);
    if (!antwort?.ok) {
      const gruende = {
        titel: 'Der Titel braucht mindestens drei Zeichen.',
        datum: 'Bitte ein Datum wählen.',
        vergangen: 'Das Datum liegt in der Vergangenheit.',
        zeit: 'Die Uhrzeit sieht nicht richtig aus.',
        link: 'Der Link muss mit https:// beginnen.',
        token: 'Kein Zugang - bitte den Einrichtungslink neu öffnen.'
      };
      return sag('eventInfo', gruende[antwort?.grund] || 'Das hat nicht geklappt.', 'fehler');
    }
    sag('eventInfo', `„${antwort.event.titel}“ steht ab sofort auf der Startseite.`, 'gut');
    form.reset();
    maleEigeneEvents();
  });
}


// ---- Tische sperren --------------------------------------------------------
//
// Der eine Handgriff des Alltags: Tisch 4 ist kaputt, Tisch 4 ist wieder da.
// Die Liste malt sich aus dem Stand - dieselbe Quelle wie ueberall, also
// stimmt sie auch, wenn ein zweites Geraet sperrt.

function maleSperren() {
  const kasten = byId('sperreListe');
  if (!kasten || !stand?.floorplan) return;
  const plan = buildFloorplan(stand.floorplan);
  const zu = new Set(stand.blockedTables || []);
  kasten.textContent = '';
  for (const table of plan.tables) {
    const knopf = document.createElement('button');
    knopf.type = 'button';
    knopf.className = zu.has(table.id) ? 'sperre zu' : 'sperre';
    knopf.dataset.tisch = table.id;
    knopf.setAttribute('aria-pressed', String(zu.has(table.id)));
    const nummer = document.createElement('b');
    nummer.textContent = String(table.number ?? table.id);
    const meta = document.createElement('span');
    meta.textContent = `${table.seats}P · ${table.levelName || ''}`;
    knopf.append(nummer, meta);
    kasten.append(knopf);
  }
}

function verdrahteSperren() {
  const kasten = byId('sperreListe');
  if (!kasten) return;
  kasten.addEventListener('click', async ereignis => {
    const knopf = ereignis.target.closest('[data-tisch]');
    if (!knopf) return;
    knopf.disabled = true;
    const sperren = knopf.getAttribute('aria-pressed') !== 'true';
    const antwort = await sendeTischsperre(hausToken(), knopf.dataset.tisch, sperren);
    knopf.disabled = false;
    if (!antwort?.ok) return sag('sperreInfo', 'Das hat nicht geklappt - bitte noch einmal.', 'fehler');
    // Wer umgesetzt wurde, steht hier - und wer keinen Platz fand, erst recht.
    const bewegt = antwort.umgesetzt || [];
    const ohne = bewegt.filter(eintrag => !eintrag.tische);
    if (ohne.length) {
      sag('sperreInfo', `Gesperrt. ${ohne.map(e => `${e.name} (${e.time})`).join(', ')} `
        + 'hat keinen freien Tisch mehr - bitte von Hand einteilen.', 'fehler');
    } else if (bewegt.length) {
      sag('sperreInfo', `Gesperrt. Umgesetzt: ${bewegt.map(e => `${e.name} (${e.time})`).join(', ')}.`);
    } else {
      sag('sperreInfo', sperren ? 'Tisch ist gesperrt.' : 'Tisch ist wieder frei.');
    }
    // Der neue Stand kommt ueber den Draht; die Liste malt dann von selbst.
  });
}


// ---- Tische & Stuehle ueber Anzahlen ---------------------------------------
//
// "Fuenf Zweiertische, acht Vierertische" - die Sicht, in der ein Wirt seinen
// Raum beschreibt. Jeder Klick veroeffentlicht sofort einen neuen Plan; die
// Umsetzung entwurzelter Reservierungen macht der Dienst und meldet sie.

/** Waehrend ein Klick unterwegs ist, nimmt der Kasten keinen zweiten an. */
let bestandLaeuft = false;

function aktiveOrdnung() {
  const config = stand?.floorplan;
  const layouts = config?.layouts || [];
  return layouts.find(layout => layout.id === config?.activeLayout) || layouts[0] || null;
}

function maleBestand() {
  const kasten = byId('bestandListe');
  if (!kasten) return;
  const layout = aktiveOrdnung();
  if (!layout) return;
  kasten.textContent = '';
  for (const level of [...layout.levels].sort((a, b) => (a.order || 0) - (b.order || 0))) {
    const block = document.createElement('div');
    block.className = 'bestand-etage';
    const titel = document.createElement('h4');
    titel.textContent = level.name;
    block.append(titel);
    const groessen = zaehleGroessen(level);
    if (!groessen.length) {
      const leer = document.createElement('p');
      leer.className = 'bestand-leer';
      leer.textContent = 'Noch keine Tische – unten eine Größe ergänzen.';
      block.append(leer);
    }
    for (const { seats, anzahl } of groessen) {
      const zeile = document.createElement('div');
      zeile.className = 'bestand-zeile';
      const name = document.createElement('span');
      name.textContent = `${seats}er-Tische`;
      const weniger = document.createElement('button');
      weniger.type = 'button';
      weniger.textContent = '−';
      weniger.setAttribute('aria-label', `Einen ${seats}er-Tisch in ${level.name} weniger`);
      weniger.dataset.level = level.id;
      weniger.dataset.seats = String(seats);
      weniger.dataset.soll = String(anzahl - 1);
      const zahl = document.createElement('b');
      zahl.textContent = String(anzahl);
      const mehr = document.createElement('button');
      mehr.type = 'button';
      mehr.textContent = '+';
      mehr.setAttribute('aria-label', `Ein ${seats}er-Tisch in ${level.name} mehr`);
      mehr.dataset.level = level.id;
      mehr.dataset.seats = String(seats);
      mehr.dataset.soll = String(anzahl + 1);
      zeile.append(name, weniger, zahl, mehr);
      block.append(zeile);
    }
    kasten.append(block);
  }
}

async function stelleBestand(levelId, seats, soll) {
  if (bestandLaeuft) return;
  const layout = aktiveOrdnung();
  const level = layout?.levels.find(eintrag => eintrag.id === levelId);
  if (!level) return;
  const tables = setzeAnzahl(level, seats, soll);
  if (!tables) return;
  const neu = planMitTischen(stand.floorplan, layout.id, levelId, tables);
  if (!neu) return;
  bestandLaeuft = true;
  sag('bestandInfo', 'Einen Moment …');
  const antwort = await sendePlan(hausToken(), { floorplan: neu });
  bestandLaeuft = false;
  if (!antwort?.ok) return sag('bestandInfo', 'Das hat nicht geklappt - bitte noch einmal.', 'fehler');
  if (antwort.stand) { stand = antwort.stand; male(); }
  const bewegt = antwort.umgesetzt || [];
  const ohne = bewegt.filter(eintrag => !eintrag.tische);
  if (ohne.length) {
    sag('bestandInfo', `Übernommen. ${ohne.map(e => `${e.name} (${e.time})`).join(', ')} `
      + 'hat keinen freien Tisch mehr - bitte von Hand einteilen.', 'fehler');
  } else if (bewegt.length) {
    sag('bestandInfo', `Übernommen. Umgesetzt: ${bewegt.map(e => `${e.name} (${e.time})`).join(', ')}.`);
  } else {
    sag('bestandInfo', 'Übernommen - gilt sofort, auch für die Ampel auf der Gästeseite.');
  }
}

function verdrahteBestand() {
  const kasten = byId('bestandListe');
  if (!kasten) return;
  kasten.addEventListener('click', ereignis => {
    const knopf = ereignis.target.closest('button[data-level]');
    if (!knopf) return;
    stelleBestand(knopf.dataset.level, Number(knopf.dataset.seats), Number(knopf.dataset.soll));
  });

  // Neue Groesse: einmal ergaenzen legt den ersten Tisch an, danach zaehlt
  // man mit plus und minus weiter.
  const auswahl = byId('bestandGroesse');
  for (let seats = 1; seats <= 12; seats += 1) {
    const option = document.createElement('option');
    option.value = String(seats);
    option.textContent = `${seats} Plätze`;
    if (seats === 2) option.selected = true;
    auswahl.append(option);
  }
  byId('bestandNeu').addEventListener('submit', ereignis => {
    ereignis.preventDefault();
    const layout = aktiveOrdnung();
    if (!layout) return;
    // In die erste Etage; verschieben und feiner ordnen geht in der grossen
    // Einteilung. Fuer "wir haben jetzt auch Sechsertische" reicht das.
    const level = [...layout.levels].sort((a, b) => (a.order || 0) - (b.order || 0))[0];
    const seats = Number(auswahl.value);
    const schon = zaehleGroessen(level).find(eintrag => eintrag.seats === seats)?.anzahl || 0;
    stelleBestand(level.id, seats, schon + 1);
  });
}


// ---- Kein Mittag: Tage zusperren, Gaeste verstaendigen ----------------------
//
// Zwei Entscheidungen, bewusst getrennt: Zusperren stoppt NEUE Buchungen.
// Absagen verstaendigt die BESTEHENDEN Gaeste. Wer an einem zugesperrten Tag
// noch kommen will, steht im Kasten, bis er abgesagt ist - und wer keine
// Mailadresse hinterlassen hat, danach mit Telefonnummer, bis ihn jemand
// angerufen hat.

/** "mo 28.12." oder "mo 28.12. – fr 08.01." */
const spanne = tage => [...new Set([tage[0], tage.at(-1)])].map(kurzTag).join(' – ');

let zuReihe = Promise.resolve();
let zuRuheBis = 0;

/**
 * Eins nach dem anderen. In der Liste zaehlt kein zweiter Tipp, solange etwas
 * laeuft, und auch einen Augenblick danach nicht: sie ist dann zusammengerueckt,
 * und unter dem Finger liegt schon der naechste Eintrag. Die Wochentage bleiben
 * stehen - dort stellt sich jeder Tipp hinten an (`warten`). Nur derselbe Knopf
 * ruht auch hier: er heisst jetzt "oeffnen", und ein Doppeltipp naehme alles
 * zurueck.
 */
function nacheinander(knopf, tu, warten = false) {
  if (warten ? performance.now() < knopf.ruhtBis : zuOffen || performance.now() < zuRuheBis) return;
  zuOffen += 1;
  knopf.disabled = true;
  const lauf = zuReihe.then(tu);
  zuReihe = lauf.catch(() => {});
  lauf.finally(() => {
    zuOffen -= 1;
    knopf.ruhtBis = zuRuheBis = performance.now() + 600;
    knopf.disabled = false;
    ladeGeschlossene();
  });
}

/** Den Stand sofort nachholen - auch wenn der Draht gerade unterbrochen ist. */
async function holeFrisch() {
  const frisch = await holeStand(hausToken());
  if (frisch?.stand) { stand = frisch.stand; male(); }
}

/** Sperrt Tage zu oder wieder auf. Falsch: es hat nicht geklappt - was schon zu ist, steht in der Liste. */
async function setzeTage(tage, zu) {
  sag('zuInfo', 'Einen Moment …');
  let antwort = null;
  let bekannt = geschlossene;
  for (const tag of tage) {
    antwort = await setzeTagZu(hausToken(), tag, zu);
    if (!antwort?.ok) break;
    bekannt = antwort.tage;
  }
  uebernimmGeschlossene(bekannt);
  // Wer inzwischen gebucht hat, muss gleich mit in der Liste stehen.
  await holeFrisch();
  return antwort?.ok === true;
}

/** Wer an den zugesperrten Tagen noch kommen will - und wen die Absage nicht per Mail erreicht hat. */
function zuGaeste() {
  const amGeschlossenen = liste => (liste || []).filter(eintrag => geschlossene.includes(eintrag.date));
  // Wer selbst abgesagt hat (ohne Grund), weiss es schon. Und wird der Tag
  // wieder geoeffnet, bleiben die anderen stehen: ihre Reservierung kommt davon
  // nicht zurueck.
  const nichtErreicht = (stand?.parties || []).filter(party => party.date >= heuteDatum() && party.status === 'storniert'
    && party.stornoGrund && (party.absageOffen || !party.kontakt?.email));
  return {
    absagen: amGeschlossenen(stand?.parties).filter(party => party.status !== 'storniert' && !party.arrived && !party.left),
    anrufen: [
      ...nichtErreicht.map(party => ({
        date: party.date, name: party.name, telefon: party.kontakt?.telefon, email: party.kontakt?.email,
        was: `${kurzTag(party.date)} ${party.time} · ${party.guests}\u00a0P.${party.kontakt?.email ? ' · Mail ging nicht hinaus' : ''}`,
        erledigt: () => sendeAktion(hausToken(), { art: 'entfernen', id: party.id })
      })),
      ...amGeschlossenen(stand?.takeaway).filter(bestellung => bestellung.status !== 'abgeholt').map(bestellung => ({
        date: bestellung.date, name: bestellung.name, telefon: bestellung.telefon,
        was: `${kurzTag(bestellung.date)} ${bestellung.abholzeit} · Takeaway Nr.\u00a0${bestellung.nummer}`,
        erledigt: () => sendeTakeawayAktion(hausToken(), { art: 'entfernen', id: bestellung.id })
      }))
    ]
  };
}

/** Die Meldung nach dem Zusperren. Wahr, wenn noch jemand zu verstaendigen ist. */
function meldeZu(tage) {
  const { absagen, anrufen } = zuGaeste();
  const offen = [...absagen, ...anrufen].some(wer => tage.includes(wer.date));
  sag('zuInfo', `Zugesperrt: ${zeitraeume(tage).map(spanne).join(', ')}`
    + (offen ? ' Es gibt noch Gäste für diese Zeit – bitte hier darunter verständigen.' : ' Online geht für diese Zeit nichts mehr herein.'),
  offen ? 'fehler' : 'gut');
  return offen;
}

// Was zuletzt in der Liste stand.
let zuInhalt = '';

function maleZu() {
  const liste = byId('zuListe');
  if (!liste) return;
  const { absagen, anrufen } = zuGaeste();
  const raeume = zeitraeume(geschlossene);
  const wartend = tage => (stand?.mittagWarteliste || []).filter(tag => tage.includes(tag.datum)).reduce((summe, tag) => summe + tag.wartend, 0);
  const offen = absagen.length + anrufen.length;

  const kurz = byId('zuKurz');
  kurz.dataset.zustand = offen ? 'voll' : raeume.length ? 'teils' : 'offen';
  kurz.textContent = offen ? 'Gäste verständigen'
    : raeume.length > 1 ? `${geschlossene.length} Tage zu`
      : raeume.length ? spanne(raeume[0]) : 'Tage zusperren';

  // Nur neu bauen, wenn sich etwas geaendert hat: sonst verliert jede Minute den
  // Platz, wer mit Tastatur oder Vorlesefunktion auf einem Knopf steht.
  const inhalt = JSON.stringify([absagen, anrufen, raeume, raeume.map(wartend)]);
  if (inhalt === zuInhalt) return;
  zuInhalt = inhalt;
  liste.textContent = '';
  const reihe = ({ titel, telefon, email, info, knopfText, klasse = 'knopf leise', achtung = false, tu }) => {
    const li = document.createElement('li');
    if (achtung) li.dataset.ton = 'spaet';
    const wer = document.createElement('div');
    wer.className = 'wer';
    const b = document.createElement('b');
    b.textContent = titel;
    wer.append(b);
    if (telefon || email) {
      const kontakt = document.createElement('a');
      kontakt.href = telefon ? `tel:${telefon.replace(/\s+/g, '')}` : `mailto:${email}`;
      kontakt.textContent = telefon || email;
      wer.append(kontakt);
    }
    const s = document.createElement('span');
    s.textContent = info;
    wer.append(s);
    const knopf = document.createElement('button');
    knopf.type = 'button';
    knopf.className = klasse;
    knopf.textContent = knopfText;
    knopf.setAttribute('aria-label', `${knopfText}, ${titel}`);
    knopf.addEventListener('click', () => nacheinander(knopf, tu));
    li.append(wer, knopf);
    liste.append(li);
  };

  for (const tag of geschlossene) {
    const gruppen = absagen.filter(party => party.date === tag);
    if (!gruppen.length) continue;
    reihe({
      // Mit Namen: das Absagen ist endgueltig, und der Tag steht nicht mehr in
      // der Leiste unter "heute".
      titel: kurzTag(tag), achtung: true, info: gruppen.map(party => `${party.name}\u00a0(${party.guests})`).join(', '),
      knopfText: 'Absagen', klasse: 'knopf warn', tu: () => sageAb(tag, gruppen.length)
    });
  }
  for (const wer of anrufen) {
    reihe({
      titel: `${wer.name} ${wer.telefon ? 'anrufen' : 'verständigen'}`, telefon: wer.telefon, email: wer.email, achtung: true,
      info: `${wer.was}${wer.telefon || wer.email ? '' : ' · keine Nummer'}`,
      knopfText: 'Erledigt',
      tu: async () => {
        if (!window.confirm(`Weiß ${wer.name} Bescheid? Der Eintrag wird dann gelöscht.`)) return;
        const antwort = await wer.erledigt();
        // "unbekannt": schon abgehakt, auf diesem oder einem anderen Geraet.
        if (!antwort?.ok && antwort?.grund !== 'unbekannt') return sag('zuInfo', 'Das hat nicht geklappt – bitte noch einmal.', 'fehler');
        await holeFrisch();
        sag('zuInfo', '');
      }
    });
  }
  for (const tage of raeume) {
    reihe({
      titel: spanne(tage), knopfText: 'Öffnen',
      info: `${wartePlural(tage.length, 'Mittag', 'Mittage')} zugesperrt${wartend(tage) ? ` · ${wartend(tage)} auf der Warteliste` : ''}`,
      tu: async () => {
        // Danach rueckt die Liste nach: ein zweiter Tipp traefe den naechsten Eintrag.
        if (!window.confirm(`${spanne(tage)} wieder öffnen?`)) return;
        if (!await setzeTage(tage, false)) return sag('zuInfo', 'Das hat nicht geklappt – bitte noch einmal.', 'fehler');
        sag('zuInfo', `Wieder offen: ${spanne(tage)}`, 'gut');
        // Der Zeitraum steht gleich wieder im Formular: vertippt oder nur
        // kuerzer gemeint, ist er mit einem Handgriff richtig.
        stelleZeitraum(tage[0], tage.at(-1));
        planFolgt();
      }
    });
  }
  if (!liste.children.length) {
    const leer = document.createElement('li');
    leer.className = 'leer';
    leer.textContent = 'Kein Tag zugesperrt.';
    liste.append(leer);
  }
}

/** Den Tag absagen: Mail an alle mit Adresse, die anderen stehen danach mit Nummer da. */
async function sageAb(tag, anzahl) {
  const wann = new Date(`${tag}T12:00:00`).toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'long' });
  if (!window.confirm(`${wartePlural(anzahl, 'Reservierung', 'Reservierungen')} am ${wann} absagen? Wer eine Mailadresse hinterlassen hat, bekommt sofort eine Absage. Das lässt sich nicht zurücknehmen.`)) return;
  sag('zuInfo', 'Einen Moment …');
  const antwort = await sageTagAb(hausToken(), tag, tag === heuteDatum()
    ? 'Heute bleibt unser Mittag ausnahmsweise geschlossen.'
    : 'Wir kochen an diesem Tag leider nicht mittags.');
  if (!antwort?.ok) return sag('zuInfo', 'Das hat nicht geklappt – bitte noch einmal.', 'fehler');
  if (antwort.stand) { stand = antwort.stand; male(); }
  const ohneMail = antwort.anrufen.length;
  sag('zuInfo', ohneMail
    ? `Abgesagt. ${wartePlural(ohneMail, 'Gast ist', 'Gäste sind')} nicht per Mail zu erreichen – bitte hier darunter verständigen.`
    : 'Abgesagt – die Mails an die Gäste sind unterwegs.', ohneMail ? 'fehler' : 'gut');
}

/**
 * Fuellt von und bis. Der Knopf sagt vorher, wie viele Mittage das sind.
 * Geschrieben wird nur, was anders ist: sonst leert der Browser das Feld, in dem
 * jemand am Computer gerade ein Datum tippt.
 */
function stelleZeitraum(von, bis = von) {
  for (const [id, was, wert] of [['zuVon', 'value', von], ['zuBis', 'value', bis], ['zuBis', 'min', von]]) {
    if (byId(id)[was] !== wert) byId(id)[was] = wert;
  }
  const anzahl = mittageZwischen(von, bis).length;
  byId('zuSperren').textContent = anzahl > 1 && anzahl <= 60 ? `${anzahl} Mittage zusperren` : 'Zusperren';
}

/** Der Menueplan darunter wandert mit - seine Woche nur, solange niemand darin schreibt oder eine andere gewaehlt hat. */
function planFolgt() {
  const form = byId('planForm');
  if (document.body.classList.contains('plan-offen') || form.dataset.gewaehlt) zeigeTageslage(form, heuteDatum(), geschlossene);
  else stellePlanWoche(form, heuteDatum(), geschlossene);
  zeigePlanStand();
}

function verdrahteZu() {
  const form = byId('zuForm');
  if (!form) return;
  const von = byId('zuVon');
  const bis = byId('zuBis');
  von.min = heuteDatum();
  stelleZeitraum(leitTag());
  // Standen beide auf demselben Tag, ist einer gemeint: "Bis" wandert mit.
  von.addEventListener('change', () => stelleZeitraum(von.value, bis.value < von.value || bis.value === bis.min ? von.value : bis.value));
  bis.addEventListener('change', () => stelleZeitraum(von.value, bis.value));

  form.addEventListener('submit', ereignis => {
    ereignis.preventDefault();
    const tage = mittageZwischen(von.value, bis.value);
    if (!tage.length) return sag('zuInfo', 'Da ist von selbst zu – Wochenende oder Feiertag.', 'fehler');
    if (tage.length > 60) return sag('zuInfo', 'Das sind mehr als 60 Mittage. Stimmt das Jahr?', 'fehler');
    nacheinander(byId('zuSperren'), async () => {
      if (!await setzeTage(tage, true)) return sag('zuInfo', 'Das hat nicht geklappt – bitte noch einmal.', 'fehler');
      meldeZu(tage);
      planFolgt();
    });
  });
}

// Die Oeffnungszeiten-Karte: zwei Zeiten, ein Speichern. Der Dienst haelt
// die Leitplanken (Raster, Rahmen, Mindestdauer) - hier wird nur gemeldet,
// was er dazu sagt.
// ---- Hinweis auf der Startseite (01.10.) ----------------------------------
async function verdrahteHinweis() {
  const form = byId('hinweisForm');
  if (!form) return;
  const stand = await holeHinweis();
  const gespeichert = stand?.text ? stand : stand?.gespeichert;
  if (gespeichert?.text) {
    byId('hinweisText').value = gespeichert.text;
    byId('hinweisBis').value = gespeichert.bis || '';
    sag('hinweisInfo', stand?.text ? 'Steht gerade auf der Startseite.' : 'Abgelaufen – steht nicht mehr auf der Startseite.', stand?.text ? 'gut' : '');
  }
  const speichere = async (text, bis) => {
    const antwort = await setzeHinweis(hausToken(), text, bis);
    if (!antwort?.ok) return sag('hinweisInfo', antwort?.grund === 'bis' ? 'Das Datum passt nicht.' : 'Das hat nicht geklappt.', 'fehler');
    sag('hinweisInfo', antwort.text
      ? `Gespeichert – steht ab sofort auf der Startseite${antwort.bis ? `, bis ${new Date(`${antwort.bis}T12:00:00`).toLocaleDateString('de-AT')}` : ''}.`
      : 'Entfernt – auf der Startseite steht wieder „Dornbirn · Vorarlberg“.', 'gut');
  };
  form.addEventListener('submit', ereignis => {
    ereignis.preventDefault();
    speichere(byId('hinweisText').value.trim(), byId('hinweisBis').value);
  });
  byId('hinweisWeg')?.addEventListener('click', () => {
    byId('hinweisText').value = '';
    byId('hinweisBis').value = '';
    speichere('', '');
  });
}

// ---- Mailversand selbst umstellen (15.11.2026) ----------------------------
//
// Sarah stellt den Versand auf das Brevo-Konto des Hauses um, ohne Jonas und
// ohne Cloudflare: Schluessel einfuegen, pruefen lassen (fuenf Testmails),
// nachsehen, umstellen. Der Dienst stellt nur um, was er vorher bewiesen hat
// (server/src/mailversand.mjs). Der Schluessel steht danach nirgends mehr im
// Browser - das Feld wird sofort geleert.
//
// Seit 28.12.2026 zwei Dinge mehr: fehlt bei Brevo nur eugen.family, haelt das
// nicht mehr auf (`ersatz`), und hat der Dienst einen Postausgang, liegt jede
// Mail zum Ansehen da (`ausgang`, server/src/postausgang.mjs).

const MAIL_GRUENDE = {
  leer: 'Bitte den API-Schlüssel aus Brevo einfügen.',
  smtp_schluessel: 'Das ist ein SMTP-Schlüssel (er beginnt mit „xsmtpsib-“). Gebraucht wird ein API-Schlüssel: in Brevo unter Einstellungen → SMTP & API → API Keys & MCP.',
  form: 'Das sieht nicht wie ein Brevo-Schlüssel aus. Bitte den Schlüssel noch einmal ganz kopieren und einfügen.',
  an: 'Bitte eine gültige Mailadresse für die Testmails eintragen.',
  zu_oft: 'Zu viele Versuche in der letzten Stunde. Bitte später noch einmal – jede Prüfung verschickt bis zu fünf Mails.',
  konto_gesperrt: 'Brevo hat euer Konto gesperrt oder prüft es gerade. Bitte in Brevo nachsehen oder den Brevo-Support fragen.',
  pruefung_veraltet: 'Inzwischen wurde neu geprüft (vielleicht auf einem anderen Gerät). Bitte die neuen Testmails ansehen und dann umstellen.',
  testumgebung: 'Unter dieser Adresse verschickt der Dienst keine Mails, deshalb lässt sich hier auch nichts umstellen.',
  schluessel_ungueltig: 'Brevo kennt diesen Schlüssel nicht. Bitte den Schlüssel noch einmal ganz kopieren – oder in Brevo einen neuen erzeugen.',
  ip_gesperrt: 'Brevo sperrt die Adresse des Dienstes (IP-Sperre). In Brevo: Einstellungen → Sicherheit → Autorisierte IPs, bei „API keys“ auf „Deactivate“. Danach noch einmal prüfen.',
  konto_nicht_freigeschaltet: 'Brevo hat den Versand in eurem Konto noch nicht freigeschaltet. Bitte den Brevo-Support um die Freischaltung bitten (Vorlage in der Anleitung) und danach noch einmal prüfen.',
  keine_berechtigung: 'Dem Schlüssel fehlen Rechte. In Brevo beim Schlüssel (drei Punkte → „Edit API key“) „Transactional email“ auf „All“ und „Account“ auf „Read/write“ stellen, speichern und noch einmal prüfen.',
  darf_nicht_beglaubigen: 'Der Schlüssel darf die Domains nicht beglaubigen. In Brevo beim Schlüssel (drei Punkte → „Edit API key“) „Account“ auf „Read/write“ stellen, speichern und noch einmal prüfen.',
  dns_unvollstaendig: 'Brevo findet bei einer Domain noch nicht alle Einträge (siehe oben). Sie stehen bei Hetzner; manchmal sieht Brevo sie erst nach Stunden. Bitte später noch einmal prüfen. Bleibt es so, mit Markus die Einträge bei Hetzner mit denen in Brevo vergleichen (Domains → die Domain).',
  nicht_beglaubigt: 'Brevo hat eine Domain noch nicht beglaubigt (siehe oben). Bitte in einer Stunde noch einmal prüfen. Bleibt es so, in Brevo unter „Domains“ bei der Domain nachsehen, was Brevo meldet.',
  domain_fehlt: 'Eine Domain fehlt in eurem Brevo-Konto (siehe oben). In Brevo unter „Domains“ die Domain hinzufügen („Add a domain“) – die Einträge bei Hetzner stehen schon – und noch einmal prüfen. Das Beglaubigen erledigt dann der Dienst.',
  absender_ungueltig: 'Brevo nimmt die Absenderadresse nicht an – meist ist die Domain noch nicht beglaubigt. In Brevo unter „Domains“ nachsehen.',
  zu_viele: 'Brevo bremst gerade. Bitte in ein paar Minuten noch einmal.',
  brevo_stoerung: 'Brevo hat gerade eine Störung. Bitte später noch einmal.',
  brevo_fehler: 'Brevo hat die Anfrage abgelehnt. Bitte später noch einmal – bleibt es so, den Brevo-Support fragen und die Uhrzeit dazuschreiben.',
  netz: 'Brevo oder der Dienst war nicht erreichbar. Bitte in ein paar Minuten noch einmal.',
  token: 'Dieses Gerät ist nicht angemeldet – dafür braucht es den Link mit dem Hausschlüssel.',
  keine_pruefung: 'Bitte zuerst prüfen lassen – umgestellt wird nur, was vorher geklappt hat.',
  pruefung_abgelaufen: 'Die Prüfung ist älter als zwei Stunden. Bitte noch einmal prüfen lassen.',
  unvollstaendig: 'Das hat nicht geklappt. Bitte noch einmal prüfen lassen.'
};
const mailGrund = grund => MAIL_GRUENDE[grund] || 'Das hat nicht geklappt. Bitte noch einmal versuchen.';
// In der Liste nur das Stichwort - die Erklaerung steht einmal darunter.
const MAIL_KURZ = {
  schluessel_ungueltig: 'Brevo kennt den Schlüssel nicht', ip_gesperrt: 'IP-Sperre bei Brevo',
  konto_nicht_freigeschaltet: 'Versand im Konto noch nicht freigeschaltet', keine_berechtigung: 'dem Schlüssel fehlen Rechte',
  absender_ungueltig: 'Absender nicht angenommen', netz: 'nicht erreichbar', zu_viele: 'Brevo bremst gerade',
  konto_gesperrt: 'Konto bei Brevo gesperrt oder in Prüfung',
  darf_nicht_beglaubigen: 'der Schlüssel darf nicht beglaubigen', dns_unvollstaendig: 'Einträge noch nicht vollständig',
  nicht_beglaubigt: 'noch nicht beglaubigt', domain_fehlt: 'fehlt im Brevo-Konto',
  brevo_stoerung: 'Störung bei Brevo', brevo_fehler: 'abgelehnt'
};
const mailKurz = grund => MAIL_KURZ[grund] || 'abgelehnt';
const mailZeit = iso => {
  const d = new Date(iso);
  return Number.isFinite(d.getTime())
    ? d.toLocaleString('de-AT', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '';
};
const mailUhr = iso => {
  const d = new Date(iso);
  return Number.isFinite(d.getTime()) ? d.toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' }) : '';
};

// Fuenf Absender - fehlt eugen.family bei Brevo noch, sind es drei.
const testmails = ersatz => (ersatz?.length
  ? { zahl: 'drei', von: 'willkommen@, service@ und veranstaltungen@wirtschaft-dornbirn.at' }
  : { zahl: 'fünf', von: 'willkommen@, service@, veranstaltungen@wirtschaft-dornbirn.at, tickets@ und uri@eugen.family' });

function maleMailSchritte(schritte, nachgesehen = false) {
  const liste = byId('mailSchritte');
  liste.textContent = '';
  for (const s of schritte || []) {
    const li = document.createElement('li');
    let text = '';
    if (s.was === 'schluessel') {
      const konto = s.konto ? ` – Brevo-Konto ${s.konto.name ? `„${s.konto.name}“` : ''}${s.konto.email ? ` (${s.konto.email})` : ''}` : '';
      text = s.ok ? `Schlüssel gültig${konto}` : `Schlüssel: ${mailKurz(s.grund)}`;
    } else if (s.was === 'domain') {
      // Seit 15.11.2026 beglaubigt der Dienst selbst - "eben" sagt, dass er es gerade getan hat.
      if (s.ok) text = s.eben ? `${s.name} ist jetzt beglaubigt – eben vom Dienst bei Brevo erledigt` : `${s.name} ist beglaubigt`;
      else if (s.grund === 'domain_fehlt') text = `${s.name} steht nicht in eurem Brevo-Konto`;
      else if (s.grund === 'dns_unvollstaendig') text = `${s.name}: Brevo findet noch nicht alle Einträge${s.fehlt?.length ? ` (fehlt: ${s.fehlt.join(', ')})` : ''}`;
      else if (s.grund === 'darf_nicht_beglaubigen') text = `${s.name}: Der Schlüssel darf die Domain nicht beglaubigen`;
      else if (s.grund === 'nicht_beglaubigt') text = `${s.name} ist noch nicht beglaubigt`;
      else text = `${s.name}: ${mailKurz(s.grund)}`;
      if (s.ok === null && !nachgesehen) text += ' – das hält nicht auf';
    } else if (s.was === 'domains') {
      text = s.ok === null
        ? 'Domains: Der Schlüssel darf sie nicht lesen – deshalb entscheiden die Testmails.'
        : `Domains: ${mailKurz(s.grund)}`;
    } else if (s.was === 'testmail') {
      text = s.ok ? `Testmail von ${s.absender} an Brevo übergeben` : `Testmail von ${s.absender}: ${mailKurz(s.grund)}`;
    }
    if (!text) continue;
    li.textContent = text;
    if (s.ok === false) li.dataset.art = 'fehler';
    else if (s.ok === true) li.dataset.art = 'gut';
    liste.append(li);
  }
  liste.hidden = !liste.children.length;
}

// Was der Dienst zuletzt gesagt hat - fuer die Rueckfrage bei "Zurueck" und
// die Kennung der Pruefung, die "jetzt umstellen" meint.
let mailStandZuletzt = null;
let mailPruefung = '';

const MAIL_HINAUS = {
  unterwegs: ' · geht gerade an euer Postfach', ja: ' · an euer Postfach geschickt', nein: ' · von Brevo nicht angenommen', tagesgrenze: ' · heute nicht mehr verschickt (Tagesgrenze)'
};

/** Die Mails zum Ansehen - nur, wenn der Dienst einen Postausgang hat. */
async function maleMailAusgang(ausgang) {
  byId('mailAusgangKasten').hidden = !ausgang;
  if (!ausgang) return;
  const basis = await apiAdresse();
  const zeilen = ausgang.map(mail => {
    const li = document.createElement('li');
    const wer = document.createElement('div');
    wer.className = 'wer';
    const betreff = document.createElement('b');
    betreff.textContent = mail.betreff;
    const wann = document.createElement('span');
    wann.textContent = `${mailZeit(mail.zeit)} · von ${mail.von} an ${mail.an}${MAIL_HINAUS[mail.hinaus] || ''}`;
    wer.append(betreff, wann);
    const link = document.createElement('a');
    link.className = 'knopf leise';
    link.href = `${basis}/post/${mail.id}`;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = 'ansehen';
    link.setAttribute('aria-label', `${mail.betreff} ansehen`);
    li.append(wer, link);
    return li;
  });
  if (!zeilen.length) {
    const leer = document.createElement('li');
    leer.className = 'leer';
    leer.textContent = 'Noch keine – zum Beispiel einen Tisch reservieren, dann liegt die Bestätigung hier.';
    zeilen.push(leer);
  }
  byId('mailAusgang').replaceChildren(...zeilen);
}

/** Wann zuletzt etwas geklappt hat, und woran es seither scheitert. */
function maleMailZuletzt(z) {
  const teile = [];
  if (z?.ok) teile.push(`Zuletzt erfolgreich verschickt: ${mailZeit(z.ok)}.`);
  if (z?.fehler && (!z.ok || Date.parse(z.fehler.zeit) > Date.parse(z.ok))) {
    teile.push(`Letzter Fehler beim Versand (${mailZeit(z.fehler.zeit)}): ${mailGrund(z.fehler.art)}`);
  }
  byId('mailZuletzt').textContent = teile.join(' ');
  byId('mailZuletzt').hidden = !teile.length;
}

/**
 * Es hat sich etwas getan, und der Kasten steht offen: die Liste neu holen.
 * War der Dienst beim Laden nicht erreichbar, holt das den ganzen Kasten nach.
 */
let mailAusgangUhr = 0;
let mailAbruf = 0;
function frischeMailAusgang() {
  if ((mailStandZuletzt?.ok && !mailStandZuletzt.ausgang) || !byId('mailKasten').open) return;
  clearTimeout(mailAusgangUhr);
  // Eine Sekunde spaeter: die Mail entsteht erst nach der Buchung.
  mailAusgangUhr = setTimeout(async () => {
    mailAbruf += 1;
    const nummer = mailAbruf;
    const stand = await holeMailversand(hausToken());
    // Inzwischen kam etwas Neueres: die alte Antwort zaehlt nicht mehr.
    if (nummer !== mailAbruf || !stand?.ok) return;
    if (!mailStandZuletzt?.ok) return maleMailStand(stand);
    maleMailAusgang(stand.ausgang);
    maleMailZuletzt(stand.zuletzt);
  }, 1000);
}

/** Was „Jetzt nachsehen“ ergeben hat - als Meldung unter dem Kasten. */
function mailNachgesehen({ aktiv, ersatz, fertig, schritte = [] }) {
  if (!aktiv) return ['Inzwischen wurde zurückgestellt – hier ist nichts mehr nachzusehen.'];
  if (fertig.length) return [`${fertig.join(' und ')} ist jetzt freigeschaltet: Ab sofort kommen auch diese Mails von der eigenen Adresse.`, 'gut'];
  if (!ersatz.length) return ['Schon erledigt: Alle Mails kommen inzwischen von der eigenen Adresse.', 'gut'];
  // Nur was bei Brevo oder im DNS liegt, erledigt sich von selbst. Alles andere
  // braucht einen Handgriff, und der Text dazu steht schon oben (MAIL_GRUENDE).
  const grund = schritte.find(s => !s.ok)?.grund;
  return ['dns_unvollstaendig', 'nicht_beglaubigt'].includes(grund)
    ? ['Bei Brevo ist es noch nicht so weit (siehe oben). Die Webseite sieht jede Nacht von selbst nach.']
    : [mailGrund(grund), 'fehler'];
}

function maleMailStand(stand) {
  mailAbruf += 1;
  mailStandZuletzt = stand;
  mailPruefung = stand?.pruefung?.id || '';
  maleMailAusgang(stand?.ausgang);
  byId('mailErsatzKasten').hidden = !stand?.ersatz?.length;
  const feld = byId('mailStand');
  const form = byId('mailForm');
  byId('mailUmstellenKasten').hidden = true;
  byId('mailZurueckKasten').hidden = true;
  maleMailZuletzt(stand?.erlaubt ? stand.zuletzt : null);
  if (!stand?.ok) {
    feld.textContent = mailGrund(stand?.grund);
    feld.dataset.art = 'offen';
    form.hidden = true;
    return;
  }
  if (!stand.erlaubt) {
    feld.textContent = mailGrund('testumgebung');
    delete feld.dataset.art;
    form.hidden = true;
    return;
  }
  form.hidden = false;
  if (stand.aktiv) {
    const konto = stand.konto?.name ? ` „${stand.konto.name}“` : '';
    const absender = stand.absender
      ? ` Absender: ${[...new Set([`${stand.absender.haupt} (Haus)`, stand.absender.service, stand.absender.warteliste, stand.absender.kulturhaus, stand.absender.events])]
        .filter(adresse => adresse !== stand.absender.haupt).join(', ')}.`
      : '';
    const wohin = stand.ausgang ? ` Unter dieser Adresse kommen sie nur bei ${stand.postfach} an – kein Gast bekommt eine.` : '';
    feld.textContent = `Umgestellt: Seit ${mailZeit(stand.seit)} gehen alle Mails über euer Brevo-Konto${konto} (Schlüssel ${stand.schluessel}).${wohin}${absender}`;
    feld.dataset.art = 'gut';
    byId('mailErsatz').textContent = `Bei Brevo fehlt noch ${(stand.ersatz || []).join(' und ')}. Bis dahin kommen die Mails der Kulturhaus-Warteliste und der Terminliste `
      + `von ${stand.absender.haupt}; Antworten gehen trotzdem an tickets@ und uri@eugen.family. Die Webseite sieht jede Nacht nach und stellt dann von selbst um.`;
    byId('mailZurueckKasten').hidden = false;
    byId('mailPruefen').textContent = 'Neuen Schlüssel prüfen';
  } else {
    feld.textContent = stand.ausgang
      ? 'Unter dieser Adresse bekommt kein Gast eine Mail. Jede liegt unten zum Ansehen, so wie sie ankäme. Mit Schlüssel und Adresse kommt sie auch wirklich an – aber nur bei euch.'
      : stand.bisher
      ? 'Noch nicht umgestellt: Die Mails gehen über das Brevo-Konto von Jonas, mit seiner privaten Adresse als Absender – deshalb landen sie oft im Spam.'
      : 'Noch nicht umgestellt: Im Dienst ist noch kein Mailversand eingerichtet.';
    feld.dataset.art = 'entwurf';
    byId('mailPruefen').textContent = 'Prüfen und Testmails schicken';
  }
  if (stand.pruefung) {
    byId('mailUmstellenKasten').hidden = false;
    const { zahl, von } = testmails(stand.pruefung.ersatz);
    sag('mailInfo', `Geprüft um ${mailUhr(stand.pruefung.geprueftAm)} mit dem Schlüssel ${stand.pruefung.schluessel}: An ${stand.pruefung.an} sind ${zahl} Testmails unterwegs, je eine von ${von}. `
      + `Sind alle ${zahl} angekommen, jede mit ihrem Absender (bitte auch im Spam-Ordner nachsehen)? Dann jetzt umstellen. Die Prüfung gilt bis ${mailUhr(stand.pruefung.gueltigBis)} Uhr.`, 'gut');
  }
}

async function verdrahteMailversand() {
  const form = byId('mailForm');
  if (!form) return;
  const lade = async () => maleMailStand(await holeMailversand(hausToken()));

  // Der Postausgang: beim Aufklappen und beim Zurueckkommen auf dem neuesten Stand.
  byId('mailKasten').addEventListener('toggle', frischeMailAusgang);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) frischeMailAusgang(); });
  for (const knopf of document.querySelectorAll('[data-jetzt]')) {
    knopf.addEventListener('click', async () => {
      knopf.disabled = true;
      const antwort = await schickeJetzt(hausToken(), knopf.dataset.jetzt);
      knopf.disabled = false;
      frischeMailAusgang();
      const warum = {
        keine_karte: 'Es gibt noch keine Mittagskarte – zuerst im Reiter karte eine veröffentlichen.',
        kommende_woche: 'Der Menüplan gilt erst ab einem späteren Montag – so lange wartet auch diese Mail.',
        woche_zu: 'Diese Woche wird nicht mehr gekocht – dann kommt auch keine Wochenkarte.'
      }[antwort?.grund];
      if (!antwort?.ok || warum) return sag('mailAusgangInfo', warum || mailGrund(antwort?.grund), 'fehler');
      if (antwort.abonnenten === 0) return sag('mailAusgangInfo', 'Noch niemand hat die Mittagskarte abonniert und die Anmeldung in der Mail bestätigt.', 'fehler');
      sag('mailAusgangInfo', 'Liegt gleich hier in der Liste.', 'gut');
    });
  }
  byId('mailNachsehen').addEventListener('click', async () => {
    const knopf = byId('mailNachsehen');
    knopf.disabled = true;
    sag('mailInfo', 'Frage bei Brevo nach …');
    const antwort = await seheMailversandNach(hausToken());
    knopf.disabled = false;
    if (!antwort?.ok) return sag('mailInfo', mailGrund(antwort?.grund), 'fehler');
    maleMailStand(antwort);
    maleMailSchritte(antwort.schritte, true);
    sag('mailInfo', ...mailNachgesehen(antwort));
  });

  // Erst die Knoepfe verdrahten, dann laden: sonst schickte ein frueher
  // Druck auf Enter das Formular als Seite ab.
  form.addEventListener('submit', async ereignis => {
    ereignis.preventDefault();
    const feld = byId('mailSchluessel');
    const schluessel = feld.value;
    const an = byId('mailAn').value.trim();
    // Der Schluessel bleibt nicht im Browser stehen - auch nicht bei einem Fehler.
    feld.value = '';
    const knopf = byId('mailPruefen');
    knopf.disabled = true;
    byId('mailUmstellenKasten').hidden = true;
    sag('mailInfo', 'Prüfe bei Brevo und schicke die Testmails … das dauert ein paar Sekunden.');
    const antwort = await pruefeMailversand(hausToken(), schluessel, an);
    knopf.disabled = false;
    maleMailSchritte(antwort?.schritte);
    if (!antwort?.ok) return sag('mailInfo', mailGrund(antwort?.grund), 'fehler');
    mailPruefung = antwort.id || '';
    byId('mailUmstellenKasten').hidden = false;
    const { zahl, von } = testmails(antwort.ersatz);
    sag('mailInfo', `Alles geprüft (Schlüssel ${antwort.schluessel}). Bitte jetzt im Postfach ${antwort.an} nachsehen (auch im Spam-Ordner): Es müssen ${zahl} Testmails da sein, `
      + `je eine von ${von} – und bei jeder muss genau diese Adresse als Absender stehen. `
      + `Stimmt alles, auf „jetzt umstellen“ drücken. Die Prüfung gilt bis ${mailUhr(antwort.gueltigBis)} Uhr.`, 'gut');
  });

  byId('mailUmstellen').addEventListener('click', async () => {
    const knopf = byId('mailUmstellen');
    knopf.disabled = true;
    const antwort = await stelleMailversandUm(hausToken(), mailPruefung);
    knopf.disabled = false;
    if (!antwort?.ok) {
      // Den Stand neu holen: ist die Pruefung weg oder veraltet, verschwindet
      // der Knopf, statt beim naechsten Druck etwas anderes zu melden.
      await lade();
      return sag('mailInfo', mailGrund(antwort?.grund), 'fehler');
    }
    byId('mailSchritte').hidden = true;
    maleMailStand(antwort);
    sag('mailInfo', antwort.ausgang
      ? `Umgestellt. Ab sofort kommt jede Mail von hier bei ${antwort.postfach} an – und nur dort.`
      : 'Umgestellt. Ab sofort gehen alle Mails über euer Brevo-Konto, mit euren Adressen als Absender.', 'gut');
  });

  byId('mailAbbrechen').addEventListener('click', async () => {
    // Auch im Dienst: die Pruefung samt Schluessel ist danach weg - niemand
    // kann sie spaeter auf einem anderen Geraet doch noch umstellen.
    const antwort = await brecheMailversandAb(hausToken());
    byId('mailSchritte').hidden = true;
    if (!antwort?.ok) {
      byId('mailUmstellenKasten').hidden = true;
      return sag('mailInfo', mailGrund(antwort?.grund), 'fehler');
    }
    maleMailStand(antwort);
    sag('mailInfo', 'Abgebrochen – es hat sich nichts geändert, und die Prüfung ist gelöscht.');
  });

  byId('mailZurueck').addEventListener('click', async () => {
    const ohneVersand = mailStandZuletzt && !mailStandZuletzt.bisher;
    const frage = mailStandZuletzt?.ausgang
      ? 'Zurück zum Ansehen ohne Versand? Der Schlüssel eures Kontos wird dabei aus dem Dienst gelöscht.'
      : ohneVersand
      ? 'Achtung: Im Dienst ist sonst kein Mailversand eingerichtet. Nach dem Zurückstellen geht KEINE Mail mehr hinaus – auch keine Bestätigung. Trotzdem zurückstellen?'
      : 'Zurück zum bisherigen Versand über das Konto von Jonas? Der Schlüssel eures Kontos wird dabei aus dem Dienst gelöscht.';
    if (!confirm(frage)) return;
    const antwort = await mailversandZurueck(hausToken());
    if (!antwort?.ok) return sag('mailInfo', mailGrund(antwort?.grund), 'fehler');
    maleMailStand(antwort);
    if (antwort.ausgang) return sag('mailInfo', 'Zurückgestellt: Die Mails liegen wieder nur hier zum Ansehen.', 'gut');
    sag('mailInfo', antwort.bisher
      ? 'Zurückgestellt: Es gilt wieder der bisherige Versand.'
      : 'Zurückgestellt. Es ist jetzt kein Mailversand eingerichtet – bitte neu prüfen und umstellen.', antwort.bisher ? 'gut' : 'fehler');
  });

  await lade();
}

// ---- Anfragen aus Locations und Agentur (01.10.) ---------------------------
function maleAnfragen() {
  const wurzel = byId('anfrageListe');
  if (!wurzel || !stand) return;
  const liste = Array.isArray(stand.anfragen) ? stand.anfragen : [];
  const neu = liste.filter(a => a.status === 'neu').length;
  const zahl = byId('anfrageZahl');
  if (zahl) { zahl.hidden = !neu; zahl.textContent = String(neu); }
  wurzel.textContent = '';
  if (!liste.length) {
    const leer = document.createElement('p');
    leer.className = 'hinweis';
    leer.textContent = 'Noch keine Anfragen.';
    wurzel.append(leer);
    return;
  }
  for (const a of liste) {
    const karte = document.createElement('article');
    karte.className = 'anfrage';
    karte.dataset.status = a.status;
    const kopf = document.createElement('b');
    kopf.textContent = a.betreff;
    const wann = document.createElement('small');
    wann.textContent = `${a.art === 'agentur' ? 'Agentur' : 'Feste & Catering'} · ${new Date(a.zeit).toLocaleString('de-AT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}${a.status === 'erledigt' ? ' · erledigt' : ''}`;
    const wer = document.createElement('p');
    const mail = document.createElement('a');
    mail.href = `mailto:${a.email}?subject=${encodeURIComponent(`Re: ${a.betreff}`)}`;
    mail.textContent = a.email;
    wer.append(`${a.name} · `, mail);
    if (a.telefon) {
      const tel = document.createElement('a');
      tel.href = `tel:${a.telefon.replace(/\s+/g, '')}`;
      tel.textContent = a.telefon;
      wer.append(' · ', tel);
    }
    const text = document.createElement('p');
    text.className = 'anfrage-text';
    text.textContent = (a.zeilen || []).join('\n');
    const knoepfe = document.createElement('div');
    knoepfe.className = 'warte-knoepfe';
    const knopf = (wort, art) => {
      const k = document.createElement('button');
      k.type = 'button';
      k.className = 'knopf leise klein';
      k.textContent = wort;
      k.addEventListener('click', async () => {
        if (art === 'entfernen' && !confirm('Diese Anfrage endgültig entfernen?')) return;
        k.disabled = true;
        await sendeAnfrageAktion(hausToken(), { id: a.id, art });
      });
      return k;
    };
    knoepfe.append(a.status === 'erledigt' ? knopf('wieder offen', 'neu') : knopf('erledigt', 'erledigt'), knopf('entfernen', 'entfernen'));
    karte.append(kopf, wann, wer, text, knoepfe);
    wurzel.append(karte);
  }
}

async function verdrahteOeffnung() {
  const form = byId('oeffnungForm');
  if (!form) return;
  const stand = await holeOeffnung();
  if (stand?.ok) {
    byId('oeffnungVon').value = stand.von;
    byId('oeffnungBis').value = stand.bis;
  }
  form.addEventListener('submit', async ereignis => {
    ereignis.preventDefault();
    const antwort = await setzeOeffnung(hausToken(), byId('oeffnungVon').value, byId('oeffnungBis').value);
    if (!antwort?.ok) {
      const gruende = {
        raster: 'Bitte volle Viertelstunden wählen (z. B. 11:15).',
        rahmen: 'Das Fenster muss zwischen 10:00 und 16:00 liegen.',
        'zu-kurz': 'Mindestens eine Stunde – sonst wäre der Mittag keiner.',
        format: 'Bitte beide Zeiten angeben.'
      };
      return sag('oeffnungInfo', gruende[antwort?.grund] || 'Das hat nicht geklappt.', 'fehler');
    }
    sag('oeffnungInfo', `Gespeichert: Online reserviert werden kann ab sofort Mo–Fr von ${antwort.von} bis ${antwort.bis}.`, 'gut');
  });
}
