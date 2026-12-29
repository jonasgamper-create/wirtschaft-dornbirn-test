// Goldene Testfaelle fuer die Warteliste der ausverkauften Abende.
// Genau diese Funktionen laufen im Dienst - hier ohne Netz, ohne Speicher.

import {
  HOECHSTENS_JE_WEG, alleAus, antwortVomGast, ausverkauftLautPreisen, entferneEintrag, merkeMail, nimmAufEvent,
  pruefeEventWartelisteEintrag, raeumeEventWartelisteAb, setzeStatus,
  wartelisteUebersicht, wegAusTermin, wegStand, wiederBuchbar, zuVerstaendigen
} from '../server/src/event-warteliste.mjs';
import { eventWartelisteAufnahmeMail, eventWartelisteFreiMail } from '../server/src/mail.mjs';

const errors = [];
const check = (name, bedingung, detail = '') => {
  if (bedingung) return;
  errors.push(`Event-Warteliste: ${name}${detail ? ` - ${detail}` : ''}`);
};

const bekannt = new Set(['kulis-02-2026', 'kulis-03-2026', 'dinner-comedy-04-2026', 'dinner-comedy-04-only-2026', 'luis-2026']);

// ---- 1. Eingaben -----------------------------------------------------------

const gut = pruefeEventWartelisteEintrag({ name: ' Anna  Huber ', email: 'Anna@Beispiel.AT', telefon: '+43 664 / 123-45', personen: '2', wege: ['kulis-02-2026'] }, bekannt);
check('Guter Eintrag geht durch', gut.ok, JSON.stringify(gut));
check('Name wird geglaettet', gut.eintrag?.name === 'Anna Huber');
check('Mail wird kleingeschrieben', gut.eintrag?.email === 'anna@beispiel.at');
check('Telefon bleibt lesbar', gut.eintrag?.telefon === '+43 664 / 123-45');
check('Personen als Zahl', gut.eintrag?.personen === 2);
check('Telefon ist freiwillig',
  pruefeEventWartelisteEintrag({ name: 'Anna', email: 'a@b.at', personen: 1, wege: ['kulis-02-2026'] }, bekannt).eintrag.telefon === '');
check('Zu kurzer Name faellt raus',
  pruefeEventWartelisteEintrag({ name: 'A', email: 'a@b.at', wege: ['kulis-02-2026'] }, bekannt).grund === 'name');
check('Kaputte Mail faellt raus',
  pruefeEventWartelisteEintrag({ name: 'Anna', email: 'a@', wege: ['kulis-02-2026'] }, bekannt).grund === 'mail');
check('Elf Karten fallen raus',
  pruefeEventWartelisteEintrag({ name: 'Anna', email: 'a@b.at', personen: 11, wege: ['kulis-02-2026'] }, bekannt).grund === 'personen');
check('Ohne Weg geht nichts',
  pruefeEventWartelisteEintrag({ name: 'Anna', email: 'a@b.at', wege: [] }, bekannt).grund === 'weg');
check('Unbekannte Kennung faellt raus',
  pruefeEventWartelisteEintrag({ name: 'Anna', email: 'a@b.at', wege: ['erfunden-2030'] }, bekannt).grund === 'weg');
check('Eine Kennung mit Sonderzeichen faellt raus',
  pruefeEventWartelisteEintrag({ name: 'Anna', email: 'a@b.at', wege: ['<script>'] }, bekannt).grund === 'weg');
check('Mehrere Wege auf einmal, doppelte nur einmal',
  pruefeEventWartelisteEintrag({ name: 'Anna', email: 'a@b.at', wege: ['kulis-02-2026', 'luis-2026', 'kulis-02-2026'] }, bekannt).eintrag.wege.length === 2);
check('Ein einzelner weg geht auch',
  pruefeEventWartelisteEintrag({ name: 'Anna', email: 'a@b.at', weg: 'luis-2026' }, bekannt).ok);

// ---- 2. Wege aus dem Stand des Ticketdienstes ------------------------------

const termine = {
  'kulis-02-2026': { termin: { id: 'kulis-02-2026', title: 'Gernot Kulis', date: '2026-10-07', zeit: '20:00', haus: 'wirtschaft', buchbar: false, ticketUrl: 'https://www.ticketist.io/events/kulis-02-2026' } },
  'kulis-03-2026': { termin: { id: 'kulis-03-2026', title: 'Gernot Kulis', date: '2026-10-08', zeit: '20:00', haus: 'wirtschaft', buchbar: true, ticketUrl: 'https://www.ticketist.io/events/kulis-03-2026' } },
  'dinner-comedy-04-2026': { termin: { id: 'dinner-comedy-04-2026', title: 'dinner & comedy', date: '2026-10-14', zeit: '19:00', haus: 'wirtschaft', buchbar: false, ticketUrl: 'https://www.ticketist.io/events/dinner-comedy-04-2026' } },
  'dinner-comedy-04-only-2026': { termin: { id: 'dinner-comedy-04-only-2026', title: 'dinner & comedy | comedy only', date: '2026-10-14', zeit: '21:00', haus: 'wirtschaft', buchbar: true, ticketUrl: 'https://www.ticketist.io/events/dinner-comedy-04-only-2026' } },
  'luis-2026': { termin: { id: 'luis-2026', title: 'Luis aus Südtirol', date: '2026-10-13', zeit: '20:00', haus: 'kulturhaus', buchbar: false, ticketUrl: 'https://www.ticketist.io/events/luis-2026' } }
};
const kulis = wegAusTermin(termine['kulis-02-2026'].termin, 'kulis-02-2026');
check('Titel und Datum kommen vom Dienst', kulis.titel === 'Gernot Kulis' && kulis.datum === '2026-10-07' && kulis.zeit === '20:00');
const ohne = wegAusTermin(null, 'kulis-02-2026', { titel: '<b>Gernot</b>', datum: '7.10.', haus: 'x' });
check('Ohne Stand: Angaben des Gastes nur gekuerzt, Datum leer wenn kaputt', ohne.titel === '<b>Gernot</b>' && ohne.datum === '' && ohne.haus === 'wirtschaft');

// ---- 3. Aufnehmen ----------------------------------------------------------

let n = 0;
const neu = () => ({ id: `ew-${++n}`, token: `t${n}` });
const info = Object.fromEntries(Object.keys(termine).map(k => [k, wegAusTermin(termine[k].termin, k)]));
const anna = pruefeEventWartelisteEintrag({ name: 'Anna', email: 'anna@b.at', personen: 2, wege: ['kulis-02-2026', 'dinner-comedy-04-2026'] }, bekannt).eintrag;
const bert = pruefeEventWartelisteEintrag({ name: 'Bert', email: 'bert@b.at', personen: 4, wege: ['kulis-02-2026'] }, bekannt).eintrag;
let liste = nimmAufEvent([], anna, info, '2026-09-18T10:00:00Z', neu).liste;
check('Zwei Wege ergeben zwei Eintraege', liste.length === 2);
check('Eintrag traegt Titel und Datum des Weges', liste[0].titel === 'Gernot Kulis' && liste[0].datum === '2026-10-07');
check('Eintrag startet wartend, ohne Mails', liste[0].status === 'wartet' && liste[0].mails.length === 0 && liste[0].rueckmeldung === null);
liste = nimmAufEvent(liste, bert, info, '2026-09-18T10:05:00Z', neu, 'wirt').liste;
check('Der Wirt traegt mit Quelle ein', liste[2].quelle === 'wirt');
const nochmal = nimmAufEvent(liste, anna, info, '2026-09-18T11:00:00Z', neu);
check('Dieselbe Adresse steht je Weg nur einmal', nochmal.schon.length === 2 && nochmal.angelegt.length === 0 && nochmal.ok);
check('Obergrenze haelt', (() => {
  let volle = [];
  for (let i = 0; i < HOECHSTENS_JE_WEG; i += 1) {
    volle = nimmAufEvent(volle, { name: 'X', email: `x${i}@b.at`, personen: 1, wege: ['luis-2026'] }, info, 't', neu).liste;
  }
  const r = nimmAufEvent(volle, { name: 'Y', email: 'y@b.at', personen: 1, wege: ['luis-2026'] }, info, 't', neu);
  return r.voll.length === 1 && !r.ok;
})());

// ---- 4. Uebersicht fuer den Wirt -------------------------------------------

const heute = '2026-09-18';
const uebersicht = wartelisteUebersicht(liste, termine, heute);
check('Ausverkaufte Abende ohne Wartende stehen trotzdem da',
  uebersicht.some(g => g.weg === 'luis-2026' && g.eintraege.length === 0), uebersicht.map(g => g.weg).join(','));
check('Buchbare Abende ohne Wartende stehen nicht da', !uebersicht.some(g => g.weg === 'kulis-03-2026'));
check('Vergangene Abende stehen nicht da',
  !wartelisteUebersicht([], { alt: { termin: { id: 'alt', title: 'Alt', date: '2026-09-01', buchbar: false } } }, heute).length);
check('Sortiert nach Datum', uebersicht.map(g => g.datum).join(',') === uebersicht.map(g => g.datum).sort().join(','));
const kulisGruppe = uebersicht.find(g => g.weg === 'kulis-02-2026');
check('Zwei warten auf Kulis, sechs Karten', kulisGruppe.wartend === 2 && kulisGruppe.personen === 6);
check('Der Aelteste steht oben', kulisGruppe.eintraege[0].email === 'anna@b.at');
check('Solange ausverkauft, nichts zu tun', zuVerstaendigen(uebersicht) === 0);

// Die Preisliste als zweite Quelle: 0 frei in allen Kategorien heisst
// ausverkauft, auch wenn der Schalter des Dienstes auf offen steht.
const lautPreisen = ausverkauftLautPreisen({
  'kulis-03-2026': [{ name: 'Kat 1', preis: 41, frei: 0 }, { name: 'Kat 2', preis: 37, frei: 0 }],
  'luis-2026': [{ name: 'Kat 1', preis: 40, frei: 3 }],
  'leer': []
});
check('Preisliste: nur volle Nullen zaehlen', lautPreisen.has('kulis-03-2026') && !lautPreisen.has('luis-2026') && !lautPreisen.has('leer'));
const mitPreisen = wartelisteUebersicht(liste, termine, heute, lautPreisen);
check('Laut Preisliste ausverkauft: steht in der Uebersicht, obwohl der Dienst "offen" sagt',
  mitPreisen.some(g => g.weg === 'kulis-03-2026' && g.buchbar === false));

// ---- 5. Wieder buchbar, verstaendigen, Rueckmeldung -----------------------

const frisch = { ...termine, 'kulis-02-2026': { termin: { ...termine['kulis-02-2026'].termin, buchbar: true } } };
const wieder = wiederBuchbar(termine, frisch, liste);
check('Der Wechsel auf buchbar wird erkannt', wieder.length === 1 && wieder[0].weg === 'kulis-02-2026', JSON.stringify(wieder));
check('Ohne Wartende keine Meldung', wiederBuchbar(termine, frisch, []).length === 0);
check('Ohne Wechsel keine Meldung', wiederBuchbar(frisch, frisch, liste).length === 0);
check('Jetzt gibt es etwas zu tun', zuVerstaendigen(wartelisteUebersicht(liste, frisch, heute)) === 2);

// ---- 5b. Der Stand eines Weges: drei Quellen, eine Regel ------------------

const zu = { termin: { id: 'x', date: '2026-10-07', title: 'X', buchbar: false } };
const offen = { termin: { id: 'x', date: '2026-10-07', title: 'X', buchbar: true } };
check('Unbekannter Abend: Stand unbekannt', wegStand(undefined, 'x').buchbar === null);
check('Schalter zu heisst ausverkauft', wegStand(zu, 'x').buchbar === false);
check('Schalter offen heisst buchbar', wegStand(offen, 'x').buchbar === true);
check('Kartenliste auf 0 sticht den offenen Schalter',
  wegStand(offen, 'x', new Set(['x'])).buchbar === false);
// Der Fall, der die Warteliste erst nuetzlich macht: alles verkauft, dann
// storniert jemand. Der Schalter des Dienstes merkt das nicht.
check('Zurueckgekommene Karten stechen alles',
  wegStand({ ...zu, verkauft: 770, verkauftMax: 774 }, 'x').buchbar === true);
check('Und sie werden gezaehlt',
  wegStand({ ...zu, verkauft: 770, verkauftMax: 774 }, 'x').zurueck === 4);
check('Wieder ausverkauft, wenn nachgekauft wurde',
  wegStand({ ...zu, verkauft: 774, verkauftMax: 774 }, 'x').buchbar === false);
check('Ohne Zahlen bleibt es bei Schalter und Liste',
  wegStand({ ...zu, verkauft: null, verkauftMax: null }, 'x').zurueck === 0);

// Dieselbe Regel meldet auch den Rueckkauf-Fall an den Wirt.
const voll = { 'kulis-02-2026': { ...termine['kulis-02-2026'], verkauft: 774, verkauftMax: 774 } };
const retour = { 'kulis-02-2026': { ...termine['kulis-02-2026'], verkauft: 771, verkauftMax: 774 } };
const gemeldet = wiederBuchbar(voll, retour, liste);
check('Stornierte Karten melden sich beim Wirt',
  gemeldet.length === 1 && gemeldet[0].weg === 'kulis-02-2026' && gemeldet[0].zurueck === 3, JSON.stringify(gemeldet));
check('Dieselben drei Karten melden sich nicht zweimal', wiederBuchbar(retour, retour, liste).length === 0);
check('Kommt eine vierte zurueck, ist das neu',
  wiederBuchbar(retour, { 'kulis-02-2026': { ...retour['kulis-02-2026'], verkauft: 770 } }, liste)[0].zurueck === 1);
check('Die Uebersicht zeigt die zurueckgekommenen Karten',
  wartelisteUebersicht(liste, retour, heute).find(g => g.weg === 'kulis-02-2026')?.zurueck === 3);

// ---- 5c. Live-Kategorien (seit 10.11.2026) ---------------------------------
// Der Dienst liest die Kategorien bei jedem Abruf mit. Wo er sie hat,
// entscheiden sie zusammen mit dem Schalter - dieselbe Regel wie auf der
// Eventseite. Hinterlegte Liste und Verkaufszahl sind nur noch Rueckfall.

const kat = (...frei) => frei.map((f, i) => (f === undefined
  ? { name: `Kat ${i + 1}`, preis: 40 }
  : { name: `Kat ${i + 1}`, preis: 40, frei: f }));
check('Nichts frei heisst: alle Kategorien auf 0', alleAus(kat(0, 0)) && !alleAus(kat(0, 1)) && !alleAus([]) && !alleAus(null));
check('Eine Kategorie ohne Zahl ist nicht ausverkauft', !alleAus(kat(0, undefined)));
check('Live: alle Kategorien auf 0 heisst ausverkauft, auch bei offenem Schalter',
  wegStand({ ...offen, preise: kat(0, 0) }, 'x').buchbar === false);
check('Live: eine Kategorie mit Karten heisst buchbar', wegStand({ ...offen, preise: kat(0, 2) }, 'x').buchbar === true);
check('Live sticht die hinterlegte Liste', wegStand({ ...offen, preise: kat(5) }, 'x', new Set(['x'])).buchbar === true);
check('Live: Schalter zu bleibt zu, auch wenn Kategorien frei sind', wegStand({ ...zu, preise: kat(5) }, 'x').buchbar === false);
check('Live: unbekannte Zahl ist nicht ausverkauft', wegStand({ ...offen, preise: kat(0, undefined) }, 'x').buchbar === true);
// Fehlen die Zahlen ueberall (der Ticketdienst aendert sein Format), sagt die
// Liste nichts ueber freie Karten - dann gilt der Rueckfall, und kein
// ausverkaufter Abend springt auf einmal auf buchbar.
check('Ohne jede Zahl "frei" entscheidet die Liste nicht',
  wegStand({ ...offen, preise: kat(undefined, undefined) }, 'x', new Set(['x'])).buchbar === false);
check('Leere oder nicht gelesene Kategorien: die hinterlegte Liste gilt',
  wegStand({ ...offen, preise: [] }, 'x', new Set(['x'])).buchbar === false
  && wegStand({ ...offen, preise: null }, 'x', new Set(['x'])).buchbar === false
  && wegStand({ ...offen, preise: null }, 'x').buchbar === true);
// Die Verkaufszahl des Dienstes ist nicht die Summe der Kategorien (10.11.:
// bei 39 von 67 Wegen hoeher). Faellt sie, waehrend alle Kategorien auf 0
// stehen, ist nichts zu haben - und nichts zu melden.
const zahlFaellt = { ...offen, verkauft: 770, verkauftMax: 774, preise: kat(0) };
check('Live auf 0 sticht eine gefallene Verkaufszahl', wegStand(zahlFaellt, 'x').buchbar === false);
check('Und meldet dann keine Karten zurueck', wegStand(zahlFaellt, 'x').zurueck === 0);
check('Mit freien Karten zaehlt die gefallene Zahl als zurueck', wegStand({ ...zahlFaellt, preise: kat(4) }, 'x').zurueck === 4);
{
  const basis = termine['kulis-02-2026'];
  const offenLive = termin => ({ ...basis, termin: { ...basis.termin, buchbar: true }, ...termin });
  const leer = { 'kulis-02-2026': offenLive({ preise: kat(0, 0) }) };
  const wiederDa = { 'kulis-02-2026': offenLive({ preise: kat(0, 2) }) };
  check('Live: von 0 auf frei meldet sich beim Wirt',
    wiederBuchbar(leer, wiederDa, liste).map(w => w.weg).join() === 'kulis-02-2026');
  check('Live: gleichbleibend frei meldet sich nicht zweimal', wiederBuchbar(wiederDa, wiederDa, liste).length === 0);
  const zahlRunter = { 'kulis-02-2026': offenLive({ preise: kat(0, 0), verkauft: 770, verkauftMax: 774 }) };
  check('Live: gefallene Zahl bei 0 frei meldet nichts', wiederBuchbar(leer, zahlRunter, liste).length === 0);
  // Der erste Abruf nach der Umstellung: vorher nur die hinterlegte Liste
  // (ausverkauft), jetzt live ebenfalls 0 - kein falscher Alarm.
  const ohneLive = { 'kulis-02-2026': offenLive({}) };
  check('Umstellung: hinterlegt ausverkauft, live ausverkauft - keine Meldung',
    wiederBuchbar(ohneLive, leer, liste, new Set(['kulis-02-2026'])).length === 0);
  check('Uebersicht: mit live freien Karten steht der Weg als buchbar da',
    wartelisteUebersicht(liste, { ...termine, ...wiederDa }, heute).find(g => g.weg === 'kulis-02-2026')?.buchbar === true);
  check('Uebersicht: live ausverkauft steht er als ausverkauft da, ohne Rueckgaben',
    (() => { const g = wartelisteUebersicht(liste, { ...termine, ...zahlRunter }, heute).find(x => x.weg === 'kulis-02-2026');
      return g?.buchbar === false && g?.zurueck === 0; })());
}

liste = merkeMail(liste, 'ew-1', { ok: true }, '2026-09-19T09:00:00Z');
check('Mail merkt sich Zeit und Erfolg',
  liste[0].mails.length === 1 && liste[0].mails[0].um === '2026-09-19T09:00:00Z' && liste[0].mails[0].ok === true);
check('Nach der Mail: informiert', liste[0].status === 'informiert');
liste = merkeMail(liste, 'ew-3', { ok: false, grund: 'nicht_eingerichtet' }, '2026-09-19T09:01:00Z');
check('Misslungener Versand bleibt wartend, aber sichtbar',
  liste[2].status === 'wartet' && liste[2].mails[0].ok === false && liste[2].mails[0].grund === 'nicht_eingerichtet');

const antwort = antwortVomGast(liste, 't1', 'gebucht', '2026-09-19T10:00:00Z');
check('Der Gast antwortet mit seinem Geheimnis', antwort.ok && antwort.eintrag.id === 'ew-1');
liste = antwort.liste;
check('Rueckmeldung steht mit Zeit und Herkunft',
  liste[0].status === 'gebucht' && liste[0].rueckmeldung?.art === 'gebucht' && liste[0].rueckmeldung?.von === 'gast' && liste[0].rueckmeldung?.um === '2026-09-19T10:00:00Z');
check('Falsches Geheimnis: nichts', antwortVomGast(liste, 'falsch', 'gebucht', 'x').ok === false);
check('Unsinnige Antwort: nichts', antwortVomGast(liste, 't2', 'weg', 'x').ok === false);
check('Austragen loescht den Eintrag', antwortVomGast(liste, 't2', 'austragen', 'x').liste.length === liste.length - 1);
liste = setzeStatus(liste, 'ew-3', 'kein_bedarf', { von: 'wirt', jetzt: 'j', notiz: 'hat angerufen' });
check('Der Wirt setzt den Stand samt Notiz', liste[2].status === 'kein_bedarf' && liste[2].notiz === 'hat angerufen' && liste[2].rueckmeldung?.von === 'wirt');
liste = setzeStatus(liste, 'ew-3', 'wartet', { von: 'wirt', jetzt: 'j' });
check('Zurueck auf wartend loescht die Rueckmeldung', liste[2].status === 'wartet' && liste[2].rueckmeldung === null);
check('Unbekannter Stand aendert nichts', setzeStatus(liste, 'ew-3', 'kaputt') === liste);
check('Entfernen', entferneEintrag(liste, 'ew-3').length === liste.length - 1);

// Wer verstaendigt war oder geantwortet hat und sich neu eintraegt, wartet
// wieder: hinten, mit seinen neuen Angaben. Kennung und Geheimnis bleiben, die
// Links in seinen frueheren Mails stimmen also weiter.
for (const status of ['informiert', 'gebucht', 'kein_bedarf']) {
  const vorher = setzeStatus(setzeStatus(liste, 'ew-3', 'wartet'), 'ew-1', status, { von: 'gast', jetzt: 'j', notiz: 'Stammgast' });
  const wieder = nimmAufEvent(vorher, { ...anna, name: 'Anna Huber', telefon: '0660 7777777', personen: 3, wege: ['kulis-02-2026'] }, info, '2026-09-20T08:00:00Z', () => { throw new Error('keine neue Kennung'); });
  const letzter = wieder.liste.at(-1);
  check(`Neu eingetragen nach "${status}": wartet wieder, hinten, einmal, mit den neuen Angaben`,
    wieder.ok && wieder.schon.length === 0 && wieder.angelegt.length === 1 && wieder.liste.length === vorher.length
    && letzter.status === 'wartet' && letzter.rueckmeldung === null && letzter.personen === 3 && letzter.telefon === '0660 7777777' && letzter.name === 'Anna Huber' && letzter.eingetragen === '2026-09-20T08:00:00Z', JSON.stringify(letzter));
  check(`Neu eingetragen nach "${status}": Kennung, Geheimnis, Mails und Notiz bleiben`,
    letzter.id === 'ew-1' && letzter.token === 't1' && letzter.mails.length === 1 && letzter.notiz === 'Stammgast', JSON.stringify(letzter));
}
check('Neu eingetragen auf einer vollen Liste: er stand schon drauf', (() => {
  let volle = [];
  for (let i = 0; i < HOECHSTENS_JE_WEG; i += 1) {
    volle = nimmAufEvent(volle, { name: 'X', email: `x${i}@b.at`, personen: 1, wege: ['luis-2026'] }, info, 't', neu).liste;
  }
  volle = volle.map((eintrag, i) => (i ? eintrag : { ...eintrag, status: 'informiert' }));
  const r = nimmAufEvent(volle, { name: 'X', email: 'x0@b.at', personen: 1, wege: ['luis-2026'] }, info, 't2', neu);
  return r.ok && r.voll.length === 0 && r.angelegt.length === 1 && r.liste.length === HOECHSTENS_JE_WEG;
})());
check('Gebuchte zaehlen nicht mehr als wartend',
  wartelisteUebersicht(liste, frisch, heute).find(g => g.weg === 'kulis-02-2026').wartend === 1);

// ---- 6. Aufraeumen ---------------------------------------------------------

check('Nach dem Abend verschwindet der Eintrag', raeumeEventWartelisteAb(liste, '2026-10-08').every(e => e.datum !== '2026-10-07'));
check('Am Abend selbst bleibt er', raeumeEventWartelisteAb(liste, '2026-10-07').some(e => e.datum === '2026-10-07'));
check('Ohne Datum: nach 60 Tagen weg',
  raeumeEventWartelisteAb([{ datum: '', eingetragen: '2026-01-01T00:00:00Z' }], '2026-09-18').length === 0
  && raeumeEventWartelisteAb([{ datum: '', eingetragen: '2026-09-01T00:00:00Z' }], '2026-09-18').length === 1);
// Ein Datum, das der Gast mitschickt, kann das Jahr 2999 sein. Mehr als zwei
// Jahre voraus zaehlt es wie keines: 60 Tage, dann weg.
check('Ein Abend in zwei Jahren bleibt, bis er war',
  raeumeEventWartelisteAb([{ datum: '2028-09-17', eingetragen: '2026-01-01T00:00:00Z' }], '2026-09-18').length === 1);
check('Weiter voraus: nach 60 Tagen weg',
  raeumeEventWartelisteAb([{ datum: '2028-09-18', eingetragen: '2026-01-01T00:00:00Z' }, { datum: '2999-01-01', eingetragen: '2026-01-01T00:00:00Z' }], '2026-09-18').length === 0
  && raeumeEventWartelisteAb([{ datum: '2999-01-01', eingetragen: '2026-09-01T00:00:00Z' }], '2026-09-18').length === 1);

// ---- 7. Mails --------------------------------------------------------------

const aufnahme = eventWartelisteAufnahmeMail({ name: 'Anna', wege: [{ titel: 'Gernot Kulis', datum: '2026-10-07', zeit: '20:00' }], austragLinks: ['https://d/warteliste/antwort?t=t1&a=austragen'] });
check('Aufnahmemail nennt Abend und Austragen', aufnahme.text.includes('Gernot Kulis') && aufnahme.text.includes('a=austragen') && aufnahme.html.includes('austragen'));
const frei = eventWartelisteFreiMail({ name: 'Anna', titel: 'Gernot Kulis', datum: '2026-10-07', zeit: '20:00', personen: 2, ticketUrl: 'https://www.ticketist.io/events/kulis-02-2026', gebuchtLink: 'https://d/g', keinBedarfLink: 'https://d/k', austragLink: 'https://d/warteliste/antwort?t=t1&a=austragen' });
// Die Eventseite sagt zu: "austragen geht mit einem Klick in jeder Mail".
check('Jede Mail der Warteliste traegt den Link zum Austragen - auch die mit den Karten',
  frei.text.includes('https://d/warteliste/antwort?t=t1&a=austragen') && frei.html.includes('href="https://d/warteliste/antwort?t=t1&amp;a=austragen"'));
check('Freimail traegt Ticketlink und beide Antworten',
  frei.html.includes('https://www.ticketist.io/events/kulis-02-2026') && frei.html.includes('https://d/g') && frei.html.includes('https://d/k') && frei.text.includes('https://d/k'));
check('Freimail reserviert nichts', /nicht reserviert/.test(frei.text));
check('Betreff nennt Abend und Tag', frei.betreff.includes('Gernot Kulis') && frei.betreff.includes('7. Oktober 2026'));
check('Namen werden im HTML entschaerft',
  eventWartelisteFreiMail({ name: '<b>x</b>', titel: 't', datum: '2026-10-07', zeit: '', personen: 1, ticketUrl: '', gebuchtLink: 'g', keinBedarfLink: 'k' }).html.includes('&lt;b&gt;x&lt;/b&gt;'));

// ---- Ergebnis --------------------------------------------------------------

if (errors.length) {
  console.error(`\nEvent-Warteliste-Prüfung fehlgeschlagen (${errors.length}):`);
  for (const zeile of errors) console.error(`  - ${zeile}`);
  process.exit(1);
}
console.log('Event-Warteliste-Prüfung OK: Eingaben, Wege, Aufnahme, Übersicht, Verständigung, Rückmeldung, Aufräumen und Mails geprüft.');
