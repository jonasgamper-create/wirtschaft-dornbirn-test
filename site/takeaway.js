// Takeaway-Bestellung. Ohne Dienst oder ohne Karte bleibt die Seite ehrlich:
// sie zeigt den Anrufknopf und sonst nichts - ein Formular, das ins Leere
// schickt, waere schlimmer als keines.

import {
  apiAdresse, bestelleTakeaway, holeBestellStatus, holeGeschlossen, holeMenueplan, holePushSchluessel,
  holeTakeawayKarte, meldePushAb, meldePushAn,
  holeKarteAusDatei, meldeMittagskarte, neuAnEinemAnderenTag,
} from './haus-api.js?v=cb396279';
import { istOffenerTag, montagVon, naechsterOffenerTag, tagPlus } from './feiertage.mjs?v=e093f2cb';

const byId = id => document.getElementById(id);

// ---- Der Stand der eigenen Bestellung --------------------------------------
//
// Der Gast hat gerade bestellt, die Seite ist offen - hier steht die Auskunft,
// die er in den naechsten zwanzig Minuten braucht. Sie ersetzt keine Nachricht
// aufs Telefon; wer alles schliesst, kommt zur genannten Zeit. Aber wer die
// Seite offen laesst, sieht es sofort.
//
// Gefragt wird alle zwanzig Sekunden. Ein offener Draht waere sparsamer, wuerde
// aber eine Rolle fuer Gaeste verlangen - und damit eine Tuer, durch die man
// mehr sieht als die eigene Bestellung. Zwanzig Sekunden reichen fuer eine
// Kueche, die zwanzig Minuten braucht.

let statusUhr = 0;
let statusTitelAlt = '';
/** Der Schluessel der Bestellung, die gerade verfolgt wird. */
let laufenderSchluessel = null;
/** Das Push-Angebot wird einmal aufgebaut, nicht bei jeder Abfrage neu. */
let pushAngebotSteht = false;

function statusTon() {
  try {
    const kontext = new (window.AudioContext || window.webkitAudioContext)();
    const oszillator = kontext.createOscillator();
    const laut = kontext.createGain();
    oszillator.frequency.value = 880;
    laut.gain.setValueAtTime(0.0001, kontext.currentTime);
    laut.gain.exponentialRampToValueAtTime(0.14, kontext.currentTime + 0.02);
    laut.gain.exponentialRampToValueAtTime(0.0001, kontext.currentTime + 0.4);
    oszillator.connect(laut).connect(kontext.destination);
    oszillator.start();
    oszillator.stop(kontext.currentTime + 0.45);
  } catch { /* ohne Ton ist die Seite nicht kaputt */ }
}

function zeigeStatus(stand) {
  const kasten = byId('taStatus');
  if (!kasten || !stand?.ok) return;
  const fertig = stand.status === 'fertig';
  const abgeholt = stand.status === 'abgeholt';
  kasten.dataset.stufe = stand.status;
  // Der Termin nimmt die Zeit von hier - nach einem "+10 Min" ist die alte
  // hinfaellig, und ein Kalendereintrag mit der falschen Zeit waere schlimmer
  // als keiner.
  letzterStand = stand;
  // Was schon abgeholt ist, muss nicht mehr vorgemerkt werden.
  const termin = byId('taTermin')?.closest('.ta-termin');
  if (termin) termin.hidden = abgeholt;

  // Kommt der Gast ueber die Adresse zurueck, ist die Bestaetigung oben leer -
  // sie wird hier aus dem Stand gefuellt. Die Abholzeit kommt ohnehin von hier
  // und ist damit auch nach einer Verschiebung die richtige.
  byId('taDoneNummer').textContent = `Nr. ${stand.nummer}`;
  byId('taDoneZeit').textContent = `${tagesName(stand.date)}, ca. ${stand.abholzeit} Uhr`;
  byId('taDoneSumme').textContent = alsPreis(stand.summe);

  // Die grosse Nummer erscheint erst mit "fertig". Vorher waere sie eine Zahl
  // ohne Anlass; jetzt ist sie das Einzige, was der Gast am Tresen braucht.
  const grosseNr = byId('taStatusNr');
  if (grosseNr) {
    grosseNr.hidden = !fertig;
    if (fertig) byId('taStatusNrZahl').textContent = String(stand.nummer);
  }

  // In der Leiste unten steht die Nummer mit: wer sie liest, geht damit an
  // den Tresen, ohne noch einmal nach oben zu scrollen.
  // Bei "fertig" steht die Nummer gross daneben - sie hier zu wiederholen
  // fuellte die Zeile mit derselben Angabe und brach sie unschoen um.
  byId('taStatusText').textContent = abgeholt
    ? 'Abgeholt. Lass es dir schmecken!'
    : (fertig
      ? 'Abholbereit!'
      : `Nr. ${stand.nummer} ist in der Küche. Fertig gegen ${stand.abholzeit} Uhr.`);

  // Der Hinweis beantwortet die Frage, die gerade dran ist - und die aendert
  // sich mit dem Stand. Wurde verschoben, muss das dastehen, sonst wundert
  // sich der Gast ueber die neue Zeit. "Aktualisiert sich von selbst" ist nur
  // solange die richtige Auskunft, wie es noch etwas zu warten gibt.
  byId('taStatusHinweis').textContent = abgeholt
    ? 'Danke fürs Kommen – bis zum nächsten Mal.'
    : (fertig
      ? 'Wir halten es warm. Komm an den Tresen und sag deine Nummer.'
      : (stand.verschobenVon
        ? `Es dauert etwas länger als gedacht: statt ${stand.verschobenVon} Uhr jetzt ${stand.abholzeit} Uhr. Danke fürs Warten!`
        : 'Diese Seite aktualisiert sich von selbst – du kannst sie offen lassen.'));

  // Der Umschlag auf "fertig" passiert genau einmal - hier haengt alles dran,
  // was den Gast erreichen soll, ohne dass er etwas drueckt.
  if (fertig && !statusTitelAlt) {
    statusTitelAlt = document.title;
    document.title = '✓ Fertig! · Wirtschaft Dornbirn';
    if (document.hidden) statusTon();
    // Kurzes Rumpeln in der Hosentasche. Android und Chrome koennen das,
    // iPhone-Safari kennt navigator.vibrate nicht - dort bleiben Ton,
    // Reitertitel und die gruene Leiste. Deshalb geprueft statt vorausgesetzt.
    try { navigator.vibrate?.([180, 90, 180]); } catch { /* nicht erlaubt */ }

    // Der einmalige Anschub der Leiste. Die Klasse muss hinterher wieder weg,
    // sonst greift sie beim naechsten Umschlag nicht mehr - eine Animation
    // startet nicht neu, solange die Klasse schon dransteht.
    kasten.classList.remove('ta-umschlag');
    // Ein erzwungenes Neuberechnen dazwischen: ohne das fasst der Browser
    // Entfernen und Setzen zusammen, und es passiert gar nichts.
    void kasten.offsetWidth;
    kasten.classList.add('ta-umschlag');
    kasten.addEventListener('animationend', () => kasten.classList.remove('ta-umschlag'), { once: true });
  }
  if (!fertig && statusTitelAlt) {
    document.title = statusTitelAlt;
    statusTitelAlt = '';
  }
  if (abgeholt) clearInterval(statusUhr);

  // Das Angebot haengt am Stand, nicht am Bestellknopf: so steht es auch dann
  // richtig da, wenn der Gast ueber seinen gemerkten Link zurueckkommt - und
  // es weiss vom Dienst, ob dieses Geraet schon angemeldet ist.
  // Ist alles vorbei, ist auch die Frage vorbei.
  if (abgeholt && byId('taPush')) byId('taPush').hidden = true;
  else if (!pushAngebotSteht) {
    pushAngebotSteht = true;
    zeigePushAngebot(laufenderSchluessel, stand.pushAn === true);
  }
}

async function verfolge(schluessel) {
  const kasten = byId('taStatus');
  if (!kasten || !schluessel) return;
  kasten.hidden = false;
  laufenderSchluessel = schluessel;

  // Die Adresse zum Wiederfinden. Der Schluessel steht hinter dem Doppelkreuz
  // nicht - er muss an den Dienst, also gehoert er in die Abfrage. Dafuer
  // steht er in keinem Verlauf eines fremden Geraets.
  const adresse = `${location.origin}${location.pathname}?bestellung=${encodeURIComponent(schluessel)}`;
  const link = byId('taStatusAdresse');
  if (link) { link.href = adresse; link.textContent = 'Diesen Stand später wieder öffnen'; }

  const hole = async () => zeigeStatus(await holeBestellStatus(schluessel));
  await hole();
  clearInterval(statusUhr);
  statusUhr = setInterval(hole, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) hole(); });
}
const alsPreis = wert => `€ ${Number(wert).toFixed(2).replace('.', ',')}`;

// ---- Der Kalendereintrag ---------------------------------------------------
//
// Der einzige Weg, der ganz ohne Erlaubnis, ohne Netz und ohne offene Seite
// funktioniert - und auf jedem Telefon gleich. Er meldet nicht "fertig",
// sondern holt den Gast zur zugesagten Zeit zurueck. Bei einer Abholzeit, auf
// die Verlass ist, ist genau das die eigentliche Aufgabe; so arbeitet jede
// Baeckerei, seit es Baeckereien gibt.
//
// Nichts davon geht an den Dienst: die Datei entsteht im Browser.

/** Der aktuelle Stand, damit der Termin die richtige Zeit traegt. */
let letzterStand = null;

function baueAbholtermin(stand) {
  // Die Kalendernorm misst Zeilen in BYTES, nicht in Zeichen: "Käsknöpfle"
  // braucht pro Umlaut zwei. Nach Zeichen zu zaehlen laesst die Zeile ueber
  // die Grenze rutschen; stumpf nach Bytes zu schneiden zerlegt einen Umlaut
  // in zwei Haelften und macht Buchstabensalat daraus. Deshalb wird Zeichen
  // fuer Zeichen gesammelt und dabei die Byte-Laenge mitgezaehlt.
  const messer = new TextEncoder();
  const falte = zeile => {
    const teile = [];
    let laufend = '';
    let bytes = 0;
    let grenze = 75;
    for (const zeichen of zeile) {
      const dazu = messer.encode(zeichen).length;
      if (bytes + dazu > grenze) {
        teile.push(laufend);
        // Fortsetzungszeilen beginnen mit einem Leerzeichen, das mitzaehlt.
        laufend = ' ';
        bytes = 1;
        grenze = 75;
      }
      laufend += zeichen;
      bytes += dazu;
    }
    if (laufend) teile.push(laufend);
    return teile.join('\r\n');
  };
  const schuetze = text => String(text).replace(/[;,]/g, treffer => `\\${treffer}`);

  const tag = String(stand.date || '').replace(/-/g, '');
  const [stunde, minute] = String(stand.abholzeit).split(':').map(Number);
  const bis = stunde * 60 + minute + 15;
  const alsZeit = gesamt => `${String(Math.floor(gesamt / 60)).padStart(2, '0')}${String(gesamt % 60).padStart(2, '0')}00`;
  // DTSTAMP ist Pflicht. Fehlt es, lehnen manche Kalender den Termin ab.
  const jetzt = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

  return `${[
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'CALSCALE:GREGORIAN',
    'PRODID:-//Wirtschaft Dornbirn//Takeaway//DE',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:takeaway-${tag}-${stand.nummer}-${Math.random().toString(36).slice(2, 8)}@wirtschaft-dornbirn.at`,
    `DTSTAMP:${jetzt}`,
    `DTSTART:${tag}T${alsZeit(stunde * 60 + minute)}`,
    `DTEND:${tag}T${alsZeit(bis)}`,
    'STATUS:CONFIRMED',
    `SUMMARY:Essen abholen – Wirtschaft Dornbirn (Nr. ${stand.nummer})`,
    falte(`DESCRIPTION:Deine Takeaway-Bestellung Nr. ${stand.nummer}${schuetze(',')} `
      + `${(stand.posten || []).map(p => `${p.menge}× ${schuetze(p.name)}`).join(schuetze(', '))}. `
      + `Bezahlt wird bei der Abholung. Fragen? +43 5572 20540`),
    falte(`LOCATION:Wirtschaft Dornbirn${schuetze(',')} Bahnhofstraße 24${schuetze(',')} 6850 Dornbirn`),
    // Zehn Minuten vorher: genug, um loszugehen, ohne zu frueh dazustehen.
    'BEGIN:VALARM',
    'TRIGGER:-PT10M',
    'ACTION:DISPLAY',
    `DESCRIPTION:Gleich abholen: Nr. ${stand.nummer} in der Wirtschaft Dornbirn`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n')}\r\n`;
}

byId('taTermin')?.addEventListener('click', () => {
  if (!letzterStand?.abholzeit) return;
  const blob = new Blob([baueAbholtermin(letzterStand)], { type: 'text/calendar;charset=utf-8' });
  const adresse = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = adresse;
  link.download = `wirtschaft-abholung-${letzterStand.date}-nr${letzterStand.nummer}.ics`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(adresse), 1000);
});

// ---- Abholmeldung aufs Geraet ----------------------------------------------
//
// Die einzige Benachrichtigung, die dauerhaft nichts kostet: der Dienst klopft
// direkt beim Push-Server des Browsers an, ohne Anbieter dazwischen. Sie ist
// eine Zugabe, kein Ersatz - wer sie nicht will, hat weiterhin die Leiste auf
// dieser Seite und den Bildschirm im Eingang.
//
// Auf Android genuegt ein Tippen. Auf dem iPhone laesst Apple Push nur zu,
// wenn die Seite vorher zum Home-Bildschirm gelegt wurde; ohne das gibt es
// window.PushManager dort gar nicht. Genau daran wird der Fall erkannt - und
// dann steht dort ehrlich, was zu tun waere, statt eines Knopfes, der nichts
// tut.

let pushToken = null;

const aufApfel = () => /iPad|iPhone|iPod/.test(navigator.userAgent)
  || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

const pushMoeglich = () => 'serviceWorker' in navigator
  && 'PushManager' in window
  && 'Notification' in window;

/** Base64url aus dem Dienst in das Byte-Feld, das subscribe() verlangt. */
function schluesselAlsBytes(base64url) {
  const auffuellen = '='.repeat((4 - (base64url.length % 4)) % 4);
  const roh = atob((base64url + auffuellen).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...roh].map(zeichen => zeichen.charCodeAt(0)));
}

const sagPush = (text, art = '') => {
  const kasten = byId('taPushInfo');
  if (!kasten) return;
  kasten.textContent = text;
  kasten.dataset.art = art;
};

function zeigePushKnoepfe(angemeldet) {
  byId('taPushAn').hidden = angemeldet;
  byId('taPushAus').hidden = !angemeldet;
  byId('taPushFrage').textContent = angemeldet
    ? 'Wir sagen dir Bescheid.'
    : 'Bescheid bekommen, wenn’s fertig ist?';
}

/**
 * Das Angebot einblenden - erst wenn eine Bestellung laeuft. Was dort steht,
 * haengt davon ab, was das Geraet ueberhaupt kann.
 */
async function zeigePushAngebot(token, schonAngemeldet) {
  const kasten = byId('taPush');
  if (!kasten) return;
  pushToken = token;

  if (!pushMoeglich()) {
    // Auf dem iPhone ist das kein Defekt, sondern Apples Regel - und sie ist
    // mit zwei Griffen erfuellt. Auf allen anderen Geraeten, die es nicht
    // koennen, waere der Hinweis nur Rauschen: dort bleibt der Kasten weg.
    if (!aufApfel()) return;
    kasten.hidden = false;
    byId('taPushAn').hidden = true;
    byId('taPushAus').hidden = true;
    byId('taPushFrage').textContent = 'Bescheid aufs iPhone?';
    sagPush('Dafür verlangt Apple einen Zwischenschritt: unten auf „Teilen“ tippen, '
      + 'dann „Zum Home-Bildschirm“. Öffne diese Seite danach von dort – die Meldung '
      + 'lässt sich dann mit einem Tippen einschalten. Einmal eingerichtet, gilt es für jede Bestellung.');
    return;
  }

  const erlaubnis = Notification.permission;
  if (erlaubnis === 'denied') {
    kasten.hidden = false;
    byId('taPushAn').hidden = true;
    byId('taPushAus').hidden = true;
    byId('taPushFrage').textContent = 'Meldungen sind gesperrt.';
    sagPush('Dein Browser hat Meldungen für diese Seite abgelehnt. Du kannst das in den '
      + 'Einstellungen des Browsers wieder erlauben – oder du lässt einfach diese Seite offen.');
    return;
  }

  const antwort = await holePushSchluessel();
  if (!antwort?.moeglich) return; // Ohne Schluessel im Dienst kein Angebot.

  kasten.hidden = false;
  zeigePushKnoepfe(schonAngemeldet === true);
  if (!schonAngemeldet) sagPush('Kostenlos und ohne App. Wir schicken nur diese eine Meldung.');
  else sagPush('Du bekommst eine Meldung, sobald dein Essen fertig ist.');
}

byId('taPushAn')?.addEventListener('click', async () => {
  const knopf = byId('taPushAn');
  knopf.disabled = true;
  sagPush('Einen Moment …');
  try {
    // Die Erlaubnis MUSS aus einem echten Tippen kommen - fragt die Seite von
    // sich aus, lehnen die Browser inzwischen einfach ab.
    const erlaubnis = await Notification.requestPermission();
    if (erlaubnis !== 'granted') {
      knopf.disabled = false;
      return sagPush('Kein Problem – die Leiste hier unten sagt dir trotzdem Bescheid, '
        + 'solange die Seite offen ist.', 'warnung');
    }

    const schluessel = await holePushSchluessel();
    if (!schluessel?.schluessel) throw new Error('kein Schluessel');

    const worker = await navigator.serviceWorker.register('push-sw.js?v=10a9ac8d');
    await navigator.serviceWorker.ready;
    const anmeldung = await worker.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: schluesselAlsBytes(schluessel.schluessel)
    });

    const gespeichert = await meldePushAn(pushToken, { endpunkt: anmeldung.endpoint });
    if (!gespeichert?.ok) throw new Error(gespeichert?.grund || 'abgelehnt');

    // Der Worker braucht Schluessel und Dienstadresse, um die Meldung selbst
    // zu holen - er lebt weiter, wenn diese Seite laengst zu ist.
    (worker.active || navigator.serviceWorker.controller)?.postMessage({
      art: 'merke',
      daten: {
        token: pushToken,
        api: await apiAdresse(),
        seite: `${location.origin}${location.pathname}`,
        symbol: new URL('assets/icons/favicon-180.png', location.href).href
      }
    });

    knopf.disabled = false;
    zeigePushKnoepfe(true);
    sagPush('Passt. Du bekommst eine Meldung, sobald dein Essen fertig ist – auch wenn '
      + 'du diese Seite schließt.', 'gut');
  } catch {
    knopf.disabled = false;
    sagPush('Das hat nicht geklappt. Die Leiste hier unten sagt dir aber trotzdem Bescheid, '
      + 'solange die Seite offen ist.', 'fehler');
  }
});

byId('taPushAus')?.addEventListener('click', async () => {
  const knopf = byId('taPushAus');
  knopf.disabled = true;
  try {
    const worker = await navigator.serviceWorker.getRegistration();
    const anmeldung = await worker?.pushManager.getSubscription();
    await anmeldung?.unsubscribe();
    (worker?.active || navigator.serviceWorker.controller)?.postMessage({ art: 'vergiss' });
    await meldePushAb(pushToken);
  } catch { /* Abmelden darf nie haengen bleiben */ }
  knopf.disabled = false;
  zeigePushKnoepfe(false);
  sagPush('Erledigt – keine Meldung mehr. Die Leiste hier unten bleibt.', 'gut');
});

// ---- Name und Telefon auf diesem Geraet ------------------------------------
//
// Stammgaeste bestellen woechentlich dasselbe und tippen jedes Mal dieselben
// zwei Felder. Gemerkt wird erst nach einer gelungenen Bestellung - vorher
// waere es geraten - und ausschliesslich im Browser des Gastes: nichts davon
// geht an den Dienst, der bekommt die Angaben ohnehin mit jeder Bestellung.
// Weil es das Geraet nicht verlaesst, braucht es keine Einwilligung; weil es
// trotzdem eine Speicherung ist, steht es sichtbar da und laesst sich mit
// einem Klick loeschen.

const GEMERKT = 'wirtschaft-takeaway-kontakt';

function holeGemerkt() {
  const zeile = byId('taGemerkt');
  let daten = null;
  try { daten = JSON.parse(localStorage.getItem(GEMERKT) || 'null'); } catch { daten = null; }
  if (!daten?.name || !daten?.telefon) return;
  byId('taName').value = daten.name;
  byId('taTelefon').value = daten.telefon;
  // Wer schon zugestimmt hat, soll das Haekchen gesetzt vorfinden - sonst
  // waere die naechste Bestellung stillschweigend ein Widerruf.
  byId('taMerken').checked = true;
  if (zeile) zeile.hidden = false;
}

/**
 * Nach einer gelungenen Bestellung: merken, wenn das Haekchen steht - und
 * loeschen, wenn es abgewaehlt wurde. Das Abwaehlen ist der Widerruf, und der
 * muss so einfach sein wie das Zustimmen.
 */
function merke(name, telefon) {
  const zeile = byId('taGemerkt');
  if (!byId('taMerken')?.checked) {
    try { localStorage.removeItem(GEMERKT); } catch { /* privater Modus */ }
    if (zeile) zeile.hidden = true;
    return;
  }
  try { localStorage.setItem(GEMERKT, JSON.stringify({ name, telefon })); } catch { return; }
  if (zeile) zeile.hidden = false;
}

byId('taVergiss')?.addEventListener('click', () => {
  try { localStorage.removeItem(GEMERKT); } catch { /* privater Modus */ }
  byId('taName').value = '';
  byId('taTelefon').value = '';
  byId('taMerken').checked = false;
  byId('taGemerkt').hidden = true;
  byId('taName').focus();
});

/** Muss mit MAX_PORTIONEN im Dienst uebereinstimmen. */
const MAX_PORTIONEN = 10;
/**
 * Ab wie wenigen freien Portionen die Zahl beim Slot steht. Die Grenze selbst
 * (wie viel die Kueche schafft) steht nur im Dienst - hier steht nur, ab wann
 * es sich zu sagen lohnt.
 */
const REST_SICHTBAR_AB = 6;
const BESTELLSCHLUSS = 13 * 60 + 45;
const LETZTE_ABHOLUNG = 14 * 60;
const VORLAUF = 20;

let karte = [];
let allergenNamen = {};
const mengen = new Map();
let abholung = 'sofort';
/** Gilt die Bestellung fuer heute oder fuer den naechsten Werktag? */
let vorbestellung = false;
/**
 * Der vom Gast gewaehlte Abholtag. Leer heisst: der Dienst entscheidet - der
 * naechste Tag, an dem gekocht wird. Das Feld auf der Seite bleibt deshalb
 * leer, bis jemand wirklich etwas anderes will.
 */
let wunschTag = '';
/** Der Tag, fuer den Karte und Abholzeiten gerade dastehen - gewaehlt oder vom Dienst. */
let bestellTag = '';
/** Der Tageswechsel, dessen Antwort noch fehlt - die Bestellung wartet auf ihn. */
let tagWechsel = null;
/** Zaehlt die Tageswechsel: nur der letzte gilt. */
let tagWahl = 0;
/** Karte sichtbar, Bestellung aus - wenn die Gerichte aus der Datei kommen. */
let nurAnsicht = false;
/** Die Karte in ihren Gruppen (Wochengerichte, A la carte) wie beim Dienst. */
let gruppen = [];

start();
neuAnEinemAnderenTag(() => !byId('taFertig').hidden || posten().length > 0);
// Angefangen und ueber Nacht liegen gelassen: neu geladen wird dann nicht. Aber aus
// "morgen" ist heute geworden und aus "heute" gestern. Der Tag wird noch einmal
// gefragt: geht er nicht mehr, steht der Grund da. Name und Telefon bleiben.
document.addEventListener('visibilitychange', () => {
  if (document.hidden || tagWechsel || !bestellTag) return;
  const vorbei = new Date(`${bestellTag}T23:59:59`) < new Date();
  if (vorbei || (vorbestellung && tagesName(bestellTag) === 'heute')) tagWechsel = waehleTag(bestellTag);
});

async function start() {
  const dienstDa = Boolean(await apiAdresse());

  // Mit Schluessel in der Adresse: der Gast kommt auf seinen Stand zurueck.
  // Dann steht der Status oben, die Karte darunter - bestellen kann er
  // trotzdem noch einmal.
  const wieder = new URLSearchParams(location.search).get('bestellung');
  if (wieder) {
    byId('taFertig').hidden = false;
    document.body.classList.add('ta-abgeschickt');
    byId('taDoneNummer').textContent = '…';
    verfolge(wieder);
  }
  // Erst der Dienst, dann die Datei. Ohne Dienst gibt es keine Bestellung,
  // aber die Karte steht trotzdem - das ist der Grund, warum jemand die Seite
  // aufruft.
  // Die zugesperrten Tage gleich dazu: der Wochenstreifen soll keinen Tag
  // anbieten, an dem nicht gekocht wird.
  let [antwort, zu] = dienstDa ? await Promise.all([holeTakeawayKarte(), holeGeschlossen()]) : [];
  const dienstHatKarte = Boolean(antwort?.ok && Array.isArray(antwort.gerichte) && antwort.gerichte.length);
  if (!dienstHatKarte) antwort = await holeKarteAusDatei();
  if (!antwort?.ok || !Array.isArray(antwort.gerichte) || !antwort.gerichte.length) return;

  nurAnsicht = Boolean(antwort.nurAnsicht);
  // Die Karte wird immer gezeigt - auch wenn die Kueche durch ist. Wer abends
  // oder am Sonntag nachschaut, will wissen, was es gibt; eine Seite, die
  // dann nur "geschlossen" sagt, verschweigt genau das, wofuer man
  // hergekommen ist. Zu ist nur das Bestellen, nicht die Karte.
  zeigeTage(antwort, zu?.tage);
  uebernimmKarte(antwort);
  // Das Formular steht immer da - es ist der Bestellweg. Ohne laufenden
  // Hausdienst wird es beim offiziellen Lieferservice abgeschlossen.
  byId('taForm').hidden = false;
  byId('taLeer').hidden = !nurAnsicht;
  document.body.classList.toggle('ta-nur-ansicht', nurAnsicht);
  document.dispatchEvent(new CustomEvent('ta:bereit', { detail: { nurAnsicht } }));
  if (nurAnsicht) return; // Abschluss beim offiziellen Dienst.

  byId('taAbschluss').hidden = false;
  holeGemerkt();

  richteDatumEin(antwort);
  uebernimmTag(antwort);
  zeigeSumme();
}

/**
 * Die Karte aus einer Antwort des Dienstes uebernehmen und zeichnen. Beim
 * Start einmal - und seit dem Menueplan bei jedem Tageswechsel noch einmal:
 * der Dienst liefert je Abholtag nur das Gericht dieses Tages, dazu Vital
 * und A la carte. Gruppen wie beim offiziellen Dienst; liefert eine Quelle
 * keine, wird die ganze Karte als eine Gruppe ohne Titel gezeigt.
 */
function uebernimmKarte(antwort) {
  gruppen = Array.isArray(antwort.gruppen) && antwort.gruppen.length
    ? antwort.gruppen
    : [{ id: 'alle', titel: '', fenster: '', hinweis: '', gerichte: antwort.gerichte }];
  karte = gruppen.flatMap(gruppe => gruppe.gerichte.map(g => ({ ...g, gruppe: gruppe.id })));
  allergenNamen = antwort.allergenNamen || allergenNamen;
  zeigeKarte();
  zeigeAllergene();
  zeigeKartenLink(antwort.karte);
}

/**
 * Der offizielle Lieferservice. Laeuft er, ist er der Weg zum Bestellen;
 * laeuft er nicht, steht er grau da - sichtbar, aber nicht klickbar. Ein
 * verschwundener Knopf laesst den Gast raten, ob es den Weg ueberhaupt gibt.
 */
/**
 * Der Weg zur ganzen Karte als PDF. Liegt keine hinterlegt, verschwindet der
 * Link - ein Link auf eine alte Karte ist schlechter als keiner.
 */
function zeigeKartenLink(karteninfo) {
  const link = byId('taKartenLink');
  if (!link) return;
  // Zielt auf die druckfertige Ansicht DERSELBEN Karte, nicht auf eine
  // abgelegte PDF-Datei: eine Datei kann veralten, die Ansicht nicht. Legt das
  // Haus doch eine Datei ab, hat sie Vorrang.
  link.href = karteninfo?.file || 'mittagskarte.html';
  link.textContent = karteninfo?.label || 'Mittagskarte ansehen und als PDF speichern';
  link.hidden = false;
}

/**
 * Die Antwort des Dienstes auf die Seite bringen: welcher Tag gilt, wie er
 * heisst, welche Abholzeiten es gibt. EINE Stelle - sie laeuft beim Laden und
 * nach jedem Wechsel des Abholtags. Zwei Kopien liefen beim ersten Wechsel
 * auseinander.
 */
function uebernimmTag(antwort) {
  const jetzt = new Date();
  const minuten = jetzt.getHours() * 60 + jetzt.getMinutes();
  const werktag = jetzt.getDay() >= 1 && jetzt.getDay() <= 5;
  // Bestellt werden kann immer. Solange die Kueche kocht, fuer heute - sonst
  // als Vorbestellung fuer den naechsten Tag, an dem gekocht wird. Eine Seite,
  // die abends tot ist, verliert genau die Gaeste, die dann planen, was sie
  // morgen mitnehmen.
  //
  // Die Entscheidung trifft der DIENST: er kennt Feiertage und zugesperrte
  // Tage, die Browseruhr nicht. Rechnete die Seite selbst, stuende an einem
  // Feiertag "heute" da, waehrend die Bestellung auf morgen liefe. Nur wenn
  // der Dienst nichts sagt, faellt sie auf die eigene Uhr zurueck.
  vorbestellung = typeof antwort.vorbestellung === 'boolean'
    ? antwort.vorbestellung
    : (!werktag || minuten > BESTELLSCHLUSS);
  bestellTag = antwort.bestelltag || '';

  // Der Erklaersatz gilt nur, wenn der Dienst den Tag gewaehlt hat. Hat der
  // Gast selbst uebermorgen eingetragen, waere "Die Kueche ist fuer heute
  // durch" keine Erklaerung, sondern eine Belehrung.
  byId('taLeer').hidden = !vorbestellung || Boolean(wunschTag);
  if (vorbestellung && !wunschTag) {
    // Ein Satz fuer alle Faelle (Kundentext vom 22.09.): ob nach
    // Bestellschluss, am Wochenende oder an einem zugesperrten Tag - die
    // Kueche ist heute zu, und der Gast sucht sich einen anderen Tag der
    // Woche aus. Welcher Tag geht, zeigt der Wochenstreifen darunter; den
    // Zieltag hat der Dienst schon gewaehlt (antwort.bestelltag).
    byId('taLeer').textContent = 'Die Küche ist für heute geschlossen. '
      + 'Gerne kannst du für einen anderen Tag der Woche bereits vorbestellen.';
  }
  // Die Ueberschrift ist fest "Was darf’s sein?" (Kundentext vom 22.09.):
  // kein "heute" oder "morgen" mehr, weil eine Bestellung nicht automatisch
  // auf den naechsten Tag geht. Der Tag steht in der Tagesleiste und in der
  // Frage darunter.

  byId('taSenden').hidden = false;
  zeigeZeiten(minuten);
  markiereVolleSlots(antwort.slots);
  richteStreifenNachDienst(antwort.bestelltag || null, vorbestellung && !wunschTag);
}

/**
 * Volle Abholzeiten ausgrauen - dieselbe Loesung wie bei den Uhrzeiten der
 * Reservierung. Sie stehen sichtbar da, aber gesperrt: sie zu verstecken
 * waere verwirrend, der Gast suchte dann eine Zeit, die es nicht mehr gibt.
 */
function markiereVolleSlots(slots) {
  if (!Array.isArray(slots)) return;
  const nachZeit = new Map(slots.map(slot => [slot.zeit, slot]));
  for (const knopf of document.querySelectorAll('#taZeiten [data-abholung]')) {
    const eintrag = nachZeit.get(knopf.dataset.abholung);
    const voll = eintrag ? eintrag.lage === 'voll' : false;
    const eng = eintrag ? eintrag.lage === 'eng' : false;
    knopf.disabled = voll;
    if (voll) knopf.setAttribute('data-voll', ''); else knopf.removeAttribute('data-voll');
    // Eng ist waehlbar, sieht aber anders aus: der Gast soll wissen, worauf
    // er sich einlaesst, bevor er waehlt - nicht erst an der Tuer.
    if (eng) knopf.setAttribute('data-eng', ''); else knopf.removeAttribute('data-eng');
    knopf.title = voll
      ? 'Zu dieser Zeit ist die Küche schon ausgelastet'
      : (eng ? 'Um diese Zeit ist viel los – es kann etwas länger dauern' : '');

    // Wie viel zu dieser Zeit noch geht - aber erst, wenn es knapp wird. Bei
    // einem ruhigen Mittag stuende sonst ueberall eine Zahl, die nur Druck
    // macht, wo keiner ist. Knapp heisst: es passt noch, aber nicht mehr oft.
    const rest = Number.isFinite(eintrag?.rest) ? eintrag.rest : null;
    let restZeile = knopf.querySelector('.ta-rest');
    if (!voll && rest !== null && rest > 0 && rest <= REST_SICHTBAR_AB) {
      if (!restZeile) {
        restZeile = document.createElement('span');
        restZeile.className = 'ta-rest';
        knopf.append(restZeile);
      }
      restZeile.textContent = `noch ${rest}`;
      knopf.setAttribute('aria-label', `${knopf.dataset.abholung} Uhr – noch ${rest} Portionen frei`);
    } else {
      restZeile?.remove();
      knopf.removeAttribute('aria-label');
    }
    // Eine bereits gewaehlte, nun volle Zeit wieder abwaehlen.
    if (voll && knopf.getAttribute('aria-checked') === 'true') {
      knopf.setAttribute('aria-checked', 'false');
      const ersatz = [...document.querySelectorAll('#taZeiten [data-abholung]:not([data-voll])')][0];
      if (ersatz) { ersatz.setAttribute('aria-checked', 'true'); abholung = ersatz.dataset.abholung; }
    }
  }
}

/** Die Slot-Belegung neu holen - nach einer Ablehnung und nach dem Bestellen. */
async function ladeSlots() {
  const antwort = await holeTakeawayKarte(wunschTag);
  if (antwort?.ok && antwort.bestelltag === bestellTag) markiereVolleSlots(antwort.slots);
}

// ---- Der Abholtag ----------------------------------------------------------
//
// Das Feld steht leer da und traegt sich nicht von selbst ein. Was ohne
// Eintrag gilt, sagt die Zeile darunter: der naechste Tag, an dem gekocht
// wird. Wer einen anderen Tag will, tippt hinein - und bekommt den Kalender,
// auf dem Telefon wie am Laptop.

const DATUM_MUSTER = /^\d{4}-\d{2}-\d{2}$/;

const DATUM_GRUENDE = {
  datum: 'Dieses Datum können wir nicht lesen.',
  vergangen: 'Dieser Tag ist vorbei – bitte einen kommenden Tag wählen.',
  zu_weit: 'So weit im Voraus steht die Mittagskarte noch nicht fest. Bitte einen näheren Tag wählen.',
  wochenende: 'Am Wochenende kochen wir mittags nicht – bitte Montag bis Freitag wählen.',
  geschlossen: 'An diesem Tag haben wir zu. Bitte einen anderen Tag wählen.',
  schluss: 'Für heute ist der Bestellschluss (13:45 Uhr) vorbei – bitte einen kommenden Tag wählen.'
};

function richteDatumEin(antwort) {
  const feld = byId('taDatum');
  if (!feld) return;
  // Grenzen kommen vom Dienst: er kennt Feiertage, Sperren und den
  // Bestellschluss. Der Browser wuerde hier nur raten.
  if (DATUM_MUSTER.test(String(antwort.frueheste || ''))) feld.min = antwort.frueheste;
  if (DATUM_MUSTER.test(String(antwort.spaeteste || ''))) feld.max = antwort.spaeteste;
  feld.value = '';
  sagDatum(antwort.bestelltag);

  // Der Kalender soll aufgehen, wenn man das Feld antippt - nicht nur beim
  // winzigen Symbol am Rand. Auf dem Telefon macht das der Browser von selbst,
  // am Laptop nicht ueberall; `showPicker` ist genau dafuer da und wird still
  // uebergangen, wo es sie nicht gibt.
  const oeffne = () => { try { feld.showPicker?.(); } catch { /* Browser mag nicht - dann tippt man eben */ } };
  feld.addEventListener('click', oeffne);
  feld.addEventListener('focus', oeffne);

  feld.addEventListener('change', () => {
    byId('taErgebnis').hidden = true;
    tagWechsel = waehleTag(feld.value);
  });
  byId('taDatumZurueck')?.addEventListener('click', () => { feld.value = ''; tagWechsel = waehleTag(''); });
}

/** Was unter dem Feld steht: welcher Tag jetzt gilt - und warum. */
function sagDatum(tag, fehler = '') {
  byId('taDatumInfo').textContent = `${fehler ? `${fehler} ` : ''}Deine Bestellung läuft auf ${tag ? tagesName(tag) : 'den nächsten Kochtag'}.`;
  byId('taDatumInfo').dataset.art = fehler ? 'fehler' : '';
  const zurueck = byId('taDatumZurueck');
  if (zurueck) zurueck.hidden = !wunschTag;
}

/**
 * Einen Abholtag waehlen - oder das Feld wieder leeren. Geprueft wird beim
 * Dienst, nicht hier: er kennt die Feiertage und die Sperren des Wirts. Geht
 * der Tag nicht, bleibt der bisherige gueltig und die Seite sagt, warum.
 *
 * Streifen, Gerichte, Zeiten und Bestellung reden immer vom selben Tag. Bis
 * 27.12.2026 war nach einem Aussetzer im Netz Mittwoch markiert, und bestellt
 * wurde fuer Dienstag.
 */
async function waehleTag(wert) {
  const gewuenscht = DATUM_MUSTER.test(String(wert || '')) ? wert : '';
  const meine = ++tagWahl;
  const antwort = await holeTakeawayKarte(gewuenscht);
  // Der Streifen bot einen Tag an, der nicht mehr geht: er ist von gestern, von
  // letzter Woche, oder das Haus hat eben zugesperrt. Dann wird er neu gezeichnet.
  const zu = antwort?.wunschGrund ? await holeGeschlossen() : null;
  // Schnell hintereinander gewaehlt: die Antworten koennen sich ueberholen.
  if (meine !== tagWahl) return;
  tagWechsel = null;

  let fehler = '';
  if (!antwort?.ok) fehler = 'Der Tag ließ sich gerade nicht prüfen. Bitte gleich noch einmal versuchen.';
  else if (gewuenscht && antwort.wunschGrund) fehler = DATUM_GRUENDE[antwort.wunschGrund] || 'An diesem Tag geht es leider nicht.';

  if (!fehler) wunschTag = gewuenscht;
  // Der bisherige Tag ist inzwischen selbst vorbei: dann gilt der des Dienstes.
  else if (wunschTag < (antwort?.bestelltag || '')) wunschTag = '';
  byId('taDatum').value = wunschTag;
  if (zu) {
    zeigeTage(antwort, zu.tage);
    richteStreifenNachDienst(null, antwort.vorbestellung);
  }

  const gilt = wunschTag || antwort?.bestelltag || bestellTag;
  const andererTag = gilt !== bestellTag;
  if (andererTag || (!fehler && antwort.vorbestellung !== vorbestellung)) {
    const zeit = abholung;
    uebernimmTag(antwort);
    // Derselbe Tag, nur ist aus morgen heute geworden: die gewaehlte Zeit bleibt.
    // 11:30 stand von selbst da, das heisst heute "so bald wie moeglich".
    if (!andererTag && zeit !== '11:30') waehleZeit(zeit);
    // Ein anderer Tag, ein anderes Tagesgericht: die Karte kommt vom Dienst
    // fuer genau diesen Tag. Was fuer den alten Tag gewaehlt war, gibt es am
    // neuen nicht - die Mengen fangen von vorn an. Geleert wird zuletzt: steht der
    // Cursor noch in einem Mengenfeld, schreibt es sich beim Verschwinden ein.
    if (andererTag && Array.isArray(antwort.gruppen) && antwort.gruppen.length) {
      uebernimmKarte(antwort);
      mengen.clear();
      zeigeSumme();
    }
  }
  markiereTag(gilt);
  sagDatum(gilt, fehler);
}

/**
 * Wie ein Abholtag genannt wird. EINE Stelle fuer alle Texte - vorher stand
 * an einem Beleg "morgen" und zwei Zeilen darunter "am naechsten Werktag"
 * fuer denselben Tag.
 *
 * Gerechnet wird NICHT selbst, sondern das Datum kommt vom Dienst. Die alte
 * Fassung uebersprang nur Wochenenden: faellt der Montag auf einen Feiertag
 * oder hat der Wirt ihn zugesperrt, sagte die Seite "morgen", waehrend die
 * Bestellung laengst auf Dienstag lag.
 */


function tagesName(datum, { lang = false } = {}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(datum || ''))) return lang ? '' : 'demnächst';
  const zweistellig = zahl => String(zahl).padStart(2, '0');
  const jetzt = new Date();
  const heute = `${jetzt.getFullYear()}-${zweistellig(jetzt.getMonth() + 1)}-${zweistellig(jetzt.getDate())}`;
  const morgenDatum = new Date(jetzt);
  morgenDatum.setDate(morgenDatum.getDate() + 1);
  const morgen = `${morgenDatum.getFullYear()}-${zweistellig(morgenDatum.getMonth() + 1)}-${zweistellig(morgenDatum.getDate())}`;

  if (datum === heute) return 'heute';
  const wochentag = new Date(`${datum}T12:00:00`).toLocaleDateString('de-AT', { weekday: 'long' });
  // Morgen wird "morgen" genannt, aber mit dem Wochentag dahinter - so weiss
  // der Gast auch beim spaeteren Nachlesen, welcher Tag gemeint war.
  if (datum === morgen) return `morgen (${wochentag})`;
  const langesDatum = new Date(`${datum}T12:00:00`).toLocaleDateString('de-AT', { day: 'numeric', month: 'long' });
  return `${wochentag}, ${langesDatum}`;
}

/**
 * Die Allergen-Legende: nur die Buchstaben, die heute wirklich vorkommen,
 * mit ihren Klarnamen - plus der ehrliche Satz zu Spuren, den jede gute
 * Karte traegt.
 */
function zeigeAllergene() {
  const kasten = byId('taAllergene');
  const codes = [...new Set(karte.flatMap(gericht => gericht.allergene || []))].sort();
  if (!codes.length) { kasten.hidden = true; return; }
  kasten.textContent = `Allergene: ${codes.map(code => `${code} = ${allergenNamen[code] || code}`).join(' · ')}. `
    + 'Trotz sorgfältiger Zubereitung können unsere Gerichte Spuren weiterer Allergene enthalten. '
    + 'Fragen zu Zutaten beantworten wir gerne: +43 (0)5572 20 540.';
  kasten.hidden = false;
}

function zeigeKarte() {
  const kasten = byId('taKarte');
  kasten.textContent = '';
  let offeneGruppe = null;
  for (const gericht of karte) {
    // Gruppenkopf beim Wechsel: Titel, Zeitfenster, Hinweis - wie beim Dienst.
    if (gericht.gruppe && gericht.gruppe !== offeneGruppe) {
      offeneGruppe = gericht.gruppe;
      const gruppe = gruppen.find(g => g.id === offeneGruppe);
      if (gruppe?.titel) {
        const kopf = document.createElement('div');
        kopf.className = 'ta-gruppe';
        const titel = document.createElement('h3');
        titel.textContent = gruppe.titel;
        if (gruppe.fenster) {
          const fenster = document.createElement('span');
          fenster.textContent = gruppe.fenster;
          titel.append(' ', fenster);
        }
        kopf.append(titel);
        if (gruppe.hinweis) {
          const hinweis = document.createElement('p');
          hinweis.textContent = gruppe.hinweis;
          kopf.append(hinweis);
        }
        kasten.append(kopf);
      }
    }
    const zeile = document.createElement('div');
    zeile.className = 'ta-gericht';
    const name = document.createElement('span');
    name.className = 'ta-gericht-name';
    // "mittagsgericht:" steht schon ueber der Gruppe - in der Zeile ist es
    // Rauschen. Vital und Vegi behalten ihr Wort, das unterscheidet sie.
    // Bestellung, Beleg und Kuechenzettel tragen weiter den vollen Namen.
    name.textContent = String(gericht.name).replace(/^mittagsgericht:\s*/i, '');
    if (gericht.beilage) {
      const beilage = document.createElement('small');
      beilage.className = 'ta-gericht-beilage';
      beilage.textContent = gericht.beilage;
      name.append(beilage);
    }
    // Allergene zuletzt, unter den Beilagen - wie auf der gedruckten Karte
    // (Kunde, 22.09.): Gericht, Beilagen, Buchstaben.
    if (gericht.allergene?.length) {
      const codes = document.createElement('small');
      codes.className = 'ta-codes';
      codes.textContent = gericht.allergene.join(', ').toLowerCase();
      codes.setAttribute('aria-label', `Allergene: ${gericht.allergene.map(code => allergenNamen[code] || code).join(', ')}`);
      name.append(codes);
    }
    const preis = document.createElement('span');
    preis.className = 'ta-gericht-preis';
    preis.textContent = alsPreis(gericht.preis);
    const menge = document.createElement('span');
    menge.className = 'ta-menge';
    const weniger = knopf('−', `Eine Portion ${gericht.name} weniger`);
    // Die Zahl ist tippbar: Knoepfe fuer eine Portion, das Feld fuer die
    // sechs fuers Buero. Sechsmal Plus druecken ist kein Bedienweg.
    const zahl = document.createElement('input');
    zahl.type = 'number';
    zahl.inputMode = 'numeric';
    zahl.min = '0';
    zahl.max = String(MAX_PORTIONEN);
    zahl.step = '1';
    zahl.value = '0';
    zahl.setAttribute('aria-label', `Portionen ${gericht.name} – auch direkt eintippbar`);
    const mehr = knopf('+', `Eine Portion ${gericht.name} mehr`);
    weniger.addEventListener('click', () => aendere(gericht.id, -1, zahl, weniger));
    mehr.addEventListener('click', () => aendere(gericht.id, 1, zahl, weniger));
    // Waehrend des Tippens nichts ueberschreiben, erst beim Verlassen in die
    // Grenzen holen - sonst wird aus einer getippten 10 sofort eine 1.
    zahl.addEventListener('input', () => {
      const getippt = Math.trunc(Number(zahl.value));
      if (!Number.isFinite(getippt) || getippt < 0 || getippt > MAX_PORTIONEN) return;
      mengen.set(gericht.id, getippt);
      weniger.disabled = getippt === 0;
      zeigeSumme();
    });
    zahl.addEventListener('blur', () => setze(gericht.id, Number(zahl.value), zahl, weniger));
    weniger.disabled = true;
    menge.append(weniger, zahl, mehr);
    zeile.append(name, preis, menge);
    kasten.append(zeile);
  }
}

function knopf(text, label) {
  const element = document.createElement('button');
  element.type = 'button';
  element.textContent = text;
  element.setAttribute('aria-label', label);
  return element;
}

const aendere = (id, schritt, zahl, weniger) =>
  setze(id, (mengen.get(id) || 0) + schritt, zahl, weniger);

function setze(id, wunsch, zahl, weniger) {
  const wert = Math.max(0, Math.min(MAX_PORTIONEN, Math.trunc(Number(wunsch)) || 0));
  mengen.set(id, wert);
  zahl.value = String(wert);
  weniger.disabled = wert === 0;
  zeigeSumme();
}

/** Abholzeiten: "so bald wie moeglich" plus Viertelstunden bis 14:00. */
function zeigeZeiten(minuten) {
  const kasten = byId('taZeiten');
  kasten.textContent = '';
  // "So bald wie moeglich" gibt es nur heute. Bei einer Vorbestellung waere
  // das eine leere Zusage - morgen frueh steht niemand mit dem Sackerl da.
  if (!vorbestellung) {
    const sofort = document.createElement('button');
    sofort.type = 'button';
    sofort.setAttribute('role', 'radio');
    sofort.setAttribute('aria-checked', 'true');
    sofort.dataset.abholung = 'sofort';
    sofort.textContent = 'So bald wie möglich';
    kasten.append(sofort);
    // Was markiert ist, wird auch bestellt: nach einem Blick auf morgen stand
    // hier sonst noch dessen Zeit, und die Bestellung ging auf 11:30 Uhr.
    abholung = 'sofort';
  }

  // Vorbestellung: das ganze Fenster ab 11:30 steht offen, die heutige Uhr
  // spielt keine Rolle mehr.
  const fruehestens = vorbestellung
    ? 11 * 60 + 30
    : Math.max(Math.ceil((minuten + VORLAUF) / 15) * 15, 11 * 60 + 30);
  for (let zeit = fruehestens; zeit <= LETZTE_ABHOLUNG; zeit += 15) {
    const slot = document.createElement('button');
    slot.type = 'button';
    slot.setAttribute('role', 'radio');
    slot.setAttribute('aria-checked', 'false');
    slot.dataset.abholung = `${String(Math.floor(zeit / 60)).padStart(2, '0')}:${String(zeit % 60).padStart(2, '0')}`;
    slot.textContent = slot.dataset.abholung;
    kasten.append(slot);
  }
  // Bei einer Vorbestellung gibt es kein "so bald wie moeglich", also steht
  // die erste Zeit vorgewaehlt da - sonst haette der Gast nichts gewaehlt und
  // wuesste nicht, warum der Knopf meckert.
  if (vorbestellung) {
    const erster = kasten.querySelector('[data-abholung]');
    if (erster) {
      erster.setAttribute('aria-checked', 'true');
      abholung = erster.dataset.abholung;
    }
  }
  // Vor der Öffnung heisst "so bald wie moeglich" nicht "in zwanzig Minuten",
  // sondern "sobald die Kueche aufsperrt". Der Dienst rechnet es ohnehin so -
  // hier steht es, bevor der Gast waehlt, statt erst in der Bestaetigung.
  const vorDerOeffnung = !vorbestellung && minuten + VORLAUF < 11 * 60 + 30;
  byId('taZeitInfo').textContent = vorbestellung
    ? 'Wähl die Zeit, zu der du es abholen möchtest.'
    : (vorDerOeffnung
      ? '„So bald wie möglich“ heißt heute: fertig ab 11:30 Uhr, sobald die Küche aufsperrt.'
      : '„So bald wie möglich“ heißt: fertig in etwa 20–30 Minuten.');

  // Die Zeiten werden bei jedem Wechsel des Abholtags neu aufgebaut - der
  // Zuhoerer haengt am Kasten und darf nur einmal dran.
  if (kasten.dataset.hoert) return;
  kasten.dataset.hoert = '1';
  kasten.addEventListener('click', event => {
    const gewaehlt = event.target.closest('[data-abholung]');
    if (gewaehlt) waehleZeit(gewaehlt.dataset.abholung);
  });
}

/** Geht die Zeit nicht mehr, ist keine gewaehlt - der Bestellknopf fragt dann danach. */
function waehleZeit(zeit) {
  abholung = zeit;
  for (const knopf of document.querySelectorAll('#taZeiten [data-abholung]')) {
    knopf.setAttribute('aria-checked', String(knopf.dataset.abholung === zeit && !('voll' in knopf.dataset)));
  }
}

function posten() {
  return karte
    .filter(gericht => (mengen.get(gericht.id) || 0) > 0)
    // Name und Preis gehen mit: hat das Haus die Karte inzwischen gewechselt,
    // merkt es der Dienst und bestellt nichts anderes als das Gezeigte.
    .map(gericht => ({ id: gericht.id, name: gericht.name, preis: gericht.preis, menge: mengen.get(gericht.id) }));
}

function zeigeSumme() {
  const summe = karte.reduce((sum, gericht) => sum + gericht.preis * (mengen.get(gericht.id) || 0), 0);
  const portionen = [...mengen.values()].reduce((sum, wert) => sum + wert, 0);
  // Die Zeile beim Abschluss und die feste Leiste lesen dieselbe Zahl - der
  // Bestellweg zum offiziellen Dienst haengt sich hier an, statt die Preise
  // aus dem Markup zurueckzurechnen.
  // Die Positionen reisen mit: der Bestellweg schreibt daraus die E-Mail an
  // das Haus und muss die Preise nicht aus dem Markup zurueckrechnen.
  document.dispatchEvent(new CustomEvent('ta:summe', {
    detail: {
      summe,
      portionen,
      positionen: karte
        .filter(gericht => mengen.get(gericht.id))
        .map(gericht => ({ id: gericht.id, name: gericht.name, preis: gericht.preis, menge: mengen.get(gericht.id) }))
    }
  }));

  const kasten = byId('taSumme');
  kasten.textContent = '';
  if (!portionen) { kasten.textContent = 'Wähl’ oben deine Gerichte.'; return; }

  // Am Handy steht diese Zeile in der festen Leiste und wird bei jedem
  // Blaettern mitgelesen. Dort zaehlt nur, was sich aendert - der Hinweis
  // aufs Zahlen steht ohnehin ueber der Karte und in der Bestaetigung und
  // wird deshalb schmalen Schirmen erspart.
  const zahl = document.createElement('span');
  zahl.className = 'ta-summe-zahl';
  zahl.textContent = `${portionen} ${portionen === 1 ? 'Portion' : 'Portionen'} · ${alsPreis(summe)}`;
  const zusatz = document.createElement('span');
  zusatz.className = 'ta-summe-zusatz';
  zusatz.textContent = ' – bezahlt wird bei Erhalt.';
  kasten.append(zahl, zusatz);
}

function sag(text, art = 'info') {
  const kasten = byId('taErgebnis');
  kasten.hidden = false;
  kasten.textContent = text;
  kasten.dataset.art = art;
}

/**
 * Der Knopf bestaetigt selbst: nach der Bestellung steht "Danke für die
 * Bestellung" darauf, und er ist aus - wer noch einmal drueckt, bestellt
 * nicht doppelt. Sobald der Gast etwas aendert (Gericht, Zeit, Tag, Feld),
 * wird er wieder zum Bestellknopf.
 */
const KNOPF_TEXT = byId('taBestellen')?.textContent || 'Zahlungspflichtig bestellen';
let bestellt = false;
function dankeAmKnopf() {
  const knopf = byId('taBestellen');
  if (!knopf) return;
  bestellt = true;
  knopf.textContent = 'Danke für die Bestellung';
  knopf.dataset.gebucht = '';
  knopf.disabled = true;
}
function knopfZurueck() {
  if (!bestellt) return;
  const knopf = byId('taBestellen');
  bestellt = false;
  knopf.textContent = KNOPF_TEXT;
  delete knopf.dataset.gebucht;
  knopf.disabled = false;
}
for (const kennung of ['taForm', 'taKarte', 'taTage']) {
  const bereich = byId(kennung);
  if (!bereich) continue;
  const wiederFrei = e => {
    knopfZurueck();
    const marke = e.target.closest?.('label.invalid') || e.target.closest?.('.invalid');
    marke?.classList.remove('invalid');
  };
  bereich.addEventListener('input', wiederFrei);
  bereich.addEventListener('change', wiederFrei);
  bereich.addEventListener('click', e => { if (e.target.closest('button, input, select')) knopfZurueck(); });
}

const MAIL_MUSTER = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Was mit * markiert ist, muss auch wirklich da sein - sonst steht der Stern
 * als Versprechen da, das niemand einloest, und die Bestellung geht ohne
 * Telefonnummer oder ohne Zustimmung hinaus. Geprueft wird in der
 * Reihenfolge des Formulars, damit der Gast oben anfangen kann.
 */
function fehlendePflicht() {
  const fehlt = [];
  if (!posten().length) fehlt.push({ id: 'taKarte', was: 'mindestens ein Gericht' });
  const pflicht = [
    ['taVorname', 'der Vorname'], ['taName', 'der Nachname'],
    ['taTelefon', 'die Telefonnummer'], ['taMail', 'die E-Mail-Adresse']
  ];
  for (const [id, was] of pflicht) if (!byId(id)?.value.trim()) fehlt.push({ id, was });
  const mail = (byId('taMail')?.value || '').trim();
  if (mail && !MAIL_MUSTER.test(mail)) fehlt.push({ id: 'taMail', was: 'eine gültige E-Mail-Adresse' });
  if (!document.querySelector('#taZeiten [aria-checked="true"]')) fehlt.push({ id: 'taZeiten', was: 'eine Abholzeit' });
  if (!byId('taDatenschutz')?.checked) fehlt.push({ id: 'taDatenschutz', was: 'die Zustimmung zur Datenschutzerklärung' });
  return fehlt;
}

/** Rote Rahmen an den Feldern, die fehlen - und nur an denen. */
function markiereFehlend(fehlt) {
  for (const feld of document.querySelectorAll('.invalid')) feld.classList.remove('invalid');
  for (const { id } of fehlt) {
    const feld = byId(id);
    // Die Abholzeit steht in keiner Beschriftung, sondern in einer eigenen
    // Reihe von Knoepfen - dann wird die Reihe selbst markiert.
    (feld?.closest('label') || feld)?.classList.add('invalid');
  }
  const erstes = byId(fehlt[0]?.id);
  if (!erstes) return;
  erstes.scrollIntoView({ block: 'center', behavior: 'smooth' });
  if (erstes.matches('input')) erstes.focus({ preventScroll: true });
}

byId('taBestellen')?.addEventListener('click', async () => {
  // Der neue Abholtag ist noch unterwegs: erst wissen, was fuer ihn gilt.
  // Sonst ging die Bestellung auf den alten.
  if (tagWechsel) {
    const wahl = tagWahl;
    sag('Einen Moment, der Abholtag wird noch geprüft …');
    while (tagWechsel) await tagWechsel;
    // Inzwischen einen anderen Tag angetippt: der Druck galt nicht ihm. Oder
    // zweimal gedrueckt: einer der beiden bestellt schon.
    if (wahl !== tagWahl || byId('taBestellen').disabled) return;
    const info = byId('taDatumInfo');
    if (info.dataset.art === 'fehler') return sag(info.textContent, 'fehler');
  }

  // Vor- und Nachname sind zwei Pflichtfelder - in der Kueche und in der
  // Mail gehoert der ganze Name dazu, nicht nur der Nachname.
  const name = `${(byId('taVorname')?.value || '').trim()} ${byId('taName').value.trim()}`.trim();
  const telefon = byId('taTelefon').value.trim();
  const fehlt = fehlendePflicht();
  if (fehlt.length) {
    markiereFehlend(fehlt);
    const liste = fehlt.map(f => f.was);
    return sag(liste.length === 1
      ? `Es fehlt noch ${liste[0]}.`
      : `Es fehlt noch: ${liste.slice(0, -1).join(', ')} und ${liste[liste.length - 1]}.`, 'fehler');
  }

  const knopfSenden = byId('taBestellen');
  knopfSenden.disabled = true;
  sag('Einen Moment, die Bestellung geht in die Küche …');
  // Die E-Mail ist freiwillig; steht sie da, kommt der Beleg und spaeter
  // "fertig" per Mail. Bisher blieb das Feld auf der Seite liegen und ging
  // nie mit - der Gast tippte es umsonst.
  const email = (byId('taMail')?.value || '').trim();
  // Immer mit dem Tag, der auf der Seite steht. Bis 27.12.2026 ging nur ein
  // selbst gewaehlter mit: wer die Karte um 13:40 Uhr oeffnete und um 13:50 Uhr
  // bestellte, bekam das Gericht von heute fuer morgen.
  const antwort = await bestelleTakeaway({ name, telefon, email, posten: posten(), abholung, datum: wunschTag || bestellTag });
  knopfSenden.disabled = false;
  if (antwort?.ok) dankeAmKnopf();
  // Das Haekchen fuer die Mittagskarte war bis 22.09. an nichts angeschlossen:
  // der Gast setzte es, und nichts geschah. Jetzt geht die Anmeldung nach
  // einer gelungenen Bestellung mit - nur mit Adresse, nur mit Haken, und
  // gueltig erst mit dem Klick in der Bestaetigungsmail (Liste Mittagskarte,
  // wie auf der Reservierungsseite). Eine misslungene Anmeldung darf die
  // gelungene Bestellung nicht wie einen Fehlschlag aussehen lassen.
  const willKarte = Boolean(byId('taNewsletter')?.checked) && Boolean(email);
  if (antwort?.ok && willKarte) meldeMittagskarte(email, 'seite').catch(() => null);

  if (!antwort?.ok) {
    const gruende = {
      name: 'Der Name ist zu kurz.',
      telefon: 'Diese Telefonnummer sieht nicht richtig aus. Bitte noch einmal prüfen.',
      leer: 'Bitte zuerst ein Gericht wählen.',
      zu_viel: 'Mehr als 10 Portionen nehmen wir online nicht an – ruf’ uns kurz an: +43 (0)5572 20 540.',
      schluss: 'Die letzte Bestellung geht bis 13:45 Uhr. Ruf’ uns an, vielleicht geht noch was: +43 (0)5572 20 540.',
      zu_frueh: 'So schnell schafft es die Küche nicht – wähl’ eine spätere Abholzeit.',
      wochenende: 'Takeaway gibt es Montag bis Freitag zum Mittag.',
      // Der gewaehlte Abholtag geht nicht mehr - zwischen Waehlen und
      // Abschicken kann der Wirt zugesperrt oder der Bestellschluss
      // vorbeigezogen sein.
      datum: 'Dieses Abholdatum können wir nicht lesen. Bitte noch einmal wählen.',
      vergangen: 'Der gewählte Abholtag ist vorbei. Bitte lade die Seite neu und wähle einen kommenden Tag.',
      zu_weit: 'So weit im Voraus nehmen wir noch keine Bestellungen an. Bitte einen näheren Tag wählen.',
      geschlossen: 'An diesem Tag haben wir zu. Bitte einen anderen Abholtag wählen.',
      karte: 'Die Karte hat sich inzwischen geändert. Bitte lade die Seite neu und wähle noch einmal.',
      zu_viele: 'Gerade kommen sehr viele Bestellungen. Bitte ruf’ uns kurz an.',
      netz: 'Die Verbindung hat nicht geklappt. Bitte ruf’ uns kurz an: +43 (0)5572 20 540.'
    };
    // Volle Viertelstunde: die Kueche schafft nur so viel auf einmal. Die
    // freien Zeiten stehen in der Antwort - sie zu verschweigen hiesse, den
    // Gast raten zu lassen.
    if (antwort?.grund === 'slot_voll') {
      const zeit = abholung;
      await ladeSlots();
      // Die Seite kreuzt dann von selbst die erste freie Zeit an - 11:30 statt
      // 13:00. Hier waehlt der Gast.
      if (abholung !== zeit) document.querySelector('#taZeiten [aria-checked="true"]')?.setAttribute('aria-checked', 'false');
      const frei = (antwort.frei || []).join(', ');
      return sag(frei
        ? `${zeit === 'sofort' ? 'Für „So bald wie möglich“' : `Um ${zeit} Uhr`} ist die Küche schon ausgelastet. Frei wäre es um ${frei} – wähl’ einfach eine andere Zeit.`
        : `Für ${tagesName(bestellTag)} ist die Küche ausgelastet. Ruf’ uns kurz an: +43 (0)5572 20 540.`, 'warnung');
    }
    return sag(gruende[antwort?.grund] || 'Das hat nicht geklappt. Bitte ruf’ uns kurz an: +43 (0)5572 20 540.', 'fehler');
  }

  // "heute" stimmt nur, solange die Kueche kocht. Bei einer Vorbestellung
  // stand hier trotzdem "heute" - eine Bestaetigung, die den falschen Tag
  // nennt, ist schlimmer als gar keine.
  const wann = tagesName(antwort.date);
  byId('taDoneNummer').textContent = `Nr. ${antwort.nummer}`;
  byId('taDoneZeit').textContent = `${wann}, ca. ${antwort.abholzeit} Uhr`;
  byId('taDoneSumme').textContent = alsPreis(antwort.summe);
  byId('taFertig').hidden = false;
  // Die feste Leiste am Handy hat ihren Zweck erfuellt. Ab jetzt wuerde sie
  // nur die Bestaetigung verdecken, also gibt sie ihren Platz wieder her.
  document.body.classList.add('ta-abgeschickt');
  merke(name, telefon);
  // Ab hier verfolgt die Seite den Stand: der Gast hat gerade bestellt und
  // sieht in den naechsten zwanzig Minuten, was in der Kueche passiert.
  verfolge(antwort.schluessel);
  byId('taFertig').scrollIntoView({ block: 'center', behavior: 'smooth' });
  // Volle Viertelstunde, aber noch machbar: sagen, dass es dauern kann.
  const verzug = antwort.eng ? ' Um die Zeit ist viel los – es kann ein paar Minuten länger dauern.' : '';
  sag(antwort.doppelt
    ? `Diese Bestellung haben wir schon – Nummer ${antwort.nummer}, abholbereit ${wann} ca. ${antwort.abholzeit} Uhr.`
    : `Passt, ${name}! Bestellung Nr. ${antwort.nummer}, abholbereit ${wann} ca. ${antwort.abholzeit} Uhr.${verzug}`,
  antwort.eng ? 'warnung' : 'gut');
  await ladeSlots();
});


/**
 * "Fuer welchen Tag moechtest du deine Bestellung aufgeben?" - dieselbe erste
 * Frage wie beim offiziellen Lieferservice. Montag bis Freitag der Woche, in
 * der als naechstes gekocht wird; vergangene Tage stehen grau da statt zu
 * fehlen, damit die Woche als Woche lesbar bleibt. Die Wahl schreibt in das
 * Abholfeld - es gibt nur EINEN Tag, nicht zwei, die auseinanderlaufen.
 *
 * Welche Woche das ist, sagt der Dienst (`bestelltag`). Bis 27.12.2026 stand
 * hier immer die laufende: im Urlaub - und jeden Freitag nach Bestellschluss -
 * eine Woche, in der man nichts mehr bestellen konnte, waehrend die Bestellung
 * schon auf die naechste lief. Feiertage und zugesperrte Tage standen mit
 * Gericht und Preis da und sagten erst nach dem Antippen "haben wir zu".
 */
function zeigeTage({ bestelltag, spaeteste }, geschlossen = []) {
  const streifen = byId('taTage');
  if (!streifen) return;
  streifen.textContent = '';

  const zweistellig = zahl => String(zahl).padStart(2, '0');
  const alsWert = d => `${d.getFullYear()}-${zweistellig(d.getMonth() + 1)}-${zweistellig(d.getDate())}`;
  const jetzt = new Date();
  const heute = alsWert(jetzt);

  const montag = montagVon(bestelltag || naechsterOffenerTag(heute, geschlossen));

  const knoepfe = [];
  for (let i = 0; i < 5; i++) {
    const wert = tagPlus(montag, i);
    const tag = new Date(`${wert}T12:00:00`);
    const zu = wert >= heute && !istOffenerTag(wert, geschlossen);
    // Nach einem langen Urlaub reicht der Vorlauf nicht bis Freitag. Der Dienst
    // nennt die Grenze; der Tag, auf den er selbst zeigt, geht immer.
    const zuWeit = !zu && wert > (spaeteste || wert) && wert !== bestelltag;
    const knopf = document.createElement('button');
    knopf.type = 'button';
    knopf.className = 'ta-tag';
    knopf.dataset.wert = wert;
    knopf.disabled = wert < heute || zu || zuWeit;
    if (zu) knopf.dataset.zu = '';
    const name = document.createElement('b');
    name.textContent = tag.toLocaleDateString('de-AT', { weekday: 'long' });
    const datum = document.createElement('span');
    datum.textContent = tag.toLocaleDateString('de-AT', { day: 'numeric', month: 'long' })
      + (zu ? ' · geschlossen' : '') + (zuWeit ? ' · noch nicht bestellbar' : '');
    knopf.append(name, datum);
    knopf.setAttribute('aria-pressed', 'false');
    knopf.addEventListener('click', () => setzeTagAusStreifen(wert));
    streifen.append(knopf);
    knoepfe.push(knopf);
  }

  const markiere = wert => knoepfe.forEach(k =>
    k.setAttribute('aria-pressed', String(k.dataset.wert === wert)));
  markiereTag = markiere;

  setzeTagAusStreifen = wert => {
    markiere(wert);
    const feld = byId('taDatum');
    if (!feld || nurAnsicht || feld.value === wert) return;
    feld.value = wert;
    feld.dispatchEvent(new Event('input', { bubbles: true }));
    feld.dispatchEvent(new Event('change', { bubbles: true }));
  };

  const feld = byId('taDatum');
  // Der erste offene Tag steht vorgewaehlt da - ohne Formular ist er die
  // einzige Stelle, an der ein Tag ueberhaupt festgehalten wird.
  const ersterOffener = knoepfe.find(k => !k.disabled);
  markiere(feld?.value || ersterOffener?.dataset.wert || '');

  // Die Woche als Karte: jedes Tageskaestchen traegt sein Wochengericht mit
  // dem Preis rechts daneben - der Gast sieht die ganze Woche auf einen
  // Blick, nicht nur den gewaehlten Tag. Die Gerichte kommen aus dem
  // Menueplan des Hauses.
  zeigeWochengerichte(knoepfe, montag);

  // Der Dienst weiss es besser: sagt er "Vorbestellung, Bestelltag X",
  // wandert die Markierung auf X und heute wird gesperrt. Vorher stand die
  // gruene Pille auf "dienstag (heute)", waehrend der Kasten daneben erklaerte,
  // die Bestellung gehe auf morgen - zwei Aussagen, eine Wahrheit.
  richteStreifenNachDienst = (bestelltag, vorbestellung) => {
    if (vorbestellung) {
      const heuteKnopf = knoepfe.find(k => k.dataset.wert === heute);
      if (heuteKnopf) heuteKnopf.disabled = true;
    }
    if (bestelltag && !feld?.value && knoepfe.some(k => k.dataset.wert === bestelltag)) {
      markiere(bestelltag);
    }
  };
}

/**
 * Das Wochengericht in jedes Tageskaestchen schreiben: Name links, Preis
 * rechts. Der Menueplan ist dieselbe Quelle wie Mittagskarte und Faltblatt -
 * eine Woche, eine Wahrheit. Bis das Haus die neue Woche veroeffentlicht,
 * gelten die Gerichte der alten weiter: so verkauft sie auch der Dienst. Bis
 * 27.12.2026 blieben die Kaestchen am Freitagnachmittag leer, waehrend das
 * Gericht darunter bestellbar war. Ohne Plan, oder wenn er erst ab einer
 * spaeteren Woche gilt, stehen nur die Tage da.
 */
async function zeigeWochengerichte(knoepfe, streifenMontag) {
  const antwort = await holeMenueplan().catch(() => null);
  const plan = antwort?.ok ? antwort.plan : null;
  if (!plan || plan.montag > streifenMontag || !Array.isArray(plan.tage)) return;
  // Was nur am Tisch zu haben ist, steht hier nicht - bestellen laesst es
  // sich nicht (server/src/menueplan.mjs nimmt dieselbe Regel).
  const zumMitnehmen = liste => (Array.isArray(liste) ? liste : [])
    .filter(gericht => gericht?.name && gericht.takeaway !== false);
  // Vital und Vegi gelten die ganze Woche - sie stehen als leise Begleiter
  // unter dem Tagesgericht in jedem Kaestchen (Wunsch vom 09.09.).
  const begleiter = zumMitnehmen(plan.vital);

  const gerichtZeile = (titel, wert, leise = false) => {
    const zeile = document.createElement('span');
    zeile.className = leise ? 'ta-tag-gericht ta-tag-begleiter' : 'ta-tag-gericht';
    const name = document.createElement('i');
    name.textContent = titel;
    const preis = document.createElement('em');
    if (Number.isFinite(wert) && wert > 0) preis.textContent = alsPreis(wert);
    zeile.append(name, preis);
    return zeile;
  };

  knoepfe.forEach((knopf, index) => {
    if ('zu' in knopf.dataset) return;
    // An manchen Tagen gibt es zwei Tagesgerichte - beide stehen da.
    for (const gericht of zumMitnehmen(plan.tage[index]?.gerichte)) {
      knopf.append(gerichtZeile(
        // "mittagsgericht:" ist im Kaestchen Rauschen - der Streifen heisst schon so.
        String(gericht.name).replace(/^mittagsgericht:\s*/i, ''),
        Number(gericht.preis ?? plan.preise?.mittag)
      ));
    }
    for (const extra of begleiter) {
      knopf.append(gerichtZeile(
        String(extra.name),
        Number(extra.preis ?? plan.preise?.vital),
        true
      ));
    }
  });
}

/** Wird von zeigeTage() gesetzt - vorher gibt es keine Tage zu waehlen. */
let setzeTagAusStreifen = () => {};
/** Ebenfalls von zeigeTage() gesetzt: die Markierung in der Leiste. */
let markiereTag = () => {};
/** Ebenfalls von zeigeTage() gesetzt: Markierung und Sperre nach Dienstlage. */
let richteStreifenNachDienst = () => {};
