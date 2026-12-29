// Pruefung: die Mails des Testdienstes (28.12.2026, server/src/postausgang.mjs).
//
// Unter der Testadresse soll jede Mail zu sehen sein, genau wie sie ein Gast
// bekaeme - und kein Gast darf je eine bekommen. Beides wird hier am ganzen
// Dienst geprueft, mit den Einstellungen des Testdienstes aus wrangler.jsonc:
//
//   1. Jede Art von Mail einmal ausgeloest, auf dem Weg, den Gast und Haus
//      gehen: Empfaenger, Absender, Betreff, Antwortadresse, und jeder Link
//      darin fuehrt irgendwohin.
//   2. Ohne Schluessel geht nichts hinaus - auch nicht, wenn jemand dem
//      Testdienst die Geheimnisse des echten gibt.
//   3. Mit Schluessel und Postfach geht jede Mail an dieses eine Postfach und
//      sonst an niemanden, hoechstens vierzig am Tag.
//   4. Nichts bleibt liegen: vierzig Mails, vierzehn Tage.
//   5. Den echten Dienst betrifft das alles nicht.
//
// Kein Netz, keine echten Schluessel, keine echten Adressen.

import { existsSync, readFileSync } from 'node:fs';
import { mock } from 'node:test';
import { baueHaus, dienst } from './dienst-im-speicher.mjs';
import { HAUS_ABSENDER } from '../server/src/mailversand.mjs';
import { POST_HOECHSTENS, POST_JE_TAG, POST_TAGE, anPostfach, postSeite } from '../server/src/postausgang.mjs';

let fehler = 0;
const check = (was, ok, detail = '') => { if (!ok) { fehler += 1; console.error(`  ✗ ${was}${detail ? ` - ${detail}` : ''}`); } };

const lies = datei => readFileSync(new URL(`../${datei}`, import.meta.url), 'utf8');
const wrangler = JSON.parse(lies('server/wrangler.jsonc').replace(/^\s*\/\/.*$/gm, ''));
// Der Abgleich mit der Eventseite ginge ins Netz; Termine liegen hier schon da.
const TESTDIENST = { ...wrangler.env.probe.vars, TERMINE_PROBE_ABGLEICH: '' };
const ECHT = { ...wrangler.vars };

const BASIS = 'https://dienst.example.org';
const SCHLUESSEL = `xkeysib-${'a'.repeat(64)}-HAUSschluessel01`;
const POSTFACH = 'postfach@example.org';
const HAUSSCHLUESSEL = 'hausschluessel-zum-pruefen';
const { haupt, service, warteliste, kulturhaus, events } = HAUS_ABSENDER;

// Montag, elfter Jaenner 2027, zehn Uhr im Haus.
const HEUTE = '2027-01-11';
const DIENSTAG = '2027-01-12';
const uhrAuf = zeit => mock.timers.setTime(Date.parse(zeit));
mock.timers.enable({ apis: ['Date'], now: Date.parse(`${HEUTE}T09:00:00Z`) });

// Was ins Netz geht, landet hier - im Testdienst ohne Postfach also nichts.
let hinaus = [];
let brevo = () => [201, { messageId: '<x@brevo>' }];
globalThis.fetch = async (adresse, wie = {}) => {
  const ruf = { adresse: String(adresse), schluessel: wie.headers?.['api-key'], koerper: wie.body ? JSON.parse(wie.body) : null };
  hinaus.push(ruf);
  if (ruf.adresse.endsWith('/account')) return new Response(JSON.stringify({ companyName: 'wirtschaft', email: 'konto@example.org' }));
  if (ruf.adresse.endsWith('/senders/domains')) {
    return new Response(JSON.stringify({ domains: ['wirtschaft-dornbirn.at', 'eugen.family'].map(domain_name => ({ domain_name, authenticated: true })) }));
  }
  const [status, daten] = brevo(ruf);
  return new Response(JSON.stringify(daten), { status });
};
const mailsHinaus = () => hinaus.filter(ruf => ruf.adresse.endsWith('/smtp/email')).map(ruf => ruf.koerper);

/** Ein Dienst, zu dem man geht wie von aussen: ueber seine Adressen. */
function baue(umgebung) {
  const teile = baueHaus({ ...umgebung, HAUS_TOKEN: HAUSSCHLUESSEL });
  const ruf = async (pfad, koerper, { methode = koerper ? 'POST' : 'GET', schluessel = HAUSSCHLUESSEL } = {}) => {
    const antwort = await dienst.fetch(new Request(`${BASIS}${pfad}`, {
      method: methode,
      headers: { ...(schluessel ? { 'x-haus-token': schluessel } : {}), ...(koerper ? { 'content-type': 'application/json' } : {}) },
      body: koerper ? JSON.stringify(koerper) : undefined
    }), teile.env, { waitUntil() {}, passThroughOnException() {} });
    const text = await antwort.text();
    await teile.fertig();
    let daten = null;
    try { daten = JSON.parse(text); } catch { /* eine Seite, kein JSON */ }
    return { status: antwort.status, text, daten, kopf: antwort.headers };
  };
  const stand = async () => (await ruf('/api/mail/versand')).daten;
  const setze = (schluessel, wert) => teile.db.prepare('INSERT INTO einstellungen (schluessel, wert) VALUES (?, ?) ON CONFLICT(schluessel) DO UPDATE SET wert = excluded.wert').run(schluessel, JSON.stringify(wert));
  const liesEinstellung = schluessel => JSON.parse(teile.db.prepare('SELECT wert FROM einstellungen WHERE schluessel = ?').get(schluessel)?.wert ?? 'null');
  return { ...teile, ruf, stand, setze, liesEinstellung };
}
const bucht = (name, mehr = {}) => ({ name, date: DIENSTAG, time: '12:00', guests: 2, kontakt: { email: `${name.split(' ')[0].toLowerCase()}@example.org` }, ...mehr });
const absageLink = text => text.match(/\/absage\?t=[^"]+/)[0];

// ---- 1. Jede Art von Mail -----------------------------------------------------
{
  const d = baue(TESTDIENST);
  const { ruf, setze } = d;
  const gesehen = new Set();
  const seiten = [];
  const wirt = d.geraet('haus');
  /** Etwas ausloesen - und nennen, welche Mails genau dazukommen. */
  const loestAus = async (was, tun, erwartet) => {
    const gehoert = wirt.gesendet.length;
    const antwort = await tun();
    // Die drei auf Knopfdruck holt sich die Wirt-Ansicht selbst.
    check(`${was}: ein offenes Geraet erfaehrt davon`, wirt.gesendet.length > gehoert || /^(Wochenkarte|Tageszettel|Wochenbericht)/.test(was));
    const neu = (await d.stand()).ausgang.filter(mail => !gesehen.has(mail.id));
    neu.forEach(mail => gesehen.add(mail.id));
    const kurz = mail => `${mail.von} > ${mail.an}: ${mail.betreff}`;
    check(`${was}: genau ${erwartet.length} Mail(s)`, neu.length === erwartet.length, neu.map(kurz).join(' | ') || JSON.stringify(antwort?.daten));
    for (const { von, an, betreff, antwortAn = '', anhang = '' } of erwartet) {
      const mail = neu.find(zeile => zeile.an === an && zeile.betreff.startsWith(betreff));
      check(`${was}: „${betreff}…“ von ${von} an ${an}`, mail?.von === von && mail.anhang.endsWith(anhang) && Boolean(mail.anhang) === Boolean(anhang), neu.map(kurz).join(' | '));
      if (!mail) continue;
      const seite = await ruf(`/post/${mail.id}`, null, { schluessel: '' });
      check(`${was}: die Mail laesst sich oeffnen, oben stehen Absender, Empfaenger und Betreff`,
        seite.status === 200 && seite.text.includes(`von: Wirtschaft Dornbirn · ${von}<br>an: `) && seite.text.includes(an) && seite.text.includes('<br>betreff: '));
      check(`${was}: Antworten gehen ${antwortAn ? `an ${antwortAn}` : 'an den Absender'}`, antwortAn ? seite.text.includes('antworten an: ') && seite.text.split('antworten an: ')[1].split('<br>')[0].includes(antwortAn) : !seite.text.includes('antworten an: '));
      seiten.push({ was, betreff: mail.betreff, id: mail.id, text: seite.text });
      if (anhang) {
        const kalender = await ruf(`/post/${mail.id}/anhang`, null, { schluessel: '' });
        check(`${was}: der Kalendereintrag laesst sich oeffnen, mit Umlauten`, kalender.status === 200 && kalender.kopf.get('content-type').startsWith('text/calendar')
          && kalender.text.startsWith('BEGIN:VCALENDAR') && kalender.text.includes('Bahnhofstraße 24'));
      }
    }
    return { antwort, seiten: seiten.filter(seite => seite.was === was) };
  };

  // Reservierung, und beide Arten von Absage.
  const anna = await loestAus('Reservierung', () => ruf('/api/reservierung', bucht('Anna Beispiel'), { schluessel: '' }),
    [{ von: service, an: 'anna@example.org', betreff: 'Tisch reserviert: ', anhang: '.ics' }]);
  await loestAus('Der Gast sagt ab', () => d.haus.gastAbsage(absageLink(anna.seiten[0].text).split('t=')[1]).then(() => d.fertig()),
    [{ von: service, an: 'anna@example.org', betreff: 'Absage bestätigt: ', anhang: '.ics' }]);
  await loestAus('Zweite Reservierung', () => ruf('/api/reservierung', bucht('Bert Beispiel'), { schluessel: '' }),
    [{ von: service, an: 'bert@example.org', betreff: 'Tisch reserviert: ', anhang: '.ics' }]);
  const zugesperrt = await loestAus('Das Haus sperrt den Tag zu', () => ruf('/api/aktion', { art: 'tagesabsage', tag: DIENSTAG, grund: '' }),
    [{ von: service, an: 'bert@example.org', betreff: 'Leider abgesagt: ', anhang: '.ics' }]);
  check('Das Haus sperrt den Tag zu: niemand steht auf der Anrufliste, wie im Original', zugesperrt.antwort.daten.anrufen?.length === 0, JSON.stringify(zugesperrt.antwort.daten.anrufen));

  // Mittagstisch und Takeaway.
  await d.haus.setzeMenueplan({ montag: HEUTE, preise: { mittag: '12,50', vital: '13,50' },
    tage: ['Gulasch', 'Schnitzel', 'Knödel', 'Fisch', 'Nudeln'].map(name => ({ gerichte: [{ name }] })), vital: [], alacarte: [] });
  await d.fertig();
  await loestAus('Takeaway', () => ruf('/api/takeaway/bestellung', { name: 'Clara Beispiel', telefon: '0660 1234567', email: 'clara@example.org', abholung: '12:30', posten: [{ id: 'm1-1', menge: 1 }] }, { schluessel: '' }), [
    { von: service, an: 'clara@example.org', betreff: 'Danke für deine Bestellung' },
    { von: service, an: 'service@wirtschaft-dornbirn.at', betreff: 'Takeaway Nr. ' }
  ]);
  await ruf('/api/warteliste', { name: 'Dora Beispiel', email: 'dora@example.org', datum: '2027-01-13', personen: 2, einwilligung: true }, { schluessel: '' });
  await loestAus('Warteliste Mittag: ein Tisch ist frei', () => ruf('/api/warteliste/aktion', { art: 'mail', datum: '2027-01-13', email: 'dora@example.org' }),
    [{ von: service, an: 'dora@example.org', betreff: 'Frei geworden: ' }]);

  // Ausverkaufte Abende: im Haus und im Kulturhaus.
  const abende = [['test-haus', 'wirtschaft', warteliste], ['test-kulturhaus', 'kulturhaus', kulturhaus]];
  setze('eigeneKennungen', abende.map(([id]) => id));
  setze('termine', Object.fromEntries(abende.map(([id, haus]) => [id, { geholtAm: `${HEUTE}T08:00:00.000Z`,
    termin: { id, date: '2027-01-20', zeit: '20:00', title: `Abend ${haus}`, ticketUrl: `https://karten.example.org/${id}`, haus, buchbar: false } }])));
  for (const [id, haus, von] of abende) {
    await loestAus(`Warteliste Abend (${haus})`, () => ruf('/api/event-warteliste', { name: 'Emil Beispiel', email: 'emil@example.org', telefon: '', personen: 2, wege: [id], einwilligung: true }, { schluessel: '' }),
      [{ von, an: 'emil@example.org', betreff: `Warteliste: Abend ${haus}` }]);
    const eintrag = d.liesEinstellung('eventWarteliste').find(zeile => zeile.weg === id);
    await loestAus(`Wieder Karten (${haus})`, () => ruf('/api/event-warteliste/aktion', { art: 'mail', id: eintrag?.id }),
      [{ von, an: 'emil@example.org', betreff: `Wieder Karten: Abend ${haus}` }]);
  }

  // Anfragen.
  for (const [art, wort] of [['feste', 'Feste & Catering'], ['agentur', 'Künstler & Agentur']]) {
    await loestAus(`Anfrage (${art})`, () => ruf('/api/anfrage', { art, name: 'Fritz Beispiel', email: 'fritz@example.org', telefon: '', betreff: 'Geburtstag', zeilen: ['Vierzig Gäste'], einwilligung: true, website: '' }, { schluessel: '' }), [
      { von: haupt, an: 'uri@eugen.family', betreff: `Anfrage ${wort}: Geburtstag`, antwortAn: 'fritz@example.org' },
      { von: haupt, an: 'fritz@example.org', betreff: 'Danke für eure Anfrage', antwortAn: 'uri@eugen.family' }
    ]);
  }

  // Die beiden Listen, und was sonst zur festen Zeit kommt.
  for (const [liste, von] of [['mittagskarte', haupt], ['events', events]]) {
    const frage = await loestAus(`Anmeldung (${liste})`, () => ruf('/api/newsletter', { email: 'gerda@example.org', einwilligung: true, liste, quelle: 'seite' }, { schluessel: '' }),
      [{ von, an: 'gerda@example.org', betreff: 'Bitte bestätige deine Anmeldung' }]);
    await d.haus.newsletterJa(frage.seiten[0].text.match(/\/newsletter\/ja\?t=([^"]+)/)[1]);
  }
  const jetzt = pfad => () => ruf(pfad, {});
  for (let mal = 1; mal <= 2; mal += 1) {
    await loestAus(`Wochenkarte auf Knopfdruck, zum ${mal}. Mal`, jetzt('/api/wochenkarte'), [{ von: haupt, an: 'gerda@example.org', betreff: 'Die Wochenkarte der Wirtschaft ist da' }]);
  }
  await loestAus('Tageszettel', jetzt('/api/tageszettel'), [{ von: haupt, an: 'veranstaltungen@wirtschaft-dornbirn.at', betreff: 'Tageszettel ' }]);
  await loestAus('Wochenbericht', jetzt('/api/wochenbericht'), [{ von: haupt, an: 'veranstaltungen@wirtschaft-dornbirn.at', betreff: 'Wochenbericht: ' }]);
  check('Ohne Schluessel ist dabei nichts hinausgegangen', hinaus.length === 0, hinaus.map(ruf => ruf.adresse).join());

  check('Die Wochenkarte schickt auf Knopfdruck nur, wer das Passwort des Hauses hat', (await ruf('/api/wochenkarte', {}, { schluessel: 'falsch' })).status === 401);

  // Jeder Link in jeder Mail fuehrt irgendwohin: beim Dienst selbst, oder auf
  // eine Seite, die es unter der Testadresse gibt.
  const weiterleitungen = lies('site/_redirects').split('\n').filter(zeile => zeile.startsWith('/')).map(zeile => zeile.split(/\s+/)[0]);
  const abende2027 = lies('site/data/events.json');
  const gibtEs = ziel => {
    const { pathname: pfad, hash } = new URL(ziel);
    const datei = pfad.startsWith('/tischplan/') ? pfad.replace('/tischplan', '') : pfad;
    const seite = [`site${datei}`, `site${datei}.html`].some(weg => /\.\w+$/.test(weg) && existsSync(new URL(`../${weg}`, import.meta.url))) || weiterleitungen.includes(pfad);
    return seite && (!hash || abende2027.includes(`/${hash.replace('#abend=', '')}"`));
  };
  let geprueft = 0;
  for (const { was, id, text } of seiten) {
    check(`${was}: nirgends steht „undefined“ oder „null“`, !/undefined|\bnull\b|NaN|\[object/.test(text));
    for (const [, roh] of text.matchAll(/href="([^"]+)"/g)) {
      const ziel = roh.replaceAll('&amp;', '&');
      if (/^(tel|mailto):/.test(ziel) || ziel.startsWith('https://karten.example.org/') || ziel === `/post/${id}/anhang`) continue;
      geprueft += 1;
      if (ziel.startsWith(`${BASIS}/`)) {
        const antwort = await ruf(ziel.slice(BASIS.length), null, { schluessel: '' });
        // Die Links einer abgesagten Reservierung und einer schon bestaetigten Anmeldung sagen das auch.
        check(`${was}: ${ziel.split('?')[0].slice(BASIS.length)} antwortet`, antwort.status === 200, `${antwort.status} ${ziel}`);
      } else {
        check(`${was}: ${ziel} gibt es`, ziel.startsWith(`${TESTDIENST.GAESTE_SEITE}/`) && gibtEs(ziel), ziel);
      }
    }
  }
  check('Links in den Mails: es waren welche zu pruefen', geprueft >= 25, String(geprueft));
  check('Die Links in den Mails des Testdienstes fuehren auf die Testseite', TESTDIENST.GAESTE_SEITE === 'https://probe-wirtschaft-dornbirn.pages.dev' && ECHT.GAESTE_SEITE !== TESTDIENST.GAESTE_SEITE);

  // Die Seite einer Mail: ohne Skript, nirgends gemerkt, nur lesend.
  const eine = await ruf(`/post/${seiten[0].id}`, null, { schluessel: '' });
  check('Mail ansehen: kein Skript, kein Einbetten, kein Zwischenspeicher, keine Suchmaschine',
    /default-src 'none'/.test(eine.kopf.get('content-security-policy')) && /frame-ancestors 'none'/.test(eine.kopf.get('content-security-policy'))
    && eine.kopf.get('cache-control') === 'no-store' && eine.kopf.get('x-robots-tag') === 'noindex' && eine.kopf.get('referrer-policy') === 'no-referrer');
  for (const [was, pfad] of [['eine geratene Kennung', `/post/${'0'.repeat(8)}-0000-4000-8000-${'0'.repeat(12)}`], ['keine Kennung', '/post/'], ['etwas anderes als eine Kennung', '/post/einstellungen'],
    ['der Anhang einer Mail ohne Anhang', `/post/${seiten.find(seite => seite.betreff.startsWith('Tageszettel')).id}/anhang`]]) {
    check(`Mail ansehen: ${was} zeigt nichts`, (await ruf(pfad, null, { schluessel: '' })).status === 404, pfad);
  }
  check('Die Liste selbst gibt es nur mit dem Hausschluessel', (await ruf('/api/mail/versand', null, { schluessel: 'falsch' })).status === 401);

  // Aufraeumen der Generalprobe: genau diese eine Mail.
  const vorher = (await d.stand()).ausgang.map(mail => mail.id);
  check('Entfernen: nur mit dem Hausschluessel', (await ruf('/api/mail/versand/entfernen', { id: vorher[3] }, { schluessel: 'falsch' })).status === 401);
  const vorDemEntfernen = wirt.gesendet.length;
  await ruf('/api/mail/versand/entfernen', { id: vorher[3] });
  check('Entfernen: ein offenes Geraet erfaehrt davon', wirt.gesendet.length > vorDemEntfernen);
  check('Entfernen: genau die eine', (await d.stand()).ausgang.map(mail => mail.id).join() === vorher.filter((_, i) => i !== 3).join());

  // Wer sich abmeldet oder austraegt, liest "deine Adresse ist geloescht" - dann ist sie es auch hier.
  const anZeilen = async an => (await d.stand()).ausgang.filter(mail => mail.an === an).map(mail => mail.betreff);
  const abmelden = seiten.findLast(seite => seite.was.startsWith('Wochenkarte')).text.match(/\/newsletter\/weg\?t=([^"&]+)/)[1];
  check('Vor dem Abmelden liegen zwei Anmeldungen und die Wochenkarte da', (await anZeilen('gerda@example.org')).length === 3, (await anZeilen('gerda@example.org')).join(' | '));
  const gehoert = wirt.gesendet.length;
  await d.haus.newsletterWeg(abmelden);
  check('Abgemeldet: ein offenes Geraet erfaehrt davon', wirt.gesendet.length > gehoert);
  check('Abgemeldet: keine Mail an diese Adresse liegt mehr da - auch nicht von der anderen Liste', (await anZeilen('gerda@example.org')).length === 0, (await anZeilen('gerda@example.org')).join(' | '));
  const uebrig = (await d.stand()).ausgang.length;
  const [erster] = d.liesEinstellung('eventWarteliste');
  await d.haus.eventWartelisteAntwort(erster.token, 'austragen');
  check('Ausgetragen: genau die Mails zu diesem Eintrag sind weg', (await d.stand()).ausgang.length === uebrig - 2 && (await anZeilen('emil@example.org')).length === 2 && !(await anZeilen('emil@example.org')).some(betreff => betreff.includes(erster.titel)),
    (await anZeilen('emil@example.org')).join(' | '));
  check('Und alle anderen Mails liegen noch da', (await anZeilen('anna@example.org')).length === 2 && (await anZeilen('uri@eugen.family')).length === 2);
  // Zwei Abende auf einmal ergeben eine Mail mit zwei Links.
  await ruf('/api/event-warteliste', { name: 'Hans Beispiel', email: 'hans@example.org', telefon: '', personen: 2, wege: abende.map(([id]) => id), einwilligung: true }, { schluessel: '' });
  const liegen = [];
  for (const { token } of d.liesEinstellung('eventWarteliste').filter(eintrag => eintrag.email === 'hans@example.org')) {
    await d.haus.eventWartelisteAntwort(token, 'austragen');
    liegen.push((await anZeilen('hans@example.org')).length);
  }
  check('Zwei Abende in einer Mail: sie bleibt, bis beide ausgetragen sind', liegen.join() === '1,0', liegen.join());
  check('Der Postausgang steht in keiner Sicherung', !JSON.stringify(await d.haus.sicherung()).includes('Tisch reserviert: '));
}

// ---- 2. Ohne Postfach geht nichts hinaus --------------------------------------
{
  hinaus = [];
  const d = baue({ ...TESTDIENST, BREVO_KEY: 'xkeysib-aus-cloudflare', BREVO_ABSENDER: 'privat@example.org' });
  await d.ruf('/api/reservierung', bucht('Anna Beispiel'), { schluessel: '' });
  const stand = await d.stand();
  check('Geheimnisse des echten Dienstes im Testdienst: die Mail liegt da, hinaus geht keine', stand.ausgang.length === 1 && stand.ausgang[0].hinaus === '' && hinaus.length === 0);
  check('… und Absender ist trotzdem der des Hauses', stand.ausgang[0].von === service);
  // Eine Einrichtung ohne brauchbares Postfach (von Hand eingetragen): lieber gar nicht als an den Gast.
  for (const testAn of [undefined, '', 'kein-at', 'eins@example.org, zwei@example.org', ['a@example.org']]) {
    d.db.prepare('INSERT INTO geheimnisse (name, wert) VALUES (?, ?) ON CONFLICT(name) DO UPDATE SET wert = excluded.wert')
      .run('mailversand', JSON.stringify({ schluessel: SCHLUESSEL, absender: HAUS_ABSENDER, testAn, seit: `${HEUTE}T09:00:00.000Z` }));
    hinaus = [];
    await d.ruf('/api/tageszettel', {});
    const erlaubt = Array.isArray(testAn) ? mailsHinaus().every(mail => mail.to.length === 1 && mail.to[0].email === 'a@example.org') : mailsHinaus().length === 0;
    check(`Umgestellt, aber mit unbrauchbarem Postfach (${JSON.stringify(testAn)}): nichts geht an eine andere Adresse`, erlaubt, JSON.stringify(mailsHinaus().map(mail => mail.to)));
  }
}

// ---- 3. Mit Schluessel und Postfach: nur dorthin ------------------------------
{
  hinaus = [];
  const d = baue({ ...TESTDIENST, WIRT_MAIL_KOPIE: 'kopie@example.org' });
  const geprueft = await d.ruf('/api/mail/versand/pruefen', { schluessel: SCHLUESSEL, an: POSTFACH });
  check('Pruefen im Testdienst: wie im Original, fuenf Testmails an das Postfach', geprueft.daten.ok === true && mailsHinaus().length === 5 && mailsHinaus().every(mail => mail.to[0].email === POSTFACH));
  hinaus = [];
  await d.ruf('/api/tageszettel', {});
  check('Geprueft, aber nicht umgestellt: es geht noch nichts hinaus', mailsHinaus().length === 0);
  const um = await d.ruf('/api/mail/versand/umstellen', { id: geprueft.daten.id });
  check('Umgestellt: der Stand nennt das Postfach', um.daten.aktiv === true && um.daten.postfach === POSTFACH);
  check('Umgestellt: kein Weg gibt den Schluessel heraus', !JSON.stringify([geprueft.daten, um.daten, await d.stand()]).includes(SCHLUESSEL));

  hinaus = [];
  await d.ruf('/api/reservierung', bucht('Anna Beispiel'), { schluessel: '' });
  await d.ruf('/api/tageszettel', {});
  await d.ruf('/api/anfrage', { art: 'feste', name: 'Fritz Beispiel', email: 'fritz@example.org', telefon: '', betreff: 'Geburtstag', zeilen: ['Vierzig Gäste'], einwilligung: true, website: '' }, { schluessel: '' });
  const mails = mailsHinaus();
  check('Mit Postfach: jede Mail geht hinaus, mit dem Schluessel des Hauses', mails.length === 4 && hinaus.every(ruf => ruf.schluessel === SCHLUESSEL), String(mails.length));
  check('Mit Postfach: jede nur an das eine Postfach, ohne Kopie', mails.every(mail => mail.to.length === 1 && mail.to[0].email === POSTFACH && !mail.cc && !mail.bcc), JSON.stringify(mails.map(mail => [mail.to, mail.cc])));
  const buchung = mails.find(mail => mail.subject.startsWith('Tisch reserviert'));
  check('Mit Postfach: sonst ist es dieselbe Mail - Absender, Name, Betreff, Kalendereintrag', buchung?.sender.email === service && buchung.to[0].name === 'Anna Beispiel' && buchung.attachment?.length === 1);
  const { ausgang } = await d.stand();
  check('Mit Postfach: im Postausgang steht weiter, an wen sie im Original ginge, und dass sie hinausging',
    ausgang.filter(mail => mail.hinaus === 'ja').map(mail => mail.an).sort().join() === 'anna@example.org,fritz@example.org,uri@eugen.family,veranstaltungen@wirtschaft-dornbirn.at', JSON.stringify(ausgang.map(mail => [mail.an, mail.hinaus])));
  const zettel = await d.ruf(`/post/${ausgang.find(mail => mail.hinaus === 'ja' && mail.betreff.startsWith('Tageszettel')).id}`, null, { schluessel: '' });
  check('Mit Postfach: die Kopie des Tageszettels steht im Kopf der Mail', zettel.text.includes('kopie: kopie@example.org'));

  // Im Brevo-Konto des Hauses stehen auch die Mails an echte Gaeste. Der
  // Testdienst hat ein anderes Passwort und schlaegt dort nichts nach.
  hinaus = [];
  const nachschlagen = [await d.ruf('/api/mail/pruefung?email=gast@example.org'), await d.ruf('/api/mail/domain'), await d.ruf('/api/mail/domain', { domain: 'example.org' })];
  check('Mit Postfach: der Testdienst fragt das Brevo-Konto nicht nach Mails und legt dort nichts an',
    nachschlagen.every(antwort => antwort.daten.ok === false && antwort.daten.grund === 'testumgebung') && hinaus.length === 0, JSON.stringify(nachschlagen.map(antwort => antwort.daten)));

  // Waehrend Brevo antwortet, wird die Mail entfernt: sie kommt nicht wieder.
  const ruhig = globalThis.fetch;
  globalThis.fetch = async (...args) => {
    for (const mail of (await d.stand()).ausgang.filter(zeile => zeile.hinaus === 'unterwegs')) await d.ruf('/api/mail/versand/entfernen', { id: mail.id });
    return ruhig(...args);
  };
  const davor = (await d.stand()).ausgang.map(mail => mail.id).join();
  await d.ruf('/api/wochenbericht', {});
  globalThis.fetch = ruhig;
  check('Entfernt, waehrend sie hinausgeht: sie taucht nicht wieder auf', (await d.stand()).ausgang.map(mail => mail.id).join() === davor);

  // Nimmt Brevo eine nicht an, steht das in der Liste - und der Kopf des Kastens nennt den Grund.
  brevo = () => [403, { code: 'permission_denied', message: 'Your SMTP account is not yet activated' }];
  const laut = console.error;
  console.error = () => {};
  await d.ruf('/api/tageszettel', {});
  console.error = laut;
  brevo = () => [201, { messageId: '<x@brevo>' }];
  const nach = await d.stand();
  check('Von Brevo abgelehnt: steht in der Zeile und im Stand', nach.ausgang[0].hinaus === 'nein' && nach.zuletzt?.fehler?.art === 'konto_nicht_freigeschaltet', JSON.stringify([nach.ausgang[0], nach.zuletzt]));

  // Das Tageskontingent gehoert den echten Gaesten: vierzig am Tag, dann ist Schluss - bis morgen.
  hinaus = [];
  for (let i = 0; i < POST_JE_TAG; i += 1) await d.ruf('/api/tageszettel', {});
  const amTag = 6 + mailsHinaus().length;
  check('Hoechstens vierzig am Tag gehen hinaus, die uebrigen liegen da und sagen es', amTag === POST_JE_TAG && (await d.stand()).ausgang[0].hinaus === 'tagesgrenze', String(amTag));
  uhrAuf(`${DIENSTAG}T07:00:00Z`);
  hinaus = [];
  await d.ruf('/api/tageszettel', {});
  check('Am naechsten Tag geht es weiter', mailsHinaus().length === 1 && (await d.stand()).ausgang[0].hinaus === 'ja');
  // Auch wenn sie alle zugleich hinauswollen: nicht mehr als vierzig hinaus, nicht mehr als vierzig im Postausgang.
  hinaus = [];
  await Promise.all(Array.from({ length: POST_JE_TAG + 15 }, () => d.haus.tageszettel()));
  check('Alle zugleich: die Tagesgrenze haelt, und es liegen hoechstens vierzig da',
    mailsHinaus().length === POST_JE_TAG - 1 && (await d.stand()).ausgang.length === POST_HOECHSTENS, `${mailsHinaus().length} hinaus, ${(await d.stand()).ausgang.length} liegen`);

  await d.ruf('/api/mail/versand/zurueck', {});
  hinaus = [];
  await d.ruf('/api/tageszettel', {});
  const zurueck = await d.stand();
  check('Zurueckgestellt: die Mails liegen wieder nur da', hinaus.length === 0 && zurueck.ausgang[0].hinaus === '' && zurueck.aktiv === false && zurueck.postfach === '');
}

// ---- 4. Nichts bleibt liegen --------------------------------------------------
{
  uhrAuf(`${HEUTE}T09:00:00Z`);
  const d = baue(TESTDIENST);
  for (let i = 0; i < POST_HOECHSTENS + 3; i += 1) {
    uhrAuf(new Date(Date.parse(`${HEUTE}T09:00:00Z`) + i * 1000).toISOString());
    await d.ruf('/api/tageszettel', {});
  }
  const ausgang = (await d.stand()).ausgang;
  check('Es bleiben die vierzig neuesten, die neueste oben', ausgang.length === POST_HOECHSTENS && ausgang[0].zeit > ausgang.at(-1).zeit && ausgang.at(-1).zeit === `${HEUTE}T09:00:03.000Z`, `${ausgang.length} ${ausgang.at(-1)?.zeit}`);
  // Aufgeraeumt wird einmal am Tag, nachts um drei. Keine wird aelter als vierzehn Tage:
  // was es bis zum naechsten Mal wuerde, geht schon jetzt.
  const nach = tage => new Date(Date.parse(`${HEUTE}T03:00:05Z`) + tage * 86400000).toISOString();
  uhrAuf(nach(POST_TAGE - 1));
  await d.klingle();
  const noch = (await d.stand()).ausgang.length;
  uhrAuf(nach(POST_TAGE));
  await d.klingle();
  check('Nach dreizehn Tagen liegen sie noch da, nach vierzehn nicht mehr', noch === POST_HOECHSTENS && (await d.stand()).ausgang.length === 0, String(noch));
  check('Und Brevo hat davon nichts gehoert', hinaus.length === 0);
}

// ---- 5. Der echte Dienst hat keinen Postausgang -------------------------------
{
  uhrAuf(`${HEUTE}T09:00:00Z`);
  hinaus = [];
  const d = baue({ ...ECHT, BREVO_KEY: 'xkeysib-aus-cloudflare', BREVO_ABSENDER: 'privat@example.org' });
  await d.ruf('/api/reservierung', bucht('Anna Beispiel'), { schluessel: '' });
  const stand = await d.stand();
  check('Echter Dienst: die Mail geht an den Gast', mailsHinaus().length === 1 && mailsHinaus()[0].to[0].email === 'anna@example.org' && mailsHinaus()[0].sender.email === 'privat@example.org');
  check('Echter Dienst: er bewahrt keine Mail auf', !d.db.prepare("SELECT name FROM sqlite_master WHERE name = 'postausgang'").get() && !('ausgang' in stand) && !('postfach' in stand));
  check('Echter Dienst: die Adresse zum Ansehen gibt es nicht', (await d.ruf(`/post/${'0'.repeat(8)}-0000-4000-8000-${'0'.repeat(12)}`, null, { schluessel: '' })).status === 404
    && (await d.ruf('/api/mail/versand/entfernen', { id: 'x' })).daten.ok === false);
  await d.ruf('/api/newsletter', { email: 'gerda@example.org', einwilligung: true, liste: 'mittagskarte', quelle: 'seite' }, { schluessel: '' });
  hinaus = [];
  const karte = await d.ruf('/api/wochenkarte', {});
  check('Echter Dienst: die Wochenkarte laesst sich nicht auf Knopfdruck an alle schicken', karte.daten.ok === false && karte.daten.grund === 'unbekannt' && hinaus.length === 0);
  await d.klingle();
  check('Echter Dienst: der Wecker laeuft wie bisher', d.wecker.zeit !== null && hinaus.length === 0);
}

// ---- 6. Bausteine und Wirt-Ansicht --------------------------------------------
{
  const paket = { sender: { email: service, name: 'Wirtschaft Dornbirn' }, to: [{ email: 'a@example.org', name: 'A' }], cc: [{ email: 'k@example.org' }], subject: 's', htmlContent: '<body style="x">Inhalt</body>' };
  check('An das Postfach: das Original bleibt unveraendert', JSON.stringify(anPostfach(paket, POSTFACH).to) === JSON.stringify([{ email: POSTFACH, name: 'A' }]) && !('cc' in anPostfach(paket, POSTFACH)) && paket.cc.length === 1 && paket.to[0].email === 'a@example.org');
  const boese = postSeite({ id: 'x', paket: { ...paket, to: [{ email: 'a@example.org', name: '<script>alert(1)</script>' }], subject: '$& <img src=x>' } });
  check('Der Kopf der Mail: was ein Gast eintippt, bleibt Text', !/<script|<img/.test(boese) && boese.includes('betreff: $&amp; &lt;img src=x&gt;'), boese.slice(0, 400));

  const seite = lies('site/wirt.html');
  const wirt = lies('site/wirt.js');
  const kasten = seite.slice(seite.indexOf('id="mailAusgangKasten"'), seite.indexOf('</details>', seite.indexOf('id="mailAusgangKasten"')));
  check('Wirt-Ansicht: der Kasten bleibt zu, bis der Dienst einen Postausgang nennt', /^id="mailAusgangKasten" hidden>/.test(kasten) && wirt.includes("byId('mailAusgangKasten').hidden = !ausgang;"));
  check('Wirt-Ansicht: die drei Knoepfe rufen, was der Dienst kennt', ['tageszettel', 'wochenbericht', 'wochenkarte'].every(was => kasten.includes(`type="button" data-jetzt="${was}"`) && lies('server/src/index.js').includes(`url.pathname === '/api/${was}' && request.method === 'POST'`)));
  const maler = wirt.slice(wirt.indexOf('async function maleMailAusgang('), wirt.indexOf('function maleMailZuletzt('));
  check('Wirt-Ansicht: die Liste setzt Texte nie als HTML', maler.length > 500 && !/innerHTML|insertAdjacentHTML/.test(maler) && maler.includes("link.rel = 'noopener'"));
}

mock.timers.reset();
if (fehler) {
  console.error(`Postausgang-Prüfung FEHLGESCHLAGEN: ${fehler} Punkt(e).`);
  process.exit(1);
}
console.log('Postausgang-Prüfung OK: jede Mailart im Testdienst ausgelöst und angesehen, jeder Link darin geöffnet, ohne Postfach geht nichts hinaus, mit Postfach nur dorthin und höchstens vierzigmal am Tag, Aufräumen nach vierzehn Tagen, der echte Dienst ohne Postausgang.');
