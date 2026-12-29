// Was jeder der beiden Dienste mit einer Seitenadresse tun soll und woran man
// die Schalter bei Cloudflare erkennt - an EINER Stelle, weil zwei Pruefungen
// es wissen muessen: check-umzug.mjs fragt die laufende Seite und die Dienste,
// check-testseite.mjs haelt die Regeln in der CI fest.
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

/**
 * robots.txt lesen. `zu`: die ganze Seite ist gesperrt, fuer alle oder fuer
 * Google - so sieht nur unser Testbau aus. `fremd`: da stehen Zeilen, die
 * nicht von uns sind. Unser Bau nennt nur "User-agent: *"; Cloudflare setzt
 * mit "Bot Preference Sync" einen eigenen Block davor, darin ein
 * "Disallow: /" je KI-Programm. Bis 29.12.2026 las die Umzugspruefung diese
 * Zeilen als gesperrte Seite und haette am Umzugstag den falschen Rat gegeben.
 */
export function liesRobots(text) {
  let gruppe = [];
  let regelnBegonnen = false;
  let zu = false;
  const programme = new Set();
  for (const zeile of text.split(/\r?\n/)) {
    const [, feld = '', wert = ''] = zeile.replace(/#.*/, '').trim().match(/^([\w-]+)\s*:\s*(.*)$/) || [];
    if (/^user-agent$/i.test(feld)) {
      // Mehrere Namen untereinander teilen sich die Regeln, die danach kommen.
      if (regelnBegonnen) gruppe = [];
      regelnBegonnen = false;
      gruppe.push(wert.toLowerCase());
      programme.add(wert.toLowerCase());
    } else if (/^(dis)?allow$/i.test(feld)) {
      regelnBegonnen = true;
      if (/^dis/i.test(feld) && wert === '/' && gruppe.some(name => name === '*' || name === 'googlebot')) zu = true;
    }
  }
  return { zu, fremd: [...programme].some(name => name !== '*') || /cloudflare|content-signal/i.test(text) };
}

/**
 * Fuenf der sechs Schalter, die unter einer eigenen Domain bei Cloudflare
 * richtig stehen muessen (docs/uebergabe-wirtschaft.md, Etappe 6, Teil B). Den
 * sechsten, "Always Use HTTPS", sieht check-umzug.mjs an der Umleitung selbst.
 * Unter pages.dev greift keiner davon.
 *
 * seiten:   Startseite, Impressum und Datenschutz als Text
 * robots:   robots.txt
 * stil:     Kopfzeile Cache-Control von styles.css
 * gebremst: Cloudflare hat Anfragen der Pruefung mit einer Rueckfrage beantwortet
 */
export function cloudflareSchalter({ seiten, robots, stil, gebremst = false }) {
  const bots = 'Security → Settings → „Bot Fight Mode“ ausschalten';
  // Dann kam statt der Seiten nur die Rueckfrage: alles andere ist nicht lesbar.
  if (gebremst) return [{ ok: false, text: 'Cloudflare haelt Programme auf, auch diese Pruefung – was sonst rot ist, kann daran liegen', hilfe: bots }];
  const alles = seiten.join('');
  // Impressum und Datenschutz erlauben kein Skript: ein Platzhalter bliebe
  // dort stehen, und die Adresse ist Pflicht.
  const lesbar = seiten.slice(1).every(text => text.includes('>willkommen@wirtschaft-dornbirn.at<')) && !/email-protection/.test(alles);
  // Die Datenschutzseite sagt: keine Analyse.
  const zaehler = /cloudflareinsights/.test(alles);
  const botSkript = /\/cdn-cgi\/challenge-platform\//.test(alles);
  const fremd = liesRobots(robots).fremd;
  // Unsere Seiten sagen "max-age=0": bei jedem Aufruf nachfragen. Cloudflare
  // ueberschreibt kuerzere Zeiten mit der eigenen, voreingestellt 4 Stunden.
  const merkt = Number((stil.match(/max-age=(\d+)/) || [])[1] || 0);
  return [
    { ok: lesbar, text: `Mailadressen stehen ${lesbar ? '' : 'NICHT '}im Klartext da (Startseite, Impressum, Datenschutz)`,
      hilfe: 'Security → Settings → „Email Address Obfuscation“ ausschalten' },
    { ok: !zaehler, text: zaehler ? 'Cloudflare zaehlt Besucher mit' : 'kein Besucherzaehler von Cloudflare in der Seite (Besucher aus der EU kann er auslassen: in Cloudflare selbst nachsehen)',
      hilfe: 'Analytics → Web Analytics → Manage site → Disable, auch im Projekt der Seite unter Metrics' },
    { ok: !botSkript, text: botSkript ? 'Cloudflare schreibt sein Skript gegen Programme in die Seite' : 'kein Skript gegen Programme von Cloudflare',
      hilfe: bots },
    { ok: !fremd, text: fremd ? 'in robots.txt stehen Zeilen, die nicht von uns sind' : 'robots.txt enthaelt nur unsere Zeilen',
      hilfe: 'Security → Settings → „Bot Preference Sync“ ausschalten' },
    { ok: merkt === 0, text: merkt === 0 ? 'Browser fragen bei jedem Aufruf nach der neuesten Fassung'
      : `Browser behalten alte Dateien ${Math.round(merkt / 360) / 10} Stunden lang`,
      hilfe: 'Caching → Configuration → „Browser Cache TTL“ auf „Respect Existing Headers“' }
  ];
}
