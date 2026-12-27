// Was Google finden soll - an EINER Stelle, weil drei Skripte es wissen
// muessen: build-public.mjs nimmt "noindex" nur aus diesen Seiten heraus,
// check-public-build.mjs haelt es im Build fest, check-umzug.mjs sieht an der
// veroeffentlichten Seite nach.

/** Die eine Adresse, unter der die Seite bei Google stehen soll. */
export const DOMAIN = 'https://wirtschaft-dornbirn.at/';

/** Liegen im oeffentlichen Build, gehoeren aber in kein Suchergebnis: Fehlerseite und Druckblatt. */
export const NICHT_FUER_GOOGLE = ['404.html', 'menuekarte-falten.html'];

/** Adressen derselben Seite, die eine Kopfzeile aus Google heraushaelt (site/_headers). */
export const GESPERRT_PER_KOPFZEILE = [
  'https://:project.pages.dev/*',
  'https://:version.:project.pages.dev/*',
  'https://neu.wirtschaft-dornbirn.at/*'
];

/** Die Adresse einer Seite so, wie Cloudflare Pages sie ohne Umweg ausliefert: ohne .html. */
export const adresseVon = datei => DOMAIN + (datei === 'index.html' ? '' : datei.replace(/\.html$/, ''));
