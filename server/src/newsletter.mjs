// Newsletter-Einwilligungen. Bewusst ein eigener Baustein mit eigenem
// Speicher, getrennt von den Reservierungen.
//
// Der Grund ist kein technischer: es sind zwei verschiedene Zwecke. Die
// Reservierung steht auf Art. 6 Abs. 1 lit. b DSGVO (vorvertragliche
// Massnahme), der Newsletter auf lit. a (Einwilligung). Wer beides in einer
// Tabelle fuehrt, kann die Einwilligung nicht widerrufen, ohne die
// Reservierung anzufassen - und kann bei einer Auskunft nicht sauber sagen,
// was wofuer gespeichert ist. Getrennt heisst: getrennt loeschbar.
//
// Ebenso bewusst: eine Anmeldung bei der Reservierung ist nie eine
// Voraussetzung fuer die Reservierung. Keine Kopplung.

/**
 * Zwei Listen, zwei Zwecke, zwei Wortlaute. Die Wochenkarte und die
 * Eventtermine sind getrennte Einwilligungen: wer die Karte will, hat nicht
 * in Konzertankuendigungen eingewilligt - und umgekehrt. Eine gemeinsame
 * Liste waere bequem und genau deshalb falsch (Zweckbindung, Art. 5 Abs. 1
 * lit. b DSGVO). Der Wortlaut wird mitgespeichert - sonst ist der Nachweis
 * wertlos.
 */
export const WORTLAUT_VERSION = '2026-08-21';
export const LISTEN = {
  mittagskarte: {
    wortlaut: 'Ich möchte die Mittagskarte der Wirtschaft Dornbirn per E-Mail erhalten. '
      + 'Die Einwilligung kann ich jederzeit über den Abmeldelink in jeder Mail widerrufen.'
  },
  events: {
    wortlaut: 'Ich möchte per E-Mail erfahren, wenn die Wirtschaft Dornbirn neue Veranstaltungstermine hat. '
      + 'Die Einwilligung kann ich jederzeit über den Abmeldelink in jeder Mail widerrufen.'
  }
};
/** Rueckwaertskompatibel: der alte Name meint die Mittagskarte. */
export const WORTLAUT = LISTEN.mittagskarte.wortlaut;

/** Wie lange eine unbestaetigte Anmeldung aufbewahrt wird. Ohne Klick keine Einwilligung. */
export const OFFEN_TAGE = 30;

// Absichtlich einfach: eine Adresse mit genau einem @, etwas davor, ein Punkt
// dahinter. Strengere Muster lehnen gueltige Adressen ab, und die Wahrheit
// ueber eine Adresse sagt ohnehin erst die Bestaetigungsmail.
const MAIL = /^[^\s@\x00-\x1f\x7f]+@[^\s@\x00-\x1f\x7f]+\.[a-z]{2,}$/i;

// Durch fallen nur Steuerzeichen (oben) und ein halbes Zeichen (ein
// zerschnittenes Emoji): beides speichert die Datenbank anders, als es im Inhalt
// steht - dieselbe Anmeldung stuende dann unter zwei Adressen da.
export const istMail = wert => {
  const adresse = String(wert ?? '').trim();
  return MAIL.test(adresse) && adresse.isWellFormed();
};

/** Eine Anmeldung von aussen pruefen. */
export function pruefeAnmeldung(roh) {
  const email = String(roh?.email ?? '').trim().toLowerCase().slice(0, 120);
  if (!istMail(email)) return { ok: false, grund: 'mail' };
  // Ohne ausdrueckliches Ja gibt es keine Einwilligung - ein vorausgefuelltes
  // Haekchen oder ein stilles true waere keine.
  if (roh?.einwilligung !== true) return { ok: false, grund: 'einwilligung' };
  const quelle = ['reservierung', 'seite', 'events'].includes(roh?.quelle) ? roh.quelle : 'seite';
  // Unbekannte Listen fallen auf die Mittagskarte zurueck? Nein - sie fallen
  // durch. Eine Einwilligung fuer einen Zweck, den es nicht gibt, ist keine.
  const liste = roh?.liste === undefined ? 'mittagskarte' : String(roh.liste);
  if (!LISTEN[liste]) return { ok: false, grund: 'liste' };
  return { ok: true, anmeldung: { email, quelle, liste } };
}

/**
 * Ein neuer Eintrag. Status `offen`: bis zur Bestaetigung ist das keine
 * Einwilligung, sondern nur eine Behauptung.
 */
export function machEintrag({ email, quelle, token, jetzt, liste = 'mittagskarte' }) {
  return {
    email,
    quelle,
    liste,
    token,
    status: 'offen',
    wortlaut: (LISTEN[liste] || LISTEN.mittagskarte).wortlaut,
    wortlautVersion: WORTLAUT_VERSION,
    angefragtAm: jetzt,
    bestaetigtAm: null
  };
}

/** Zu welcher Liste eine Anmeldung gehoert. Ohne Angabe stammt sie von vor der Trennung: Mittagskarte. */
export const listeVon = eintrag => eintrag.liste || 'mittagskarte';

/**
 * Gespeichert wird eine Zeile je Adresse, darin eine Anmeldung je Liste: die
 * erste ist der Inhalt selbst, eine zweite steht unter `weitere`. Bis
 * 23.12.2026 trug die Zeile nur eine. Wer die Mittagskarte bestaetigt hatte und
 * sich dazu fuer die Termine eintrug - oder von jemand anderem eingetragen
 * wurde -, war damit kein Abonnent der Mittagskarte mehr.
 *
 * Adresse und Schluessel der ersten kommen aus den Spalten: nach ihnen wird
 * gesucht und geloescht, der Inhalt sagt sie nur noch einmal.
 */
export function anmeldungenAus({ email, token, daten }) {
  const { weitere, ...erste } = JSON.parse(daten);
  return [{ ...erste, email, token }, ...(Array.isArray(weitere) ? weitere : []).map(eintrag => ({ ...eintrag, email }))];
}
/**
 * Ein aelterer Stand des Dienstes liest nur die erste. Muss er zurueck, soll er
 * dort finden, was zaehlt: Bestaetigtes vor Offenem - eine offene Anmeldung
 * loescht er nach dreissig Tagen samt der ganzen Zeile -, dann die Mittagskarte
 * vor den Terminen, denn nur sie wird verschickt.
 */
const rang = eintrag => (eintrag.status === 'bestaetigt' ? 0 : 2) + (listeVon(eintrag) === 'mittagskarte' ? 0 : 1);
export const alsZeile = eintraege => {
  const [erste, ...weitere] = [...eintraege].sort((a, b) => rang(a) - rang(b));
  return { token: erste.token, daten: JSON.stringify(weitere.length ? { ...erste, weitere } : erste) };
};

/** Der Klick in der Bestaetigungsmail. Erst hier entsteht die Einwilligung. */
export function bestaetige(eintrag, jetzt) {
  if (!eintrag) return { ok: false, grund: 'unbekannt' };
  if (eintrag.status === 'bestaetigt') return { ok: true, eintrag, schon: true };
  return { ok: true, eintrag: { ...eintrag, status: 'bestaetigt', bestaetigtAm: jetzt } };
}

/**
 * Der Widerruf loescht den Eintrag vollstaendig. Zurueck bleibt nur ein
 * Fingerabdruck der Adresse in der Sperrliste - damit dieselbe Adresse bei
 * einem spaeteren Import nicht wieder angeschrieben wird. Aus dem
 * Fingerabdruck laesst sich die Adresse nicht zurueckrechnen; er ist Schutz,
 * nicht Vorrat.
 */
export async function sperrschluessel(email) {
  const bytes = new TextEncoder().encode(`wirtschaft-dornbirn:${String(email).trim().toLowerCase()}`);
  const summe = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(summe)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

/** Was faellt weg: unbestaetigte Anmeldungen nach der Frist. */
export function raeumeAufOffene(eintraege, jetzt, tage = OFFEN_TAGE) {
  const grenze = new Date(jetzt);
  grenze.setUTCDate(grenze.getUTCDate() - tage);
  return eintraege.filter(eintrag => {
    if (eintrag.status === 'bestaetigt') return true;
    return new Date(eintrag.angefragtAm) >= grenze;
  });
}

/** Nur bestaetigte Adressen duerfen angeschrieben werden. */
/**
 * Wer eine Mail dieser Liste bekommt: die ganzen Eintraege, nicht nur die
 * Adressen. Der Versand braucht neben der Adresse auch den Token fuer den
 * Abmeldelink - die fruehere Fassung gab nur Adress-Strings zurueck, und der
 * Montagsversand griff dann auf eintrag.email und eintrag.token eines
 * Strings zu: die Mail ging an "undefined", der Abmeldelink war leer.
 */
export const empfaenger = (eintraege, liste = 'mittagskarte') => eintraege
  .filter(eintrag => eintrag.status === 'bestaetigt' && listeVon(eintrag) === liste);
