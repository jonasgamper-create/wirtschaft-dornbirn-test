// Was jeder der beiden Dienste mit einer Seitenadresse tun soll - an EINER
// Stelle, weil zwei Pruefungen es wissen muessen: check-umzug.mjs fragt die
// laufenden Dienste, check-testseite.mjs haelt die Regel in der CI fest.
//
// Bis 22.12.2026 verlangte check-umzug.mjs bei einer echten Adresse, dass der
// Probe-Dienst sie ABWEIST. Er nimmt sie aber absichtlich an: ueber ?probe=1
// spielt das Haus auf der echten Seite durch, ohne den echten Bestand zu
// beruehren (site/probe.js). Die Abnahme am Umzugstag
// (SEITE=https://wirtschaft-dornbirn.at npm run check:umzug) waere dadurch
// rot gewesen, obwohl alles stimmt - und gegen die heutige echte Seite war
// sie es schon (dritte Gegenpruefung).

/** Eine Testadresse erkennt sich am Namen - derselbe Abgleich wie in site/probe.js. */
export const istTestname = hostname => hostname.split('.').some(teil => /^(test|probe|staging)(-|$)/i.test(teil));

/** Beide Listen ALLOWED_ORIGINS aus server/wrangler.jsonc: zuerst der echte Dienst, dann die Probe. */
export const herkuenfte = wranglerText => [...wranglerText.matchAll(/"ALLOWED_ORIGINS": "([^"]*)"/g)]
  .map(m => m[1].split(',').map(eintrag => eintrag.trim()).filter(Boolean));

/**
 * Muss dieser Dienst die Seite annehmen (true) oder abweisen (false)?
 *
 * Testadresse: der echte Dienst weist sie ab (die zweite Schranke gegen eine
 *   Probe im echten Bestand), der Probe-Dienst nimmt sie an.
 * Echte Adresse: der echte Dienst nimmt sie an. Der Probe-Dienst wird an
 *   seiner eigenen Liste gemessen - dort stehen die echten Adressen, auf
 *   denen ?probe=1 laufen soll, und neu.wirtschaft-dornbirn.at bewusst nicht.
 */
export function sollAnnehmen(art, seite, probeListe) {
  const test = istTestname(new URL(seite).hostname);
  if (art === 'Echtbetrieb') return !test;
  return test || probeListe.includes(seite);
}
