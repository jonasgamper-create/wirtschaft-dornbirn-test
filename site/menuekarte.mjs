// Gemeinsames Stueck der beiden Karten-Seiten (mittagskarte.html zum
// Ansehen und Speichern, menuekarte-falten.html fuer den Tisch): den Plan
// holen und die Gerichte setzen. Eine Quelle, zwei Blaetter - was hier
// steht, steht auf beiden gleich.
//
// Gegliedert wie die Mittagskarte des Hauses: Gruppenkopf mit Zeitfenster
// und Hinweis, je Gericht eine Zeile - fett der Name mit seinem Praefix
// (montag:, vital-gericht:), rechts der Preis, darunter die Beilagen, dann
// eine duenne Linie. Unten die Fussnote.
//
// Die Woche wird hier ein zweites Mal beschriftet (das Original steht in
// server/src/menueplan.mjs, das im Browser nicht laeuft). Beide Fassungen
// sind absichtlich gleich kurz.

import { istFeiertag, naechsterMittag, tagPlus } from './feiertage.mjs?v=894ccb37';
import { holeGeschlossen, holeKarteInfo, holeMenueplan, karteAdresse } from './haus-api.js?v=61f1dccc';

export const WOCHENTAGE = ['montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag'];
const MONATE = ['jänner', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august',
  'september', 'oktober', 'november', 'dezember'];

/** Die 14 Kennbuchstaben, wie sie in Oesterreich auf jeder Karte stehen. */
export const ALLERGEN_NAMEN = {
  A: 'glutenhaltiges getreide', B: 'krebstiere', C: 'ei', D: 'fisch', E: 'erdnuss', F: 'soja',
  G: 'milch', H: 'schalenfrüchte', L: 'sellerie', M: 'senf', N: 'sesam', O: 'sulfite',
  P: 'lupinen', R: 'weichtiere'
};

export const alsPreis = wert => `€ ${Number(wert).toFixed(2).replace('.', ',')}`;

/** "31. august – 04. september" */
export function wochenText(plan) {
  const schreib = datum => {
    const [, monat, tag] = datum.split('-');
    return `${tag}. ${MONATE[Number(monat) - 1]}`;
  };
  return `${schreib(plan.montag)} – ${schreib(tagPlus(plan.montag, 4))}`;
}

/**
 * Der Plan: vom Dienst, wenn er einen hat. Hat der Dienst keinen Plan, aber
 * ein hochgeladenes PDF, IST das PDF die Karte - dann kommt seine Adresse
 * zurueck. Ohne beides die hinterlegte Ersatzwoche aus dem Repo.
 */
export async function ladePlan(wurzel = '', { pdfErlaubt = true } = {}) {
  const [dienst, zu] = await Promise.all([holeMenueplan(), holeGeschlossen()]);
  // Die zugesperrten Tage reisen mit dem Plan: an ihnen steht auf der Karte
  // "mittags geschlossen" statt eines Gerichts, das es nicht gibt.
  if (dienst?.ok && dienst.plan) return { plan: { ...dienst.plan, geschlossen: zu?.tage || [] }, quelle: 'dienst' };
  // Die Faltkarte kann mit einem PDF nichts anfangen - sie setzt selbst.
  // Sie bekommt dann die Ersatzwoche und sagt dazu, dass noch kein Plan da ist.
  if (dienst?.ok && pdfErlaubt) {
    const info = await holeKarteInfo();
    if (info?.ok && info.da && info.art === 'pdf') return { plan: null, pdf: await karteAdresse(info) };
  }
  const datei = await fetch(`${wurzel}data/menueplan.json`, { cache: 'no-store' })
    .then(antwort => (antwort.ok ? antwort.json() : null))
    .catch(() => null);
  return { plan: datei, quelle: 'datei' };
}

const el = (tag, klasse = '', text = '') => {
  const knoten = document.createElement(tag);
  if (klasse) knoten.className = klasse;
  if (text) knoten.textContent = text;
  return knoten;
};

/** Eine Zeile: Praefix + Name fett samt Allergenen, Preis rechts, Beilagen darunter. */
function zeile(gericht, { praefix = '', preis = null } = {}) {
  const block = el('div', 'karte-zeile');
  const name = el('p', 'karte-name');
  if (praefix) name.append(el('span', 'karte-praefix', `${praefix}: `));
  name.append(gericht.name);
  block.append(name);
  if (preis !== null) block.append(el('span', 'karte-preis', alsPreis(preis)));
  if (gericht.beilage) block.append(el('p', 'karte-beilage', gericht.beilage));
  // Die Allergene stehen als letzte Zeile unter den Beilagen - genau wie auf
  // der gedruckten Karte (Kunde, 22.09.): Gericht, Beilagen, Buchstaben.
  // Vorher hingen sie in Klammern am Namen und machten die fette Zeile lang.
  if (gericht.allergene) block.append(el('p', 'karte-allergene', String(gericht.allergene).toLowerCase()));
  return block;
}

/** Der Kopf einer Gruppe: Titel gross, Zeitfenster klein, Linie, Hinweis. */
export function gruppenKopf(ziel, titel, fenster = '', hinweis = '') {
  const kopf = el('h2', 'karte-gruppe');
  kopf.append(titel);
  if (fenster) kopf.append(' ', el('span', 'karte-fenster', fenster));
  ziel.append(kopf);
  if (hinweis) ziel.append(el('p', 'karte-hinweis', hinweis));
}

/**
 * Kommt in der Woche des Plans kein Mittag mehr (Urlaub), der Tag, ab dem
 * wieder gekocht wird: "montag, 11. jänner". Sonst leer. Die hinterlegte
 * Ersatzwoche (ohne `geschlossen`) wird nicht gegen den Kalender gehalten -
 * sie liegt in der Vergangenheit.
 */
export function wiederAb(plan) {
  if (!plan.geschlossen) return '';
  const heute = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Vienna' });
  const tag = naechsterMittag(plan.montag, heute, plan.geschlossen);
  return tag > tagPlus(plan.montag, 4)
    ? new Date(`${tag}T12:00:00`).toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'long' }).toLowerCase()
    : '';
}

/**
 * Montag bis Freitag, dann Vital und Vegi - jede Zeile mit ihrem Preis.
 *
 * An Feiertagen und zugesperrten Tagen steht "mittags geschlossen": bis
 * 27.12.2026 stand dort ein Gericht samt Preis, auch fuer den Neujahrstag.
 */
export function zeichneWoche(ziel, plan) {
  ziel.textContent = '';
  gruppenKopf(ziel, 'wochengerichte', plan.fenster, plan.hinweis);
  const wieder = wiederAb(plan);
  if (wieder) {
    ziel.append(zeile({ name: 'mittags geschlossen', beilage: `ab ${wieder}, kochen wir wieder.` }));
    return;
  }
  plan.tage.forEach((tag, i) => {
    const datum = tagPlus(plan.montag, i);
    if (plan.geschlossen && (istFeiertag(datum) || plan.geschlossen.includes(datum))) {
      ziel.append(zeile({ name: 'mittags geschlossen' }, { praefix: WOCHENTAGE[i] }));
      return;
    }
    tag.gerichte.forEach((gericht, n) => {
      // Das zweite Gericht eines Tages heisst schlicht "oder:", nicht
      // "dienstag oder:" - so las es sich wie eine Frage (Kunde, 22.09.).
      const praefix = n === 0 ? WOCHENTAGE[i] : 'oder';
      ziel.append(zeile(gericht, { praefix, preis: gericht.preis ?? plan.preise.mittag }));
    });
  });
  plan.vital.forEach(gericht => {
    ziel.append(zeile(gericht, { praefix: gericht.titel, preis: gericht.preis ?? plan.preise.vital }));
  });
}

export function zeichneAlacarte(ziel, plan) {
  ziel.textContent = '';
  gruppenKopf(ziel, 'à la carte', plan.alacarteFenster);
  plan.alacarte.forEach(gericht => ziel.append(zeile(gericht, { preis: gericht.preis })));
}

/** Die Fussnote: das erste Wort bis zum Doppelpunkt fett, wie auf der Karte. */
export function zeichneFussnote(ziel, plan) {
  ziel.textContent = '';
  const fuss = String(plan.fussnote || '').trim();
  if (!fuss) { ziel.hidden = true; return; }
  const treffer = /^([^:]{2,24}:)\s*(.*)$/s.exec(fuss);
  if (treffer) ziel.append(el('b', '', treffer[1]), ' ', treffer[2]);
  else ziel.append(fuss);
  ziel.hidden = false;
}

/** Nur die Buchstaben, die auf dieser Karte vorkommen - in Reihenfolge. */
export function legende(plan) {
  const alle = [...plan.tage.flatMap(t => t.gerichte), ...plan.vital, ...plan.alacarte]
    .flatMap(g => String(g.allergene || '').toUpperCase().split(/[^A-R]+/))
    .filter(code => ALLERGEN_NAMEN[code]);
  return [...new Set(alle)].sort()
    .map(code => `${code.toLowerCase()} ${ALLERGEN_NAMEN[code]}`).join(' · ');
}
