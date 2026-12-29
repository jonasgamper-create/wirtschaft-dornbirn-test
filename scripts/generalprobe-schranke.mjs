// Die Schranke der Generalprobe: gegen welchen Dienst darf sie laufen?
//
// Eigene Datei, damit `npm run ci` sie mit festen Beispielen pruefen kann,
// ohne die Probe selbst zu starten (scripts/check-generalprobe.mjs). Die
// Probe legt Eintraege an und kann - auf Wunsch - den ganzen Bestand eines
// Dienstes ersetzen. Im echten Dienst waere das ein Schaden an Gaestedaten;
// deshalb entscheidet nicht der Aufrufer, sondern diese eine Funktion.

/**
 * Ist das ein Testdienst?
 *
 * Ja nur, wenn die Adresse https ist, ihr erster Namensteil eines der
 * Testwoerter als eigenes Wort traegt (durch Bindestriche getrennt:
 * "wirtschaft-reservierung-probe") und sie nicht die des echten Dienstes ist.
 * "protest" oder "probezeit" zaehlen nicht - ein Wortteil ist kein Testwort.
 *
 * Und nur die blanke Adresse: kein Benutzername, kein Pfad, keine Abfrage.
 * Die Probe haengt ihre Pfade selbst an und schickt den Hausschluessel mit -
 * eine Adresse, die mehr traegt als den Namen des Dienstes, ist nie gemeint.
 */
export function istTestdienst(adresse, echt = '') {
  let ziel;
  try { ziel = new URL(String(adresse || '')); } catch { return false; }
  if (ziel.protocol !== 'https:') return false;
  if (ziel.username || ziel.password || ziel.pathname !== '/' || ziel.search || ziel.hash) return false;
  const host = ziel.hostname.toLowerCase();
  let echterHost = '';
  try { echterHost = new URL(String(echt || '')).hostname.toLowerCase(); } catch { /* kein echter Dienst genannt */ }
  if (echterHost && host === echterHost) return false;
  return host.split('.')[0].split('-').some(teil => teil === 'probe' || teil === 'test' || teil === 'staging');
}

/**
 * Eine Weiterleitung ist nie die Antwort des Testdienstes: er leitet nirgends
 * weiter. Kommt trotzdem eine, stammt sie von woanders - und was in ihr
 * steht, zaehlt nicht. Die Probe folgt ihr nicht (der Hausschluessel ginge
 * sonst mit) und wertet sie auch nicht aus: ein "ok" in einer Weiterleitung
 * haette sonst die Frage "verschickt dieser Dienst Mails?" beantwortet.
 */
export const istWeiterleitung = status => Number(status) >= 300 && Number(status) < 400;

/**
 * Sagt der Dienst selbst und ausdruecklich, dass kein Gast je eine Mail von
 * ihm bekommt? Es zaehlt nur eine glatte Antwort (200) mit "ok", und darin
 * entweder "erlaubt: false" (er verschickt nichts) oder ein Postausgang (jede
 * Mail bleibt bei ihm liegen, server/src/postausgang.mjs - den gibt es nur im
 * Testdienst). Alles andere - ein Fehler, eine Weiterleitung, ein fehlendes
 * Feld - heisst: die Probe laeuft nicht.
 *
 * Hat das Haus dort sein Postfach eingetragen, kaeme jede Mail der Probe bei
 * ihm an. Das geht nur auf ausdruecklichen Wunsch (`auchMitPostfach`).
 */
export function verschicktNie(antwort, auchMitPostfach = false) {
  if (antwort?.status !== 200 || antwort.daten?.ok !== true) return false;
  const { erlaubt, ausgang, aktiv } = antwort.daten;
  return erlaubt === false || (Array.isArray(ausgang) && (aktiv === false || auchMitPostfach === true));
}

/**
 * Ist das der Stand der Wirt-Ansicht - so vollstaendig, dass sich damit
 * aufraeumen laesst? Reservierungen, Bestellungen, Anfragen und die Sperren
 * des Hauses stehen dort immer als Listen, auch als leere. Fehlt eine, hat
 * der Dienst etwas anderes geantwortet als seinen Stand: ein leeres Objekt
 * saehe aus wie "nichts da", und das Aufraeumen meldete "alles entfernt",
 * ohne etwas gesehen zu haben.
 */
export function istBestand(stand) {
  return Boolean(stand) && typeof stand === 'object'
    && [stand.parties, stand.takeaway, stand.anfragen, stand.annahme?.voll, stand.annahme?.sperren]
      .every(liste => Array.isArray(liste));
}

/** Der Stand aus einer Antwort auf /api/stand - oder null, wenn sie keiner ist. */
export const standAus = antwort =>
  (antwort?.status === 200 && antwort.daten?.ok === true && istBestand(antwort.daten.stand) ? antwort.daten.stand : null);
