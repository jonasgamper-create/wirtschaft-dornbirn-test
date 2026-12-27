// Direkte Tischreservierung ueber den eigenen Dienst.
//
// Ist kein Dienst eingetragen, passiert hier nichts: die Seite bleibt genau
// wie bisher und leitet auf den offiziellen Anbieter weiter. Erst wenn der
// Dienst laeuft, wird aus dem Formular eine echte Buchung.

import { apiAdresse, buche, holeAmpel, holeFrei, holeGeschlossen, holeKarteInfo, holeTakeawayKarte, karteAdresse, meldeMittagskarte, neuAnEinemAnderenTag, trageWartelisteEin } from './haus-api.js?v=99741771';
import { ladePlan, legende, wiederAb, wochenText, zeichneAlacarte, zeichneWoche } from './menuekarte.mjs?v=3c96fbfc';
import { istFeiertag, istOffenerTag, naechsterOffenerTag, tagPlus } from './feiertage.mjs?v=e093f2cb';

const byId = id => document.getElementById(id);
// "Dienstag, 29. September" statt "2026-09-29" in der Erfolgsmeldung: der
// Beleg darunter schreibt das Datum schon so, die Meldung soll nicht anders
// klingen als der Beleg (gesehen 22.09.).
const lesbaresDatum = tag => new Date(`${tag}T12:00:00`).toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'long' });
const heuteIso = () => {
  const jetzt = new Date();
  const zweistellig = zahl => String(zahl).padStart(2, '0');
  return `${jetzt.getFullYear()}-${zweistellig(jetzt.getMonth() + 1)}-${zweistellig(jetzt.getDate())}`;
};
start();

async function start() {
  const knopf = byId('bookDirect');
  const weiter = byId('submitBooking');
  if (!knopf || !weiter) return;
  if (!(await apiAdresse())) return;

  // Ab hier nehmen wir die Reservierung selbst an.
  const nameFeld = byId('guestNameField');
  const name = byId('guestName');
  const kontaktFeld = byId('guestContactField');
  const mail = byId('guestMail');
  const telefon = byId('guestPhone');
  const ergebnis = byId('bookingResult');
  const hinweis = byId('submitHint');
  nameFeld.hidden = false;
  name.required = true;
  kontaktFeld.hidden = false;
  // Der Vorspann stammt aus der Zeit des externen Anbieters. Nehmen wir die
  // Reservierung selbst an, stimmt er nicht mehr - und was ueber Daten auf
  // einer Seite steht, muss stimmen.
  const vorspann = byId('bookingLead');
  if (vorspann) {
    vorspann.textContent = 'Wähl’ Tag, Uhrzeit und Personenzahl. Wir teilen den Tisch direkt ein. '
      + 'Gespeichert werden nur Name, Termin, Personenzahl und eine Erreichbarkeit – '
      + 'gelöscht spätestens 30 Tage nach dem Termin.';
  }
  weiter.hidden = true;
  knopf.hidden = false;

  // Der Knopf bestaetigt selbst (Jonas, 08.09.): nach einer angenommenen
  // Reservierung steht "danke fuer die reservierung" darauf. Er bleibt
  // gesperrt, damit niemand zweimal dasselbe bucht - und wird wieder zum
  // Reservieren-Knopf, sobald am Formular etwas geaendert wird.
  const KNOPF_TEXT = knopf.textContent;
  let gebucht = false;
  function dankeAmKnopf() {
    gebucht = true;
    knopf.textContent = 'Danke für die Reservierung';
    knopf.dataset.gebucht = '';
    knopf.disabled = true;
  }
  function knopfZurueck() {
    if (!gebucht) return;
    gebucht = false;
    knopf.textContent = KNOPF_TEXT;
    delete knopf.dataset.gebucht;
    knopf.disabled = false;
  }
  // Jede Aenderung am Formular heisst: eine neue Reservierung ist gemeint.
  for (const art of ['input', 'change', 'click']) {
    document.getElementById('bookingForm')?.addEventListener(art, ereignis => {
      if (ereignis.target !== knopf) knopfZurueck();
    });
  }
  // Der Anruf bleibt erreichbar, aber als Hinweis neben dem Knopf - nicht als
  // zweiter, gleich grosser Knopf. Zwei gleichwertige Knoepfe lesen sich wie
  // zwei Empfehlungen, und der Anruf ist hier die Ausweichloesung.
  byId('callAside').hidden = false;
  hinweis.textContent = 'Sofort fix: Du bekommst die Zusage direkt hier – ohne Anruf, ohne Konto. '
    + 'Absagen geht jederzeit über den Link in der Bestätigung.';

  // ---- Die Mittagskarte, frisch vom Haus -----------------------------------
  //
  // Sie haengt am Dienst, nicht am Repo: laedt Wolfgang eine neue hoch, ist
  // sie hier mit dem naechsten Abruf da. Die Seite fragt beim Laden und
  // danach alle fuenf Minuten nach - wer die Seite offen liegen laesst,
  // bekommt die neue Karte trotzdem.
  async function zeigeKarte() {
    const kasten = byId('lunchLive');
    if (!kasten) return;
    // Die Gerichte selbst - Wochengerichte und a la carte. Kein Link auf ein
    // PDF und kein Druckknopf: gedruckt wird in der Wirt-Ansicht (Jonas,
    // 08.09.). Ohne veroeffentlichten Plan bleibt der Kasten weg.
    const { plan, quelle } = await ladePlan('', { pdfErlaubt: false });
    if (!plan || quelle !== 'dienst') { kasten.hidden = true; return; }
    const wieder = wiederAb(plan);
    byId('lunchLiveWoche').textContent = wieder
      ? `${wochenText(plan)}: mittags geschlossen. Ab ${wieder}, kochen wir wieder.`
      : `Wochengerichte ${wochenText(plan)} – frisch vom Haus.`;
    zeichneWoche(byId('lunchWoche'), plan);
    zeichneAlacarte(byId('lunchAlacarte'), plan);
    const text = legende(plan);
    byId('lunchLiveStand').textContent = text ? `Allergene: ${text}` : '';
    kasten.hidden = false;
  }
  zeigeKarte();
  setInterval(zeigeKarte, 5 * 60 * 1000);

  // Die Gerichte der Woche, live vom Haus - dieselbe Quelle wie die
  // Takeaway-Karte. Was der Wirt veroeffentlicht, steht hier im Kasten
  // "Heute auf dem Teller"; die statische Karte bleibt der Rueckfall.
  async function zeigeGerichte() {
    const kasten = document.querySelector('[data-lunch-web]');
    if (!kasten) return;
    const antwort = await holeTakeawayKarte();
    if (!antwort?.ok || !Array.isArray(antwort.gerichte) || !antwort.gerichte.length) return;
    const male = () => {
      kasten.textContent = '';
      for (const gericht of antwort.gerichte) {
        const zeile = document.createElement('div');
        zeile.className = 'menu-day gericht';
        const name = document.createElement('span');
        name.textContent = gericht.allergene?.length
          ? `${gericht.name} (${gericht.allergene.join(', ')})`
          : gericht.name;
        const preis = document.createElement('span');
        preis.className = 'gericht-preis';
        preis.textContent = `€ ${Number(gericht.preis).toFixed(2).replace('.', ',')}`;
        zeile.append(name, preis);
        kasten.append(zeile);
      }
    };
    // Die statische Fassung malt zeitversetzt - deshalb einmal jetzt und
    // noch einmal kurz danach, damit die Live-Karte stehen bleibt.
    male();
    setTimeout(male, 2000);
  }
  zeigeGerichte();

  // ---- Der Status oben: offen, vorbei oder kein Mittagstisch ---------------
  //
  // Er kennt Feiertage und die Tage, die das Haus zugesperrt hat. Bis
  // 27.12.2026 rechnete ihn tischreservierung.js nur nach dem Wochentag: im
  // Urlaub und am Feiertag stand "Heute geöffnet", am Freitag nach dem Mittag
  // "Morgen wieder ab 11:30 Uhr".

  // Die zugesperrten Tage, fuer Status, Ampel und Datumsfeld. Sperrt das Haus
  // heute zu, soll eine offene Seite nicht bis zum Abend "geoeffnet" sagen.
  // Ohne Antwort gilt die letzte Liste.
  let geschlosseneTage = [];
  let geschlossenVomHaus;
  const holeTage = () => {
    geschlossenVomHaus = holeGeschlossen().then(antwort => {
      if (Array.isArray(antwort?.tage)) geschlosseneTage = antwort.tage;
      return geschlosseneTage;
    });
  };
  holeTage();
  setInterval(holeTage, 5 * 60 * 1000);

  async function zeigeStatus() {
    const name = document.querySelector('[data-status-name]');
    const detail = document.querySelector('[data-status-detail]');
    if (!name || !detail) return;
    const geschlossen = await geschlossenVomHaus;
    const heute = heuteIso();
    const zeit = new Date().toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' });
    const offen = istOffenerTag(heute, geschlossen);
    if (offen && zeit <= '13:30') {
      name.textContent = zeit < '11:30' ? 'Heute geöffnet' : 'Jetzt geöffnet';
      detail.textContent = zeit < '11:30' ? 'Küche ab 11:30 Uhr' : 'Küche bis 13:30 Uhr';
      return;
    }
    const morgen = tagPlus(heute, 1);
    const weiter = naechsterOffenerTag(morgen, geschlossen);
    name.textContent = offen ? 'Für heute vorbei' : 'Heute kein Mittagstisch';
    detail.textContent = weiter === morgen
      ? 'Morgen wieder ab 11:30 Uhr'
      : `Wieder ab ${new Date(`${weiter}T12:00:00`).toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'long' })}`;
  }
  zeigeStatus();
  setInterval(zeigeStatus, 60 * 1000);

  // ---- Die Ampel: wie voll ist der Mittag heute ----------------------------
  //
  // Sie sagt vor jedem Klick, woran der Gast ist: gruen heisst Platz, Gold
  // heisst nur noch wenige Tische, Wein heisst voll. Die Zahlen kommen live
  // vom Dienst; sperrt das Haus Tische oder wird ein Tisch nach dem Essen
  // wieder frei, stimmt die Ampel mit dem naechsten Abruf wieder.

  async function zeigeAmpel() {
    const kasten = byId('ampelStand');
    if (!kasten) return;
    const heute = heuteIso();
    // An einem geschlossenen Tag sind alle Tische frei - die Ampel sagte
    // deshalb bis 27.12.2026 auch im Urlaub "Heute Mittag ist noch gut Platz".
    // Dass zu ist und wann es weitergeht, steht oben im Status.
    if (!istOffenerTag(heute, await geschlossenVomHaus)) { kasten.hidden = true; return; }
    const antwort = await holeAmpel(heute);
    // Ohne ehrliche Auskunft keine Ampel: lieber nichts sagen als raten.
    if (!antwort?.ok || !antwort.stufe || antwort.stufe === 'vorbei') { kasten.hidden = true; return; }
    const tische = antwort.freieTische === 1 ? 'ist nur noch ein Tisch' : `sind nur noch ${antwort.freieTische} Tische`;
    const texte = {
      gruen: 'Heute Mittag ist noch gut Platz.',
      orange: antwort.zweierFrei
        ? `Heute Mittag ${tische} frei.`
        : 'Heute Mittag ist online kein Tisch für zwei mehr frei – für größere Gruppen kann es noch klappen.',
      rot: 'Heute Mittag ist online alles vergeben. Ruf uns kurz an: +43 (0)5572 20 540.'
    };
    if (!texte[antwort.stufe]) { kasten.hidden = true; return; }
    kasten.dataset.stufe = antwort.stufe;
    byId('ampelText').textContent = texte[antwort.stufe];
    kasten.hidden = false;
  }
  zeigeAmpel();
  // Jede Minute frisch - und sofort, wenn die Seite wieder in den Blick kommt:
  // wer sein Handy um 11:00 weglegt und um 12:30 draufschaut, sieht sonst
  // eine Ampel von vor anderthalb Stunden.
  setInterval(zeigeAmpel, 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { holeTage(); zeigeStatus(); zeigeAmpel(); } });
  neuAnEinemAnderenTag(() => !byId('bookingDone').hidden || byId('guestName').value !== '');

  // Die Unvertraeglichkeit erscheint erst, wenn das Merken angehakt ist -
  // ohne Profil gaebe es nichts, worin sie stehen koennte. Und wer den Haken
  // wieder wegnimmt, soll nicht eine Angabe stehen lassen, von der er glaubt,
  // sie sei gespeichert.

  const sag = (text, art = 'info') => {
    ergebnis.hidden = false;
    ergebnis.textContent = text;
    ergebnis.dataset.art = art;
  };

  // ---- Zeigen, was frei ist ------------------------------------------------
  //
  // Alle Zeiten stehen lassen und die belegten ausgrauen - das ist die
  // uebliche Loesung und die ehrlichste: der Gast sieht auf einen Blick, was
  // geht, statt auf gut Glueck zu waehlen und dann eine Absage zu bekommen.

  const zeitKnoepfe = () => [...document.querySelectorAll('#timeSlots [data-time]')];
  const personenZahl = () => Number(document.querySelector('[name="guests"]')?.value || 0);

  /**
   * Warum das Datum gesprungen ist. Der Satz steht vor den Zeiten, solange
   * dieser Tag gewaehlt ist - sonst sieht der Gast nur, DASS sich der Tag
   * geaendert hat, aber nicht warum.
   */
  let sprungHinweis = '';
  const sagZeiten = text => { byId('slotInfo').textContent = [sprungHinweis, text].filter(Boolean).join(' '); };

  let laeuft = 0;
  async function zeigeVerfuegbarkeit() {
    const tag = byId('day')?.value;
    const personen = personenZahl();
    if (!tag || personen < 1) return;

    // Nur die letzte Anfrage zaehlt: wer schnell klickt, loest mehrere aus,
    // und eine alte Antwort duerfte die neue nicht ueberschreiben.
    const meine = ++laeuft;
    for (const knopf of zeitKnoepfe()) knopf.dataset.pruefe = '1';
    const antwort = await holeFrei(tag, personen);
    if (meine !== laeuft) return;
    for (const knopf of zeitKnoepfe()) delete knopf.dataset.pruefe;

    if (!antwort?.ok || !Array.isArray(antwort.zeiten)) {
      // Ohne Auskunft nichts sperren: lieber anfragen lassen als abweisen.
      for (const knopf of zeitKnoepfe()) {
        knopf.disabled = false;
        knopf.removeAttribute('data-voll');
        knopf.title = '';
      }
      sagZeiten(antwort?.automatik === false
        ? 'Wir teilen jede Reservierung von Hand ein und melden uns kurz zurück.'
        : '');
      return;
    }

    const nachZeit = new Map(antwort.zeiten.map(entry => [entry.zeit, entry]));
    let freie = 0;
    for (const knopf of zeitKnoepfe()) {
      const eintrag = nachZeit.get(knopf.dataset.time);
      // Kennt der Dienst eine Zeit gar nicht, bietet das Haus sie an diesem Tag
      // nicht an - dann darf sie auch nicht waehlbar sein. Vorher blieben
      // 13:15 und 13:30 offen, obwohl die Kueche nur bis 13:00 annimmt: der
      // Gast fuellte alles aus und bekam erst beim Absenden eine Absage.
      // Genau der verlorene Gast, den wir weiter unten vermeiden wollen.
      const voll = eintrag ? !eintrag.frei : true;
      knopf.disabled = voll;
      knopf.title = voll ? 'Um diese Zeit ist für diese Personenzahl nichts mehr frei' : '';
      if (voll) knopf.setAttribute('data-voll', '');
      else { knopf.removeAttribute('data-voll'); freie += 1; }
      // Eine bereits gewaehlte, nun volle Zeit wieder abwaehlen.
      if (voll && knopf.getAttribute('aria-checked') === 'true') {
        knopf.setAttribute('aria-checked', 'false');
        byId('time').value = '';
      }
    }
    // Zwei verschiedene Nachrichten: an einem Tag ohne angebotene Zeiten ist
    // nichts "belegt" - da nimmt die Kueche ueberhaupt keine Reservierung an.
    // Das eine ist Pech, das andere eine Oeffnungszeit; wer das verwechselt,
    // laesst Gaeste vergeblich anrufen.
    const keineZeitenAngeboten = antwort.zeiten.length === 0;
    sagZeiten(keineZeitenAngeboten
      ? 'An diesem Tag nehmen wir mittags keine Reservierung an. Wähl bitte einen anderen Tag.'
      : freie === 0
      ? `Für ${personen} ${personen === 1 ? 'Person' : 'Personen'} ist an diesem Tag mittags leider alles belegt. Trag dich unten auf die Warteliste ein – wird etwas frei, bekommst du sofort eine Mail. Oder ruf uns an: +43 (0)5572 20 540`
      : `Grau hinterlegte Zeiten sind für ${personen} ${personen === 1 ? 'Person' : 'Personen'} nicht mehr frei.`);
    // Voll ist der Moment der Warteliste - vorher waere sie Laerm.
    // ...und an einem Tag ohne Mittagsbetrieb auch keine Warteliste: warten
    // kann man nur auf einen Tisch, den es an dem Tag ueberhaupt gibt.
    const warteliste = byId('warteliste');
    if (warteliste) warteliste.hidden = freie !== 0 || keineZeitenAngeboten;
  }

  // Mittags kochen wir Montag bis Freitag - und weder an Feiertagen noch an
  // Tagen, die das Haus zugesperrt hat. Ein Tag, der erst nach dem Ausfuellen
  // abgelehnt wird, ist ein verlorener Gast - deshalb sofort sagen. Die
  // Sperrtage kommen vom Dienst; ohne Antwort bleibt nur die Kalenderregel.
  const istWochenende = tag => [0, 6].includes(new Date(`${tag}T12:00:00`).getDay());

  function pruefeTag() {
    const tag = byId('day').value;
    sprungHinweis = '';
    // Vergangenes sagt der Dienst - und beim Tippen steht hier kurz das Jahr 2.
    if (!tag || tag < byId('day').min) return;
    if (istWochenende(tag)) {
      sprungHinweis = 'Mittags kochen wir Montag bis Freitag – hier gleich der nächste Werktag. '
        + 'Am Wochenende gibt es abends Platz über das Eventticket.';
    } else if (istFeiertag(tag)) {
      sprungHinweis = 'Der gewählte Tag ist ein Feiertag – hier gleich der nächste offene Tag.';
    } else if (geschlosseneTage.includes(tag)) {
      sprungHinweis = 'An dem Tag bleibt der Mittag ausnahmsweise zu – hier gleich der nächste offene Tag.';
    }
    if (!sprungHinweis) return;
    // Der gesperrte Tag springt auf den naechsten offenen - ein geleertes
    // Feld liesse den Gast raten, was denn nun ginge.
    byId('day').value = naechsterOffenerTag(tag, geschlosseneTage);
    sagZeiten('');
  }

  // Auch nach einem Sprung auf den naechsten offenen Tag sollen gleich die
  // richtigen Zeiten dastehen - pruefen, dann laden.
  function tagGewaehlt() {
    pruefeTag();
    zeigeVerfuegbarkeit();
  }

  // Am Computer meldet das Feld jede getippte Ziffer als neuen Tag: aus der "1"
  // von "15" wurde Neujahr, daraus sofort der naechste offene Tag, und die "5"
  // begann von vorn. Wer tippt, bekommt deshalb eine Sekunde Ruhe.
  let getippt = false;
  let tippUhr = 0;
  byId('day')?.addEventListener('keydown', () => { getippt = true; });
  byId('day')?.addEventListener('change', () => {
    clearTimeout(tippUhr);
    if (getippt) tippUhr = setTimeout(tagGewaehlt, 1000); else tagGewaehlt();
    getippt = false;
  });
  document.querySelector('#bookingForm')?.addEventListener('click', event => {
    // Personenzahl geaendert: die Verfuegbarkeit haengt daran.
    if (event.target.closest('[data-step]')) setTimeout(zeigeVerfuegbarkeit, 0);
  });

  // Die Warteliste: eintragen, zuruecklehnen. Die Personenzahl kommt aus dem
  // Formular - sie entscheidet spaeter, wer bei einem frei gewordenen Tisch
  // ueberhaupt gemeint sein kann.
  byId('wlEintragen')?.addEventListener('click', async () => {
    const knopf = byId('wlEintragen');
    const status = byId('wlStatus');
    const eintrag = {
      name: byId('wlName').value.trim(),
      email: byId('wlMail').value.trim(),
      datum: byId('day').value,
      personen: personenZahl()
    };
    if (eintrag.name.length < 2) { status.textContent = 'Bitte den Namen eintragen.'; return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(eintrag.email)) { status.textContent = 'Bitte eine gültige E-Mail-Adresse eintragen.'; return; }
    knopf.disabled = true;
    status.textContent = 'Einen Moment …';
    const antwort = await trageWartelisteEin(eintrag);
    knopf.disabled = false;
    if (antwort?.schon) {
      status.textContent = 'Du stehst für diesen Tag schon auf der Liste – alles gut.';
    } else if (antwort?.ok) {
      status.textContent = `Eingetragen für ${eintrag.personen} ${eintrag.personen === 1 ? 'Person' : 'Personen'}. Wird etwas frei, bekommst du sofort eine Mail.`;
      byId('wlName').value = '';
      byId('wlMail').value = '';
    } else if (antwort?.grund === 'voll') {
      status.textContent = 'Die Warteliste für diesen Tag ist schon sehr lang – ruf uns lieber an: +43 (0)5572 20 540';
    } else {
      status.textContent = 'Das hat nicht geklappt – bitte noch einmal.';
    }
  });

  // Der Standardtag: heute, wenn heute offen ist - sonst der naechste offene
  // Tag. Ein leeres Datumsfeld ist die erste Huerde des Formulars; ein schon
  // richtiger Vorschlag ist die halbe Reservierung. Vergangenes sperrt `min`.
  function schlageTagVor() {
    // Nicht nur der Kalender zaehlt, auch die Uhr: um 15 Uhr ist "heute"
    // zwar ein offener Tag, aber jede Uhrzeit darunter schon gestrichen.
    // Der Gast sah dann als Erstes neun durchgestrichene Zeiten und den
    // Hinweis, er moege einen anderen Tag waehlen - der Vorschlag soll
    // aber die halbe Reservierung sein, nicht die erste Huerde. Ist die
    // letzte Zeit vorbei, beginnt der Vorschlag bei morgen.
    const letzte = zeitKnoepfe().at(-1)?.dataset.time || '13:30';
    const jetzt = new Date().toTimeString().slice(0, 5);
    byId('day').value = naechsterOffenerTag(jetzt < letzte ? heuteIso() : tagPlus(heuteIso(), 1), geschlosseneTage);
  }

  (async () => {
    const feld = byId('day');
    if (!feld) return;
    const heute = heuteIso();
    feld.min = heute;
    await geschlossenVomHaus;
    // Aus der Warteliste-Mail kommt der Gast mit ?tag= - dieser Tag hat
    // Vorrang vor dem errechneten Standard. Ist er inzwischen zu, springt er
    // wie jeder andere auf den naechsten offenen, und der Grund steht dabei.
    const gewuenscht = new URLSearchParams(location.search).get('tag');
    if (gewuenscht && /^\d{4}-\d{2}-\d{2}$/.test(gewuenscht) && gewuenscht >= heute) feld.value = gewuenscht;
    if (!feld.value) schlageTagVor();
    tagGewaehlt();
  })();

  // Angefangen und ueber Nacht liegen gelassen: der gewaehlte Tag ist vorbei. Name
  // und Uhrzeit bleiben, der Tag wird neu vorgeschlagen - und der Grund steht dabei.
  document.addEventListener('visibilitychange', () => {
    const feld = byId('day');
    if (document.hidden || !byId('bookingDone').hidden || !feld.value || feld.value >= heuteIso()) return;
    feld.min = heuteIso();
    schlageTagVor();
    tagGewaehlt();
    sprungHinweis = 'Der gewählte Tag ist inzwischen vorbei – hier gleich der nächste offene Tag.';
  });

  /**
   * Die Bestaetigung. Sie ist der Beleg des Gastes - deshalb steht dort alles,
   * was er braucht, und nicht nur ein "hat geklappt". Dazu ein Kalendereintrag
   * zum Mitnehmen: er ist der einzige Beleg, den der Gast ohne unser Zutun
   * behaelt, und er kostet ihn keine Datenangabe.
   */
  /**
   * Der Kalendereintrag. Er ist die Bestaetigung des Gastes: er landet auf
   * seinem Telefon, erinnert ihn von selbst und kostet ihn keine einzige
   * zusaetzliche Angabe - keine Mailadresse, keine Telefonnummer.
   */
  function baueTermin({ wer, tag, zeit, gaeste }) {
    // Zeilen ueber 75 Zeichen muessen nach der Kalendernorm umgebrochen
    // werden; Fortsetzungszeilen beginnen mit einem Leerzeichen. Ohne das
    // verschlucken manche Kalender den Rest der Zeile.
    const falte = zeile => {
      if (zeile.length <= 74) return zeile;
      const teile = [zeile.slice(0, 74)];
      let rest = zeile.slice(74);
      while (rest.length > 73) {
        teile.push(` ${rest.slice(0, 73)}`);
        rest = rest.slice(73);
      }
      if (rest) teile.push(` ${rest}`);
      return teile.join('\r\n');
    };
    const schuetze = text => String(text).replace(/[\;,]/g, treffer => `\\${treffer}`).replace(/\n/g, '\\n');

    const oertlich = (datumsteil, uhrzeit) => `${datumsteil.replace(/-/g, '')}T${uhrzeit.replace(':', '')}00`;
    const [stunde, minute] = zeit.split(':').map(Number);
    const ende = `${String(Math.min(23, stunde + 2)).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
    // DTSTAMP ist Pflicht. Fehlt es, lehnen manche Kalender den Termin ab -
    // und der Gast haette eine Bestaetigung, die sich nicht speichern laesst.
    const jetzt = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const personen = `${gaeste} ${gaeste === 1 ? 'Person' : 'Personen'}`;

    const zeilen = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'CALSCALE:GREGORIAN',
      'PRODID:-//Wirtschaft Dornbirn//Tischreservierung//DE',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      `UID:${tag.replace(/-/g, '')}-${zeit.replace(':', '')}-${Math.random().toString(36).slice(2, 8)}@wirtschaft-dornbirn.at`,
      `DTSTAMP:${jetzt}`,
      `DTSTART:${oertlich(tag, zeit)}`,
      `DTEND:${oertlich(tag, ende)}`,
      'STATUS:CONFIRMED',
      'SUMMARY:Tisch in der Wirtschaft Dornbirn',
      // Ohne Tischnummer: fuer den Gast zaehlt die Zusage, nicht die interne
      // Nummer. Wo er sitzt, sagt ihm der Service an der Tuer - und bis dahin
      // kann sich der Tisch ohnehin noch aendern.
      falte(`DESCRIPTION:Reserviert auf ${schuetze(wer)}${schuetze(',')} ${personen}. Falls es doch nicht klappt${schuetze(',')} kurz anrufen: +43 5572 20540`),
      falte(`LOCATION:Wirtschaft Dornbirn${schuetze(',')} Bahnhofstraße 24${schuetze(',')} 6850 Dornbirn`),
      // Eine Erinnerung eine Stunde vorher - das ist der eigentliche Nutzen
      // gegenueber einer Mail, die im Postfach liegen bleibt.
      'BEGIN:VALARM',
      'TRIGGER:-PT1H',
      'ACTION:DISPLAY',
      'DESCRIPTION:In einer Stunde: Tisch in der Wirtschaft Dornbirn',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR'
    ];
    return `${zeilen.join('\r\n')}\r\n`;
  }

  function zeigeBestaetigung(daten) {
    const { wer, tag, zeit, gaeste, wohin } = daten;
    const kasten = byId('bookingDone');
    const langesDatum = new Date(`${tag}T12:00:00`).toLocaleDateString('de-AT', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    });

    byId('doneName').textContent = wer;
    byId('doneWhen').textContent = `${langesDatum}, ${zeit} Uhr`;
    byId('doneWho').textContent = `${gaeste} ${gaeste === 1 ? 'Person' : 'Personen'}`;
    // Ohne Tischnummer faellt die Zeile weg - "Tisch null" waere schlimmer.
    kasten.hidden = false;
    kasten.scrollIntoView({ block: 'center', behavior: 'smooth' });

    const link = byId('doneCalendar');
    // Blob statt data-Adresse: nur so uebernehmen Browser den Dateinamen
    // zuverlaessig, und sehr lange Adressen entfallen.
    const blob = new Blob([baueTermin(daten)], { type: 'text/calendar;charset=utf-8' });
    if (link.dataset.blob) URL.revokeObjectURL(link.dataset.blob);
    const adresse = URL.createObjectURL(blob);
    link.href = adresse;
    link.dataset.blob = adresse;
    link.download = `wirtschaft-dornbirn-${tag}.ics`;

    // Automatisch anbieten. Browser duerfen das ablehnen, wenn sie es nicht
    // als Folge eines Klicks sehen - deshalb bleibt der Knopf sichtbar und der
    // Hinweis sagt, was zu tun ist, statt dass der Gast im Leeren steht.
    let ausgeloest = false;
    try {
      link.click();
      ausgeloest = true;
    } catch {
      ausgeloest = false;
    }
    const perMail = wohin ? ' Die Bestätigung schicken wir dir zusätzlich per E-Mail.' : '';
    byId('doneHint').textContent = (ausgeloest
      ? 'Der Termin wurde in deinen Kalender gelegt. Öffnet sich nichts, tipp auf den Knopf.'
      : 'Tipp auf den Knopf, um den Termin in deinen Kalender zu legen.') + perMail;

    // Die Mittagskarte kommt erst nach dem Erfolg ins Bild. Vorher waere sie
    // eine Huerde im Formular; jetzt ist sie eine Zugabe - und nur sichtbar,
    // wenn es eine Adresse gibt, an die sie gehen koennte.
    byId('doneNewsletterRow').hidden = !wohin;
  }

  byId('guestNewsletter')?.addEventListener('change', async event => {
    const kasten = event.target;
    const status = byId('doneNewsletterHint');
    if (!kasten.checked) return;
    const wohin = mail.value.trim();
    if (!wohin) { kasten.checked = false; return; }
    kasten.disabled = true;
    const antwort = await meldeMittagskarte(wohin, 'reservierung');
    status.hidden = false;
    if (antwort?.ok) {
      status.textContent = 'Fast geschafft: Wir haben dir eine Mail geschickt – bestätige die Anmeldung dort kurz.';
    } else {
      status.textContent = 'Das hat gerade nicht geklappt. Du kannst es später auf dieser Seite noch einmal versuchen.';
      kasten.disabled = false;
      kasten.checked = false;
    }
  });

  knopf.addEventListener('click', async () => {
    const tag = byId('day')?.value;
    const zeit = byId('time')?.value;
    const gaeste = Number(document.querySelector('[name="guests"]')?.value || 0);
    const wer = name.value.trim();
    const wohin = mail.value.trim();
    const anruf = telefon.value.trim();

    // Vor dem Netz pruefen, was man ohne Netz pruefen kann.
    if (!wer || wer.length < 2) return sag('Bitte den Namen eintragen, auf den der Tisch laufen soll.', 'fehler');
    if (!tag) return sag('Bitte einen Tag wählen.', 'fehler');
    if (!zeit) return sag('Bitte eine Uhrzeit wählen.', 'fehler');
    if (gaeste < 1) return sag('Bitte die Personenzahl angeben.', 'fehler');
    if (istWochenende(tag)) return sag('Mittags kochen wir Montag bis Freitag – am Wochenende gibt es abends Platz über das Eventticket.', 'fehler');
    // Eines von beiden - nicht als Huerde, sondern damit eine Absage ankommt.
    kontaktFeld.classList.toggle('invalid', !wohin && !anruf);
    if (!wohin && !anruf) {
      return sag('Bitte eine E-Mail-Adresse oder eine Telefonnummer angeben. Sonst können wir dich nicht erreichen, '
        + 'wenn wir kurzfristig absagen müssen.', 'fehler');
    }

    knopf.disabled = true;
    sag('Einen Moment, wir schauen nach einem Tisch …');
    const antwort = await buche({
      name: wer, date: tag, time: zeit, guests: gaeste,
      wunsch: byId('guestWish')?.value.trim() || null,
      // Zwei getrennte Zustimmungen: merken, und - eigens - die
      // Unvertraeglichkeit. Der Dienst prueft das noch einmal selbst.,
      kontakt: { email: wohin || null, telefon: anruf || null }
    });
    knopf.disabled = false;

    if (!antwort?.ok) {
      // Die Seite war laenger offen als die Zeit frei: die Knoepfe nachziehen.
      if (['voll', 'uhrzeit'].includes(antwort?.grund)) zeigeVerfuegbarkeit();
      const gruende = {
        name: 'Der Name ist zu kurz.',
        datum: 'Das Datum passt nicht.',
        uhrzeit: 'Diese Uhrzeit geht nicht mehr – wähl bitte eine andere.',
        personen: 'Die Personenzahl passt nicht.',
        vergangen: 'Dieser Tag liegt in der Vergangenheit.',
        zu_weit: 'So weit im Voraus nehmen wir online noch keine Reservierung an.',
        wochenende: 'Mittags kochen wir Montag bis Freitag.',
        geschlossen: 'An diesem Tag bleibt der Mittag zu – bitte einen anderen Tag wählen.',
        voll: 'Um diese Zeit ist mittags leider alles belegt – wähl eine andere Zeit oder trag dich unten auf die Warteliste ein.',
        zu_viele: 'Gerade kommen sehr viele Anfragen. Bitte ruf uns kurz an.',
        kontakt: 'Bitte eine E-Mail-Adresse oder eine Telefonnummer angeben.',
        mail: 'Diese E-Mail-Adresse sieht nicht richtig aus. Bitte noch einmal prüfen.',
        telefon: 'Diese Telefonnummer sieht nicht richtig aus. Bitte noch einmal prüfen.',
        netz: 'Die Verbindung hat nicht geklappt. Bitte ruf uns kurz an: +43 (0)5572 20 540.',
        aus: 'Bitte ruf uns kurz an: +43 (0)5572 20 540.'
      };
      return sag(gruende[antwort?.grund] || 'Das hat nicht geklappt. Bitte ruf uns kurz an: +43 (0)5572 20 540.', 'fehler');
    }
    if (antwort.doppelt) {
      const { name: auf, time, guests } = antwort.reservierung;
      // Es bleibt bei der ersten Reservierung. Kommen jetzt mehr oder weniger, muss
      // der Gast das hier erfahren - sonst stehen vier vor einem Tisch fuer zwei.
      if (guests !== gaeste) {
        return sag(`Um ${time} Uhr haben wir schon eine Reservierung auf den Namen ${auf}, aber für ${guests} ${guests === 1 ? 'Person' : 'Personen'}. `
          + 'Zum Ändern ruf uns bitte kurz an: +43 (0)5572 20 540.', 'warnung');
      }
      dankeAmKnopf();
      return sag(`Diese Reservierung haben wir schon – auf den Namen ${auf} um ${time}. Bis dann!`, 'gut');
    }
    if (antwort.fix || antwort.tisch) {
      dankeAmKnopf();
      zeigeVerfuegbarkeit();
      zeigeAmpel();
      zeigeBestaetigung({ wer, tag, zeit, gaeste, wohin });
      // Die Tischnummer erscheint nur, wenn das Haus sie ausdruecklich zeigt -
      // fuer den Gast zaehlt die Zusage, nicht die interne Nummer.
      return sag(`Passt: ${wer}, ${gaeste} ${gaeste === 1 ? 'Person' : 'Personen'} am ${lesbaresDatum(tag)} um ${zeit} Uhr. `
        + 'Dein Platz ist fix reserviert. Wir sehen uns – ein Anruf ist nicht mehr nötig.', 'gut');
    }
    if (antwort.automatik === false) {
      // Seit Modell A (07.09.): ohne Tischautomatik ist die Reservierung
      // trotzdem fix - das Haus hat die Tische im Kopf. Kein "wir melden
      // uns": niemand ruft zurueck, und der Gast soll nicht darauf warten.
      dankeAmKnopf();
      zeigeVerfuegbarkeit();
      // Denselben Beleg wie mit Tischautomatik: die Reservierung ist fix,
      // also soll der Gast auch schwarz auf weiss sehen, was gilt. Ohne
      // diesen Aufruf blieb der Beleg im Modell A ganz aus.
      zeigeBestaetigung({ wer, tag, zeit, gaeste, wohin });
      return sag(`Passt: ${wer}, ${gaeste} ${gaeste === 1 ? 'Person' : 'Personen'} am ${lesbaresDatum(tag)} um ${zeit} Uhr. `
        + 'Dein Platz ist reserviert. Wir sehen uns – ein Anruf ist nicht nötig.', 'gut');
    }
    // Angenommen, aber kein Tisch: ehrlich sagen, dass sich jemand meldet.
    const alternativen = (antwort.alternativen || []).join(', ');
    return sag('Wir haben deine Anfrage aufgenommen, aber um diese Zeit ist es sehr voll. '
      + (alternativen ? `Freier wäre es um ${alternativen}. ` : '')
      + 'Bitte ruf uns kurz an, damit wir es sicher hinbekommen: +43 (0)5572 20 540.', 'warnung');
  });
}
