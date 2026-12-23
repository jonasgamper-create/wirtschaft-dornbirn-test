// Die Warteliste fuer ausverkaufte Abende.
//
// Sobald ein Abend beim Ticketdienst ausverkauft ist, gibt es fuer ihn eine
// Warteliste - ohne dass jemand sie anlegen muss. Der Gast traegt sich fuer
// genau den Weg ein, den er wollte (die Kennung beim Ticketdienst: "dinner &
// comedy" am 14.10. ist ein anderer Weg als "comedy only" am selben Abend),
// gern auch fuer mehrere auf einmal. Der Wirt sieht in seiner Ansicht, wer
// wann fuer was angefragt hat, verstaendigt die Wartenden, wenn Karten da
// sind, und sieht, wann die Mail hinausging und ob eine Antwort kam.
//
// Was hier NICHT passiert: reservieren. Die Mail oeffnet die Tuer zum
// Ticketdienst, gekauft wird dort - mit denselben Grenzen wie fuer alle.
//
// Reihenfolge ist Ehrlichkeit: die Liste steht so, wie sie entstanden ist.
// Wer zuerst wartet, steht oben und wird zuerst verstaendigt.
//
// Diese Datei rechnet nur - kein Netz, kein Speicher, keine Uhr. Genau
// deshalb laesst sie sich in Node pruefen (scripts/check-event-warteliste.mjs).

import { tagVersetzt } from './haus-logik.mjs';
import { kategorienLesbar } from './ticketist.mjs';

const MAIL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const KENNUNG = /^[a-z0-9-]{3,60}$/;
const DATUM = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** Mehr waere keine Warteliste mehr, sondern ein Verteiler. */
export const HOECHSTENS_JE_WEG = 200;
/** Ein Gast, hoechstens so viele Wege auf einmal. */
export const HOECHSTENS_WEGE = 8;

export const STATUS = ['wartet', 'informiert', 'gebucht', 'kein_bedarf'];

const putzeName = wert => String(wert ?? '').trim().replace(/\s+/g, ' ').slice(0, 40);
const putzeTelefon = wert => String(wert ?? '').trim().replace(/[^\d+()\/\s-]/g, '').replace(/\s+/g, ' ').slice(0, 25);
const putzeNotiz = wert => String(wert ?? '').trim().replace(/\s+/g, ' ').slice(0, 140);

/**
 * Einen Eintrag von aussen pruefen. Zurueck kommt entweder der bereinigte
 * Eintrag oder der erste Grund, warum es keiner ist - derselbe Stil wie bei
 * Bestellung und Reservierung.
 *
 * `bekannt` sind die Kennungen, die es beim Ticketdienst gibt. Alles andere
 * wird nicht angenommen: eine Warteliste fuer einen Abend, den es nicht
 * gibt, wartet auf nichts.
 */
export function pruefeEventWartelisteEintrag(roh, bekannt) {
  const name = putzeName(roh?.name);
  if (name.length < 2) return { ok: false, grund: 'name' };
  const email = String(roh?.email ?? '').trim().toLowerCase().slice(0, 120);
  if (!MAIL.test(email)) return { ok: false, grund: 'mail' };
  const telefon = putzeTelefon(roh?.telefon);
  const personen = Math.trunc(Number(roh?.personen ?? 2));
  if (!Number.isFinite(personen) || personen < 1 || personen > 10) return { ok: false, grund: 'personen' };

  const roheWege = Array.isArray(roh?.wege) ? roh.wege : [roh?.weg];
  const wege = [...new Set(roheWege.map(w => String(w ?? '').trim().toLowerCase()).filter(Boolean))];
  if (!wege.length) return { ok: false, grund: 'weg' };
  if (wege.length > HOECHSTENS_WEGE) return { ok: false, grund: 'wege' };
  const erlaubt = bekannt instanceof Set ? bekannt : new Set(bekannt || []);
  for (const weg of wege) {
    if (!KENNUNG.test(weg) || !erlaubt.has(weg)) return { ok: false, grund: 'weg' };
  }
  return { ok: true, eintrag: { name, email, telefon, personen, wege, notiz: putzeNotiz(roh?.notiz) } };
}

/**
 * Was ueber einen Weg bekannt ist, aus dem Stand des Ticketdienstes.
 * Fehlt er dort (frisch aufgesetzter Dienst), darf der Aufrufer die Angaben
 * des Gastes nehmen - gekuerzt, nicht geglaubt: sie stehen nur beim Wirt.
 */
export function wegAusTermin(termin, kennung, ersatz = {}) {
  if (termin) {
    return {
      weg: kennung,
      titel: String(termin.title || '').slice(0, 120),
      datum: termin.date,
      zeit: termin.zeit || '',
      haus: termin.haus || 'wirtschaft',
      ticketUrl: termin.ticketUrl || ''
    };
  }
  const datum = String(ersatz.datum || '').trim();
  return {
    weg: kennung,
    titel: String(ersatz.titel || kennung).trim().replace(/\s+/g, ' ').slice(0, 120) || kennung,
    datum: DATUM.test(datum) ? datum : '',
    zeit: /^([01]\d|2[0-3]):[0-5]\d$/.test(String(ersatz.zeit || '')) ? ersatz.zeit : '',
    haus: ersatz.haus === 'kulturhaus' ? 'kulturhaus' : 'wirtschaft',
    ticketUrl: ''
  };
}

/**
 * Einen Gast aufnehmen - je Weg ein Eintrag. Dieselbe Adresse steht je Weg
 * nur einmal: zweimal eintragen heisst nicht zweimal drankommen.
 *
 * Wer schon verstaendigt war, "gebucht" oder "kein Bedarf" gemeldet hat und
 * sich neu eintraegt, wartet wieder: hinten, mit seinen neuen Angaben. Bis
 * 23.12.2026 las er "du stehst schon auf der Liste, wir melden uns" - und
 * "alle verstaendigen" liess ihn aus. Kennung und Geheimnis bleiben, damit
 * die Links in seinen frueheren Mails weiter stimmen.
 *
 * `neu(weg)` liefert Kennung und Geheimnis fuer einen frischen Eintrag;
 * das kommt von aussen, weil diese Datei keinen Zufall kennt.
 */
export function nimmAufEvent(liste, eintrag, wegeInfo, jetzt, neu, quelle = 'gast') {
  let ergebnis = [...(liste || [])];
  const angelegt = [];
  const schon = [];
  const voll = [];
  for (const weg of eintrag.wege) {
    const vorhandene = ergebnis.filter(alt => alt.weg === weg);
    const bisher = vorhandene.find(alt => alt.email === eintrag.email);
    if (bisher?.status === 'wartet') { schon.push(weg); continue; }
    if (!bisher && vorhandene.length >= HOECHSTENS_JE_WEG) { voll.push(weg); continue; }
    const info = wegeInfo[weg] || wegAusTermin(null, weg);
    const kennung = bisher || neu(weg);
    const frisch = {
      id: kennung.id,
      token: kennung.token,
      weg,
      titel: info.titel,
      datum: info.datum,
      zeit: info.zeit,
      haus: info.haus,
      name: eintrag.name,
      email: eintrag.email,
      telefon: eintrag.telefon || '',
      personen: eintrag.personen,
      notiz: eintrag.notiz || bisher?.notiz || '',
      quelle,
      status: 'wartet',
      eingetragen: jetzt,
      mails: bisher?.mails || [],
      rueckmeldung: null
    };
    ergebnis = [...ergebnis.filter(alt => alt !== bisher), frisch];
    angelegt.push(frisch);
  }
  return { ok: angelegt.length > 0 || schon.length > 0, liste: ergebnis, angelegt, schon, voll };
}

/**
 * Eine Mail ist hinausgegangen - oder es wurde versucht. Beides wird
 * festgehalten: der Wirt soll sehen, WANN er verstaendigt hat, und ob es
 * geklappt hat. Ein misslungener Versand ist keine Verstaendigung.
 */
export function merkeMail(liste, id, ergebnis, jetzt) {
  return (liste || []).map(eintrag => {
    if (eintrag.id !== id) return eintrag;
    const mails = [...(eintrag.mails || []), { um: jetzt, ok: ergebnis?.ok === true, grund: ergebnis?.ok ? '' : String(ergebnis?.grund || 'fehler') }];
    return {
      ...eintrag,
      mails,
      status: ergebnis?.ok && eintrag.status === 'wartet' ? 'informiert' : eintrag.status
    };
  });
}

/**
 * Den Stand eines Eintrags setzen - vom Wirt (Anruf, Zuruf an der Tuer)
 * oder vom Gast (Klick in der Mail). `zurueck` heisst: wieder warten.
 */
export function setzeStatus(liste, id, status, { von = 'wirt', jetzt = '', notiz } = {}) {
  if (!STATUS.includes(status)) return liste;
  return (liste || []).map(eintrag => {
    if (eintrag.id !== id) return eintrag;
    const naechster = { ...eintrag, status };
    if (notiz !== undefined) naechster.notiz = putzeNotiz(notiz);
    if (status === 'gebucht' || status === 'kein_bedarf') {
      naechster.rueckmeldung = { um: jetzt, art: status, von };
    } else if (status === 'wartet') {
      naechster.rueckmeldung = null;
    }
    return naechster;
  });
}

export function setzeNotiz(liste, id, notiz) {
  return (liste || []).map(eintrag => eintrag.id === id ? { ...eintrag, notiz: putzeNotiz(notiz) } : eintrag);
}

export function entferneEintrag(liste, id) {
  return (liste || []).filter(eintrag => eintrag.id !== id);
}

/**
 * Der Gast antwortet ueber den Link in seiner Mail. Das Geheimnis ist sein
 * Ausweis - es steht nur in seiner Mail. `austragen` loescht den Eintrag
 * ganz; 'gebucht' und 'kein_bedarf' bleiben stehen, damit der Wirt sieht,
 * was aus seiner Verstaendigung wurde.
 */
export function antwortVomGast(liste, token, art, jetzt) {
  const eintrag = (liste || []).find(alt => alt.token && alt.token === String(token || ''));
  if (!eintrag) return { ok: false, grund: 'unbekannt', liste };
  if (art === 'austragen') return { ok: true, eintrag, liste: entferneEintrag(liste, eintrag.id) };
  if (art !== 'gebucht' && art !== 'kein_bedarf') return { ok: false, grund: 'art', liste };
  return { ok: true, eintrag, liste: setzeStatus(liste, eintrag.id, art, { von: 'gast', jetzt }) };
}

/**
 * Vergangenes raeumt sich weg - mitsamt Adresse und Telefonnummer. Eine
 * Warteliste fuer gestern wartet auf nichts. Der Abend selbst bleibt bis
 * Mitternacht; ein Eintrag ohne Datum (Weg unbekannt) bleibt 60 Tage. Ebenso
 * einer, dessen Abend mehr als zwei Jahre voraus liegt: kennt der Dienst den
 * Weg nicht, kommt das Datum vom Gast, und das Jahr 2999 vergeht nie.
 */
export function raeumeEventWartelisteAb(liste, heute) {
  const alt = tagVersetzt(heute, -60);
  const fern = tagVersetzt(heute, 730);
  return (liste || []).filter(eintrag => eintrag.datum && eintrag.datum <= fern
    ? eintrag.datum >= heute
    : String(eintrag.eingetragen || '').slice(0, 10) >= alt);
}

/**
 * Welche Wege seit dem letzten Lesen wieder buchbar geworden sind - das ist
 * der Moment, in dem der Wirt etwas tun kann. Verglichen wird der alte mit
 * dem neuen Stand des Ticketdienstes; gemeldet wird nur, wofuer jemand
 * wartet. Ein Abend, auf den niemand wartet, braucht keine Meldung.
 */
export function wiederBuchbar(alterStand, neuerStand, liste, lautPreisen = new Set()) {
  const wartende = new Set((liste || []).filter(e => e.status === 'wartet').map(e => e.weg));
  const raus = [];
  for (const [kennung, neu] of Object.entries(neuerStand || {})) {
    if (!wartende.has(kennung)) continue;
    const alt = alterStand?.[kennung];
    if (!alt?.termin || !neu?.termin) continue;
    const vorher = wegStand(alt, kennung, lautPreisen);
    const jetzt = wegStand(neu, kennung, lautPreisen);
    // Gemeldet wird der WECHSEL, nicht der Zustand: sonst klingelte es bei
    // jedem Durchgang aufs Neue, solange Karten da sind.
    if (vorher.buchbar === false && jetzt.buchbar === true) {
      raus.push({ weg: kennung, zurueck: jetzt.zurueck });
    } else if (jetzt.buchbar === true && jetzt.zurueck > vorher.zurueck) {
      // Noch mehr Karten zurueck als beim letzten Mal - auch das ist neu.
      // Aber nur, wenn auch etwas zu haben ist: sagen die Kategorien "0
      // frei", ist eine gesunkene Verkaufszahl keine Meldung wert (10.11.).
      raus.push({ weg: kennung, zurueck: jetzt.zurueck - vorher.zurueck });
    }
  }
  return raus;
}

/**
 * Alle Kategorien eines Weges mit 0 frei - nichts mehr zu haben. Dieselbe
 * Regel, mit der die Eventseite ihre Kacheln grau stellt (site/events.js,
 * ausverkauft()). Eine Kategorie ohne Zahl zaehlt NICHT als leer:
 * unbekannt ist nicht ausverkauft.
 */
export function alleAus(kategorien) {
  return Array.isArray(kategorien) && kategorien.length > 0 && kategorien.every(k => k?.frei === 0);
}

/**
 * Ausverkauft laut der hinterlegten Kartenliste (site/data/ticketist-preise.json).
 * Sie ist nur noch der Rueckfall: seit 10.11.2026 liest der Dienst die
 * Kategorien live (holeKategorien), und wo er sie hat, gelten sie - siehe
 * wegStand. Der Schalter des Dienstes ("canTicketsBePurchased") sagt
 * naemlich nur, ob der Verkauf offen ist, nicht, ob noch etwas da ist:
 * Kulis am 07.10. hatte 0 frei, der Schalter stand weiter auf offen.
 */
export function ausverkauftLautPreisen(preise) {
  const raus = new Set();
  for (const [kennung, kategorien] of Object.entries(preise || {})) {
    if (alleAus(kategorien)) raus.add(kennung);
  }
  return raus;
}

/**
 * Der Stand EINES Weges - die einzige Stelle, an der entschieden wird, ob
 * etwas zu haben ist.
 *
 * Seit 10.11.2026 liest der Dienst die Kategorien live (eintrag.preise,
 * mit jedem Abruf frisch). Wo er sie hat, entscheiden sie zusammen mit dem
 * Schalter: buchbar, solange der Verkauf offen ist und eine Kategorie
 * noch etwas frei hat. Das ist dieselbe Auskunft, die der Gast an der
 * Kasse bekommt - und dieselbe Regel wie auf der Eventseite.
 *
 * Nur solange fuer einen Weg noch keine Kategorien gelesen sind, gelten
 * die drei alten Quellen, in dieser Reihenfolge:
 *
 *  1. Karten sind zurueckgekommen: die Zahl der verkauften Karten faellt
 *     unter ihren Hoechststand.
 *  2. Der Schalter des Dienstes (Verkauf geschlossen, oder der Satz
 *     "Diese Veranstaltung ist ausverkauft" im Text).
 *  3. Die hinterlegte Kartenliste: alle Kategorien des Weges auf 0.
 *
 * `zurueck` (so viele Karten weniger verkauft als zum Hoechststand) ist der
 * Hinweis fuer den Wirt, dass storniert wurde. Mit Kategorien zaehlt er nur,
 * solange auch etwas frei ist: die Verkaufszahl des Dienstes ist nicht die
 * Summe der Kategorien (10.11.2026: bei 39 von 67 Wegen hoeher) und kann
 * fallen, ohne dass eine Karte zu haben ist. "2 karten zurueck" bei "0
 * frei" waere eine falsche Auskunft.
 *
 * buchbar === null heisst: der Abend ist dem Dienst (noch) nicht bekannt.
 */
export function wegStand(eintrag, kennung, lautPreisen = new Set()) {
  const termin = eintrag?.termin || null;
  const verkauft = Number.isFinite(eintrag?.verkauft) ? eintrag.verkauft : null;
  const hoechstens = Number.isFinite(eintrag?.verkauftMax) ? eintrag.verkauftMax : null;
  const zurueck = verkauft !== null && hoechstens !== null ? Math.max(0, hoechstens - verkauft) : 0;
  if (!termin) return { buchbar: null, zurueck, verkauft };
  const live = kategorienLesbar(eintrag?.preise) ? eintrag.preise : null;
  if (live) {
    const buchbar = termin.buchbar !== false && !alleAus(live);
    return { buchbar, zurueck: buchbar ? zurueck : 0, verkauft };
  }
  if (zurueck > 0) return { buchbar: true, zurueck, verkauft };
  const zu = termin.buchbar === false || (lautPreisen instanceof Set ? lautPreisen.has(kennung) : false);
  return { buchbar: !zu, zurueck, verkauft };
}

/**
 * Die Uebersicht fuer den Wirt: je Weg eine Gruppe - was, wann, ob gerade
 * ausverkauft, und wer wartet. Dabei sind auch die ausverkauften Abende,
 * fuer die noch niemand wartet: die Warteliste gibt es, sobald der Abend
 * ausverkauft ist, nicht erst mit dem ersten Eintrag.
 *
 * `termine` ist der Stand des Ticketdienstes (Kennung -> { termin }).
 */
export function wartelisteUebersicht(liste, termine, heute, lautPreisen = new Set()) {
  const gruppen = new Map();
  const lege = (weg, info) => {
    if (!gruppen.has(weg)) gruppen.set(weg, { ...info, eintraege: [] });
    return gruppen.get(weg);
  };
  for (const [kennung, stand] of Object.entries(termine || {})) {
    const termin = stand?.termin;
    if (!termin || termin.date < String(heute || '')) continue;
    const wie = wegStand(stand, kennung, lautPreisen);
    // Ohne Wartende steht hier nur, was ausverkauft ist: die Warteliste
    // gibt es, sobald nichts mehr zu haben ist - nicht erst mit dem
    // ersten Eintrag. Ein buchbarer Abend braucht keine.
    if (wie.buchbar !== false) continue;
    lege(kennung, { ...wegAusTermin(termin, kennung), buchbar: false, verkauft: wie.verkauft, zurueck: 0 });
  }
  for (const eintrag of (liste || [])) {
    const stand = termine?.[eintrag.weg];
    const wie = wegStand(stand, eintrag.weg, lautPreisen);
    const gruppe = lege(eintrag.weg, {
      ...wegAusTermin(stand?.termin, eintrag.weg, eintrag),
      buchbar: wie.buchbar,
      verkauft: wie.verkauft,
      zurueck: wie.zurueck
    });
    gruppe.eintraege.push(eintrag);
  }
  const raus = [...gruppen.values()].map(gruppe => ({
    ...gruppe,
    eintraege: gruppe.eintraege.slice().sort((a, b) => String(a.eingetragen).localeCompare(String(b.eingetragen))),
    wartend: gruppe.eintraege.filter(e => e.status === 'wartet').length,
    informiert: gruppe.eintraege.filter(e => e.status === 'informiert').length,
    personen: gruppe.eintraege.filter(e => e.status === 'wartet' || e.status === 'informiert')
      .reduce((summe, e) => summe + (Number(e.personen) || 0), 0)
  }));
  raus.sort((a, b) => String(a.datum).localeCompare(String(b.datum)) || String(a.zeit).localeCompare(String(b.zeit)) || a.titel.localeCompare(b.titel));
  return raus;
}

/**
 * Die Zahl am Reiter: Wartende, fuer deren Abend es wieder Karten gibt.
 * Das ist die einzige Zahl, die zum Handeln auffordert - solange ein Abend
 * ausverkauft ist, gibt es nichts zu tun.
 */
export function zuVerstaendigen(uebersicht) {
  return (uebersicht || [])
    .filter(gruppe => gruppe.buchbar === true)
    .reduce((summe, gruppe) => summe + gruppe.wartend, 0);
}
