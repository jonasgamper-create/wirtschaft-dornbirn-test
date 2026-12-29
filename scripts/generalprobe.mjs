// Generalprobe (22.12.2026): die Wege eines Gastes und des Hauses einmal
// wirklich gehen - gegen den TESTDIENST, mit Testeintraegen, und danach
// wieder aufraeumen.
//
// Wozu: `npm run ci` prueft die Logik ohne Dienst. Vor dem Wechsel der Domain
// soll aber belegt sein, dass Reservierung, Absage, Bestellung, Anfrage und
// Sicherung im laufenden Dienst funktionieren - mit denselben Aufrufen, die
// die Gaesteseite und die Wirt-Ansicht schicken.
//
// Drei Schranken gegen eine Verwechslung mit dem echten Betrieb:
//   1. Das Ziel ist der Testdienst aus site/data/haus.json ("probe") - es
//      laesst sich beim Aufruf nicht umstellen. Seine Adresse muss ein
//      Testwort tragen (probe, test, staging) und darf nicht die des echten
//      Dienstes sein. Der Hausschluessel geht nur an genau diese Adresse:
//      einer Weiterleitung folgt die Probe nicht, und sie wertet sie auch
//      nicht aus - sie bricht ab.
//   2. Vor dem ersten Schreiben fragt das Skript den Dienst, ob je ein Gast
//      eine Mail von ihm bekommt. Nur wenn er selbst "nein" sagt, geht es
//      weiter: im Testdienst bleibt jede Mail in seinem Postausgang liegen.
//      Hat das Haus dort sein Testpostfach eingetragen, kaeme jede Mail der
//      Probe bei ihm an - dann laeuft sie nur mit --mit-postfach.
//   3. Jeder Eintrag heisst "TEST Generalprobe ...", die Mailadresse liegt auf
//      example.com, die Telefonnummer ist keine waehlbare Nummer. Am Ende wird
//      alles entfernt - auch nach einem Abbruch (naechster Lauf raeumt nach).
//
// Aufruf (der Schluessel des TESTDIENSTES, nie der des echten):
//   HAUS_TOKEN_DATEI=<Datei> npm run generalprobe
//   HAUS_TOKEN_DATEI=<Datei> npm run generalprobe -- --mit-wiederherstellung
//
// Mit --mit-wiederherstellung wird zusaetzlich eine Sicherung gezogen und in
// denselben Testdienst zurueckgespielt. Das ersetzt den ganzen Bestand des
// Testdienstes durch den Stand von wenigen Sekunden davor - deshalb nur auf
// ausdruecklichen Wunsch.
//
// Die Sicherung enthaelt Gaestedaten. Sie bleibt im Arbeitsspeicher und wird
// nie auf die Platte geschrieben; der Schluessel wird nie ausgegeben.

import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { HAUS_ABSENDER } from '../server/src/mailversand.mjs';
import { TABELLEN, pruefeSicherung, pruefsummeVon, widerspruchIn } from '../server/src/sicherung.mjs';
import { istFeiertag } from '../site/feiertage.mjs';
import { istTestdienst, istWeiterleitung, standAus, verschicktNie } from './generalprobe-schranke.mjs';

const haus = JSON.parse(await readFile(new URL('../site/data/haus.json', import.meta.url), 'utf8'));
// Das Ziel steht in der Datei, nicht in der Umgebung: bis 22.12.2026 liess
// es sich mit DIENST=... frei setzen, und jede Adresse mit einem Testwort im
// Namen haette den Hausschluessel bekommen (Gegenpruefung).
const DIENST = String(haus.probe || '').replace(/\/+$/, '');
const SEITE = String(process.env.SEITE || 'https://probe-wirtschaft-dornbirn.pages.dev').replace(/\/+$/, '');
const MIT_WIEDERHERSTELLUNG = process.argv.includes('--mit-wiederherstellung');
const MIT_POSTFACH = process.argv.includes('--mit-postfach');
const MARKE = 'TEST Generalprobe';

const abbruch = text => { console.error(`Generalprobe NICHT gestartet: ${text}`); process.exit(2); };

// ---- Schranke 1: nur ein Testdienst -----------------------------------------

if (!istTestdienst(DIENST, haus.api)) abbruch(`"${DIENST}" ist kein Testdienst. Erlaubt ist nur der Eintrag "probe" in site/data/haus.json – eine blanke https-Adresse mit probe, test oder staging im Namen.`);

let schluessel = String(process.env.HAUS_TOKEN || '').trim();
if (!schluessel && process.env.HAUS_TOKEN_DATEI) {
  schluessel = (await readFile(process.env.HAUS_TOKEN_DATEI, 'utf8').catch(() => '')).trim();
}
if (!schluessel) abbruch('Der Schlüssel des Testdienstes fehlt. HAUS_TOKEN_DATEI=<Datei> oder HAUS_TOKEN=<Schlüssel> setzen.');

// ---- Werkzeug ---------------------------------------------------------------

/** Ein Aufruf, wie ihn die Gaesteseite schickt - mit Herkunft, optional mit Schluessel. */
async function ruf(pfad, { methode = 'GET', koerper, formular, mitSchluessel = false } = {}) {
  const kopf = { origin: SEITE };
  if (mitSchluessel) kopf['x-haus-token'] = schluessel;
  let body;
  if (formular) {
    kopf['content-type'] = 'application/x-www-form-urlencoded';
    body = new URLSearchParams(formular).toString();
  } else if (koerper !== undefined) {
    kopf['content-type'] = 'application/json';
    body = JSON.stringify(koerper);
  }
  // redirect 'manual': eine Weiterleitung wird nicht verfolgt. Sonst ginge der
  // Hausschluessel mit an eine Adresse, die niemand geprueft hat.
  const antwort = await fetch(`${DIENST}${pfad}`, { method: methode, headers: kopf, body, redirect: 'manual', signal: AbortSignal.timeout(20000) });
  // Und sie zaehlt auch nicht als Antwort: der Testdienst leitet nirgends
  // weiter. Was in einer Weiterleitung steht, kommt nicht von ihm.
  if (istWeiterleitung(antwort.status)) {
    throw new Error(`Der Dienst leitet weiter (Antwort ${antwort.status} auf ${pfad.split('?')[0]}). Die Probe folgt dem nicht.`);
  }
  const text = await antwort.text();
  let daten = null;
  try { daten = JSON.parse(text); } catch { /* eine Seite fuer den Gast, kein JSON */ }
  return { status: antwort.status, daten, text };
}

const ergebnisse = [];
let abschnitt = '';
const beginne = titel => { abschnitt = titel; console.log(`\n${titel}`); };
const melde = (ok, text) => {
  ergebnisse.push({ abschnitt, ok: Boolean(ok), text });
  console.log(`${ok ? '  ✓' : '  ✗'} ${text}`);
  return Boolean(ok);
};

const heute = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Vienna' });
const plusTage = (iso, tage) => {
  const tag = new Date(`${iso}T12:00:00Z`);
  tag.setUTCDate(tag.getUTCDate() + tage);
  return tag.toISOString().slice(0, 10);
};
const wochentag = iso => new Date(`${iso}T12:00:00Z`).getUTCDay();
const istWerktag = iso => wochentag(iso) >= 1 && wochentag(iso) <= 5;
/** Der naechste Tag ab `von`, der die Bedingung erfuellt (hoechstens `weit` Tage weiter). */
const naechster = (von, bedingung, weit = 120, schritt = 1) => {
  for (let i = 0, tag = von; i <= weit; i += 1, tag = plusTage(tag, schritt)) if (bedingung(tag)) return tag;
  return null;
};

const lauf = Date.now().toString(36);
const name = zusatz => `${MARKE} ${lauf}${zusatz ? ` ${zusatz}` : ''}`;
const MAIL = `generalprobe-${lauf}@example.com`;
// Sieben Ziffern, die der Dienst als Telefonnummer annimmt, aus denen sich
// aber keine SMS-Nummer bilden laesst - auch wenn jemand im Testdienst die
// SMS einschaltet, geht an diese Nummer nichts hinaus.
const TELEFON = '000 0000';
const WUNSCH = 'Generalprobe – bitte ignorieren';

/** Was dieser Lauf angelegt hat - damit das Aufraeumen nichts uebersieht. */
const angelegt = { reservierungen: new Set(), bestellungen: new Set(), anfragen: new Set(), voll: new Set(), sperren: [] };

/**
 * Der Stand, wie ihn die Wirt-Ansicht bekommt. Kommt er nicht, gibt es keinen:
 * ein leerer Stand saehe aus wie "nichts da" - und das Aufraeumen meldete
 * "alles entfernt", obwohl es nichts gesehen hat.
 */
async function stand() {
  const antwort = await ruf('/api/stand', { mitSchluessel: true });
  const bestand = standAus(antwort);
  if (!bestand) {
    throw new Error(`Der Stand des Testdienstes ist nicht lesbar oder unvollständig (Antwort ${antwort.status}).`);
  }
  return bestand;
}
const reservierung = async id => (await stand()).parties?.find(party => party.id === id) || null;

/** Der Absage-Schluessel eines Gastes. Er steht nur in dessen Mail - und in der Sicherung. */
async function absageSchluessel(id) {
  const { daten } = await ruf('/api/sicherung', { mitSchluessel: true });
  const zeile = daten?.tabellen?.reservierungen?.find(eintrag => eintrag.id === id);
  try { return JSON.parse(zeile.daten).token || ''; } catch { return ''; }
}

/**
 * Die Mails der Probe im Postausgang des Testdienstes (server/src/postausgang.mjs):
 * je Zeile der Liste mit dem Inhalt der Mail. Erkannt am Namen "TEST
 * Generalprobe", der in jeder steht - Mails von anderen bleiben unberuehrt.
 * Wie beim Stand gilt: was sich nicht lesen laesst, ist nicht leer.
 */
async function eigenePost() {
  if (!Array.isArray(versand.daten.ausgang)) return [];
  const { status, daten } = await ruf('/api/mail/versand', { mitSchluessel: true });
  if (status !== 200 || !Array.isArray(daten?.ausgang)) throw new Error(`Der Postausgang des Testdienstes ist nicht lesbar (Antwort ${status}).`);
  const mails = [];
  for (const zeile of daten.ausgang) {
    const mail = await ruf(`/post/${zeile.id}`);
    if (![200, 404].includes(mail.status)) throw new Error(`Eine Mail im Postausgang des Testdienstes ist nicht lesbar (Antwort ${mail.status}).`);
    if (mail.text.includes(MARKE)) mails.push({ ...zeile, text: mail.text });
  }
  return mails;
}

/** Alles entfernen, was "TEST Generalprobe" heisst oder von diesem Lauf stammt. */
async function raeumeAuf() {
  const jetzt = await stand();
  let entfernt = 0;
  for (const party of jetzt.parties || []) {
    if (!angelegt.reservierungen.has(party.id) && !String(party.name || '').startsWith(MARKE)) continue;
    const antwort = await ruf('/api/aktion', { methode: 'POST', mitSchluessel: true, koerper: { art: 'entfernen', id: party.id } });
    if (antwort.daten?.ok) entfernt += 1;
  }
  for (const bestellung of jetzt.takeaway || []) {
    if (!angelegt.bestellungen.has(bestellung.id) && !String(bestellung.name || '').startsWith(MARKE)) continue;
    const antwort = await ruf('/api/takeaway/aktion', { methode: 'POST', mitSchluessel: true, koerper: { art: 'entfernen', id: bestellung.id } });
    if (antwort.daten?.ok) entfernt += 1;
  }
  for (const anfrage of jetzt.anfragen || []) {
    if (!angelegt.anfragen.has(anfrage.id) && !String(anfrage.name || '').startsWith(MARKE)) continue;
    const antwort = await ruf('/api/anfrage/aktion', { methode: 'POST', mitSchluessel: true, koerper: { art: 'entfernen', id: anfrage.id } });
    if (antwort.daten?.ok) entfernt += 1;
  }
  for (const datum of angelegt.voll) {
    await ruf('/api/reservierung/annahme', { methode: 'POST', mitSchluessel: true, koerper: { datum, voll: false } });
  }
  for (const sperre of angelegt.sperren) {
    await ruf('/api/reservierung/zeitsperre', { methode: 'DELETE', mitSchluessel: true, koerper: sperre });
  }
  // Zuletzt: lassen sich die Mails nicht lesen, ist der Rest trotzdem weg.
  for (const { id } of await eigenePost()) {
    const antwort = await ruf('/api/mail/versand/entfernen', { methode: 'POST', mitSchluessel: true, koerper: { id } });
    if (antwort.daten?.ok) entfernt += 1;
  }
  return entfernt;
}

// ---- Schranke 2: der Dienst sagt selbst, dass kein Gast eine Mail bekommt -----

console.log(`Generalprobe gegen ${DIENST}`);
console.log(`Herkunft der Aufrufe: ${SEITE}`);

const gesund = await ruf('/api/gesundheit').catch(fehler => abbruch(fehler.message));
if (gesund.status !== 200 || gesund.daten?.ok !== true) abbruch('Der Testdienst antwortet nicht.');
if (gesund.daten.offen !== false) abbruch('Der Testdienst läuft im offenen Betrieb (ohne Schlüssel). So wird nicht geprobt.');
const versand = await ruf('/api/mail/versand', { mitSchluessel: true }).catch(fehler => abbruch(fehler.message));
if (versand.status === 401) abbruch('Der Schlüssel passt nicht zum Testdienst.');
// Nur eine glatte Antwort (200) des Dienstes selbst zaehlt als sein "nein".
if (!verschicktNie(versand, MIT_POSTFACH)) {
  abbruch(verschicktNie(versand, true)
    ? 'Der Testdienst schickt gerade jede Mail an das Testpostfach des Hauses. Soll die Probe trotzdem laufen, dort also ein gutes Dutzend Mails ankommen: mit --mit-postfach starten.'
    : 'Dieser Dienst darf Mails verschicken. Die Generalprobe läuft nur gegen einen Dienst, der nie an Gäste verschickt.');
}

let fehlerBeimLauf = null;
try {
  const vorher = await raeumeAuf();
  if (vorher) console.log(`Reste eines früheren Laufs entfernt: ${vorher}`);

  const zuBeginn = await stand();
  // Auch kein Tag, fuer den jemand auf der Warteliste steht: sagt die Probe
  // dort ab, verstaendigt der Dienst diese Person.
  const belegt = new Set([...(zuBeginn.annahme?.voll || []), ...(zuBeginn.annahme?.sperren || []).map(sperre => sperre.datum),
    ...(zuBeginn.mittagWarteliste || []).map(gruppe => gruppe.datum)]);
  const geschlossen = new Set((await ruf('/api/geschlossen')).daten?.tage || []);
  const offenerTag = tag => istWerktag(tag) && !istFeiertag(tag) && !geschlossen.has(tag) && !belegt.has(tag);
  // Beide Tage liegen in den naechsten drei Wochen: so weit reicht die
  // Vorbestellung im Takeaway, und so pruefen alle Wege denselben Tag.
  const tagA = naechster(plusTage(heute, 7), offenerTag, 13);
  const tagB = tagA && naechster(plusTage(tagA, 1), offenerTag, 13);
  if (!tagA || !tagB) throw new Error('Kein freier Werktag für die Probe gefunden.');
  console.log(`Probetage: ${tagA} und ${tagB}`);

  const buche = (felder = {}) => ruf('/api/reservierung', {
    methode: 'POST',
    koerper: { name: name(), date: tagA, time: '12:00', guests: 2, kontakt: { email: MAIL }, ...felder }
  });

  // ---- 1. Reservierung -------------------------------------------------------

  beginne('1 · Reservierung (Gast)');
  const frei = await ruf(`/api/frei?datum=${tagA}&personen=2`);
  const freieZeiten = (frei.daten?.zeiten || []).filter(zeit => zeit.frei).map(zeit => zeit.zeit);
  melde(frei.status === 200 && freieZeiten.length > 0, `Freie Zeiten für den ${tagA} abrufbar (${freieZeiten.length} frei)`);
  const zeit = freieZeiten.includes('12:00') ? '12:00' : freieZeiten[0];

  const erste = await buche({ time: zeit, wunsch: WUNSCH });
  const id = erste.daten?.reservierung?.id || '';
  if (id) angelegt.reservierungen.add(id);
  melde(erste.status === 200 && erste.daten?.ok === true && erste.daten?.angenommen === true && id,
    `Reservierung für 2 Personen am ${tagA} um ${zeit} angenommen`);
  melde(erste.daten?.reservierung && !('token' in erste.daten.reservierung),
    'Die Antwort enthält den Absage-Schlüssel nicht');

  const imHaus = await reservierung(id);
  melde(imHaus?.status === 'offen' && imHaus?.quelle === 'online' && imHaus?.guests === 2,
    'Die Reservierung steht in der Wirt-Ansicht (offen, online, 2 Personen)');

  // Doppelklick: dieselbe Person, derselbe Tag, dieselbe Zeit.
  const zweite = await buche({ time: zeit });
  const gleicheReservierungen = (await stand()).parties?.filter(party => party.name === name() && party.date === tagA && party.time === zeit) || [];
  for (const party of gleicheReservierungen) angelegt.reservierungen.add(party.id);
  melde(zweite.daten?.ok === true && zweite.daten?.doppelt === true && gleicheReservierungen.length === 1,
    'Ein Doppelklick legt keine zweite Reservierung an');
  melde(zweite.daten?.reservierung && ['token', 'kontakt', 'notiz', 'uid', 'id'].every(feld => !(feld in zweite.daten.reservierung)),
    'Die Antwort auf den Doppelklick trägt nur Name, Tag, Zeit und Personenzahl');

  // Ein Fremder kennt Name, Tag und Zeit eines Gastes und gibt seine eigene
  // Adresse an. Der Aufruf ist oeffentlich: er darf dabei nichts ueber den
  // ersten Gast erfahren - nicht einmal, dass es dessen Reservierung gibt.
  const token = await absageSchluessel(id);
  const fremd = await buche({ time: zeit, wunsch: '', kontakt: { email: `fremd-${lauf}@example.com` } });
  const fremdId = fremd.daten?.reservierung?.id || '';
  if (fremdId) angelegt.reservierungen.add(fremdId);
  const antwortAnFremden = JSON.stringify(fremd.daten || {});
  const verraten = [[MAIL, 'Mailadresse'], [WUNSCH, 'Wunsch'], [token, 'Absage-Schlüssel'], [id, 'Kennung']]
    .filter(([wert]) => wert && antwortAnFremden.includes(wert)).map(([, was]) => was);
  melde(fremd.daten?.ok === true && fremd.daten?.doppelt !== true && fremdId && fremdId !== id && verraten.length === 0,
    `Ein Fremder mit demselben Namen und derselben Zeit erfährt nichts über den ersten Gast${verraten.length ? ` – verraten: ${verraten.join(', ')}` : (fremd.daten?.doppelt ? ' – er bekommt „haben wir schon“' : '')}`);
  if (fremdId && fremdId !== id) {
    await ruf('/api/aktion', { methode: 'POST', mitSchluessel: true, koerper: { art: 'entfernen', id: fremdId } });
  }

  const samstag = naechster(plusTage(heute, 1), tag => wochentag(tag) === 6, 14);
  const letzterWerktag = naechster(plusTage(heute, -1), istWerktag, 7, -1);
  const fernerWerktag = naechster(plusTage(heute, 100), istWerktag, 7);
  const feiertag = naechster(plusTage(heute, 1), tag => istWerktag(tag) && istFeiertag(tag), 88);
  const ablehnungen = [
    ['am Wochenende', { date: samstag }, 'wochenende'],
    ['am Abend (20:00)', { time: '20:00' }, 'uhrzeit'],
    ['ohne Kontakt', { kontakt: {} }, 'kontakt'],
    ['mit kaputter Mailadresse', { kontakt: { email: 'kein-at-zeichen' } }, 'mail'],
    ['für 11 Personen', { guests: 11 }, 'personen'],
    ['in der Vergangenheit', { date: letzterWerktag }, 'vergangen'],
    ['mehr als 90 Tage voraus', { date: fernerWerktag }, 'zu_weit'],
    ['ohne Namen', { name: 'x' }, 'name'],
    ...(feiertag ? [[`am Feiertag ${feiertag}`, { date: feiertag }, 'geschlossen']] : [])
  ];
  for (const [was, felder, grund] of ablehnungen) {
    const antwort = await buche({ name: name('Ablehnung'), ...felder });
    if (antwort.daten?.reservierung?.id) angelegt.reservierungen.add(antwort.daten.reservierung.id);
    melde(antwort.status === 400 && antwort.daten?.grund === grund,
      `Abgelehnt ${was} (erwartet „${grund}“, bekommen „${antwort.daten?.grund || antwort.status}“)`);
  }

  // ---- 2. Absage und Storno --------------------------------------------------

  beginne('2 · Absage durch den Gast und Storno durch das Haus');
  melde(token.length >= 16, 'Der Absage-Schlüssel liegt nur im Dienst (aus der Sicherung gelesen)');

  // Mailprogramme rufen Links im Hintergrund auf. Der Aufruf allein darf
  // deshalb nichts absagen - erst der Knopf auf der Seite.
  const frage = await ruf(`/absage?t=${encodeURIComponent(token)}`);
  melde(frage.status === 200 && frage.text.includes('Ja, absagen') && (await reservierung(id))?.status === 'offen',
    'Der Link aus der Mail fragt erst nach – der Aufruf allein sagt nichts ab');
  const absage = await ruf('/absage', { methode: 'POST', formular: { t: token } });
  melde(absage.status === 200 && absage.text.includes('Abgesagt') && (await reservierung(id))?.status === 'storniert',
    'Nach „Ja, absagen“ steht die Reservierung im Haus als storniert');
  const nochmal = await ruf('/absage', { methode: 'POST', formular: { t: token } });
  melde(nochmal.status === 200 && nochmal.text.includes('schon abgesagt'), 'Ein zweiter Klick auf den Link bleibt folgenlos');
  const falsch = await ruf('/absage', { methode: 'POST', formular: { t: 'x'.repeat(32) } });
  melde(falsch.status === 404, 'Ein falscher Absage-Schlüssel wird abgewiesen');

  // Der Gast ueberlegt es sich anders und bucht dieselbe Zeit noch einmal.
  const wieder = await buche({ time: zeit });
  const wiederId = wieder.daten?.reservierung?.id || '';
  if (wiederId) angelegt.reservierungen.add(wiederId);
  const neueReservierung = wiederId && wiederId !== id ? await reservierung(wiederId) : null;
  melde(wieder.daten?.ok === true && wieder.daten?.doppelt !== true && neueReservierung?.status === 'offen',
    `Nach der Absage lässt sich dieselbe Zeit wieder buchen${neueReservierung ? '' : ' – der Gast bekommt „haben wir schon“, im Haus steht aber nur die stornierte Reservierung'}`);

  const hausStorno = await buche({ name: name('Hausstorno'), time: zeit });
  const hausId = hausStorno.daten?.reservierung?.id || '';
  if (hausId) angelegt.reservierungen.add(hausId);
  const ohneSchluessel = await ruf('/api/aktion', { methode: 'POST', koerper: { art: 'entfernen', id: hausId } });
  melde(ohneSchluessel.status === 401 && Boolean(await reservierung(hausId)), 'Ohne Hausschlüssel lässt sich nichts entfernen');
  const entfernt = await ruf('/api/aktion', { methode: 'POST', mitSchluessel: true, koerper: { art: 'entfernen', id: hausId } });
  melde(entfernt.daten?.ok === true && !(await reservierung(hausId)), 'Das Haus entfernt eine Reservierung – sie verschwindet aus der Liste');

  beginne('3 · Tag voll und gesperrte Zeit');
  angelegt.voll.add(tagB);
  const voll = await ruf('/api/reservierung/annahme', { methode: 'POST', mitSchluessel: true, koerper: { datum: tagB, voll: true } });
  melde(voll.daten?.ok === true && voll.daten.annahme?.voll?.includes(tagB), `Das Haus meldet den ${tagB} voll`);
  const beiVoll = await buche({ name: name('Voll'), date: tagB });
  if (beiVoll.daten?.reservierung?.id) angelegt.reservierungen.add(beiVoll.daten.reservierung.id);
  const freiBeiVoll = await ruf(`/api/frei?datum=${tagB}&personen=2`);
  melde(beiVoll.status === 400 && beiVoll.daten?.grund === 'voll' && (freiBeiVoll.daten?.zeiten || []).every(eintrag => !eintrag.frei),
    'An einem vollen Tag kommt online nichts mehr an, und die Seite zeigt keine freie Zeit');
  await ruf('/api/reservierung/annahme', { methode: 'POST', mitSchluessel: true, koerper: { datum: tagB, voll: false } });

  const sperre = { datum: tagB, von: '12:00', bis: '12:30' };
  angelegt.sperren.push(sperre);
  const gesperrt = await ruf('/api/reservierung/zeitsperre', { methode: 'POST', mitSchluessel: true, koerper: sperre });
  const inSperre = await buche({ name: name('Sperre'), date: tagB, time: '12:15' });
  if (inSperre.daten?.reservierung?.id) angelegt.reservierungen.add(inSperre.daten.reservierung.id);
  const nebenSperre = await buche({ name: name('Neben der Sperre'), date: tagB, time: '13:00' });
  if (nebenSperre.daten?.reservierung?.id) angelegt.reservierungen.add(nebenSperre.daten.reservierung.id);
  melde(gesperrt.daten?.ok === true && inSperre.daten?.grund === 'voll' && nebenSperre.daten?.ok === true,
    'Eine gesperrte Zeit (12:00–12:30) wird abgelehnt, 13:00 am selben Tag geht');
  await ruf('/api/reservierung/zeitsperre', { methode: 'DELETE', mitSchluessel: true, koerper: sperre });
  const wiederOffen = await ruf(`/api/frei?datum=${tagB}&personen=2`);
  melde((wiederOffen.daten?.zeiten || []).some(eintrag => eintrag.zeit === '12:15' && eintrag.frei), 'Nach dem Aufheben ist die Zeit wieder frei');

  // ---- 4. Bestellung -----------------------------------------------------------

  beginne('4 · Bestellung zum Mitnehmen');
  const karte = await ruf(`/api/takeaway/karte?datum=${tagA}`);
  const gerichte = (karte.daten?.gruppen || []).flatMap(gruppe => gruppe.gerichte || []);
  melde(karte.status === 200 && gerichte.length > 0 && karte.daten?.wunschGrund == null,
    `Die Karte für den ${tagA} ist bestellbar (${gerichte.length} Gerichte)`);
  const gericht = gerichte[0] || {};
  const bestelle = (felder = {}) => ruf('/api/takeaway/bestellung', {
    methode: 'POST',
    koerper: { name: name(), telefon: TELEFON, datum: tagA, abholung: '12:30', posten: [{ id: gericht.id, menge: 2 }], ...felder }
  });
  const bestellung = await bestelle();
  const eigene = (await stand()).takeaway?.find(eintrag => eintrag.name === name() && eintrag.date === tagA) || null;
  if (eigene) angelegt.bestellungen.add(eigene.id);
  const erwarteteSumme = Math.round(Number(gericht.preis) * 2 * 100) / 100;
  melde(bestellung.daten?.ok === true && bestellung.daten.abholzeit === '12:30' && bestellung.daten.vorbestellung === true
    && bestellung.daten.summe === erwarteteSumme && bestellung.daten.nummer >= 51 && bestellung.daten.nummer <= 60,
  `Vorbestellung angenommen: 2 × ${gericht.name || '?'}, Abholung 12:30, Summe ${erwarteteSumme.toFixed(2)} €, Nummer ${bestellung.daten?.nummer ?? '–'}`);
  melde(eigene?.status === 'offen' && eigene?.summe === erwarteteSumme, 'Die Bestellung steht in der Wirt-Ansicht (offen)');

  const nochEinmal = await bestelle();
  const gleiche = (await stand()).takeaway?.filter(eintrag => eintrag.name === name() && eintrag.date === tagA) || [];
  for (const eintrag of gleiche) angelegt.bestellungen.add(eintrag.id);
  melde(nochEinmal.daten?.ok === true && gleiche.length === 1,
    `Ein Doppelklick legt keine zweite Bestellung an${gleiche.length === 1 ? '' : ` – es stehen ${gleiche.length} Bestellungen da`}`);

  const absagenTakeaway = [
    ['ohne Telefonnummer', { telefon: '' }, 'telefon'],
    ['ohne Gericht', { posten: [] }, 'leer'],
    ['mit 11 Portionen', { posten: [{ id: gericht.id, menge: 11 }] }, 'zu_viel'],
    ['am Wochenende', { datum: samstag }, 'wochenende'],
    ['mit Abholung 12:10 (kein Viertelstundentakt)', { abholung: '12:10' }, 'zeit'],
    ['mit Abholung um 15:00', { abholung: '15:00' }, 'schluss']
  ];
  for (const [was, felder, grund] of absagenTakeaway) {
    const antwort = await bestelle({ name: name('Ablehnung'), ...felder });
    melde(antwort.daten?.ok === false && antwort.daten?.grund === grund,
      `Abgelehnt ${was} (erwartet „${grund}“, bekommen „${antwort.daten?.grund || 'angenommen'}“)`);
  }

  const status = await ruf(`/api/takeaway/status?t=${encodeURIComponent(bestellung.daten?.schluessel || '')}`);
  melde(status.status === 200 && status.daten?.ok === true && status.daten.status === 'offen' && status.daten.summe === erwarteteSumme,
    'Der Gast sieht den Stand seiner Bestellung über seinen eigenen Schlüssel');
  const fremderStatus = await ruf(`/api/takeaway/status?t=${'y'.repeat(32)}`);
  melde(fremderStatus.status === 404, 'Ein geratener Schlüssel zeigt keine Bestellung');

  if (eigene) {
    // Wer fertigmeldet, stellt das Haus ein (Kueche, Wirt oder beide) - die
    // Probe nimmt die Rolle, die gerade zustaendig ist.
    let fertig = await ruf('/api/takeaway/aktion', { methode: 'POST', mitSchluessel: true, koerper: { id: eigene.id, art: 'fertig', zeit: '12:28', rolle: 'kueche' } });
    if (fertig.daten?.grund === 'nicht_zustaendig') {
      fertig = await ruf('/api/takeaway/aktion', { methode: 'POST', mitSchluessel: true, koerper: { id: eigene.id, art: 'fertig', zeit: '12:28', rolle: 'haus' } });
    }
    const beimGast = await ruf(`/api/takeaway/status?t=${encodeURIComponent(bestellung.daten?.schluessel || '')}`);
    melde(fertig.daten?.ok === true && beimGast.daten?.status === 'fertig' && fertig.daten.sms !== 'gesendet',
      `„Essen fertig“ kommt beim Gast an (Statusseite), ohne dass eine SMS hinausgeht (${fertig.daten?.sms || fertig.daten?.grund || '–'})`);
    const abgeholt = await ruf('/api/takeaway/aktion', { methode: 'POST', mitSchluessel: true, koerper: { id: eigene.id, art: 'abgeholt', zeit: '12:34' } });
    const danach = (await stand()).takeaway?.find(eintrag => eintrag.id === eigene.id);
    melde(abgeholt.daten?.ok === true && danach?.status === 'abgeholt', 'Das Haus meldet die Bestellung als abgeholt');
    const ohne = await ruf('/api/takeaway/aktion', { methode: 'POST', koerper: { id: eigene.id, art: 'entfernen' } });
    melde(ohne.status === 401, 'Ohne Hausschlüssel lässt sich keine Bestellung ändern');
  }

  // ---- 5. Anfragen ---------------------------------------------------------------

  beginne('5 · Anfragen (Feste und Agentur)');
  const frageAn = (art, felder = {}) => ruf('/api/anfrage', {
    methode: 'POST',
    koerper: {
      art, name: name(art), email: MAIL, telefon: '', betreff: `${MARKE}: ${art}`,
      zeilen: ['Dies ist eine Probe. Bitte nicht beantworten.'], einwilligung: true, website: '', ...felder
    }
  });
  for (const art of ['feste', 'agentur']) {
    const antwort = await frageAn(art);
    const gespeichert = (await stand()).anfragen?.find(eintrag => eintrag.name === name(art)) || null;
    if (gespeichert) angelegt.anfragen.add(gespeichert.id);
    melde(antwort.status === 200 && antwort.daten?.ok === true && gespeichert?.status === 'neu' && gespeichert?.art === art,
      `Anfrage „${art}“ ist gespeichert und steht in der Wirt-Ansicht als neu`);
  }
  const vorFalle = (await stand()).anfragen?.length || 0;
  const falle = await frageAn('feste', { name: name('Fangfeld'), website: 'https://example.com' });
  melde(falle.daten?.ok === true && ((await stand()).anfragen?.length || 0) === vorFalle, 'Ein ausgefülltes Fangfeld (Spam) wird still verworfen');
  const ohneJa = await frageAn('feste', { name: name('ohne Einwilligung'), einwilligung: false });
  melde(ohneJa.status === 400 && ohneJa.daten?.grund === 'einwilligung', 'Ohne Einwilligung wird keine Anfrage angenommen');
  const ohneMail = await frageAn('agentur', { name: name('ohne Mail'), email: 'kaputt' });
  melde(ohneMail.status === 400 && ohneMail.daten?.grund === 'mail', 'Ohne gültige Mailadresse wird keine Anfrage angenommen');

  const eineAnfrage = [...angelegt.anfragen][0];
  if (eineAnfrage) {
    const erledigt = await ruf('/api/anfrage/aktion', { methode: 'POST', mitSchluessel: true, koerper: { id: eineAnfrage, art: 'erledigt' } });
    const danach = (await stand()).anfragen?.find(eintrag => eintrag.id === eineAnfrage);
    melde(erledigt.daten?.ok === true && danach?.status === 'erledigt', 'Das Haus hakt eine Anfrage ab');
  }

  // ---- 6. Mails ------------------------------------------------------------------

  if (Array.isArray(versand.daten.ausgang)) {
    beginne('6 · Mails (sie liegen im Postausgang des Testdienstes, kein Gast bekommt eine)');
    // Elf hat der Lauf bis hierher ausgeloest: fuenf Bestaetigungen, eine
    // Absage, eine Bestellung, je zwei zu den beiden Anfragen. Sie entstehen
    // erst nach der Antwort an den Gast - deshalb ein paar Sekunden Geduld.
    let post = await eigenePost();
    for (let versuch = 0; versuch < 10 && post.length < 11; versuch += 1) {
      await new Promise(weiter => setTimeout(weiter, 1000));
      post = await eigenePost();
    }
    melde(post.length === 11, `Jede Buchung, Absage, Bestellung und Anfrage hat ihre Mail ausgelöst (${post.length} von 11)`);
    const { service, haupt } = HAUS_ABSENDER;
    // Eine Reservierung, die noch steht: ihr Link muss gehen, so wie er in der Mail steht.
    const bestaetigung = post.find(mail => mail.betreff.startsWith('Tisch reserviert') && mail.text.includes(name('Neben der')));
    melde(bestaetigung?.von === service && bestaetigung.an === MAIL, `Die Bestätigung geht an den Gast, von ${service}`);
    const absageLink = bestaetigung?.text.match(/href="([^"]*\/absage\?t=[^"]+)"/)?.[1] || '';
    const absageSeite = absageLink.startsWith(`${DIENST}/`) ? await ruf(absageLink.slice(DIENST.length)) : null;
    melde(absageSeite?.status === 200 && absageSeite.text.includes('Ja, absagen'), 'Der Absage-Link, so wie er in der Mail steht, führt zur Absage');
    const kalender = bestaetigung ? await ruf(`/post/${bestaetigung.id}/anhang`) : null;
    melde(kalender?.text.startsWith('BEGIN:VCALENDAR') && kalender.text.includes(`mailto:${service}`), 'Der Kalendereintrag hängt an der Bestätigung');
    melde(post.some(mail => mail.betreff.startsWith('Absage bestätigt') && mail.an === MAIL && mail.von === service), 'Wer absagt, bekommt es schriftlich');
    const bestellt = post.find(mail => mail.betreff.startsWith('Takeaway Nr.'));
    melde(bestellt?.von === service, `Die Bestellung geht ans Haus (${bestellt?.an || 'fehlt'})`);
    const zuAnfragen = post.filter(mail => mail.von === haupt);
    const ansHaus = zuAnfragen.filter(mail => mail.an !== MAIL);
    melde(zuAnfragen.length === 4 && ansHaus.length === 2, `Jede Anfrage geht ans Haus (${ansHaus[0]?.an || 'fehlt'}), und der Gast bekommt eine Bestätigung`);
  }

  // ---- 7. Sicherung --------------------------------------------------------------

  beginne('7 · Rückweg der Daten: Sicherung');
  const ohneKey = await ruf('/api/sicherung');
  melde(ohneKey.status === 401, 'Ohne Hausschlüssel gibt der Dienst keine Sicherung heraus');
  const sicherung = (await ruf('/api/sicherung', { mitSchluessel: true })).daten;
  const geprueft = pruefeSicherung(sicherung);
  const zahlen = geprueft.ok ? Object.entries(geprueft.zaehler).map(([tabelle, zahl]) => `${tabelle} ${zahl}`).join(', ') : geprueft.grund;
  melde(geprueft.ok === true, `Die Sicherung ist vollständig lesbar und besteht die Prüfung (${zahlen})`);
  // Nachgerechnet wird hier, auf diesem Rechner: stimmt die Summe, ist die
  // Datei so angekommen, wie der Dienst sie geschrieben hat.
  const summeStimmt = melde(/^[0-9a-f]{64}$/.test(String(sicherung?.pruefsumme || '')) && sicherung.pruefsumme === await pruefsummeVon(sicherung),
    'Die Sicherung trägt eine Prüfsumme, und nachgerechnet stimmt sie');
  melde(Object.keys(TABELLEN).every(tabelle => Array.isArray(sicherung?.tabellen?.[tabelle]))
    && (sicherung.tabellen.reservierungen || []).some(zeile => angelegt.reservierungen.has(zeile.id)),
  `Alle ${Object.keys(TABELLEN).length} Tabellen sind enthalten, die Probe-Reservierung steht darin`);
  // Der Dienst spielt eine unveraenderte Sicherung auch dann ein, wenn schon
  // sein eigener Bestand sich widerspricht. Sagen muss es also die Probe.
  const widerspruch = geprueft.ok ? widerspruchIn(sicherung) : 'nicht geprüft';
  melde(widerspruch === '', `In keiner Zeile der Sicherung sagen Spalte und Inhalt Verschiedenes${widerspruch ? ` – ${widerspruch}` : ''}`);
  const ohneErsetzen = await ruf('/api/sicherung', { methode: 'POST', mitSchluessel: true, koerper: sicherung });
  melde(ohneErsetzen.status === 400 && ohneErsetzen.daten?.grund === 'ersetzen_fehlt', 'Einspielen ohne ausdrückliches „ersetzen“ wird abgelehnt');
  const kaputt = await ruf('/api/sicherung?ersetzen=1', { methode: 'POST', mitSchluessel: true, koerper: { version: 99, tabellen: {} } });
  melde(kaputt.status === 400 && kaputt.daten?.grund === 'version', 'Eine unpassende Datei wird ganz abgelehnt, der Bestand bleibt');

  if (MIT_WIEDERHERSTELLUNG && !(geprueft.ok && summeStimmt)) {
    // Zurueckgespielt wird nur eine Datei, die beide Pruefungen oben bestanden
    // hat. Ein aelterer Dienst liefert noch keine Pruefsumme - daran brach die
    // Probe bis 22.12.2026 mittendrin ab, statt den Grund zu nennen.
    melde(false, 'Das Zurückspielen ist ausgelassen – die Sicherung selbst ist nicht in Ordnung (siehe oben)');
  } else if (MIT_WIEDERHERSTELLUNG) {
    // Bis auf den Aenderungszaehler: das Einspielen selbst ist eine Aenderung.
    const zeilen = (datei, tabelle) => (tabelle === 'einstellungen'
      ? datei.tabellen[tabelle].filter(zeile => zeile.schluessel !== 'version')
      : datei.tabellen[tabelle]);
    const abdruck = datei => Object.fromEntries(Object.keys(TABELLEN).map(tabelle => [tabelle,
      createHash('sha256').update(JSON.stringify(zeilen(datei, tabelle))).digest('hex')]));
    const vor = abdruck(sicherung);
    // Etwas aendern, damit sichtbar wird, dass das Einspielen wirklich ersetzt.
    const spaeter = await buche({ name: name('nach der Sicherung'), date: tagB, time: '12:45' });
    const spaeterId = spaeter.daten?.reservierung?.id || '';
    if (spaeterId) angelegt.reservierungen.add(spaeterId);
    // Drei Dateien, die der Dienst nicht annehmen darf. Die ersten beiden
    // tragen unveraendert die gesicherten Tabellen, die dritte eine Zeile zu
    // viel. Naehme er eine doch an, stellt das echte Zurueckspielen gleich
    // danach den gesicherten Bestand wieder her.
    const falscheSumme = await ruf('/api/sicherung?ersetzen=1', { methode: 'POST', mitSchluessel: true,
      koerper: { ...sicherung, pruefsumme: sicherung.pruefsumme.replace(/^./, zeichen => (zeichen === '0' ? '1' : '0')) } });
    melde(falscheSumme.status === 400 && falscheSumme.daten?.grund === 'pruefsumme_falsch'
      && Boolean(spaeterId) && Boolean(await reservierung(spaeterId)),
    'Eine Datei mit falscher Prüfsumme wird abgelehnt, der Bestand bleibt');
    const { pruefsumme: weggelassen, ...ohneSumme } = sicherung;
    const fehlendeSumme = await ruf('/api/sicherung?ersetzen=1', { methode: 'POST', mitSchluessel: true, koerper: ohneSumme });
    melde(fehlendeSumme.status === 400 && fehlendeSumme.daten?.grund === 'pruefsumme_fehlt'
      && Boolean(spaeterId) && Boolean(await reservierung(spaeterId)),
    'Eine Datei ohne Prüfsumme wird abgelehnt, solange es niemand ausdrücklich verlangt');
    // Von Hand bearbeitet, auf ausdruecklichen Wunsch ohne Pruefsumme: die
    // Reservierung der Probe ein zweites Mal, unter einer anderen Kennung in
    // der Spalte. Steht sie nicht in der Sicherung, ist das oben schon gemeldet.
    const vorlage = sicherung.tabellen.reservierungen.find(zeile => angelegt.reservierungen.has(zeile.id));
    const bearbeitet = { ...sicherung, tabellen: { ...sicherung.tabellen,
      reservierungen: [...sicherung.tabellen.reservierungen, { ...vorlage, id: `${vorlage?.id}-doppelt` }] } };
    const widersprochen = await ruf('/api/sicherung?ersetzen=1&ohne-pruefsumme=1', { methode: 'POST', mitSchluessel: true, koerper: bearbeitet });
    melde(widersprochen.status === 400 && /_id_widerspruch$/.test(String(widersprochen.daten?.grund || ''))
      && Boolean(spaeterId) && Boolean(await reservierung(spaeterId)),
    'Auch ohne Prüfsumme wird eine bearbeitete Datei abgelehnt, in der Spalte und Inhalt einer Zeile sich widersprechen');
    const zurueck = await ruf('/api/sicherung?ersetzen=1', { methode: 'POST', mitSchluessel: true, koerper: sicherung });
    const gleicheZahlen = zurueck.daten?.ok === true && zurueck.daten.pruefsumme === 'stimmt'
      && Object.entries(geprueft.zaehler).every(([tabelle, zahl]) => zurueck.daten.eingespielt?.[tabelle] === zahl);
    melde(gleicheZahlen, 'Die Sicherung lässt sich zurückspielen – die Prüfsumme stimmt, eingespielt wurden genau die gesicherten Zeilen');
    const danach = (await ruf('/api/sicherung', { mitSchluessel: true })).daten;
    const nach = abdruck(danach);
    const abweichend = Object.keys(TABELLEN).filter(tabelle => vor[tabelle] !== nach[tabelle]);
    melde(abweichend.length === 0, `Nach dem Zurückspielen ist der Bestand Zeile für Zeile derselbe${abweichend.length ? ` – abweichend: ${abweichend.join(', ')}` : ''}`);
    melde(spaeterId && !(await reservierung(spaeterId)), 'Was nach der Sicherung dazukam, ist nach dem Zurückspielen weg (echtes Ersetzen)');
  } else {
    console.log('  – Zurückspielen nicht geprobt (nur mit --mit-wiederherstellung)');
  }
} catch (fehler) {
  fehlerBeimLauf = fehler;
} finally {
  // ---- Aufraeumen: der Testdienst sieht danach aus wie vorher ----------------
  beginne('8 · Aufräumen');
  try {
    const entfernt = await raeumeAuf();
    const rest = await stand();
    const uebrig = [...(rest.parties || []), ...(rest.takeaway || []), ...(rest.anfragen || [])]
      .filter(eintrag => String(eintrag.name || '').startsWith(MARKE)).length + (await eigenePost()).length;
    melde(uebrig === 0, `Alle Probe-Einträge entfernt (${entfernt}): keine Reservierung, Bestellung, Anfrage oder Mail der Probe steht mehr im Testdienst`);
    // Auch was der Lauf am Tag selbst gestellt hat: die Probetage waren
    // vorher weder voll gemeldet noch gesperrt, also muessen sie es wieder sein.
    const nochVoll = [...angelegt.voll].filter(tag => (rest.annahme?.voll || []).includes(tag));
    const nochGesperrt = angelegt.sperren.filter(sperre => (rest.annahme?.sperren || [])
      .some(eintrag => eintrag.datum === sperre.datum && eintrag.von === sperre.von && eintrag.bis === sperre.bis));
    melde(nochVoll.length === 0 && nochGesperrt.length === 0,
      `Kein Probetag bleibt voll gemeldet oder gesperrt${nochVoll.length || nochGesperrt.length ? ` – offen: ${[...nochVoll, ...nochGesperrt.map(sperre => `${sperre.datum} ${sperre.von}–${sperre.bis}`)].join(', ')}` : ''}`);
  } catch (fehler) {
    melde(false, `Aufräumen fehlgeschlagen: ${fehler.message}`);
  }
  // Was die Probe nicht zuruecknimmt - damit "aufgeraeumt" nicht mehr
  // verspricht, als stimmt.
  console.log('  · Es bleiben die Zähler des Testdienstes: Monatszahlen, die Stundenbremse und die laufenden Nummern haben die Probe mitgezählt.');
  console.log('  · Lagen im Postausgang schon fast vierzig Mails, haben die der Probe die ältesten davon verdrängt.');
}

if (fehlerBeimLauf) {
  console.error(`\nGeneralprobe ABGEBROCHEN: ${fehlerBeimLauf.message}`);
  process.exit(1);
}

const offen = ergebnisse.filter(eintrag => !eintrag.ok);
console.log(`\n${ergebnisse.length - offen.length} von ${ergebnisse.length} Punkten bestanden.`);
if (offen.length) {
  console.error('Generalprobe NICHT bestanden:');
  for (const eintrag of offen) console.error(`  ✗ ${eintrag.abschnitt}: ${eintrag.text}`);
  process.exit(1);
}
console.log('Generalprobe bestanden.');
