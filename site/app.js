(() => {
  'use strict';

  window.__APP_ERRORS__ = [];
  window.addEventListener('error', event => {
    window.__APP_ERRORS__.push({
      type: 'error',
      message: event.message || 'Unbekannter JavaScript-Fehler',
      source: event.filename || '',
      line: event.lineno || 0
    });
  });
  window.addEventListener('unhandledrejection', event => {
    window.__APP_ERRORS__.push({
      type: 'unhandledrejection',
      message: String(event.reason?.message || event.reason || 'Unbehandeltes Promise')
    });
  });

  const root = document.documentElement;
  const body = document.body;
  const conceptRail = document.querySelector('.concept-rail');
  const railLinks = [...document.querySelectorAll('.concept-rail a')];
  // The final guest flow intentionally keeps the heritage/host chapters out
  // of the main scroll. Do not let hidden scenes participate in observers or
  // rewrite the URL to a chapter the visitor cannot see.
  const scenes = [...document.querySelectorAll('.concept-scene')]
    .filter(scene => !scene.matches('#concept-01, #concept-05'))
    .sort((a, b) => a.offsetTop - b.offsetTop);
  const reveals = [...document.querySelectorAll('.reveal')];
  const zoomSections = [...document.querySelectorAll('[data-zoom]')];
  const mobileSelect = document.getElementById('mobileConceptSelect');
  const motionToggle = document.getElementById('motionToggle');
  const themeStatusLabel = document.getElementById('themeStatusLabel');
  const themeStatusMood = document.getElementById('themeStatusMood');
  const toast = document.getElementById('toast');
  const serviceStatus = document.querySelector('[data-service-status]');
  const arrivalStatus = document.querySelector('[data-arrival-status]');
  const arrivalDetail = document.querySelector('[data-arrival-detail]');
  const arrivalEvent = document.querySelector('[data-arrival-event]');
  const nextEventLabel = document.querySelector('.hero-event-pulse strong');
  const reducedPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const coarsePointer = window.matchMedia('(hover: none), (pointer: coarse)');
  const query = new URLSearchParams(window.location.search);
  const studyMode = query.get('study') === '1';
  const qaMode = query.get('qa') === '1';
  const requestedConcept = query.get('concept');
  const requestedDialog = query.get('open');
  let animationFrame = 0;
  let targetScrollY = window.scrollY;
  let smoothedScrollY = targetScrollY;
  let lastMotionTime = 0;
  let activeSceneFrame = 0;
  let activeSceneId = '';
  let observerLockUntil = 0;
  let lastTrigger = null;
  let chapterBounds = { firstTop: 0, lastBottom: 0 };
  const visibleScenes = new Map();
  let themeTransitionTimer = 0;

  const fallbackEventData = {
    version: 2,
    updatedAt: '2026-08-27T10:00:00+02:00',
    maxAgeHours: 48,
    sourceUrl: 'https://www.ticketist.io/',
    pause: { label: 'Sommerpause', start: '2026-07-24', end: '2026-08-23', reopen: '2026-08-24' },
    events: [
      // [events:auto-start] wird von scripts/sync-events.mjs aus data/events.json erzeugt - hier nichts von Hand aendern.
      { id: "event-2026-09-22", date: "2026-09-22", title: "helden reisen, gäste speisen!", type: "4 comedians in verschiedenen haltestellen", status: "sold_out", officialUrl: undefined, tickets: [{ name: "dinner & comedy (sitzplatz)", preis: 88, beginn: "18:45", status: "ausverkauft", warteliste: true }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/comedynacht-05-2026-1", wartelisteKennung: "comedynacht-05-2026-1" },
      { id: "event-2026-09-23", date: "2026-09-23", title: "helden reisen, gäste speisen!", type: "4 comedians in verschiedenen haltestellen", status: "sold_out", officialUrl: undefined, tickets: [{ name: "dinner & comedy (sitzplatz)", preis: 88, beginn: "18:45", status: "ausverkauft", warteliste: true }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/comedynacht-06-2026-1", wartelisteKennung: "comedynacht-06-2026-1" },
      { id: "event-2026-10-07", date: "2026-10-07", title: "Gernot Kulis", type: "Programm: Ich kann nicht anders", status: "sold_out", officialUrl: undefined, tickets: [{ name: "Kategorie 1", preis: 41, beginn: "20:00", status: "ausverkauft", warteliste: true }, { name: "Kategorie 2", preis: 37, beginn: "20:00", status: "ausverkauft", warteliste: true }], haus: "kulturhaus", ticketUrl: "https://www.ticketist.io/events/kulis-02-2026", wartelisteKennung: "kulis-02-2026" },
      { id: "event-2026-10-08", date: "2026-10-08", title: "Gernot Kulis", type: "Programm: Ich kann nicht anders", status: "sold_out", officialUrl: undefined, tickets: [{ name: "Kategorie 1", preis: 41, beginn: "20:00", status: "ausverkauft", warteliste: true }, { name: "Kategorie 2", preis: 37, beginn: "20:00", status: "ausverkauft", warteliste: true }], haus: "kulturhaus", ticketUrl: "https://www.ticketist.io/events/kulis-03-2026", wartelisteKennung: "kulis-03-2026" },
      { id: "event-2026-10-13", date: "2026-10-13", title: "Luis aus Südtirol", type: "„Pfiati“-Tour - der letzte Applaus", status: "sold_out", officialUrl: undefined, tickets: [{ name: "Kategorie 1", preis: 40, beginn: "20:00", status: "ausverkauft", warteliste: true }, { name: "Kategorie 2", preis: 36, beginn: "20:00", status: "ausverkauft", warteliste: true }, { name: "Kategorie 3", preis: 33, beginn: "20:00", status: "ausverkauft", warteliste: true }], haus: "kulturhaus", ticketUrl: "https://www.ticketist.io/events/luis-2026", wartelisteKennung: "luis-2026" },
      { id: "event-2026-10-14", date: "2026-10-14", title: "dinner & comedy", type: "3 comedians | an einem abend | auf einer bühne", status: "sold_out", officialUrl: undefined, tickets: [{ name: "dinner & comedy (sitzplatz)", preis: 68, beginn: "19:00", status: "ausverkauft", warteliste: true }, { name: "comedy only (stehplatz)", preis: 28, beginn: "21:00", status: "ausverkauft", warteliste: true }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/dinner-comedy-04-2026", wartelisteKennung: "dinner-comedy-04-2026" },
      { id: "event-2026-10-14-2", date: "2026-10-14", title: "Luis aus Südtirol", type: "„Pfiati“-Tour - der letzte Applaus", status: "sold_out", officialUrl: undefined, tickets: [{ name: "Kategorie 1", preis: 40, beginn: "20:00", status: "ausverkauft", warteliste: true }, { name: "Kategorie 2", preis: 36, beginn: "20:00", status: "ausverkauft", warteliste: true }, { name: "Kategorie 3", preis: 33, beginn: "20:00", status: "ausverkauft", warteliste: true }], haus: "kulturhaus", ticketUrl: "https://www.ticketist.io/events/luis-02-2026", wartelisteKennung: "luis-02-2026" },
      { id: "event-2026-10-15", date: "2026-10-15", title: "christof spörk", type: "programm: maximo lieder", status: "sold_out", officialUrl: undefined, tickets: [{ name: "dinner & comedy (sitzplatz)", preis: 68, beginn: "19:00", status: "ausverkauft", warteliste: true }, { name: "comedy only (stehplatz)", preis: 28, beginn: "21:00", status: "ausverkauft", warteliste: true }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/spoerk-2026", wartelisteKennung: "spoerk-2026" },
      { id: "event-2026-10-21", date: "2026-10-21", title: "maria neuschmid & stefan vögel", type: "programm: schaffa, schaffa, hüsle baua 3 - mei home isch mei kaschtl", status: "sold_out", officialUrl: undefined, tickets: [{ name: "dinner & comedy (sitzplatz)", preis: 78, beginn: "19:00", status: "ausverkauft", warteliste: true }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/neuschmid-voegel-02-2026", wartelisteKennung: "neuschmid-voegel-02-2026" },
      { id: "event-2026-10-22", date: "2026-10-22", title: "rock4 - a cappella", type: "the music of queen: a night at the opera, 50th anniversary", status: "sold_out", officialUrl: undefined, tickets: [{ name: "dinner & konzert (sitzplatz)", preis: 68, beginn: "19:00", status: "ausverkauft", warteliste: true }, { name: "konzert only (stehplatz)", preis: 28, beginn: "21:00", status: "ausverkauft", warteliste: true }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/rock4-2026", wartelisteKennung: "rock4-2026" },
      { id: "event-2026-10-25", date: "2026-10-25", title: "50 Jahre Ulli Troy", type: "Konzertabend mit 3-Gänge Menü", status: "sold_out", officialUrl: undefined, tickets: [{ name: "Sitzplatz (inkl. 3-Gänge Menü)", preis: 68, beginn: "19:00", status: "ausverkauft", warteliste: true }], haus: "kulturhaus", ticketUrl: "https://www.ticketist.io/events/ullitroy-menue-2026", wartelisteKennung: "ullitroy-menue-2026" },
      { id: "event-2026-10-26", date: "2026-10-26", title: "50 Jahre Ulli Troy", type: "Feiertagsmatinee mit Brunch", status: "sold_out", officialUrl: undefined, tickets: [{ name: "Sitzplatz (inkl. Brunchbuffet)", preis: 68, beginn: "11:00", status: "ausverkauft", warteliste: true }], haus: "kulturhaus", ticketUrl: "https://www.ticketist.io/events/ullitroy-brunch-2026", wartelisteKennung: "ullitroy-brunch-2026" },
      { id: "event-2026-10-27", date: "2026-10-27", title: "mathias kellner", type: "programm: schnappschuss!", status: "sold_out", officialUrl: undefined, tickets: [{ name: "dinner & konzert (sitzplatz)", preis: 68, beginn: "19:00", status: "ausverkauft", warteliste: true }, { name: "konzert only (stehplatz)", preis: 28, beginn: "21:00", status: "ausverkauft", warteliste: true }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/kellner-2026", wartelisteKennung: "kellner-2026" },
      { id: "event-2026-10-28", date: "2026-10-28", title: "Kultur:Im:Haus", type: "Eassô, Gnüssô, Lachô", status: "sold_out", officialUrl: undefined, tickets: [{ name: "Dinner & Comedy", preis: 98, beginn: "18:30", status: "ausverkauft", warteliste: true }], haus: "kulturhaus", ticketUrl: "https://www.ticketist.io/events/kulturimhaus-h2026", wartelisteKennung: "kulturimhaus-h2026" },
      { id: "event-2026-10-29", date: "2026-10-29", title: "Josef Hader", type: "Programm: Hader On Ice", status: "sold_out", officialUrl: undefined, tickets: [{ name: "Kategorie 1", preis: 34, beginn: "20:00", status: "ausverkauft", warteliste: true }, { name: "Kategorie 2", preis: 29, beginn: "20:00", status: "ausverkauft", warteliste: true }], haus: "kulturhaus", ticketUrl: "https://www.ticketist.io/events/hader-02-2026", wartelisteKennung: "hader-02-2026" },
      { id: "event-2026-10-31", date: "2026-10-31", title: "SING MIT! - Konzert Only", type: "SING MIT! - Die große Mitsingnacht", status: "sold_out", officialUrl: undefined, tickets: [{ name: "Sitzplatz", preis: 22, beginn: "20:00", status: "ausverkauft", warteliste: true }], haus: "kulturhaus", ticketUrl: "https://www.ticketist.io/events/singmit-konzertonly", wartelisteKennung: "singmit-konzertonly" },
      { id: "event-2026-11-08", date: "2026-11-08", title: "Gregor Meyle", type: "Unplugged - “Das Wohnzimmerkonzert” 2026", status: "sold_out", officialUrl: undefined, tickets: [{ name: "Kategorie 1", preis: 65, beginn: "19:00", status: "ausverkauft", warteliste: true }, { name: "Kategorie 2", preis: 59, beginn: "19:00", status: "ausverkauft", warteliste: true }, { name: "Kategorie 3", preis: 49, beginn: "19:00", status: "ausverkauft", warteliste: true }], haus: "kulturhaus", ticketUrl: "https://www.ticketist.io/events/meyle-2026", wartelisteKennung: "meyle-2026" },
      { id: "event-2026-11-11", date: "2026-11-11", title: "dinner & comedy", type: "3 comedians | an einem abend | auf einer bühne", status: "sold_out", officialUrl: undefined, tickets: [{ name: "dinner & comedy (sitzplatz)", preis: 68, beginn: "19:00", status: "ausverkauft", warteliste: true }, { name: "comedy only (stehplatz)", preis: 28, beginn: "21:00", status: "ausverkauft", warteliste: true }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/dinner-comedy-05-2026", wartelisteKennung: "dinner-comedy-05-2026" },
      { id: "event-2026-11-17", date: "2026-11-17", title: "Fabio Landert", type: "Programm: Die verbotene Frucht", status: "sold_out", officialUrl: undefined, tickets: [{ name: "Kategorie 1", preis: 39, beginn: "20:00", status: "ausverkauft", warteliste: true }, { name: "Kategorie 2", preis: 35, beginn: "20:00", status: "ausverkauft", warteliste: true }], haus: "kulturhaus", ticketUrl: "https://www.ticketist.io/events/landert-2026", wartelisteKennung: "landert-2026" },
      { id: "event-2026-11-18", date: "2026-11-18", title: "philipp lingg's musikzimmer", type: "das musikalische blind date", status: "sold_out", officialUrl: undefined, tickets: [{ name: "dinner & konzert (sitzplatz)", preis: 68, beginn: "19:00", status: "ausverkauft", warteliste: true }, { name: "konzert only (stehplatz)", preis: 28, beginn: "21:00", status: "ausverkauft", warteliste: true }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/philippsmusikzimmer-02-2026", wartelisteKennung: "philippsmusikzimmer-02-2026" },
      { id: "event-2026-11-19", date: "2026-11-19", title: "hanskaspas enkel & george nussbaumer", type: "programm: „eine reise ins glück“ … und andere wa(h)rheiten", status: "sold_out", officialUrl: undefined, tickets: [{ name: "dinner & konzert (sitzplatz)", preis: 68, beginn: "19:00", status: "ausverkauft", warteliste: true }, { name: "konzert only (stehplatz)", preis: 28, beginn: "21:00", status: "ausverkauft", warteliste: true }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/hanskaspasenkel-2026", wartelisteKennung: "hanskaspasenkel-2026" },
      { id: "event-2026-11-24", date: "2026-11-24", title: "notenlos", type: "das wunschkonzert der extraklasse", status: "sold_out", officialUrl: undefined, tickets: [{ name: "dinner & konzert (sitzplatz)", preis: 68, beginn: "19:00", status: "ausverkauft", warteliste: true }, { name: "konzert only (stehplatz)", preis: 28, beginn: "21:00", status: "ausverkauft", warteliste: true }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/notenlos-2026", wartelisteKennung: "notenlos-2026" },
      { id: "event-2026-11-25", date: "2026-11-25", title: "Luis aus Südtirol", type: "„Pfiati“-Tour - der letzte Applaus", status: "sold_out", officialUrl: undefined, tickets: [{ name: "Kategorie 1", preis: 40, beginn: "20:00", status: "ausverkauft", warteliste: true }, { name: "Kategorie 2", preis: 36, beginn: "20:00", status: "ausverkauft", warteliste: true }, { name: "Kategorie 3", preis: 33, beginn: "20:00", status: "ausverkauft", warteliste: true }], haus: "kulturhaus", ticketUrl: "https://www.ticketist.io/events/luis-03-2026", wartelisteKennung: "luis-03-2026" },
      { id: "event-2026-11-26", date: "2026-11-26", title: "krauthobel anplakt", type: "In der „wirtschaft“", status: "sold_out", officialUrl: undefined, tickets: [{ name: "dinner & konzert (sitzplatz)", preis: 78, beginn: "19:00", status: "ausverkauft", warteliste: true }, { name: "konzert only (stehplatz)", preis: 38, beginn: "21:00", status: "ausverkauft", warteliste: true }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/krauthobel-2026", wartelisteKennung: "krauthobel-2026" },
      { id: "event-2026-12-03", date: "2026-12-03", title: "rebel tell", type: "schlagerbilly - chaos, herzblut & eskalation", status: "sold_out", officialUrl: undefined, tickets: [{ name: "dinner & konzert (sitzplatz)", preis: 68, beginn: "19:00", status: "ausverkauft", warteliste: true }, { name: "konzert only (stehplatz)", preis: 28, beginn: "21:00", status: "ausverkauft", warteliste: true }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/rebeltell-2026", wartelisteKennung: "rebeltell-2026" },
      { id: "event-2026-12-10", date: "2026-12-10", title: "the monroes", type: "live‑kings des rock’n’roll", status: "sold_out", officialUrl: undefined, tickets: [{ name: "dinner & konzert (sitzplatz)", preis: 78, beginn: "19:00", status: "ausverkauft", warteliste: true }, { name: "konzert only (stehplatz)", preis: 38, beginn: "21:00", status: "ausverkauft", warteliste: true }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/themonroes-2026", wartelisteKennung: "themonroes-2026" },
      { id: "event-2026-12-15", date: "2026-12-15", title: "dinner & comedy", type: "3 comedians | an einem abend | auf einer bühne", status: "sold_out", officialUrl: undefined, tickets: [{ name: "dinner & comedy (sitzplatz)", preis: 68, beginn: "19:00", status: "ausverkauft", warteliste: true }, { name: "comedy only (stehplatz)", preis: 28, beginn: "21:00", status: "ausverkauft", warteliste: true }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/dinner-comedy-06-2026", wartelisteKennung: "dinner-comedy-06-2026" },
      { id: "event-2026-12-16", date: "2026-12-16", title: "dinner & comedy", type: "3 comedians | an einem abend | auf einer bühne", status: "sold_out", officialUrl: undefined, tickets: [{ name: "dinner & comedy (sitzplatz)", preis: 68, beginn: "19:00", status: "ausverkauft", warteliste: true }, { name: "comedy only (stehplatz)", preis: 28, beginn: "21:00", status: "ausverkauft", warteliste: true }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/dinner-comedy-07-2026", wartelisteKennung: "dinner-comedy-07-2026" },
      { id: "event-2026-12-17", date: "2026-12-17", title: "dinner & comedy", type: "3 comedians | an einem abend | auf einer bühne", status: "sold_out", officialUrl: undefined, tickets: [{ name: "dinner & comedy (sitzplatz)", preis: 68, beginn: "19:00", status: "ausverkauft", warteliste: true }, { name: "comedy only (stehplatz)", preis: 28, beginn: "21:00", status: "ausverkauft", warteliste: true }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/dinner-comedy-08-2026", wartelisteKennung: "dinner-comedy-08-2026" },
      { id: "event-2026-12-19", date: "2026-12-19", title: "Dabado Charity • Clubbing", type: "Kulturhaus Dornbirn", status: "sold_out", officialUrl: undefined, tickets: [{ name: "Stehplatz (Parterre)", preis: 27, beginn: "19:00", status: "ausverkauft", warteliste: true }, { name: "Dinner & Konzert: Sitzplatz mit 3-Gänge-Menü (Galerie)", preis: 68, beginn: "17:30", status: "ausverkauft", warteliste: true }], haus: "kulturhaus", ticketUrl: "https://www.ticketist.io/events/dabado-charity", wartelisteKennung: "dabado-charity", verkaufsstart: "2026-09-14T10:00:00+02:00" },
      { id: "event-2027-01-09", date: "2027-01-09", title: "EMMA & EUGEN Faschingsball", type: "Motto: 20er Jahre | Bludenz Big Band Union + Philu", status: "scheduled", officialUrl: undefined, tickets: [{ name: "Sitzplatz inkl. 3-Gänge Menü", preis: 78, beginn: "19:00", status: "buchbar" }, { name: "Stehplatz", preis: 28, beginn: "21:00", status: "buchbar" }], haus: "kulturhaus", ticketUrl: "https://www.ticketist.io/events/faschingsball" },
      { id: "event-2027-01-12", date: "2027-01-12", title: "helden reisen, gäste speisen!", type: "4 comedians in verschiedenen haltestellen", status: "scheduled", officialUrl: undefined, tickets: [{ name: "dinner & comedy (sitzplatz)", preis: 88, beginn: "18:45", status: "buchbar" }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/comedynacht-01-2027" },
      { id: "event-2027-01-13", date: "2027-01-13", title: "helden reisen, gäste speisen!", type: "4 comedians in verschiedenen haltestellen", status: "scheduled", officialUrl: undefined, tickets: [{ name: "dinner & comedy (sitzplatz)", preis: 88, beginn: "18:45", status: "buchbar" }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/comedynacht-02-2027" },
      { id: "event-2027-02-02", date: "2027-02-02", title: "naturally 7", type: "programm: expect the unexpected", status: "sold_out", officialUrl: undefined, tickets: [{ name: "dinner & konzert (sitzplatz)", preis: 78, beginn: "19:00", status: "ausverkauft", warteliste: true }, { name: "konzert only (stehplatz)", preis: 38, beginn: "21:00", status: "ausverkauft", warteliste: true }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/naturally7-2027", wartelisteKennung: "naturally7-2027", verkaufsstart: "2026-10-01T09:00:00+02:00" },
      { id: "event-2027-02-04", date: "2027-02-04", title: "love and theft", type: "In der „wirtschaft“", status: "scheduled", officialUrl: undefined, tickets: [{ name: "dinner & konzert (sitzplatz)", preis: 68, beginn: "19:00", status: "buchbar" }, { name: "konzert only (stehplatz)", preis: 28, beginn: "21:00", status: "buchbar" }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/loveandtheft-2027", verkaufsstart: "2026-10-01T09:00:00+02:00" },
      { id: "event-2027-02-18", date: "2027-02-18", title: "tobias gnacke", type: "programm: voll auf die ohren!!", status: "scheduled", officialUrl: undefined, tickets: [{ name: "dinner & comedy (sitzplatz)", preis: 68, beginn: "19:00", status: "buchbar" }, { name: "comedy only (stehplatz)", preis: 28, beginn: "21:00", status: "buchbar" }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/tobiasgnacke-2027", verkaufsstart: "2026-10-01T09:00:00+02:00" },
      { id: "event-2027-02-24", date: "2027-02-24", title: "dinner & comedy", type: "3 comedians | an einem abend | auf einer bühne", status: "teilweise", officialUrl: undefined, tickets: [{ name: "dinner & comedy (sitzplatz)", preis: 68, beginn: "19:00", status: "ausverkauft", warteliste: true }, { name: "comedy only (stehplatz)", preis: 28, beginn: "21:00", status: "buchbar" }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/comedy-01-2027", kaufUrl: "https://www.ticketist.io/events/comedy-01-only-2027", wartelisteKennung: "comedy-01-2027", verkaufsstart: "2026-10-01T09:00:00+02:00" },
      { id: "event-2027-03-03", date: "2027-03-03", title: "philipp lingg's musikzimmer", type: "das musikalische blind date", status: "scheduled", officialUrl: undefined, tickets: [{ name: "dinner & konzert (sitzplatz)", preis: 68, beginn: "19:00", status: "buchbar" }, { name: "konzert only (stehplatz)", preis: 28, beginn: "21:00", status: "buchbar" }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/philippsmusikzimmer-01-2027" },
      { id: "event-2027-03-10", date: "2027-03-10", title: "notenlos", type: "das wunschkonzert der extraklasse", status: "scheduled", officialUrl: undefined, tickets: [{ name: "dinner & konzert (sitzplatz)", preis: 68, beginn: "19:00", status: "buchbar" }, { name: "konzert only (stehplatz)", preis: 28, beginn: "21:00", status: "buchbar" }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/notenlos-2027", verkaufsstart: "2026-10-01T09:00:00+02:00" },
      { id: "event-2027-03-11", date: "2027-03-11", title: "SingSalong | Das Mitsing-Konzert für alle", type: "Liveband: Notenlos", status: "scheduled", officialUrl: undefined, tickets: [{ name: "Sitzplatz (freie Platzwahl)", preis: 22, beginn: "20:00", status: "buchbar" }], haus: "kulturhaus", ticketUrl: "https://www.ticketist.io/events/singsalong-2027" },
      { id: "event-2027-03-13", date: "2027-03-13", title: "Thorsteinn Einarsson", type: "SOLSTICE Tour 2027", status: "scheduled", officialUrl: undefined, tickets: [{ name: "Stehplatz (Parterre)", preis: 28, beginn: "20:00", status: "buchbar" }, { name: "Sitzplatz", preis: 38, beginn: "20:00", status: "buchbar" }], haus: "kulturhaus", ticketUrl: "https://www.ticketist.io/events/einarsson-stehplatz-2027" },
      { id: "event-2027-03-17", date: "2027-03-17", title: "dinner & comedy", type: "3 comedians | an einem abend | auf einer bühne", status: "scheduled", officialUrl: undefined, tickets: [{ name: "dinner & comedy (sitzplatz)", preis: 68, beginn: "19:00", status: "buchbar" }, { name: "comedy only (stehplatz)", preis: 28, beginn: "21:00", status: "buchbar" }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/comedy-02-2027", verkaufsstart: "2026-10-01T09:00:00+02:00" },
      { id: "event-2027-03-31", date: "2027-03-31", title: "stefan vögel", type: "programm: endstation mama", status: "scheduled", officialUrl: undefined, tickets: [{ name: "dinner & comedy (sitzplatz)", preis: 78, beginn: "19:00", status: "buchbar" }, { name: "comedy only (stehplatz)", preis: 38, beginn: "21:00", status: "buchbar" }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/stefan-voegel" },
      { id: "event-2027-04-07", date: "2027-04-07", title: "gabriel castañeda", type: "programm: extra scharf - el besto of", status: "scheduled", officialUrl: undefined, tickets: [{ name: "dinner & comedy (sitzplatz)", preis: 68, beginn: "19:00", status: "buchbar" }, { name: "comedy only (stehplatz)", preis: 28, beginn: "21:00", status: "buchbar" }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/gabrielcastaneda-2027", verkaufsstart: "2026-10-01T09:00:00+02:00" },
      { id: "event-2027-04-08", date: "2027-04-08", title: "gansch & breinschmid", type: "mit hirn, harn und melone - philosophische betrachtungen im 7/8-takt", status: "scheduled", officialUrl: undefined, tickets: [{ name: "dinner & konzert (sitzplatz)", preis: 68, beginn: "19:00", status: "buchbar" }, { name: "konzert only (stehplatz)", preis: 28, beginn: "21:00", status: "buchbar" }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/ganschbreinschmid-2027", verkaufsstart: "2026-10-01T09:00:00+02:00" },
      { id: "event-2027-04-14", date: "2027-04-14", title: "dinner & comedy", type: "3 comedians | an einem abend | auf einer bühne", status: "scheduled", officialUrl: undefined, tickets: [{ name: "dinner & comedy (sitzplatz)", preis: 68, beginn: "19:00", status: "buchbar" }, { name: "comedy only (stehplatz)", preis: 28, beginn: "21:00", status: "buchbar" }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/comedy-03-2027", verkaufsstart: "2026-10-01T09:00:00+02:00" },
      { id: "event-2027-04-15", date: "2027-04-15", title: "maxjoseph", type: "programm: lagom", status: "scheduled", officialUrl: undefined, tickets: [{ name: "dinner & konzert (sitzplatz)", preis: 68, beginn: "19:00", status: "buchbar" }, { name: "konzert only (stehplatz)", preis: 28, beginn: "21:00", status: "buchbar" }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/maxjoseph-2027", verkaufsstart: "2026-10-01T09:00:00+02:00" },
      { id: "event-2027-04-16", date: "2027-04-16", title: "Italian Tribute Night", type: "Dove c’è Musica - Eros Ramazzotti Tribute & OI&B Zucchero Tribute", status: "scheduled", officialUrl: undefined, tickets: [{ name: "Dinner & Konzert (3-Gänge Menü)", preis: 78, beginn: "19:30", status: "buchbar" }, { name: "Konzert Only (Stehplatz)", preis: 38, beginn: "21:00", status: "buchbar" }], haus: "kulturhaus", ticketUrl: "https://www.ticketist.io/events/italiantribute-2027" },
      { id: "event-2027-04-21", date: "2027-04-21", title: "schick sisters", type: "liebe • love • l‘amour: eine musikalische hommage an das stärkste aller gefühle", status: "scheduled", officialUrl: undefined, tickets: [{ name: "dinner & konzert (sitzplatz)", preis: 68, beginn: "19:00", status: "buchbar" }, { name: "konzert only (stehplatz)", preis: 28, beginn: "21:00", status: "buchbar" }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/schicksisters-2027", verkaufsstart: "2026-10-01T09:00:00+02:00" },
      { id: "event-2027-04-21-2", date: "2027-04-21", title: "Heidelbeerhugo", type: "Programm: 10-Meter-Turm", status: "scheduled", officialUrl: undefined, tickets: [{ name: "Sitzplatz", preis: 28, beginn: "20:00", status: "buchbar" }], haus: "kulturhaus", ticketUrl: "https://www.ticketist.io/events/heidelbeerhugo" },
      { id: "event-2027-04-22", date: "2027-04-22", title: "arn & arn", type: "In der „wirtschaft“", status: "scheduled", officialUrl: undefined, tickets: [{ name: "dinner & comedy (sitzplatz)", preis: 75, beginn: "19:00", status: "buchbar" }, { name: "comedy only (stehplatz)", preis: 35, beginn: "21:00", status: "buchbar" }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/arnarn-2027", verkaufsstart: "2026-10-01T09:00:00+02:00" },
      { id: "event-2027-04-23", date: "2027-04-23", title: "kernölamazonen", type: "programm: best of", status: "scheduled", officialUrl: undefined, tickets: [{ name: "dinner & comedy (sitzplatz)", preis: 78, beginn: "19:00", status: "buchbar" }, { name: "comedy only (stehplatz)", preis: 38, beginn: "21:00", status: "buchbar" }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/kernoelamazonen-2027", verkaufsstart: "2026-10-01T09:00:00+02:00" },
      { id: "event-2027-04-23-2", date: "2027-04-23", title: "Geschwister Pfister", type: "Ursli Pfister: Peggy March, Frau Huggenberger und ich", status: "scheduled", officialUrl: undefined, tickets: [{ name: "Kategorie 1", preis: 42, beginn: "20:00", status: "buchbar" }, { name: "Kategorie 2", preis: 39, beginn: "20:00", status: "buchbar" }], haus: "kulturhaus", ticketUrl: "https://www.ticketist.io/events/geschwister-pfister-1" },
      { id: "event-2027-05-18", date: "2027-05-18", title: "helden reisen, gäste speisen!", type: "4 comedians in verschiedenen haltestellen", status: "scheduled", officialUrl: undefined, tickets: [{ name: "dinner & comedy (sitzplatz)", preis: 88, beginn: "18:45", status: "buchbar" }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/comedynacht-03-2027", verkaufsstart: "2026-10-01T09:00:00+02:00" },
      { id: "event-2027-05-19", date: "2027-05-19", title: "helden reisen, gäste speisen!", type: "4 comedians in verschiedenen haltestellen", status: "scheduled", officialUrl: undefined, tickets: [{ name: "dinner & comedy (sitzplatz)", preis: 88, beginn: "18:45", status: "buchbar" }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/comedynacht-04-2027", verkaufsstart: "2026-10-01T09:00:00+02:00" },
      { id: "event-2027-05-20", date: "2027-05-20", title: "Genussroute 6850", type: "5 heimische Gastronomen | 6 Live-Bands | 6 Speisegänge im Kleinformat", status: "scheduled", officialUrl: undefined, tickets: [{ name: "Start-Location: \"wirtschaft\"", preis: 88, beginn: "18:00", status: "buchbar" }, { name: "Start-Location: Gasthaus Schiffle", preis: 88, beginn: "18:00", status: "buchbar" }, { name: "Start-Location: Gasthaus Gemsle", preis: 88, beginn: "18:00", status: "buchbar" }, { name: "Start-Location: Panoramarestaurant Karren", preis: 88, beginn: "18:00", status: "buchbar" }, { name: "Start-Location: Emma&Eugen im Kulturhaus", preis: 88, beginn: "18:00", status: "buchbar" }], haus: "wirtschaft", ticketUrl: "https://www.ticketist.io/events/genussroute" },
      { id: "event-2027-10-29", date: "2027-10-29", title: "Fabio Landert", type: "Programm: Softe Zerstörung", status: "scheduled", officialUrl: undefined, tickets: [{ name: "Kategorie 1", preis: 44, beginn: "20:00", status: "buchbar" }, { name: "Kategorie 2", preis: 40, beginn: "20:00", status: "buchbar" }], haus: "kulturhaus", ticketUrl: "https://www.ticketist.io/events/fabio-landert-2027" },
  // [events:auto-ende]
    ]
  };
  let eventData = fallbackEventData;
  let calendarEvents = eventData.events.map(item => ({ ...item }));
  const statusLabel = document.querySelector('[data-status-label]');
  const statusDetail = document.querySelector('[data-status-detail]');
  const statusNext = document.querySelector('[data-status-next]');
  const statusUpdated = document.querySelector('[data-status-updated]');
  const reserveCta = document.querySelector('[data-reserve-cta]');

  const formatEventDate = date => new Intl.DateTimeFormat('de-AT', { day: '2-digit', month: 'short' }).format(new Date(`${date}T12:00:00`)).replace('.', '');
  const isFreshEventData = data => {
    const stamp = Date.parse(data?.updatedAt || '');
    const maxAge = Number(data?.maxAgeHours || 48);
    return Number.isFinite(stamp) && Date.now() - stamp <= maxAge * 60 * 60 * 1000;
  };
  // "Restkarten" statt "Warteliste", wenn nur eine Kategorie weg ist: es gibt
  // an dem Abend noch etwas zu holen, und genau das soll der Knopf sagen.
  const eventStatusLabel = status => ({ scheduled: 'Tickets', teilweise: 'Restkarten', sold_out: 'Ausverkauft', vorverkauf: 'Vorverkauf', waitlist: 'Warteliste', cancelled: 'Abgesagt', paused: 'Pausiert' }[status] || 'Details');

  function syncServiceStatus() {
    const today = new Date();
    const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const pause = eventData.pause || fallbackEventData.pause;
    const pauseStart = pause.start || '';
    const pauseUntil = pause.end || '';
    const paused = todayIso >= pauseStart && todayIso <= pauseUntil;
    const nextLabel = paused ? pause.label || 'Sommerpause' : 'Geöffnet';
    const reopen = pause.reopen ? formatEventDate(pause.reopen) : 'bald';
    const nextDetail = paused ? `Ab ${reopen} wieder geöffnet` : 'Mittagstisch · Abendevents';
    const label = statusLabel || serviceStatus?.querySelector('strong');
    const detail = statusDetail || serviceStatus?.querySelector('em');
    if (label) label.textContent = nextLabel;
    if (detail) detail.textContent = nextDetail;
    serviceStatus?.classList.toggle('is-paused', paused);
    // Die Pause steht nicht mehr als eigener Balken, sondern als Zustand
    // an genau der Aktion, die sie betrifft.
    if (reserveCta) {
      const reopenLong = pause.reopen
        ? new Intl.DateTimeFormat('de-AT', { day: 'numeric', month: 'long' }).format(new Date(`${pause.reopen}T12:00:00`))
        : '';
      reserveCta.textContent = paused && reopenLong
        ? `ab ${reopenLong.toLowerCase()} reservieren`
        : 'Mittagstisch reservieren';
      reserveCta.dataset.paused = String(paused);
    }
    const nextEvent = calendarEvents.find(item => item.date >= todayIso && !['cancelled', 'paused'].includes(item.status));
    if (statusNext) statusNext.textContent = nextEvent ? formatEventDate(nextEvent.date) : 'bald';
    if (statusUpdated) {
      const fresh = isFreshEventData(eventData);
      statusUpdated.hidden = fresh;
      statusUpdated.textContent = `Stand: ${new Intl.DateTimeFormat('de-AT', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(eventData.updatedAt))}`;
      serviceStatus?.classList.toggle('is-stale', !fresh);
    }
    if (arrivalStatus) arrivalStatus.textContent = nextLabel;
    if (arrivalDetail) arrivalDetail.textContent = nextDetail;
    if (arrivalEvent && nextEventLabel) arrivalEvent.textContent = `Nächster Abend · ${nextEventLabel.textContent}`;
  }

  syncServiceStatus();

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  // Geometrie einmal messen statt in jedem Bild. Vorher wurden offsetTop und
  // offsetHeight gelesen, nachdem im selben Frame bereits Styles geschrieben
  // waren - der Browser musste das Layout mitten im Frame neu berechnen.
  let layout = { vh: 0, zoom: [], scenes: [] };
  function refreshLayout() {
    layout.vh = window.innerHeight;
    layout.zoom = zoomSections.map(el => ({
      el, top: el.offsetTop, height: el.offsetHeight,
      dir: el.dataset.zoom === 'out' ? -1 : 1
    }));
    layout.scenes = scenes.map(el => ({
      el, top: el.offsetTop, height: el.offsetHeight,
      stage: el.classList.contains('chapter-stage'),
      media: [...el.querySelectorAll('.parallax-media')]
    }));
  }

  function refreshChapterBounds() {
    const firstScene = scenes[0];
    const lastScene = scenes[scenes.length - 1];
    chapterBounds = {
      firstTop: firstScene?.offsetTop || 0,
      lastBottom: lastScene ? lastScene.offsetTop + lastScene.offsetHeight : 0
    };
  }
  refreshChapterBounds();
  refreshLayout();

  if (body.classList.contains('final-site')) {
    const staggerGroups = document.querySelectorAll('.prologue-copy, .scene-copy, .decision-copy');
    staggerGroups.forEach(group => {
      [...group.children].forEach((child, index) => {
        child.classList.add('luxury-reveal');
        child.style.setProperty('--reveal-order', Math.min(index, 6));
      });
    });

    requestAnimationFrame(() => requestAnimationFrame(() => body.classList.add('deluxe-ready')));
  }

  function reportStudy(event, detail = {}) {
    if (!studyMode || window.parent === window) return;
    const targetOrigin = window.location.origin === 'null' ? '*' : window.location.origin;
    window.parent.postMessage({
      source: 'wirtschaft-study',
      event,
      detail,
      timestamp: new Date().toISOString()
    }, targetOrigin);
  }

  const dialogs = {
    reservation: document.getElementById('reservationDialog'),
    tickets: document.getElementById('ticketDialog'),
    events: document.getElementById('eventsDialog'),
    menu: document.getElementById('menuDialog'),
    story: document.getElementById('storyDialog'),
    privacy: document.getElementById('privacyDialog')
  };

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add('show');
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(() => toast.classList.remove('show'), 3200);
  }

  function closeOpenDialogs() {
    Object.values(dialogs).forEach(dialog => {
      if (dialog?.open) dialog.close();
    });
  }

  function openDialog(name, trigger) {
    const dialog = dialogs[name];
    if (!dialog) return;
    const triggerInsideDialog = trigger?.closest?.('dialog');
    if (!triggerInsideDialog) lastTrigger = trigger || document.activeElement;
    closeOpenDialogs();
    dialog.showModal();
    reportStudy('dialog_open', { name, concept: body.dataset.concept || requestedConcept || '01' });
    const focusTarget = dialog.querySelector('input, [role="radio"], button:not(.dialog-close)');
    window.setTimeout(() => focusTarget?.focus(), 0);
  }

  document.addEventListener('click', event => {
    const opener = event.target.closest('[data-open]');
    if (opener) {
      event.preventDefault();
      if (opener.dataset.event) {
        const eventSelect = document.getElementById('ticketEvent');
        if (eventSelect) {
          eventSelect.value = opener.dataset.event;
          eventSelect.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }
      openDialog(opener.dataset.open, opener);
      return;
    }
    const party = event.target.closest('[data-guests]');
    if (party) {
      selectGuestCount(party.dataset.guests);
      openDialog('reservation', party);
    }
  });

  document.querySelectorAll('[data-lunch-guests]').forEach(button => button.addEventListener('click', () => {
    document.querySelectorAll('[data-lunch-guests]').forEach(other => other.setAttribute('aria-pressed', String(other === button)));
  }));

  Object.values(dialogs).forEach(dialog => {
    dialog?.addEventListener('click', event => {
      if (event.target === dialog) dialog.close();
    });
    dialog?.addEventListener('close', () => lastTrigger?.focus());
  });
  document.querySelectorAll('.dialog-close').forEach(button => {
    button.addEventListener('click', () => button.closest('dialog')?.close());
  });

  // Klassen nur schreiben, wenn sie sich aendern. classList.toggle schreibt
  // sonst in jedem Bild dasselbe Attribut, und jeder Schreibzugriff kostet
  // eine Stilneuberechnung des ganzen Dokuments.
  let warGescrollt = null;
  let warVersteckt = null;

  function updateScrollEffects(visualScrollY = smoothedScrollY) {
    const vh = layout.vh || window.innerHeight;
    const gescrollt = visualScrollY > 36;
    if (gescrollt !== warGescrollt) {
      body.classList.toggle('page-scrolled', gescrollt);
      warGescrollt = gescrollt;
    }
    const beforeChapters = scenes.length && visualScrollY < chapterBounds.firstTop - vh * .58;
    const afterChapters = scenes.length && visualScrollY > chapterBounds.lastBottom - vh * .12;
    const versteckt = Boolean(beforeChapters || afterChapters);
    if (versteckt !== warVersteckt) {
      body.classList.toggle('artifacts-hidden', versteckt);
      warVersteckt = versteckt;
    }

    if (!body.classList.contains('motion-off') && !reducedPreference.matches) {
      layout.zoom.forEach(({ el: section, top: offset, height, dir: direction }) => {
        const top = offset - visualScrollY;
        const bottom = top + height;
        if (bottom <= 0 || top >= vh) return;
        const travel = Math.max(1, height + vh);
        const progressInSection = Math.max(0, Math.min(1, (vh - top) / travel));
        section.style.setProperty('--scene-progress', progressInSection.toFixed(4));
        // Auf Beruehr-Geraeten bleibt der Zoom stehen: das staendige
        // Neuzeichnen der grossen Bildflaechen war der Grund, warum schnelles
        // Scrollen am Telefon nicht rund lief. Die Einblendungen laufen
        // weiter (sie haengen an --scene-progress), nur die Bilder atmen
        // nicht mehr pro Bildschirmzeile.
        if (!coarsePointer.matches) {
          const zoom = 1.02 + direction * (progressInSection - .5) * .018;
          section.style.setProperty('--scene-zoom', zoom.toFixed(4));
          section.style.setProperty('--zoom', zoom.toFixed(4));
        }
      });
      layout.scenes.forEach(({ el: scene, top: offset, height, stage, media: parallax }) => {
        const top = offset - visualScrollY;
        const bottom = top + height;
        if (bottom > 0 && top < vh) {
          const travel = Math.max(1, height + vh);
          const local = Math.max(0, Math.min(1, (vh - top) / travel));
          const centerDistance = Math.abs(top + height / 2 - vh / 2);
          const sceneFocus = Math.max(0, Math.min(1, 1 - centerDistance / (vh * .92)));
          scene.style.setProperty('--scene-focus', sceneFocus.toFixed(4));
          scene.style.setProperty('--number-shift', `${(local - .5) * -14}px`);
          if (stage) {
            const focusPulse = Math.max(0, 1 - Math.abs(local - .54) * 3.2);
            scene.style.setProperty('--video-progress', local.toFixed(4));
            scene.style.setProperty('--video-pan', `${((local - .5) * -14).toFixed(2)}%`);
            scene.style.setProperty('--video-rise', `${((local - .5) * -58).toFixed(1)}px`);
            scene.style.setProperty('--video-glare', `${(local * 132 - 34).toFixed(1)}%`);
            scene.style.setProperty('--video-focus', focusPulse.toFixed(4));
          }
          const normalized = (top + height / 2 - vh / 2) / vh;
          if (coarsePointer.matches) return;
          parallax.forEach(media => {
            media.style.setProperty('--parallax', `${normalized * -8}px`);
          });
        }
      });
    }
  }

  function renderMotionFrame(timestamp) {
    targetScrollY = window.scrollY;
    const motionDisabled = body.classList.contains('motion-off') || reducedPreference.matches;
    const elapsed = Math.min(64, Math.max(8, timestamp - (lastMotionTime || timestamp - 16)));
    const responseTime = coarsePointer.matches ? 46 : 64;
    const smoothing = motionDisabled ? 1 : 1 - Math.exp(-elapsed / responseTime);
    smoothedScrollY += (targetScrollY - smoothedScrollY) * smoothing;
    if (Math.abs(targetScrollY - smoothedScrollY) < .08) smoothedScrollY = targetScrollY;
    updateScrollEffects(smoothedScrollY);
    lastMotionTime = timestamp;
    if (!motionDisabled && smoothedScrollY !== targetScrollY) {
      animationFrame = requestAnimationFrame(renderMotionFrame);
    } else {
      animationFrame = 0;
      lastMotionTime = 0;
    }
  }

  function requestMotionFrame() {
    if (document.hidden) return;
    targetScrollY = window.scrollY;
    if (!animationFrame) animationFrame = requestAnimationFrame(renderMotionFrame);
  }

  function syncVisualScroll() {
    targetScrollY = window.scrollY;
    smoothedScrollY = targetScrollY;
    updateScrollEffects(smoothedScrollY);
  }

  window.addEventListener('scroll', requestMotionFrame, { passive: true });
  window.addEventListener('resize', () => {
    refreshChapterBounds();
    refreshLayout();
    requestMotionFrame();
  }, { passive: true });
  window.addEventListener('load', requestMotionFrame, { once: true });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) syncVisualScroll();
  });
  syncVisualScroll();

  const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) entry.target.classList.add('is-visible');
    });
  }, { threshold: 0.14, rootMargin: '0px 0px -7% 0px' });
  reveals.forEach(element => revealObserver.observe(element));

  function setActiveScene(scene, { syncUrl = false } = {}) {
    const id = scene.id;
    const changed = activeSceneId !== id;
    activeSceneId = id;
    let activeLink = null;
    railLinks.forEach(link => {
      const active = link.dataset.target === id;
      if (active) {
        link.setAttribute('aria-current', 'true');
        activeLink = link;
      }
      else link.removeAttribute('aria-current');
    });
    if (conceptRail && activeLink) {
      const targetTop = activeLink.offsetTop - (conceptRail.clientHeight - activeLink.offsetHeight) / 2;
      conceptRail.scrollTo({ top: Math.max(0, targetTop), behavior: body.classList.contains('motion-off') ? 'auto' : 'smooth' });
    }
    if (mobileSelect) mobileSelect.value = id;
    body.dataset.concept = scene.dataset.concept;
    applyTheme(scene);
    const concept = scene.dataset.concept;
    const finalSite = body.classList.contains('final-site');
    const ticketConcepts = finalSite ? ['04', '05'] : ['04', '07', '09', '12', '14', '15', '19', '23', '25'];
    const plateConcepts = finalSite ? ['02', '03', '05'] : ['03', '05', '06', '08', '10', '13', '18', '22', '24', '25'];
    body.classList.toggle('artifact-ticket-focus', ticketConcepts.includes(concept));
    body.classList.toggle('artifact-plate-focus', plateConcepts.includes(concept));
    body.dataset.motionFocus = ticketConcepts.includes(concept) && plateConcepts.includes(concept) ? 'both' : ticketConcepts.includes(concept) ? 'ticket' : plateConcepts.includes(concept) ? 'plate' : 'ambient';
    if (syncUrl && !qaMode && !studyMode && location.hash !== `#${id}`) {
      history.replaceState(null, '', `${location.pathname}${location.search}#${id}`);
    }
    if (changed) reportStudy('concept_visible', { concept: scene.dataset.concept });
  }

  function applyTheme(section) {
    if (!section?.dataset.theme) return;
    const nextTheme = section.dataset.theme;
    const nextLabel = section.dataset.themeLabel || 'Wirtschaft Dornbirn';
    const nextMood = section.dataset.themeMood || 'Essen · Trinken · Livekultur';
    const changed = body.dataset.theme !== nextTheme;
    body.dataset.theme = nextTheme;
    if (themeStatusLabel) themeStatusLabel.textContent = nextLabel;
    if (themeStatusMood) themeStatusMood.textContent = nextMood;
    if (!changed) return;
    body.classList.add('theme-changing');
    window.clearTimeout(themeTransitionTimer);
    themeTransitionTimer = window.setTimeout(() => body.classList.remove('theme-changing'), 520);
    window.dispatchEvent(new CustomEvent('wirtschaft:themechange', {
      detail: { theme: nextTheme, label: nextLabel, mood: nextMood }
    }));
  }

  const sceneObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) visibleScenes.set(entry.target, entry.intersectionRatio);
      else visibleScenes.delete(entry.target);
    });
    if (performance.now() < observerLockUntil || activeSceneFrame) return;
    activeSceneFrame = requestAnimationFrame(() => {
      if (performance.now() < observerLockUntil) {
        activeSceneFrame = 0;
        return;
      }
      const candidates = [...visibleScenes.keys()];
      if (candidates.length) {
        const viewportCenter = window.innerHeight / 2;
        candidates.sort((a, b) => {
          const aRect = a.getBoundingClientRect();
          const bRect = b.getBoundingClientRect();
          return Math.abs(aRect.top + aRect.height / 2 - viewportCenter) - Math.abs(bRect.top + bRect.height / 2 - viewportCenter);
        });
        setActiveScene(candidates[0], { syncUrl: true });
      }
      activeSceneFrame = 0;
    });
  }, { threshold: [0.2, 0.4, 0.6, 0.8], rootMargin: '-12% 0px -12% 0px' });
  scenes.forEach(scene => sceneObserver.observe(scene));
  railLinks[0]?.setAttribute('aria-current', 'true');

  const outerThemeSections = [...document.querySelectorAll('#start[data-theme], #feiern[data-theme], .final-decision[data-theme]')];
  const outerThemeObserver = new IntersectionObserver(entries => {
    const visible = entries
      .filter(entry => entry.isIntersecting)
      .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
    if (visible[0]) applyTheme(visible[0].target);
  }, { threshold: [0.35, 0.55, 0.75], rootMargin: '-18% 0px -18% 0px' });
  outerThemeSections.forEach(section => outerThemeObserver.observe(section));

  function jumpTo(target, { syncUrl = true } = {}) {
    if (!target) return;
    observerLockUntil = performance.now() + 650;
    root.classList.add('instant-scroll');
    const previousRootBehavior = root.style.scrollBehavior;
    const previousBodyBehavior = body.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';
    body.style.scrollBehavior = 'auto';
    window.scrollTo(0, target.offsetTop);
    void window.scrollY;
    if (target.classList.contains('concept-scene')) setActiveScene(target, { syncUrl });
    syncVisualScroll();
    requestAnimationFrame(() => {
      root.style.scrollBehavior = previousRootBehavior;
      body.style.scrollBehavior = previousBodyBehavior;
      root.classList.remove('instant-scroll');
      requestAnimationFrame(() => {
        if (target.classList.contains('concept-scene')) setActiveScene(target, { syncUrl });
      });
    });
  }

  railLinks.forEach(link => link.addEventListener('click', event => {
    const target = document.getElementById(link.dataset.target);
    if (!target) return;
    event.preventDefault();
    jumpTo(target);
  }));

  mobileSelect?.addEventListener('change', () => {
    jumpTo(document.getElementById(mobileSelect.value));
  });

  function setMotionOff(off) {
    body.classList.toggle('motion-off', off);
    if (motionToggle) {
      motionToggle.setAttribute('aria-pressed', String(off));
      motionToggle.textContent = off ? 'Motion aus' : 'Motion an';
    }
    if (off) syncVisualScroll();
    else requestMotionFrame();
    window.dispatchEvent(new CustomEvent('wirtschaft:motionchange', { detail: { off } }));
  }
  setMotionOff(reducedPreference.matches);
  motionToggle?.addEventListener('click', () => setMotionOff(!body.classList.contains('motion-off')));
  reducedPreference.addEventListener?.('change', event => setMotionOff(event.matches));

  const bookingDate = document.getElementById('bookingDate');
  const timeChoices = document.getElementById('timeChoices');
  const guestChoices = document.getElementById('guestChoices');
  const tableChoices = document.getElementById('tableChoices');
  const reservationMessage = document.getElementById('reservationMessage');
  const guestAvailabilityMessage = document.getElementById('guestAvailabilityMessage');
  let selectedTime = '';
  let selectedGuests = '';
  let selectedTable = '';

  if (bookingDate) {
    const today = new Date();
    const localDate = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().split('T')[0];
    bookingDate.min = localDate;
    bookingDate.value = localDate;
  }

  function selectChoice(container, button) {
    container.querySelectorAll('button').forEach(item => {
      item.classList.toggle('selected', item === button);
      item.setAttribute('aria-pressed', String(item === button));
    });
  }

  function updateAvailability() {
    if (!guestAvailabilityMessage) return;
    if (!bookingDate?.value || !selectedTime || !selectedGuests) {
      guestAvailabilityMessage.textContent = 'Datum, Zeit und Personenzahl auswählen.';
      return;
    }
    guestAvailabilityMessage.textContent = 'Die Verfügbarkeit wird persönlich bestätigt. Für eine sofortige Online-Reservierung bitte das Buchungssystem öffnen.';
  }

  timeChoices?.addEventListener('click', event => {
    const button = event.target.closest('button[data-value]');
    if (!button) return;
    selectedTime = button.dataset.value;
    selectChoice(timeChoices, button);
    updateAvailability();
  });

  function renderTables(guests) {
    const options = {
      '2': [['Fenster · T03', 'T03'], ['Bühne · T06', 'T06'], ['Ruhig · T08', 'T08']],
      '4': [['Fenster · T10', 'T10'], ['Mitte · T12', 'T12'], ['Bühne · T14', 'T14']],
      '6': [['Langer Tisch · T16', 'T16'], ['Mitte · T17', 'T17']],
      '10': [['Großer Tisch · T19', 'T19'], ['Kombi · T02 + T03', 'T02+T03']]
    }[guests] || [];
    selectedTable = '';
    tableChoices.innerHTML = options.map(([label, value]) => `<button type="button" data-table="${value}" aria-pressed="false">${label}</button>`).join('');
  }

  function selectGuestCount(value) {
    const button = guestChoices?.querySelector(`[data-value="${value}"]`);
    if (!button) return;
    selectedGuests = value;
    selectChoice(guestChoices, button);
    renderTables(value);
    updateAvailability();
  }

  guestChoices?.addEventListener('click', event => {
    const button = event.target.closest('button[data-value]');
    if (button) selectGuestCount(button.dataset.value);
  });

  tableChoices?.addEventListener('click', event => {
    const button = event.target.closest('button[data-table]');
    if (!button) return;
    selectedTable = button.dataset.table;
    selectChoice(tableChoices, button);
  });

  bookingDate?.addEventListener('change', updateAvailability);

  const escapeHtml = value => String(value ?? '').replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));





  // Mittag-Aufklappmenue: ein Ziel in der Leiste, zwei Wege dahinter.

  // Hoerprobe: die Kachel zeigt sich nur, wenn die Datei wirklich daliegt.
  // Wolfgang legt spaeter assets/hoerprobe.mp4 ab - mehr braucht es nicht.
  const hoerprobe = document.getElementById('hoerprobe');
  if (hoerprobe) {
    const video = hoerprobe.querySelector('video');
    video.addEventListener('loadedmetadata', () => { hoerprobe.hidden = false; });
    video.addEventListener('error', () => { hoerprobe.hidden = true; });
  }


  // Der Terminhinweis scrollt mit und nimmt dabei an Praesenz zu: oben liegt
  // er leise in der Leiste, auf dem Weg zum Terminabschnitt wird er heller.
  // Ein Wert (--glanz, 0 bis 1) traegt die Stufe; die Farben stehen im CSS.
  /**
   * Das kleine Bild links in der Programm-Kachel. Es zeigt die Titelbilder
   * der naechsten Termine und wechselt beim Scrollen - etwa alle drei
   * Zentimeter eines, weich ueberblendet (Wunsch vom 04.09.).
   *
   * Zwei Bilder liegen uebereinander: das sichtbare und das naechste. Fuer
   * einen Wechsel wird nur die Deckkraft getauscht - ein einzelnes <img>,
   * dessen src sich aendert, blitzt beim Laden weiss auf.
   *
   * Am Telefon laeuft der Wechsel mit: das Bild liegt IN der Kachel, nicht
   * ueber Text oder Knopf - die Motion-Regel meint bewegte Deko ueber
   * Tippzielen, nicht ein ueberblendendes Vorschaubild. Nur
   * prefers-reduced-motion haelt es an.
   */
  function begleiteBarNewsBilder(chip) {
    const kasten = document.getElementById('barNewsBilder');
    if (!kasten) return () => {};
    const [a, b] = kasten.querySelectorAll('img');
    const heute = new Date();
    heute.setHours(0, 0, 0, 0);

    let bilder = [];
    let zeigt = 0;
    let vorne = a;

    fetch('data/event-medien.json', { cache: 'no-store' })
      .then(antwort => antwort.json())
      .then(medien => {
        const hat = new Set(medien?.bilder || []);
        // Nur kommende Termine, in ihrer Reihenfolge - und nur solche mit
        // eigenem Bild. Ein Abendfoto als Platzhalter waere hier eine
        // Behauptung ueber einen Termin, den es so nicht gibt.
        bilder = calendarEvents
          .filter(item => item.status !== 'cancelled' && new Date(`${item.date}T12:00:00`) >= heute)
          .filter(item => hat.has(item.id))
          .map(item => `assets/events/${encodeURIComponent(item.id)}.webp`);
        if (!bilder.length) return;
        a.src = bilder[0];
        // Auch das zweite Bild bekommt sofort eine Quelle. Es ist die
        // Rueckseite der Ueberblendung und bekam seine erst beim ersten
        // Wechsel - bis dahin stand im sichtbaren Kasten ein <img> ohne
        // Quelle, und Safari malt dafuer sein Platzhalterzeichen: am
        // iPhone ein Fragezeichen, das beim Scrollen aufblitzte
        // (Jonas, 21.09.).
        b.src = bilder[1] || bilder[0];
        a.classList.add('vorne');
        kasten.hidden = false;
        chip.dataset.mitBild = '';
      })
      .catch(() => { /* ohne Bilder bleibt die Kachel, wie sie ist */ });

    // Ein Zentimeter Scrollweg je Bild (96 dpi / 2,54). Lebendig, aber die
    // Ueberblendung dauert laenger als der Wechsel - beim schnellen Scrollen
    // fliesst es ineinander, statt zu flackern.
    const STRECKE = 38;
    return y => {
      if (bilder.length < 2 || reducedPreference.matches) return;
      const soll = Math.floor(y / STRECKE) % bilder.length;
      if (soll === zeigt) return;
      zeigt = soll;
      const hinten = vorne === a ? b : a;
      hinten.src = bilder[soll];
      hinten.classList.add('vorne');
      vorne.classList.remove('vorne');
      vorne = hinten;
    };
  }

  function begleiteBarNews() {
    const chip = document.getElementById('barNews');
    const ziel = document.getElementById('concept-04');
    if (!chip) return;
    // position:fixed haengt am naechsten transformierten Vorfahren - die
    // Kopfleiste bewegt sich beim Scrollen, der Hinweis wanderte deshalb mit
    // ihr aus dem Bild. Am Koerper haengt er am Fenster und bleibt stehen.
    // Die Tastaturreihenfolge bleibt dort, wo der Hinweis optisch sitzt:
    // gleich hinter der Kopfleiste, nicht hinter dem Fuss.
    if (chip.parentElement !== document.body) {
      const leiste = document.querySelector('.experience-bar');
      if (leiste && leiste.parentElement === document.body) leiste.after(chip);
      else document.body.append(chip);
    }
    // Die gesetzte Leistenhoehe (--bar-h) beschreibt die Leiste nicht mehr,
    // sobald die Navigation umbricht - dann ist sie fast doppelt so hoch und
    // der Hinweis lag dahinter. Deshalb wird die echte Hoehe gemessen.
    const wurzel = document.documentElement;
    const leiste = document.querySelector('.experience-bar');
    const setzeHoehe = () => {
      if (!leiste) return;
      chip.style.setProperty('--leiste-h', `${Math.round(leiste.getBoundingClientRect().height)}px`);
    };
    setzeHoehe();
    if (typeof ResizeObserver === 'function' && leiste) new ResizeObserver(setzeHoehe).observe(leiste);
    const maleBilder = begleiteBarNewsBilder(chip);
    let frame = 0;
    const strecke = () => {
      if (!ziel) return Math.max(1, window.innerHeight);
      const oben = ziel.getBoundingClientRect().top + (document.scrollingElement?.scrollTop ?? window.scrollY);
      return Math.max(1, oben - window.innerHeight * 0.25);
    };
    const male = () => {
      frame = 0;
      const y = document.scrollingElement?.scrollTop ?? window.scrollY;
      const stufe = Math.max(0, Math.min(1, y / strecke()));
      chip.style.setProperty('--glanz', stufe.toFixed(3));
      maleBilder(y);
      setzeHoehe();
      // Hat der Wagen die Seite rechts verlassen, ist der Hinweis erzaehlt:
      // dann verblasst er. Scrollt man zurueck, kommt er wieder.
      // Der Hinweis verabschiedet sich in der Mitte des Kopfbilds - lange
      // bevor der naechste Abschnitt heraufkommt. Vorher hing er an der
      // Truck-Fahrt und verschwand erst bei 812 von 874 Pixeln: der Wechsel
      // zum Eventkapitel war da praktisch schon im Bild, und der Hinweis
      // ragte sichtbar hinueber. Jetzt haengt er an der Kopfhoehe selbst,
      // was auch leichter nachzurechnen ist.
      const kopf = document.querySelector('.final-prologue');
      const kopfHoehe = Math.max(1, kopf ? kopf.offsetHeight : window.innerHeight);
      chip.toggleAttribute('data-faded', y >= kopfHoehe * 0.5);
    };
    window.addEventListener('scroll', () => {
      if (!frame) frame = requestAnimationFrame(male);
    }, { passive: true });
    window.addEventListener('resize', male, { passive: true });
    male();
  }
  begleiteBarNews();

  function renderEventLists() {
    const spotlight = document.getElementById('eventSpotlight');
    const timeline = document.getElementById('eventTimeline');
    const events = calendarEvents;
    const renderTicketLink = item => {
      // Ein Termin des Hauses ohne eigenen Link bekommt keinen Ticketknopf:
      // der wuerde auf das offizielle Programm zeigen, wo er nicht steht.
      if (item.quelle === 'haus' && !item.officialUrl) return '';
      const beschriftung = item.quelle === 'haus' ? 'Details' : eventStatusLabel(item.status);
      // Ausverkauft: auf die eigene Warteliste statt zum Ticketdienst, wo
      // nichts mehr zu holen ist. Die Eventseite oeffnet sie fuer diesen Weg.
      const kennung = (String(item.ticketUrl || '').match(/\/events\/([a-z0-9-]+)/) || [])[1] || '';
      if (item.status === 'sold_out' && kennung) {
        return `<a class="event-ticket-link event-status-sold_out" href="events.html?warteliste=${escapeHtml(kennung)}">Ausverkauft · Warteliste</a>`;
      }
      // Zum Weg, der noch Karten hat (kaufUrl), sonst zum Abend.
      return `<a class="event-ticket-link event-status-${escapeHtml(item.status)}" href="${escapeHtml(item.kaufUrl || item.ticketUrl || item.officialUrl || eventData.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(beschriftung)} ↗</a>`;
    };
    const renderCalendarLink = item => item.status === 'cancelled' ? '' : `<button type="button" data-calendar-event="${escapeHtml(item.id)}">Zum Kalender <span>+</span></button>`;
    const renderSpotlight = item => `<article data-event-status="${escapeHtml(item.status)}"><time datetime="${escapeHtml(item.date)}"><b>${escapeHtml(item.date.slice(8, 10))}</b><span>${escapeHtml(new Intl.DateTimeFormat('de-AT', { month: 'short' }).format(new Date(`${item.date}T12:00:00`)).replace('.', '').toUpperCase())}</span></time><div><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.type)}</small></div>${renderTicketLink(item)}</article>`;
    const renderTimeline = item => `<article data-event-status="${escapeHtml(item.status)}"><time datetime="${escapeHtml(item.date)}"><b>${escapeHtml(item.date.slice(8, 10))}</b><span>${escapeHtml(new Intl.DateTimeFormat('de-AT', { month: 'short' }).format(new Date(`${item.date}T12:00:00`)).replace('.', '').toUpperCase())}</span></time><div><p>${escapeHtml(item.title)}</p><small>${escapeHtml(item.type)}</small></div><div class="event-actions">${renderTicketLink(item)}${renderCalendarLink(item)}</div></article>`;
    if (spotlight) spotlight.querySelectorAll('article').forEach(article => article.remove());
    if (spotlight) {
      const link = spotlight.querySelector(':scope > a');
      const heute = new Date();
      heute.setHours(0, 0, 0, 0);
      events
        .filter(item => item.status !== 'cancelled' && new Date(`${item.date}T23:59:00`) >= heute)
        .slice(0, 3)
        .forEach(item => link?.insertAdjacentHTML('beforebegin', renderSpotlight(item)));
    }
    // "Was als Naechstes auf die Buehne kommt" - ein Abend von letzter Woche
    // gehoert nicht hinein. Der Generator filtert zur Bauzeit, hier wird zur
    // Anzeigezeit nachgezogen: zwischen Bau und Besuch liegen Tage.
    const heuteNull = new Date();
    heuteNull.setHours(0, 0, 0, 0);
    const kommende = events.filter(item => new Date(`${item.date}T23:59:00`) >= heuteNull);
    if (timeline) timeline.innerHTML = kommende.map(renderTimeline).join('');
    const select = document.getElementById('ticketEvent');
    if (select) {
      select.innerHTML = kommende.map(item => `<option value="${escapeHtml(item.id)}">${escapeHtml(formatEventDate(item.date))} · ${escapeHtml(item.title)}</option>`).join('');
    }
    // ===== die kopfleiste faehrt am telefon mit =====
  // Sie ist dort 113 px hoch - 13 Prozent des Bildschirms, dauerhaft belegt.
  // Beim Runterscrollen tritt sie ab, beim kleinsten Hochwischen ist sie
  // sofort wieder da. Nichts geht verloren, aber beim Lesen gehoert der
  // Bildschirm dem Inhalt. Nur auf Beruehr-Geraeten; am Rechner bleibt die
  // Leiste stehen, dort stoert sie niemanden.
  (() => {
    const leiste = document.querySelector('.experience-bar');
    if (!leiste || !coarsePointer.matches) return;
    let letzte = window.scrollY;
    let warten = 0;
    const pruefe = () => {
      warten = 0;
      const jetzt = window.scrollY;
      const runter = jetzt > letzte;
      // Die ersten zwei Bildschirmhoehen bleibt sie da: ganz oben will man
      // sie sehen, und ein kurzer Wisch soll sie nicht gleich wegnehmen.
      const tief = jetzt > window.innerHeight * 0.9;
      const genugBewegt = Math.abs(jetzt - letzte) > 6;
      if (genugBewegt) {
        leiste.toggleAttribute('data-weg', runter && tief);
        letzte = jetzt;
      }
    };
    window.addEventListener('scroll', () => { if (!warten) warten = requestAnimationFrame(pruefe); }, { passive: true });
  })();

  document.querySelectorAll('[data-calendar-event]').forEach(button => button.addEventListener('click', () => {
      const event = calendarEvents.find(item => item.id === button.dataset.calendarEvent);
      if (event) exportCalendar([event], `${event.id}.ics`);
    }));
  }

  const officialTicketLink = document.getElementById('officialTicketLink');
  function syncOfficialTicketLink() {
    const chosenEvent = calendarEvents.find(item => item.id === ticketEvent?.value);
    if (!officialTicketLink) return;
    // Seit 13.09.: kein Weg mehr auf die alte Seite. Gibt es einen
    // Ticketweg, fuehrt der Knopf dorthin - sonst auf unsere Terminseite.
    // Die Beschriftung sagt, wohin der Knopf fuehrt (08.10.): mit Ticketweg
    // zum Kauf dieses Abends; ausverkauft auf unsere Warteliste; sonst zur
    // Terminseite. Vorher stand bei jedem Abend "Alle Termine ansehen",
    // obwohl der Knopf zum Ticketkauf ging.
    const kennung = (String(chosenEvent?.ticketUrl || '').match(/\/events\/([a-z0-9-]+)/) || [])[1] || '';
    const ausverkauft = chosenEvent?.status === 'sold_out' && kennung;
    const zuKaufen = Boolean(chosenEvent?.ticketUrl) && !['sold_out', 'cancelled'].includes(chosenEvent?.status);
    officialTicketLink.href = ausverkauft ? `events.html?warteliste=${kennung}` : zuKaufen ? (chosenEvent.kaufUrl || chosenEvent.ticketUrl) : 'events.html';
    officialTicketLink.textContent = ausverkauft ? 'Auf die Warteliste' : zuKaufen ? 'Tickets buchen ↗' : 'Alle Termine ansehen';
    if (zuKaufen) {
      officialTicketLink.target = '_blank';
      officialTicketLink.rel = 'noopener noreferrer';
    } else {
      officialTicketLink.removeAttribute('target');
    }
  }

  function escapeCalendarValue(value) {
    return String(value).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
  }

  function compactCalendarDate(date) {
    return date.replaceAll('-', '');
  }

  function followingCalendarDate(date) {
    const [year, month, day] = date.split('-').map(Number);
    const next = new Date(Date.UTC(year, month - 1, day + 1));
    return `${next.getUTCFullYear()}${String(next.getUTCMonth() + 1).padStart(2, '0')}${String(next.getUTCDate()).padStart(2, '0')}`;
  }

  function exportCalendar(events, filename) {
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'PRODID:-//Wirtschaft Dornbirn//Veranstaltungen//DE'];
    events.forEach(item => {
      lines.push(
        'BEGIN:VEVENT',
        `UID:${item.id}@wirtschaft-dornbirn.at`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${compactCalendarDate(item.date)}`,
        `DTEND;VALUE=DATE:${followingCalendarDate(item.date)}`,
        `SUMMARY:${escapeCalendarValue(item.title)}`,
        `DESCRIPTION:${escapeCalendarValue(`${item.type}. Uhrzeit und Details bitte vorab bei der Wirtschaft Dornbirn bestätigen.`)}`,
        // Der Ort je Haus - dieselbe Regel wie in scripts/sync-events.mjs.
        `LOCATION:${escapeCalendarValue(item.haus === 'kulturhaus' ? 'Kulturhaus Dornbirn, Rathausplatz 1, 6850 Dornbirn' : 'Wirtschaft Dornbirn, Bahnhofstraße 24, 6850 Dornbirn')}`,
        'STATUS:TENTATIVE',
        'END:VEVENT'
      );
    });
    lines.push('END:VCALENDAR');
    const content = `${lines.join('\r\n')}\r\n`;
    window.__LAST_CALENDAR_EXPORT__ = { filename, count: events.length, ids: events.map(item => item.id), content };
    const url = URL.createObjectURL(new Blob([content], { type: 'text/calendar;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.hidden = true;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(events.length === 1 ? 'Kalenderdatei für den Termin erstellt.' : 'Kalenderdatei mit allen Terminen erstellt.');
  }

  document.querySelectorAll('[data-calendar-event]').forEach(button => button.addEventListener('click', () => {
    const event = calendarEvents.find(item => item.id === button.dataset.calendarEvent);
    if (event) exportCalendar([event], `${event.id}.ics`);
  }));
  document.getElementById('allEventsCalendar')?.addEventListener('click', () => exportCalendar(calendarEvents, 'wirtschaft-dornbirn-events-2026.ics'));

  const ticketEvent = document.getElementById('ticketEvent');
  ticketEvent?.addEventListener('change', syncOfficialTicketLink);
  syncOfficialTicketLink();
  renderEventLists();
  syncOfficialTicketLink();
  document.getElementById('selectedEventCalendar')?.addEventListener('click', () => {
    const event = calendarEvents.find(item => item.id === ticketEvent?.value);
    if (event) exportCalendar([event], `${event.id}.ics`);
  });
  const ticketDetail = document.querySelector('[data-ticket-detail]');
  function renderTicketDetail() {
    if (!ticketDetail) return;
    const event = calendarEvents.find(item => item.id === ticketEvent?.value);
    if (!event) { ticketDetail.innerHTML = ''; return; }
    const statusNote = {
      teilweise: 'Eine Kategorie ist ausverkauft – dafür gibt es unsere Warteliste. Die übrigen sind buchbar.',
      vorverkauf: event.verkaufsstart ? `Der Vorverkauf startet am ${new Intl.DateTimeFormat('de-AT', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(event.verkaufsstart))} Uhr.` : 'Der Vorverkauf startet in Kürze.',
      waitlist: 'Für diesen Abend gibt es unsere Warteliste.',
      sold_out: 'Dieser Abend ist ausverkauft. Trag dich auf unsere Warteliste ein – sobald wieder Karten da sind, bekommst du eine Mail.',
      cancelled: 'Dieser Termin wurde abgesagt.'
    }[event.status] || '';
    // Der Weg auf die Warteliste: die Eventseite oeffnet sie fuer genau
    // diesen Abend. Kennung aus dem Ticketlink, wie ueberall.
    // Bei "teilweise" der Weg, der ganz ausverkauft ist (wartelisteKennung).
    const kennung = event.wartelisteKennung || (String(event.ticketUrl || '').match(/\/events\/([a-z0-9-]+)/) || [])[1] || '';
    const wartelisteLink = kennung && (event.status === 'sold_out' || event.status === 'teilweise' || event.status === 'waitlist')
      ? `<p class="ticket-detail-warteliste"><a class="event-ticket-link event-status-sold_out" href="events.html?warteliste=${escapeHtml(kennung)}">Auf die Warteliste</a></p>`
      : '';
    // Je Ticketart, so wie es der Veranstalter auch fuehrt. Ein pauschales
    // "Warteliste" ueber den ganzen Abend haelt Gaeste von Karten ab, die es
    // noch gibt - das stand hier vorher und war schlicht falsch.
    const tickets = Array.isArray(event.tickets) ? event.tickets : [];
    // "Warteliste" nur bei einem ganz ausverkauften Weg (ticket.warteliste) -
    // eine einzelne leere Kategorie hat keine. Im Vorverkauf steht der Start
    // des Verkaufs da, nicht "buchbar".
    const vorverkaufAb = event.status !== 'vorverkauf' ? ''
      : Number.isFinite(Date.parse(event.verkaufsstart || ''))
        ? `vorverkauf ab ${new Intl.DateTimeFormat('de-AT', { day: 'numeric', month: 'numeric' }).format(new Date(event.verkaufsstart))}`
        : 'vorverkauf in kürze';
    const ticketZeilen = tickets.map(ticket => {
      const weg = ticket.status === 'ausverkauft';
      const preis = `${String(ticket.preis).replace('.', ',')} €`;
      const stand = weg ? (ticket.warteliste ? 'ausverkauft · Warteliste' : 'ausverkauft')
        : vorverkaufAb || `buchbar${ticket.beginn ? ` · ab ${escapeHtml(ticket.beginn)}` : ''}`;
      return `<li class="ticket-art${weg ? ' is-weg' : ''}">
        <span>${escapeHtml(ticket.name)}</span>
        <b>${escapeHtml(preis)}</b>
        <small>${stand}</small>
      </li>`;
    }).join('');
    ticketDetail.innerHTML = `<p class="ticket-detail-date">${escapeHtml(formatEventDate(event.date))} · ${escapeHtml(event.type)}</p>
      <p class="ticket-detail-title">${escapeHtml(event.title)}</p>
      ${statusNote ? `<p class="ticket-detail-status">${escapeHtml(statusNote)}</p>` : ''}
      ${ticketZeilen ? `<ul class="ticket-arten">${ticketZeilen}</ul>` : (event.ticketUrl ? '<p class="ticket-detail-status">Kategorien und Preise siehst du direkt beim Ticketdienst.</p>' : '')}
      ${wartelisteLink}
      <p class="ticket-detail-note">Buchung und Einlasszeiten laufen über den Ticketdienst; die Warteliste führen wir selbst.</p>`;
  }
  ticketEvent?.addEventListener('change', renderTicketDetail);
  renderTicketDetail();
  document.querySelectorAll('a[href="#impressum"]').forEach(link => {
    link.addEventListener('click', () => reportStudy('imprint_click', { concept: body.dataset.concept || requestedConcept || '01' }));
  });
  const requestedId = /^\d{2}$/.test(requestedConcept || '') ? `concept-${requestedConcept}` : '';
  const hashId = /^#concept-\d{2}$/.test(location.hash) ? location.hash.slice(1) : '';
  const initialScene = document.getElementById(requestedId || hashId);
  if (initialScene) {
    setActiveScene(initialScene);
    requestAnimationFrame(() => jumpTo(initialScene, { syncUrl: false }));
  } else if (location.hash === '#feiern') {
    observerLockUntil = performance.now() + 1000;
    requestAnimationFrame(() => jumpTo(document.getElementById('feiern'), { syncUrl: false }));
  }
  window.addEventListener('hashchange', () => {
    if (/^#concept-\d{2}$/.test(location.hash) || location.hash === '#feiern') {
      jumpTo(document.getElementById(location.hash.slice(1)), { syncUrl: false });
    }
  });
  if (window.scrollY < (scenes[0]?.offsetTop || 0) * .45) applyTheme(document.getElementById('start'));
  if (requestedDialog && Object.hasOwn(dialogs, requestedDialog)) {
    window.setTimeout(() => openDialog(requestedDialog, null), 220);
  }
  // Die eigenen Termine des Hauses, vom Wirt in seiner Ansicht angesetzt.
  // Sie kommen vom Dienst und werden nach Datum zwischen die offiziellen
  // Abende einsortiert. Scheitert der Abruf, fehlt nur diese Ergaenzung -
  // die Seite selbst bleibt, wie sie ist.
  let hausEvents = [];
  // Steht die Liste vom Dienst, hat sie Vorrang vor der hinterlegten Datei.
  let programmVomDienst = false;
  const mischeHausEvents = () => {
    const eigene = hausEvents.filter(event => !calendarEvents.some(alt => alt.id === event.id));
    if (!eigene.length) return;
    calendarEvents = [...calendarEvents.filter(event => event.quelle !== 'haus'), ...hausEvents]
      .sort((a, b) => String(a.date).localeCompare(String(b.date)));
    renderEventLists();
  };
  // Das Kalender-Abo zeigt auf DIESE Herkunft - fest auf die echte Domain
  // verdrahtet war es ein totes Abo, solange die Datei dort nicht liegt.
  // webcal:// ist http(s) mit anderem Schema; die Adresse entsteht deshalb
  // zur Laufzeit aus der eigenen.
  const abo = document.getElementById('calendarSubscribe');
  if (abo) {
    abo.href = `webcal://${location.host}${location.pathname.replace(/[^/]*$/, '')}wirtschaft-events.ics`;
  }

  fetch('data/haus.json', { cache: 'no-store' })
    .then(antwort => antwort.json())
    .then(daten => {
      // Im Probemodus der Testdienst, sonst der echte (siehe probe.js).
      const basis = String((window.WIRTSCHAFT_PROBE ? daten?.probe : daten?.api) || '').trim().replace(/\/+$/, '');
      if (!/^https?:\/\//.test(basis)) return;
      // Oben rechts stehen seit 01.09. die Wirtschaftszeiten (09:30-14:00),
      // nicht mehr das Mittagsfenster. Das Fenster vom Dienst (/api/oeffnung,
      // 11:30-13:30) gilt weiter fuer die Reservierung - hier wuerde es die
      // Hauszeiten ueberschreiben, deshalb bleibt der Text aus dem HTML.
      // ---- Programm vom Dienst -------------------------------------------
      // Die Startseite soll IMMER das laufende Programm zeigen, nicht den
      // Stand des letzten Bauens (Jonas, 17.09.). Deshalb holt sie sich die
      // Abende beim Dienst, der sie live beim Ticketdienst liest - dieselbe
      // Quelle wie die Eventseite. data/events.json bleibt der Rueckfall:
      // fuer den ersten Augenblick, fuer Suchmaschinen und fuer den Fall,
      // dass der Dienst schweigt.
      //
      // Die Umrechnung steht absichtlich zweimal im Projekt - hier und in
      // scripts/sync-events-quelle.mjs. Ein gemeinsames Modul ginge nicht,
      // ohne diese Datei auf ein ES-Modul umzustellen; wer die eine Regel
      // aendert, aendert bitte die andere mit.
      const heuteIso = new Date().toISOString().slice(0, 10);
      const alsEvent = (termin, id) => {
        const vorverkauf = Boolean(termin.verkaufsstart) && Date.parse(termin.verkaufsstart) > Date.now();
        // Je Ticketweg dieselbe Regel wie auf der Eventseite: ein Weg ist
        // weg, wenn sein Schalter zu ist oder alle seine Kategorien 0 frei
        // haben - im Vorverkauf nie. Nur ein GANZ ausverkaufter Weg hat eine
        // Warteliste (Luis 25.11.: Kat. 1 und 3 weg, Kat. 2 frei - keine).
        // Ohne Kategorien entscheidet je Weg sein Schalter allein.
        const wege = [{ ...termin, label: '' }, ...(termin.varianten || [])].map(weg => {
          const preise = (weg.preise || []).filter(p => Number(p.preis) > 0);
          const zu = !vorverkauf && (weg.buchbar === false || (preise.length > 0 && preise.every(p => p.frei === 0)));
          return { weg, preise, zu };
        });
        const arten = [];
        for (const { weg, preise, zu } of wege) {
          // Beim zweiten Weg: sein Name davor, ausser die Kategorie heisst
          // schon so ("comedy only (stehplatz)" statt "comedy only: comedy
          // only ..."), und SEINE Uhrzeit - "comedy only" beginnt um 21:00.
          const praefix = weg.label || '';
          for (const p of preise) {
            const doppelt = praefix && String(p.name).toLowerCase().startsWith(String(praefix).toLowerCase());
            arten.push({
              name: praefix && !doppelt ? `${praefix}: ${p.name}` : p.name,
              preis: Number(p.preis),
              beginn: weg.zeit || termin.zeit || '19:00',
              status: weg.buchbar === false || p.frei === 0 ? 'ausverkauft' : 'buchbar',
              ...(zu ? { warteliste: true } : {})
            });
          }
        }
        const alleWeg = wege.every(w => w.zu);
        const eineWeg = wege.some(w => w.zu);
        // "Tickets" fuehrt zum ersten Weg, der noch Karten hat - nicht zum
        // ausverkauften Hauptweg (dinner & comedy: Dinner weg, comedy only frei).
        const offen = wege.find(w => !w.zu);
        const leer = wege.find(w => w.zu);
        const kennungVon = url => (String(url || '').match(/\/events\/([a-z0-9-]+)/) || [])[1] || '';
        return {
          id,
          date: termin.date,
          title: termin.title,
          type: termin.untertitel || (termin.haus === 'kulturhaus' ? 'Kulturhaus Dornbirn' : 'In der „wirtschaft“'),
          haus: termin.haus === 'kulturhaus' ? 'kulturhaus' : 'wirtschaft',
          status: vorverkauf ? 'vorverkauf' : alleWeg ? 'sold_out' : eineWeg ? 'teilweise' : 'scheduled',
          verkaufsstart: termin.verkaufsstart || undefined,
          tickets: arten,
          ticketUrl: termin.ticketUrl,
          ...(offen && offen.weg.ticketUrl && offen.weg.ticketUrl !== termin.ticketUrl ? { kaufUrl: offen.weg.ticketUrl } : {}),
          ...(leer && kennungVon(leer.weg.ticketUrl) ? { wartelisteKennung: kennungVon(leer.weg.ticketUrl) } : {})
        };
      };

      // Der Hinweis des Hauses (01.10.): ersetzt die Zeile ueber der grossen
      // Ueberschrift ("Dornbirn · Vorarlberg") - dieselbe Stelle, dieselbe
      // Hoehe, nichts verschiebt sich. Ohne Hinweis bleibt alles, wie es ist.
      fetch(`${basis}/api/hinweis`, { cache: 'no-store' })
        .then(antwort => antwort.json())
        .then(hinweis => {
          const zeile = document.querySelector('.final-prologue .prologue-copy .eyebrow');
          if (!zeile || !hinweis?.text) return;
          zeile.textContent = hinweis.text;
          zeile.classList.add('haus-hinweis');
        })
        .catch(() => {});

      const programm = fetch(`${basis}/api/termine`, { cache: 'no-store' })
        .then(antwort => antwort.json())
        .then(liste => {
          const abende = Array.isArray(liste?.termine) ? liste.termine : [];
          const vergeben = new Map();
          const neu = [];
          for (const termin of abende.slice().sort((a, b) => String(a.date).localeCompare(String(b.date)))) {
            // Vorbei ist vorbei: auf der Startseite steht, was noch kommt.
            if (!termin?.date || termin.date < heuteIso) continue;
            const zahl = (vergeben.get(termin.date) || 0) + 1;
            vergeben.set(termin.date, zahl);
            const event = alsEvent(termin, zahl === 1 ? `event-${termin.date}` : `event-${termin.date}-${zahl}`);
            if (event) neu.push(event);
          }
          if (!neu.length) return;
          programmVomDienst = true;
          eventData = { ...eventData, events: neu, updatedAt: new Date().toISOString() };
          calendarEvents = neu.map(item => ({ ...item }));
          renderEventLists();
          mischeHausEvents();
          syncOfficialTicketLink();
          // Auch die Zeilen im Ticketdialog: sonst stuende dort bis zum
          // naechsten Wechsel der Auswahl der gebaute Stand.
          renderTicketDetail();
        })
        .catch(() => { /* schweigt der Dienst, bleibt der hinterlegte Stand */ });

      const eigeneAbende = fetch(`${basis}/api/events`, { cache: 'no-store' })
        .then(antwort => antwort.json())
        .then(eigene => {
          if (!Array.isArray(eigene?.events) || !eigene.events.length) return;
          hausEvents = eigene.events;
          mischeHausEvents();
        });

      return Promise.all([programm, eigeneAbende]);
    })
    .catch(() => { /* ohne Dienst einfach ohne Haus-Termine */ });

  fetch('data/events.json', { cache: 'no-store' })
    .then(response => {
      if (!response.ok) throw new Error(`Eventdaten konnten nicht geladen werden (${response.status})`);
      return response.json();
    })
    .then(data => {
      if (!Array.isArray(data?.events) || !data?.pause || !data?.updatedAt) throw new Error('Eventdaten haben ein ungültiges Format');
      // War der Dienst schneller, gilt seine Liste. Sonst ueberschriebe die
      // hinterlegte Datei das aktuelle Programm - je nachdem, welcher Abruf
      // zuerst zurueckkommt, mal so und mal so.
      if (programmVomDienst) return;
      eventData = data;
      calendarEvents = data.events.map(item => ({ ...item }));
      renderEventLists();
      mischeHausEvents();
      syncOfficialTicketLink();
      renderTicketDetail();
      syncServiceStatus();
      window.dispatchEvent(new CustomEvent('wirtschaft:eventdata', { detail: { fresh: isFreshEventData(data), count: calendarEvents.length } }));
    })
    .catch(error => {
      // Kein Entwickler-Vermerk in der Oberflaeche: die hinterlegten Termine
      // stimmen, nur die Aktualisierung ist ausgeblieben.
      window.__APP_ERRORS__.push({ type: 'event-data', message: error.message });
    });

  const lunchCardLink = document.querySelector('[data-lunch-card]');

  /* Die Startseite zeigt die Gerichte nicht mehr. Sie fuehrt zur Karte,
     statt sie abzuschreiben - Entscheidung vom 31.08.2026, und die
     Gerichteliste, die hier frueher gerendert wurde, ist mit ihr
     gegangen. Bleibt der Renderer stehen, kommt die Uebersicht beim
     naechsten Container mit data-lunch-menu still zurueck. */
  function renderLunchMenu(data) {
    // Nur eine echte Datei macht den Weg sichtbar. Frueher stand hier
    // 'mittagskarte.html' als Rueckfall - antwortete der Dienst nicht
    // rechtzeitig, oeffnete der Gast statt der Karte eine Seite, die die
    // Karte noch einmal abtippt. Wer auf "Karte als PDF" drueckt, will die
    // Karte, keine zweite Fassung davon. Ohne Datei bleibt der Weg aus:
    // gar kein Weg ist ehrlicher als ein Weg, der woandershin fuehrt.
    if (lunchCardLink && data.card?.file) {
      lunchCardLink.href = data.card.file;
      lunchCardLink.removeAttribute('hidden');
    }
  }

  fetch('data/takeaway-karte.json', { cache: 'no-store' })
    .then(response => {
      if (!response.ok) throw new Error(`Mittagskarte konnte nicht geladen werden (${response.status})`);
      return response.json();
    })
    .then(renderLunchMenu)
    .catch(error => {
      window.__APP_ERRORS__.push({ type: 'lunch-menu', message: error.message });
    });

  reportStudy('page_ready', { concept: initialScene?.dataset.concept || requestedConcept || '01', viewport: { width: window.innerWidth, height: window.innerHeight } });
})();
