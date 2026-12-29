// Mailversand ueber Brevo - und die Kalendereintraege, die daran haengen.
//
// Warum der Versand hier liegt und nicht im Browser: der Schluessel ist ein
// Geheimnis. Steht er auf der Gaesteseite, ist er oeffentlich, und jeder kann
// ueber das Konto der Wirtschaft Mails verschicken. Der Browser sieht ihn nie.
//
// Alles hier ist reine Rechnerei bis auf `sendeMail`. Damit kann `npm run ci`
// jede Mail und jeden Termin durchspielen, ohne eine einzige zu verschicken.

const BREVO = 'https://api.brevo.com/v3/smtp/email';

/** Kalenderzeilen ueber 75 Zeichen muessen umgebrochen werden. */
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

const schuetze = text => String(text ?? '').replace(/[\;,]/g, treffer => `\\${treffer}`).replace(/\n/g, '\\n');
const oertlich = (tag, zeit) => `${tag.replace(/-/g, '')}T${zeit.replace(':', '')}00`;

export const escapeHtml = wert => String(wert ?? '')
  .replace(/[&<>'"]/g, zeichen => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[zeichen]));

/**
 * Die Kennung des Termins. Sie kommt vom Dienst und nicht aus dem Browser:
 * ohne dieselbe Kennung laesst sich ein Termin spaeter nicht zurueckziehen -
 * die Absage kaeme als Mail an, im Kalender des Gastes stuende der Tisch weiter.
 */
export const termin_uid = id => `${id}@wirtschaft-dornbirn.at`;

/**
 * Ein Kalendereintrag. `methode` ist REQUEST fuer die Bestaetigung und CANCEL
 * fuer die Absage; bei CANCEL muss `sequenz` groesser sein als beim letzten
 * Versand, sonst ignoriert der Kalender die Absage stillschweigend.
 */
export function baueTermin({
  uid, sequenz = 0, methode = 'REQUEST', jetzt,
  name, tag, zeit, gaeste, tisch = null, etage = null, grund = null, absender
}) {
  const [stunde, minute] = zeit.split(':').map(Number);
  const ende = `${String(Math.min(23, stunde + 2)).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  const abgesagt = methode === 'CANCEL';
  const personen = `${gaeste} ${gaeste === 1 ? 'Person' : 'Personen'}`;
  const text = abgesagt
    ? `Abgesagt: ${grund || 'Wir kochen an diesem Tag leider nicht mittags.'} Bitte melde dich${schuetze(',')} wenn wir einen neuen Termin finden sollen: +43 5572 20540`
    : `Reserviert auf ${schuetze(name)}${schuetze(',')} ${personen}${tisch ? `${schuetze(',')} Tisch ${schuetze(tisch)}` : ''}${etage ? ` (${schuetze(etage)})` : ''}. Falls es doch nicht klappt${schuetze(',')} kurz anrufen: +43 5572 20540`;

  const zeilen = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'CALSCALE:GREGORIAN',
    'PRODID:-//Wirtschaft Dornbirn//Tischreservierung//DE',
    `METHOD:${methode}`,
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `SEQUENCE:${Math.max(0, Math.trunc(Number(sequenz) || 0))}`,
    `DTSTAMP:${jetzt}`,
    `DTSTART:${oertlich(tag, zeit)}`,
    `DTEND:${oertlich(tag, ende)}`,
    `STATUS:${abgesagt ? 'CANCELLED' : 'CONFIRMED'}`,
    falte(`ORGANIZER;CN=Wirtschaft Dornbirn:mailto:${absender}`),
    `SUMMARY:${abgesagt ? 'Abgesagt: Tisch in der Wirtschaft Dornbirn' : 'Tisch in der Wirtschaft Dornbirn'}`,
    falte(`DESCRIPTION:${text}`),
    falte(`LOCATION:Wirtschaft Dornbirn${schuetze(',')} Bahnhofstraße 24${schuetze(',')} 6850 Dornbirn`)
  ];
  // Eine Erinnerung nur bei einem Termin, der stattfindet.
  if (!abgesagt) {
    zeilen.push(
      'BEGIN:VALARM',
      'TRIGGER:-PT1H',
      'ACTION:DISPLAY',
      'DESCRIPTION:In einer Stunde: Tisch in der Wirtschaft Dornbirn',
      'END:VALARM'
    );
  }
  zeilen.push('END:VEVENT', 'END:VCALENDAR');
  return `${zeilen.join('\r\n')}\r\n`;
}

/** Umlaute ueberleben btoa nur als Bytes. */
export function alsBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let roh = '';
  for (const byte of bytes) roh += String.fromCharCode(byte);
  return btoa(roh);
}

const rahmen = (titel, inhalt) => `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(titel)}</title></head>
<body style="margin:0;padding:24px 12px;background:#f3efe6;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#faf7f0;border:1px solid #e0d8c8;">
${inhalt}
<tr><td style="padding:22px 28px 28px;border-top:1px solid #e0d8c8;">
<p style="margin:0;font:400 11px/1.6 Helvetica,Arial,sans-serif;color:#8f887b;">Wirtschaft Dornbirn · Bahnhofstraße 24 · 6850 Dornbirn · <a href="tel:+43557220540" style="color:#8f887b;">+43 (0)5572 20 540</a></p>
</td></tr></table></body></html>`;

const kopf = (kicker, titel) => `<tr><td style="padding:28px 28px 8px;">
<p style="margin:0;font:800 10px/1.4 Helvetica,Arial,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#8c292b;">${escapeHtml(kicker)}</p>
<h1 style="margin:10px 0 0;font:400 30px/1.1 Georgia,serif;color:#11110f;">${escapeHtml(titel)}</h1></td></tr>`;

const zeile = (was, wert) => `<tr><td style="padding:2px 28px;"><p style="margin:0;font:400 15px/1.7 Helvetica,Arial,sans-serif;color:#11110f;"><span style="color:#6a655c;">${escapeHtml(was)}:</span> ${escapeHtml(wert)}</p></td></tr>`;

/** „1 Gast“, „2 Gäste“ – und „0 Gäste“. */
const mehrzahl = (zahl, eins, viele) => `${zahl} ${zahl === 1 ? eins : viele}`;

const knopf = (adresse, beschriftung, farbe = '#244635') => `<tr><td style="padding:18px 28px 4px;">
<a href="${escapeHtml(adresse)}" style="display:inline-block;padding:14px 26px;background:${farbe};color:#ffffff;font:800 12px/1 Helvetica,Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase;text-decoration:none;border-radius:999px;">${escapeHtml(beschriftung)}</a></td></tr>`;

const langesDatum = tag => new Intl.DateTimeFormat('de-AT', {
  weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'
}).format(new Date(`${tag}T12:00:00Z`));

/** Die Bestaetigung. Der Tisch steht - der Link ist nur fuer den Fall der Faelle. */
/**
 * Die naechsten Abende im Haus, unter der Bestaetigung.
 *
 * Eine Reservierungsbestaetigung ist eine Transaktionsmail. Ein Hinweis auf
 * eigene Veranstaltungen ist darin Direktwerbung an einen Bestandskunden -
 * nach § 174 Abs 4 TKG 2021 zulaessig, aber nur, wenn der Empfaenger sie
 * jederzeit und kostenlos ablehnen kann. Deshalb steht die Widerspruchszeile
 * hier nicht als Hoeflichkeit, sondern als Bedingung: ohne sie darf der Block
 * nicht mit.
 *
 * Bewusst knapp: drei Termine, keine Preise, kein Bild. Wer mehr will, klickt.
 */
function eventBlock(events, widerspruchLink) {
  const naechste = (Array.isArray(events) ? events : []).slice(0, 3);
  if (!naechste.length || !widerspruchLink) return '';
  const zeilen = naechste.map(event => `<tr><td style="padding:3px 0;">
    <a href="${escapeHtml(event.url)}" style="color:#11110f;text-decoration:none;font:400 14px/1.5 Helvetica,Arial,sans-serif;">
      <span style="color:#6a655c;">${escapeHtml(event.datum)}</span> &nbsp;${escapeHtml(event.titel)}</a></td></tr>`).join('');
  return `<tr><td style="padding:20px 28px 6px;border-top:1px solid #e6e0d4;">
      <p style="margin:0 0 8px;font:700 11px/1.4 Helvetica,Arial,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#8f887b;">Nächste Abende im Haus</p>
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">${zeilen}</table>
      <p style="margin:12px 0 0;font:400 11px/1.6 Helvetica,Arial,sans-serif;color:#8f887b;">Diese Hinweise kannst du jederzeit abbestellen: <a href="${escapeHtml(widerspruchLink)}" style="color:#8f887b;">keine Terminhinweise mehr</a>. Deine Reservierung bleibt davon unberührt.</p>
    </td></tr>`;
}

/**
 * Die Bestaetigung einer Reservierung. Wortlaut vom Haus (06.10.2026):
 * Dank, Ueberblick (Name, Telefon, E-Mail, Zeit, Personen), Gruss. Dazu
 * bleibt, was der Gast braucht: der Absage-Link und der Kalendereintrag.
 */
export function bestaetigung({ name, tag, zeit, gaeste, tisch, etage, absageLink, events = [], widerspruchLink = '', telefon = '', email = '' }) {
  const personen = `${gaeste} ${gaeste === 1 ? 'person' : 'personen'}`;
  const wann = `${langesDatum(tag).toLowerCase()}, ${zeit} Uhr`;
  const ueberblick = [
    ['name', name], ['telefon', telefon], ['e-mail', email],
    ['reservierungszeit', wann], ['personenanzahl', personen],
    ...(tisch ? [['platz', `tisch ${tisch}${etage ? ` · ${etage}` : ''}`]] : [])
  ].filter(([, wert]) => wert);
  const html = rahmen('Reservierung bestätigt', [
    kopf('Mittagstisch', 'vielen dank für die reservierung!'),
    absatz('deine reservierung im überblick:'),
    ...ueberblick.map(([was, wert]) => zeile(was, wert)),
    absatz('wir bedanken uns für die reservierung & wünschen bald einen guten appetit!'),
    absatz('die „wirtschaft“ dornbirn'),
    knopf(absageLink, 'Leider absagen', '#8c292b'),
    `<tr><td style="padding:10px 28px 8px;"><p style="margin:0;font:400 12px/1.6 Helvetica,Arial,sans-serif;color:#8f887b;">Den Termin für deinen Kalender findest du im Anhang. Der Absage-Link gilt nur für diese Reservierung – ein Anruf tut es genauso.</p></td></tr>`,
    eventBlock(events, widerspruchLink)
  ].join(''));
  const naechste = (Array.isArray(events) ? events : []).slice(0, 3);
  const terminText = naechste.length && widerspruchLink
    ? `\nNächste Abende im Haus:\n${naechste.map(e => `${e.datum}  ${e.titel}\n${e.url}`).join('\n')}\n`
      + `\nKeine Terminhinweise mehr: ${widerspruchLink}\n`
    : '';
  return {
    betreff: `Tisch reserviert: ${wann}`,
    html,
    text: 'vielen dank für die reservierung!\n\ndeine reservierung im überblick:\n'
      + ueberblick.map(([was, wert]) => `${was}: ${wert}`).join('\n')
      + '\n\nwir bedanken uns für die reservierung & wünschen bald einen guten appetit!\ndie „wirtschaft“ dornbirn\n'
      + `\nLeider absagen: ${absageLink}\nOder anrufen: +43 5572 20540\n`
      + terminText
  };
}

/** Die Absage. Sie muss ohne Rueckfrage verstaendlich sein. */
export function absage({ name, tag, zeit, gaeste, grund, vomHaus }) {
  const html = rahmen('Reservierung abgesagt', [
    kopf('Abgesagt', vomHaus ? 'Wir müssen absagen.' : 'Deine Absage ist da.'),
    `<tr><td style="padding:12px 28px 4px;"><p style="margin:0;font:400 15px/1.6 Helvetica,Arial,sans-serif;color:#4a453d;">${escapeHtml(
      vomHaus
        ? (grund || 'Wir kochen an diesem Tag leider nicht mittags.')
        : 'Wir haben deinen Tisch wieder freigegeben. Danke, dass du Bescheid gegeben hast.'
    )}</p></td></tr>`,
    zeile('Name', name),
    zeile('Betrifft', `${langesDatum(tag)}, ${zeit} Uhr`),
    zeile('Für', `${gaeste} ${gaeste === 1 ? 'Person' : 'Personen'}`),
    `<tr><td style="padding:16px 28px 22px;"><p style="margin:0;font:400 14px/1.6 Helvetica,Arial,sans-serif;color:#4a453d;">${escapeHtml(
      vomHaus
        ? 'Der Termin in deinem Kalender wird mit dieser Mail zurückgezogen. Für einen neuen Termin: einfach anrufen, wir finden etwas.'
        : 'Der Termin in deinem Kalender wird mit dieser Mail zurückgezogen.'
    )}</p></td></tr>`
  ].join(''));
  return {
    betreff: vomHaus
      ? `Leider abgesagt: ${langesDatum(tag)}, ${zeit} Uhr`
      : `Absage bestätigt: ${langesDatum(tag)}, ${zeit} Uhr`,
    html,
    text: `${vomHaus ? (grund || 'Wir kochen an diesem Tag leider nicht mittags.') : 'Wir haben deinen Tisch wieder freigegeben.'}\n\n`
      + `${name}\n${langesDatum(tag)}, ${zeit} Uhr\n\nRückfragen: +43 5572 20540\n`
  };
}

/**
 * Die Bestaetigungsmail fuer den Newsletter. Sie ist kein Newsletter: sie
 * enthaelt keine Werbung, nur die Frage, ob die Anmeldung von dieser Adresse
 * kam. Ohne Klick passiert nichts und der Eintrag verfaellt.
 */
export function newsletterFrage({ jaLink, wortlaut, liste = 'mittagskarte' }) {
  // Die Frage muss sagen, WOFUER bestaetigt wird - eine Bestaetigung fuer
  // "irgendwas" waere keine informierte Einwilligung.
  const wofuer = liste === 'events'
    ? { ding: 'unsere Veranstaltungstermine', knopf: 'Ja, ich möchte die Termine',
      zeile: 'die Veranstaltungstermine der Wirtschaft Dornbirn' }
    : { ding: 'unsere Mittagskarte', knopf: 'Ja, ich möchte die Mittagskarte',
      zeile: 'die Mittagskarte der Wirtschaft Dornbirn' };
  const html = rahmen('Anmeldung bestätigen', [
    kopf('Noch ein Schritt', 'Hast du dich angemeldet?'),
    `<tr><td style="padding:12px 28px 4px;"><p style="margin:0;font:400 15px/1.6 Helvetica,Arial,sans-serif;color:#4a453d;">Jemand hat diese Adresse für ${wofuer.ding} eingetragen. Warst du das, bestätige es kurz. Wenn nicht, ignorier diese Mail – dann löschen wir den Eintrag von selbst.</p></td></tr>`,
    knopf(jaLink, wofuer.knopf),
    `<tr><td style="padding:14px 28px 22px;"><p style="margin:0;font:400 12px/1.6 Helvetica,Arial,sans-serif;color:#8f887b;">${escapeHtml(wortlaut)}</p></td></tr>`
  ].join(''));
  return {
    betreff: 'Bitte bestätige deine Anmeldung',
    html,
    text: `Jemand hat diese Adresse für ${wofuer.zeile} eingetragen.\n\n`
      + `Bestätigen: ${jaLink}\n\nWar es nicht, ignorier diese Mail. Der Eintrag verfällt von selbst.\n`
  };
}

/**
 * Die Wochenkarte am Montagmorgen. Kurz und ohne Anhang: ein Knopf zur
 * aktuellen Karte, ein Abmeldelink - mehr braucht diese Mail nicht.
 */
export function wochenkarte({ karteLink, abmeldeLink }) {
  const html = rahmen('Die Wochenkarte ist da', [
    kopf('Mittag · Mo–Fr 11:30–13:30', 'Das kochen wir diese Woche'),
    `<tr><td style="padding:12px 28px 4px;"><p style="margin:0;font:400 15px/1.6 Helvetica,Arial,sans-serif;color:#4a453d;">Die neue Mittagskarte ist online. Reservieren oder Takeaway bestellen geht direkt über die Website – und wie immer auch am Telefon: +43 5572 20540.</p></td></tr>`,
    knopf(karteLink, 'Wochenkarte ansehen'),
    `<tr><td style="padding:14px 28px 22px;"><p style="margin:0;font:400 12px/1.6 Helvetica,Arial,sans-serif;color:#8f887b;">Du bekommst diese Mail, weil du die Mittagskarte abonniert hast. <a href="${escapeHtml(abmeldeLink)}" style="color:#8f887b;">Mit einem Klick abmelden</a>.</p></td></tr>`
  ].join(''));
  return {
    betreff: 'Die Wochenkarte der Wirtschaft ist da',
    html,
    text: 'Die neue Mittagskarte der Wirtschaft Dornbirn ist online.\n\n'
      + `Karte ansehen: ${karteLink}\n\nAbmelden: ${abmeldeLink}\n`
  };
}

/**
 * Brevos Ablehnung in einen Grund, den die Wirt-Ansicht erklaeren kann
 * (15.11.2026). Es wird nur eingeordnet, nichts gespeichert: Brevos Meldungen
 * koennen Adressen von Gaesten enthalten.
 *
 * Die Reihenfolge ist Absicht. Eine IP-Sperre und ein noch nicht
 * freigeschaltetes Konto kommen mit demselben Fehlercode wie ein falscher
 * Schluessel oder fehlende Rechte - nur der Text verraet, was wirklich los
 * ist, und davon haengt ab, was das Haus tun muss.
 */
export function deuteBrevo(status, text = '') {
  const t = String(text || '');
  if (/unrecogni[sz]ed ip|authori[sz]ed[ _-]?ips?|ip address/i.test(t)) return 'ip_gesperrt';
  if (/not (yet )?(been )?activated|account is not (yet )?active/i.test(t)) return 'konto_nicht_freigeschaltet';
  if (/suspend|under review|under[ _-]?validation|account (is |has been )?(blocked|disabled|deactivated)/i.test(t)) return 'konto_gesperrt';
  if (/key not found|invalid api key|(api )?key (is |has been )?(invalid|disabled|deactivated)/i.test(t)) return 'schluessel_ungueltig';
  // Ein ungueltiger Absender kommt nicht immer mit 400 - der Text entscheidet.
  if (/sender[^.]{0,80}not valid|validate your sender|authenticate your domain/i.test(t)) return 'absender_ungueltig';
  if (/access denied|permission|not allowed/i.test(t)) return 'keine_berechtigung';
  if (status === 401) return 'schluessel_ungueltig';
  if (status === 400 && /sender|domain/i.test(t)) return 'absender_ungueltig';
  if (status === 403) return 'keine_berechtigung';
  if (status === 429) return 'zu_viele';
  if (status >= 500) return 'brevo_stoerung';
  return 'brevo_fehler';
}

/** Das Paket, das an Brevo geht. Getrennt gebaut, damit es pruefbar bleibt. */
export function brevoPaket({ absender, absenderName, an, anName, betreff, html, text, anhang = null, antwortAn = null, kopie = null }) {
  const paket = {
    sender: { email: absender, name: absenderName || 'Wirtschaft Dornbirn' },
    to: [anName ? { email: an, name: anName } : { email: an }],
    subject: betreff,
    htmlContent: html,
    textContent: text
  };
  // Eine Kopie (Tageszettel, Wochenbericht an die technische Betreuung).
  // Nie dieselbe Adresse wie der Empfaenger - Brevo weist das Paket sonst ab.
  if (kopie && kopie !== an) paket.cc = [{ email: kopie }];
  // "Antworten" im Postfach des Hauses geht direkt an den Gast (Anfragen).
  if (antwortAn?.email) paket.replyTo = antwortAn.name ? { email: antwortAn.email, name: antwortAn.name } : { email: antwortAn.email };
  if (anhang) paket.attachment = [{ name: anhang.name, content: alsBase64(anhang.inhalt) }];
  return paket;
}

/**
 * Der einzige Punkt, der wirklich hinausgeht. Ohne Schluessel wird nichts
 * versendet und nichts geworfen: die Reservierung selbst darf nie daran
 * scheitern, dass der Mailversand nicht eingerichtet oder gerade gestoert ist.
 */
export async function sendeMail(env, paket) {
  const schluessel = String(env?.BREVO_KEY || '');
  const absender = String(env?.BREVO_ABSENDER || '');
  if (!schluessel || !absender) return { ok: false, grund: 'nicht_eingerichtet' };
  try {
    const antwort = await fetch(BREVO, {
      method: 'POST',
      headers: { 'api-key': schluessel, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(paket),
      // Die Absage eines ganzen Mittags wartet auf das Ergebnis - aber nicht ewig.
      signal: AbortSignal.timeout(20000)
    });
    if (!antwort.ok) {
      // Brevos Fehlercode und -meldung nennen die Ursache ("sender not
      // valid", "invalid parameter") - ohne sie ist ein 400 stumm. Die
      // Meldung enthaelt keine Gaestedaten; zur Sicherheit gekuerzt.
      const fehler = await antwort.text().catch(() => '');
      console.error('Brevo abgelehnt', antwort.status, String(fehler).slice(0, 300));
      // Die Art des Fehlers (nicht der Text) geht zurueck: die Wirt-Ansicht
      // zeigt unter "Mailversand", woran es zuletzt lag (15.11.2026).
      let daten = null;
      try { daten = JSON.parse(fehler); } catch { daten = null; }
      return { ok: false, grund: 'abgelehnt', status: antwort.status,
        art: deuteBrevo(antwort.status, `${daten?.code || ''} ${daten?.message || (daten ? '' : fehler)}`) };
    }
    return { ok: true };
  } catch {
    return { ok: false, grund: 'netz' };
  }
}

/**
 * Es ist etwas frei geworden: die Meldung an den Ersten auf der Warteliste.
 * Sie reserviert nichts - sie oeffnet die Tuer. Gebucht wird ueber den
 * normalen Weg mit denselben Grenzen; wer zoegert, dem kommt der Naechste
 * zuvor, und genau das steht ehrlich drin.
 */
export function wartelisteFreiMail({ name, tag, personen, buchungsLink }) {
  const html = rahmen('Ein Tisch ist frei geworden', [
    kopf('Warteliste', 'Es ist etwas frei geworden!'),
    `<tr><td style="padding:12px 28px 4px;"><p style="margin:0;font:400 15px/1.6 Helvetica,Arial,sans-serif;color:#4a453d;">${escapeHtml(name)}, du stehst für ${escapeHtml(langesDatum(tag))} auf unserer Warteliste – und gerade ist Platz für ${personen} ${personen === 1 ? 'Person' : 'Personen'} frei geworden.</p></td></tr>`,
    knopf(buchungsLink, 'Jetzt reservieren'),
    `<tr><td style="padding:12px 28px 18px;"><p style="margin:0;font:400 13px/1.6 Helvetica,Arial,sans-serif;color:#8f887b;">Der Platz ist nicht reserviert – wer zuerst bucht, hat ihn. Klappt es nicht mehr, bleibt dein Eintrag auf der Liste.</p></td></tr>`
  ].join(''));
  return {
    betreff: `Frei geworden: ${langesDatum(tag)} mittags`,
    html,
    text: `${name}, für ${langesDatum(tag)} ist mittags Platz für ${mehrzahl(personen, 'Person', 'Personen')} frei geworden.\n\n`
      + `Jetzt reservieren: ${buchungsLink}\n\nDer Platz ist nicht reserviert – wer zuerst bucht, hat ihn.\n`
  };
}

/**
 * Der Tageszettel: eine Mail an den Wirt, werktags am Morgen. Der Tag auf
 * einen Blick, bevor die Tuer aufsperrt - und zugleich das Lebenszeichen des
 * Dienstes: bleibt diese Mail aus, klemmt etwas.
 */
export function tageszettelMail({ tag, reservierungen, personen, vorbestellungen, portionen, karteDa, warteliste, geschlossen }) {
  const amTisch = `${reservierungen} (${mehrzahl(personen, 'Person', 'Personen')})`;
  const mitgenommen = `${vorbestellungen} (${mehrzahl(portionen, 'Portion', 'Portionen')})`;
  const zeilen = [
    kopf('Tageszettel', langesDatum(tag)),
    zeile('Reservierungen', amTisch),
    zeile('Takeaway-Vorbestellungen', mitgenommen),
    zeile('Mittagskarte', karteDa ? 'liegt bereit' : 'FEHLT – bitte hochladen'),
  ];
  if (warteliste > 0) zeilen.push(zeile('Warteliste heute', String(warteliste)));
  if (geschlossen) zeilen.push(zeile('Achtung', 'Dieser Tag ist als GESCHLOSSEN markiert'));
  zeilen.push(`<tr><td style="padding:14px 28px 18px;"><p style="margin:0;font:400 12px/1.6 Helvetica,Arial,sans-serif;color:#8f887b;">Diese Mail kommt werktags um 8 Uhr, solange der Dienst läuft. Bleibt sie aus, bitte nachsehen.</p></td></tr>`);
  return {
    betreff: `Tageszettel ${langesDatum(tag)}: ${mehrzahl(reservierungen, 'Reservierung', 'Reservierungen')}, ${mehrzahl(vorbestellungen, 'Vorbestellung', 'Vorbestellungen')}${karteDa ? '' : ' – KARTE FEHLT'}`,
    html: rahmen('Tageszettel', zeilen.join('')),
    text: `Tageszettel ${langesDatum(tag)}\n\nReservierungen: ${amTisch}\n`
      + `Takeaway-Vorbestellungen: ${mitgenommen}\n`
      + `Mittagskarte: ${karteDa ? 'liegt bereit' : 'FEHLT'}\n`
      + (warteliste > 0 ? `Warteliste: ${warteliste}\n` : '')
      + (geschlossen ? 'ACHTUNG: Tag ist als geschlossen markiert\n' : '')
  };
}

/**
 * Der Wochenbericht am Freitagnachmittag: was die Woche gebracht hat, aus
 * Zahlen, die ohnehin da sind. Die Grundlage fuer Einkauf und Personalplan -
 * das, wofuer die teuren Werkzeuge ihre Premium-Stufe verlangen.
 */
export function wochenberichtMail({ von, bis, tage, gaeste, reservierungen, nichtDa, bestellungen, portionen, umsatz, bestseller }) {
  const alsGaeste = zahl => mehrzahl(zahl, 'Gast', 'Gäste');
  const alsPortionen = zahl => mehrzahl(zahl, 'Portion', 'Portionen');
  const zeilen = [
    kopf('Wochenbericht', `${langesDatum(von)} – ${langesDatum(bis)}`),
    zeile('Reservierungen', `${reservierungen} (${alsGaeste(gaeste)})`),
    zeile('Nicht erschienen', String(nichtDa)),
    zeile('Takeaway-Bestellungen', `${bestellungen} (${alsPortionen(portionen)}, ${preis(umsatz)})`),
  ];
  for (const eintragTag of tage) {
    zeilen.push(zeile(eintragTag.name, `${alsGaeste(eintragTag.gaeste)} · ${alsPortionen(eintragTag.portionen)} Takeaway`));
  }
  if (bestseller.length) {
    zeilen.push(`<tr><td style="padding:14px 28px 2px;"><p style="margin:0;font:800 11px/1.4 Helvetica,Arial,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#8c292b;">Bestseller</p></td></tr>`);
    for (const gericht of bestseller) zeilen.push(zeile(gericht.name, alsPortionen(gericht.portionen)));
  }
  return {
    betreff: `Wochenbericht: ${alsGaeste(gaeste)}, ${alsPortionen(portionen)} Takeaway`,
    html: rahmen('Wochenbericht', zeilen.join('')),
    text: `Wochenbericht ${von} bis ${bis}\n\nReservierungen: ${reservierungen} (${alsGaeste(gaeste)})\n`
      + `Nicht erschienen: ${nichtDa}\nTakeaway: ${mehrzahl(bestellungen, 'Bestellung', 'Bestellungen')}, ${alsPortionen(portionen)}, ${preis(umsatz)}\n`
      + tage.map(t => `${t.name}: ${alsGaeste(t.gaeste)}, ${alsPortionen(t.portionen)}`).join('\n')
      + (bestseller.length ? `\n\nBestseller:\n${bestseller.map(b => `${b.name}: ${b.portionen}`).join('\n')}` : '')
  };
}

// ---- Takeaway: zwei Mails ---------------------------------------------------
//
// Bestellt jemand online, bekommt er sofort den Beleg; das Haus bekommt die
// Bestellung zusaetzlich zur Wirt-Ansicht als Mail. (Eine dritte Mail bei
// "fertig" war gebaut und ist auf Wunsch vom 04.09. wieder raus - der Gast
// weiss seine Abholzeit, das reicht.) SMS war dafuer vorgesehen und ist aus.

const preis = wert => `€ ${Number(wert).toFixed(2).replace('.', ',')}`;
const postenZeilen = posten => (posten || []).map(p => `${p.menge}× ${p.name}`);
/* Mehrere Gerichte, jedes auf seiner Zeile. `zeile` schuetzt den Wert als
   Text - ein <br> darin kaeme als Buchstaben an, nicht als Umbruch. */
const essenZeile = (essen, was = 'Essen') => `<tr><td style="padding:2px 28px;"><p style="margin:0;font:400 15px/1.7 Helvetica,Arial,sans-serif;color:#11110f;">`
  + `<span style="color:#6a655c;">${escapeHtml(was)}:</span> ${essen.map(escapeHtml).join('<br>')}</p></td></tr>`;
const absatz = text => `<tr><td style="padding:12px 28px 4px;"><p style="margin:0;font:400 15px/1.7 Helvetica,Arial,sans-serif;color:#11110f;">${escapeHtml(text)}</p></td></tr>`;

/**
 * An den Gast: die Bestellung. Wortlaut vom Haus (06.10.2026): Dank,
 * Ueberblick (Speisen, Name, Telefon, E-Mail, Abholzeit, Bezahlart,
 * Gesamtpreis), Gruss. Die Nummer bleibt - am Tresen fragt man danach.
 */
export function bestellBestaetigung({ nummer, name, tag, zeit, posten, summe, vorbestellung, statusLink, telefon = '', email = '' }) {
  const wann = `${vorbestellung ? langesDatum(tag).toLowerCase() : 'heute'}, ca. ${zeit} Uhr`;
  const essen = postenZeilen(posten);
  const ueberblick = [
    ['bestellnummer', String(nummer)],
    ['name', name], ['telefon', telefon], ['e-mail', email],
    ['abholzeit', wann],
    ['bezahlart', 'bei der abholung, bar oder mit karte'],
    ['gesamtpreis', preis(summe)]
  ].filter(([, wert]) => wert);
  const html = rahmen('Bestellung angenommen', [
    kopf(`Takeaway · Nr. ${nummer}`, 'vielen dank für die bestellung!'),
    absatz('deine bestellung im überblick:'),
    essenZeile(essen, 'speisen'),
    ...ueberblick.map(([was, wert]) => zeile(was, wert)),
    zeile('abholort', '„wirtschaft“, bahnhofstraße 24, 6850 dornbirn'),
    absatz('wir bedanken uns für die bestellung & wünschen einen guten appetit!'),
    absatz('die „wirtschaft“ dornbirn'),
    `<tr><td style="padding:10px 28px 8px;"><p style="margin:0;font:400 12px/1.6 Helvetica,Arial,sans-serif;color:#8f887b;">`
      + `Etwas vergessen oder ein Sonderwunsch? Gerne anrufen: +43 5572 20 540.</p></td></tr>`
  ].join(''));
  return {
    betreff: `Danke für deine Bestellung – Nr. ${nummer}, ${wann}`,
    html,
    text: 'vielen dank für die bestellung!\n\ndeine bestellung im überblick:\n'
      + `${essen.join('\n')}\n`
      + ueberblick.map(([was, wert]) => `${was}: ${wert}`).join('\n')
      + '\nabholort: „wirtschaft“, bahnhofstraße 24, 6850 dornbirn\n'
      + '\nwir bedanken uns für die bestellung & wünschen einen guten appetit!\ndie „wirtschaft“ dornbirn\n'
      + 'Etwas vergessen? Gerne anrufen: +43 5572 20 540.\n'
  };
}

/** Ans Haus: die Bestellung, wie sie in der Wirt-Ansicht steht. */
export function neueBestellungMail({ nummer, name, telefon, tag, zeit, posten, summe, vorbestellung, eng, wirtLink }) {
  const essen = postenZeilen(posten);
  const html = rahmen('Neue Takeaway-Bestellung', [
    kopf(`Nr. ${nummer}`, `${name} · ${vorbestellung ? langesDatum(tag) : 'heute'}, ${zeit} Uhr${eng ? ' · Slot eng' : ''}`),
    essenZeile(essen),
    zeile('Summe', preis(summe)),
    zeile('Telefon', telefon),
    wirtLink ? knopf(wirtLink, 'Zur Wirt-Ansicht', '#244635') : ''
  ].join(''));
  return {
    betreff: `Takeaway Nr. ${nummer}: ${name}, ${zeit} Uhr – ${essen.join(', ')}`,
    html,
    text: `Neue Takeaway-Bestellung\n\nNr. ${nummer} · ${name}\n${vorbestellung ? langesDatum(tag) : 'heute'}, ${zeit} Uhr${eng ? ' (Slot eng)' : ''}\n\n`
      + `${essen.join('\n')}\nSumme: ${preis(summe)}\nTelefon: ${telefon}\n${wirtLink ? `\n${wirtLink}` : ''}`
  };
}

// ---- Warteliste fuer ausverkaufte Abende -----------------------------------

const langesDatumMitZeit = (tag, zeit) => `${tag ? langesDatum(tag) : 'noch offen'}${zeit ? `, ${zeit} Uhr` : ''}`;

/**
 * Die Aufnahme auf die Warteliste. Wortlaut vom Haus (06.10.2026): Dank,
 * ausverkauft, keine Garantie, Ueberblick je Abend (Veranstaltung, Datum,
 * Name, Telefon, E-Mail, Ticketkategorie, Anzahl). Der Austrag-Link bleibt -
 * ohne ihn waere die Liste ein Verteiler.
 */
export function eventWartelisteAufnahmeMail({ name, wege, austragLinks, telefon = '', email = '', personen = 0 }) {
  const anzahl = personen ? `${personen} ${personen === 1 ? 'ticket' : 'tickets'}` : '';
  const block = (weg, i) => {
    const felder = [
      ['veranstaltung', weg.titel],
      ['datum', langesDatumMitZeit(weg.datum, weg.zeit).toLowerCase()],
      ['name', name], ['telefon', telefon], ['e-mail', email],
      ['ticketkategorie', weg.kategorie || ''],
      ['anzahl', anzahl]
    ].filter(([, wert]) => wert);
    return { felder, austragen: austragLinks?.[i] || '' };
  };
  const bloecke = wege.map(block);
  const einleitung = 'vielen dank für deinen eintrag auf der warteliste. diese veranstaltung ist ausverkauft. '
    + 'du hast dir einen platz auf unserer warteliste gesichert – wir melden uns, falls wieder tickets verfügbar sind. '
    + 'bitte beachte, dass dies nicht garantiert werden kann.';
  const html = rahmen('Du stehst auf der Warteliste', [
    kopf('Warteliste', 'vielen dank für deinen eintrag!'),
    absatz(einleitung),
    absatz(bloecke.length === 1 ? 'dein eintrag im überblick:' : 'deine einträge im überblick:'),
    ...bloecke.map((b, i) => [
      i ? '<tr><td style="padding:10px 28px 0;"><hr style="border:0;border-top:1px solid #e6e0d4;margin:0;"></td></tr>' : '',
      ...b.felder.map(([was, wert]) => zeile(was, wert)),
      b.austragen ? `<tr><td style="padding:4px 28px 0;"><p style="margin:0;font:400 12px/1.6 Helvetica,Arial,sans-serif;color:#8f887b;"><a href="${escapeHtml(b.austragen)}" style="color:#8f887b;">von der warteliste austragen</a></p></td></tr>` : ''
    ].join('')),
    absatz('die „wirtschaft“ dornbirn'),
    `<tr><td style="padding:6px 28px 18px;"><p style="margin:0;font:400 12px/1.6 Helvetica,Arial,sans-serif;color:#8f887b;">Gekauft wird beim Ticketdienst – wer zuerst kommt, hat die Karten. Nach der Veranstaltung löschen wir deinen Eintrag von selbst.</p></td></tr>`
  ].join(''));
  const text = `${einleitung}\n\n${bloecke.length === 1 ? 'dein eintrag im überblick:' : 'deine einträge im überblick:'}\n\n`
    + bloecke.map(b => b.felder.map(([was, wert]) => `${was}: ${wert}`).join('\n') + (b.austragen ? `\naustragen: ${b.austragen}` : '')).join('\n\n')
    + '\n\ndie „wirtschaft“ dornbirn\n';
  return { betreff: `Warteliste: ${wege.length === 1 ? wege[0].titel : `${wege.length} Abende vorgemerkt`}`, html, text };
}

/**
 * Es gibt wieder Karten. Die Mail oeffnet die Tuer zum Ticketdienst - und
 * traegt zwei Antworten, damit der Wirt weiss, was daraus wurde: "habe
 * gebucht" und "brauche keine mehr". Beide lassen den Eintrag stehen;
 * loeschen kann ihn der dritte Link - die Eventseite sagt zu, dass er in
 * jeder Mail steht. Alle drei fragen auf der Seite einmal nach.
 */
export function eventWartelisteFreiMail({ name, titel, datum, zeit, personen, ticketUrl, gebuchtLink, keinBedarfLink, austragLink = '', hinweis = '' }) {
  const wann = langesDatumMitZeit(datum, zeit);
  const html = rahmen('Es gibt wieder Karten', [
    kopf('Warteliste', 'Es gibt wieder Karten!'),
    `<tr><td style="padding:12px 28px 4px;"><p style="margin:0;font:400 15px/1.6 Helvetica,Arial,sans-serif;color:#4a453d;">${escapeHtml(name)}, du stehst für <b>${escapeHtml(titel)}</b> (${escapeHtml(wann)}) auf unserer Warteliste – und gerade sind wieder Karten da${personen ? `, du wolltest ${personen} ${personen === 1 ? 'Karte' : 'Karten'}` : ''}.</p>${hinweis ? `<p style="margin:10px 0 0;font:400 15px/1.6 Helvetica,Arial,sans-serif;color:#4a453d;">${escapeHtml(hinweis)}</p>` : ''}</td></tr>`,
    ticketUrl ? knopf(ticketUrl, 'Jetzt Karten kaufen') : '',
    `<tr><td style="padding:16px 28px 4px;"><p style="margin:0;font:400 13px/1.6 Helvetica,Arial,sans-serif;color:#4a453d;">Sag uns kurz Bescheid, damit wir die Liste sauber halten:</p></td></tr>`,
    `<tr><td style="padding:8px 28px 4px;"><a href="${escapeHtml(gebuchtLink)}" style="display:inline-block;margin:0 8px 8px 0;padding:11px 18px;border:1px solid #244635;color:#244635;font:800 11px/1 Helvetica,Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase;text-decoration:none;border-radius:999px;">Ich habe gebucht</a><a href="${escapeHtml(keinBedarfLink)}" style="display:inline-block;margin:0 0 8px;padding:11px 18px;border:1px solid #8f887b;color:#6a655c;font:800 11px/1 Helvetica,Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase;text-decoration:none;border-radius:999px;">Brauche keine mehr</a></td></tr>`,
    `<tr><td style="padding:12px 28px 18px;"><p style="margin:0;font:400 13px/1.6 Helvetica,Arial,sans-serif;color:#8f887b;">Die Karten sind nicht reserviert – wer zuerst kauft, hat sie. Klappt es nicht mehr, bleibt dein Eintrag auf der Liste.${austragLink ? ` <a href="${escapeHtml(austragLink)}" style="color:#8f887b;">von der warteliste austragen</a>` : ''}</p></td></tr>`
  ].join(''));
  return {
    betreff: `Wieder Karten: ${titel} · ${datum ? langesDatum(datum) : ''}`.trim(),
    html,
    text: `${name}, für ${titel} (${wann}) sind wieder Karten da.\n\n`
      + (ticketUrl ? `Jetzt kaufen: ${ticketUrl}\n\n` : '')
      + (hinweis ? `${hinweis}\n\n` : '')
      + `Ich habe gebucht: ${gebuchtLink}\nBrauche keine mehr: ${keinBedarfLink}\n\n`
      + 'Die Karten sind nicht reserviert - wer zuerst kauft, hat sie.\n'
      + (austragLink ? `Von der Warteliste austragen: ${austragLink}\n` : '')
  };
}

/**
 * Anfragen von Locations (Feste & Catering) und Agentur (01.10.). Vorher
 * oeffneten beide Formulare nur das Mailprogramm des Gastes - ohne
 * Bestaetigung, und ohne Mailprogramm am Handy ging die Anfrage verloren.
 */
const ANFRAGE_ART = {
  feste: { wort: 'Feste & Catering', dank: 'Eure Anfrage für ein Fest oder Catering ist bei uns angekommen.' },
  agentur: { wort: 'Künstler & Agentur', dank: 'Eure Anfrage an unsere Agentur ist bei uns angekommen.' }
};

/** An das Haus: die Anfrage, "Antworten" geht direkt an den Gast. */
export function anfrageAnsHaus({ art, betreff, name, email, telefon, zeilen }) {
  const was = ANFRAGE_ART[art]?.wort || 'Anfrage';
  const html = rahmen(`Neue Anfrage · ${was}`, [
    kopf(`Neue Anfrage · ${was}`, betreff),
    ...zeilen.map(z => absatz(z)),
    absatz(`Von: ${name} · ${email}${telefon ? ` · ${telefon}` : ''}`),
    absatz('Einfach auf diese Mail antworten – die Antwort geht direkt an den Gast. Der Gast hat eine automatische Bestätigung bekommen.')
  ].join(''));
  return {
    betreff: `Anfrage ${was}: ${betreff}`,
    html,
    text: `Neue Anfrage · ${was}\n${betreff}\n\n${zeilen.join('\n')}\n\nVon: ${name} · ${email}${telefon ? ` · ${telefon}` : ''}\n\nAuf diese Mail antworten = Antwort an den Gast.\n`
  };
}

/** An den Gast: die automatische Bestaetigung mit seinen eigenen Angaben. */
export function anfrageBestaetigung({ art, name, zeilen }) {
  const dank = ANFRAGE_ART[art]?.dank || 'Eure Anfrage ist bei uns angekommen.';
  const html = rahmen('Danke für eure Anfrage', [
    kopf('Anfrage erhalten', `Danke, ${name}!`),
    absatz(dank),
    absatz('Wir schauen sie uns persönlich an und melden uns bei euch. Hier noch einmal, was ihr uns geschickt habt:'),
    ...zeilen.map(z => absatz(z)),
    absatz('Fragen zwischendurch? Einfach auf diese Mail antworten oder anrufen: +43 664 230 65 87.'),
    absatz('Herzliche Grüße aus der „wirtschaft“ – Emma & Eugen')
  ].join(''));
  return {
    betreff: 'Danke für eure Anfrage – „wirtschaft“ Dornbirn',
    html,
    text: `Danke, ${name}!\n\n${dank}\nWir schauen sie uns persönlich an und melden uns bei euch.\n\nEure Angaben:\n${zeilen.join('\n')}\n\nFragen? Auf diese Mail antworten oder anrufen: +43 664 230 65 87.\n\nHerzliche Grüße aus der „wirtschaft“ – Emma & Eugen\n`
  };
}
