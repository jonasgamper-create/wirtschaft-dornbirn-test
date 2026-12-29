// Goldene Testfaelle fuer die Feiertagsrechnung. Falsche Feiertage sind
// still: die Seite sperrt einen offenen Tag oder laesst einen gesperrten
// durch, und niemand merkt es vor dem 15. August.

import {
  feiertageImJahr, istFeiertag, istOffenerTag, mittageZwischen, montagVon, naechsterMittag,
  naechsterOffenerTag, ostersonntag, tagPlus, zeitraeume
} from '../site/feiertage.mjs';

const errors = [];
const check = (name, bedingung, detail = '') => {
  if (bedingung) return;
  errors.push(`Feiertage: ${name}${detail ? ` - ${detail}` : ''}`);
};

// Osterdaten gegen bekannte Jahre - die Referenz ist der Kalender, nicht
// die eigene Formel.
const ostern = jahr => ostersonntag(jahr).toISOString().slice(0, 10);
check('Ostern 2024 stimmt', ostern(2024) === '2024-03-31', ostern(2024));
check('Ostern 2025 stimmt', ostern(2025) === '2025-04-20', ostern(2025));
check('Ostern 2026 stimmt', ostern(2026) === '2026-04-05', ostern(2026));
check('Ostern 2027 stimmt', ostern(2027) === '2027-03-28', ostern(2027));
check('Ostern 2038 stimmt (spaetester Termin)', ostern(2038) === '2038-04-25', ostern(2038));

const f2026 = feiertageImJahr(2026);
check('13 gesetzliche Feiertage', f2026.size === 13, String(f2026.size));
check('Ostermontag 2026', f2026.has('2026-04-06'));
check('Christi Himmelfahrt 2026', f2026.has('2026-05-14'));
check('Pfingstmontag 2026', f2026.has('2026-05-25'));
check('Fronleichnam 2026', f2026.has('2026-06-04'));
check('Mariae Himmelfahrt', f2026.has('2026-08-15'));
check('Nationalfeiertag', f2026.has('2026-10-26'));
check('Ein gewoehnlicher Dienstag ist keiner', !istFeiertag('2026-08-25'));
// Karfreitag ist in Oesterreich KEIN allgemeiner gesetzlicher Feiertag.
check('Karfreitag ist offen', !istFeiertag('2026-04-03'));

// Offene Tage
check('Werktag ist offen', istOffenerTag('2026-08-25'));
check('Samstag ist zu', !istOffenerTag('2026-08-22'));
check('Sonntag ist zu', !istOffenerTag('2026-08-23'));
check('Feiertag ist zu', !istOffenerTag('2026-10-26'));
check('Vom Wirt gesperrt ist zu', !istOffenerTag('2026-08-25', ['2026-08-25']));

// Der Standardtag im Formular
check('Heute offen heisst heute', naechsterOffenerTag('2026-08-25') === '2026-08-25');
check('Samstag springt auf Montag', naechsterOffenerTag('2026-08-22') === '2026-08-24');
check('Sonntag springt auf Montag', naechsterOffenerTag('2026-08-23') === '2026-08-24');
// Freitag 14.8.2026 gesperrt, Samstag 15.8. ist Mariae Himmelfahrt UND
// Wochenende, Sonntag 16.8. Wochenende -> Montag 17.8.
check('Sperre plus Feiertag plus Wochenende springt richtig',
  naechsterOffenerTag('2026-08-14', ['2026-08-14']) === '2026-08-17',
  naechsterOffenerTag('2026-08-14', ['2026-08-14']));
// Montag 26.10.2026 ist Nationalfeiertag -> Dienstag.
check('Wochenende vor Feiertagsmontag springt auf Dienstag',
  naechsterOffenerTag('2026-10-24') === '2026-10-27', naechsterOffenerTag('2026-10-24'));

// Urlaub: von bis, ueber zwei Feiertage und den Jahreswechsel
check('Ein Tag weiter, ueber das Jahr und die Zeitumstellung',
  tagPlus('2026-12-31', 1) === '2027-01-01' && tagPlus('2027-03-28', 1) === '2027-03-29' && tagPlus('2027-03-01', -1) === '2027-02-28');
check('Der Montag der Woche', ['2027-01-11', '2027-01-13', '2027-01-17'].every(tag => montagVon(tag) === '2027-01-11'));
const urlaub = mittageZwischen('2026-12-28', '2027-01-08');
check('Der Urlaub vom 28.12. bis 08.01. sind acht Mittage',
  urlaub.join(' ') === '2026-12-28 2026-12-29 2026-12-30 2026-12-31 2027-01-04 2027-01-05 2027-01-07 2027-01-08', urlaub.join(' '));
check('Ein Feiertag und ein Wochenende sind kein Mittag', mittageZwischen('2027-01-01', '2027-01-03').length === 0);
check('Rueckwaerts gibt es nichts zuzusperren', mittageZwischen('2027-01-08', '2027-01-07').length === 0);
check('Ein vertipptes Jahr bricht beim 61. Mittag ab', mittageZwischen('2026-12-28', '2206-12-28').length === 61);
check('Der Urlaub ist ein Zeitraum, nicht acht', JSON.stringify(zeitraeume([...urlaub].reverse())) === JSON.stringify([urlaub]));
check('Ein offener Tag dazwischen trennt ihn',
  JSON.stringify(zeitraeume(urlaub.filter(tag => tag !== '2027-01-05')).map(raum => raum.length)) === '[5,2]');
// Auf einmal zusperren lassen sich 60 Mittage, das sind rund zwoelf Wochen.
const lang = mittageZwischen('2027-01-13', '2027-04-07');
check('Auch hinter dem laengsten Urlaub steht der erste offene Mittag',
  lang.length === 60 && naechsterOffenerTag('2027-01-13', lang) === '2027-04-08', `${lang.length} ${naechsterOffenerTag('2027-01-13', lang)}`);
check('Im Urlaub geht es am 11.01. weiter', naechsterMittag('2026-12-28', '2026-12-29', urlaub) === '2027-01-11');
check('Eine Woche danach beginnt mit ihrem Montag', naechsterMittag('2027-01-18', '2026-12-29', urlaub) === '2027-01-18');
check('In der laufenden Woche zaehlt heute', naechsterMittag('2027-01-11', '2027-01-13') === '2027-01-13');

if (errors.length) {
  console.error(`\nFeiertags-Prüfung fehlgeschlagen (${errors.length}):`);
  for (const zeile of errors) console.error(`  - ${zeile}`);
  process.exit(1);
}
console.log('Feiertags-Prüfung OK: Osterformel gegen fünf Kalenderjahre, 13 Feiertage, offene Tage, Standardtag und Urlaub geprüft.');
