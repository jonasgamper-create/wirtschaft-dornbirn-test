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
