// Der Postausgang des Testdienstes (28.12.2026).
//
// Wozu: unter der Testadresse soll alles laufen wie im Original - auch die
// Mails. Nur darf dort nie ein Gast Post bekommen, weil jemand etwas
// ausprobiert. Bis hierher baute und verschickte der Testdienst deshalb gar
// keine, und niemand konnte vor dem Umzug sehen, was ein Gast bekommt.
//
// Jetzt baut er jede Mail genau wie der echte Dienst: derselbe Text, derselbe
// Absender, derselbe Kalendereintrag. Und dann:
//   1. Sie liegt hier. Die Wirt-Ansicht listet sie unter "haus -> Mailversand",
//      jede laesst sich oeffnen, und ihre Links gehen.
//   2. Hat das Haus dort Schluessel und Postfach eingetragen (derselbe Weg wie
//      im Original, mailversand.mjs), geht sie zusaetzlich wirklich hinaus -
//      aber nur an dieses EINE Postfach, nie an die Adresse, die draufsteht.
//
// Den echten Dienst betrifft das nicht: er hat keinen Postausgang und bewahrt
// keine Mail auf (wrangler.jsonc: MAILVERSAND_EINRICHTEN "ja" statt "probe").
//
// Diese Datei ist rein: kein Speicher, kein Netz.

import { escapeHtml } from './mail.mjs';

/** So viele Mails bleiben hoechstens liegen, und hoechstens so viele Tage. */
export const POST_HOECHSTENS = 40;
export const POST_TAGE = 14;

/**
 * So viele gehen am Tag hoechstens an das Postfach. Das Brevo-Konto des Hauses
 * hat ein Tageskontingent, und das gehoert den echten Gaesten: wer auf der
 * Testseite hundertmal bucht, darf es nicht aufbrauchen.
 */
export const POST_JE_TAG = 40;

/** Dieselbe Mail an das eine Postfach - ohne Kopie, sonst unveraendert. */
export function anPostfach(paket, postfach) {
  const { cc, ...rest } = paket;
  return { ...rest, to: [{ ...paket.to[0], email: postfach }] };
}

/** Eine Zeile fuer die Liste: wer, an wen, worum es geht. Der Inhalt steht auf der Seite dahinter. */
export const postZeile = ({ id, zeit, paket, hinaus }) => ({
  id, zeit, hinaus,
  von: paket.sender.email, an: paket.to[0].email, betreff: paket.subject,
  anhang: paket.attachment?.[0]?.name || ''
});

/** Die Mail als Seite: oben, was ein Mailprogramm im Kopf zeigt, darunter genau das, was ankommt. */
export function postSeite({ id, paket }) {
  const adresse = ({ email, name }) => `${name ? `${name} · ` : ''}${email}`;
  const anhang = paket.attachment?.[0]?.name;
  const kopf = [
    ['von', adresse(paket.sender)],
    ['an', adresse(paket.to[0])],
    ...(paket.cc ? [['kopie', adresse(paket.cc[0])]] : []),
    ...(paket.replyTo ? [['antworten an', adresse(paket.replyTo)]] : []),
    ['betreff', paket.subject]
  ].map(([was, wert]) => `${was}: ${escapeHtml(wert)}`);
  if (anhang) kopf.push(`anhang: <a href="/post/${escapeHtml(id)}/anhang" style="color:#6a655c;">${escapeHtml(anhang)}</a>`);
  const block = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto 16px;"><tr>'
    + `<td style="padding:0 28px;font:400 13px/1.7 Helvetica,Arial,sans-serif;color:#6a655c;overflow-wrap:anywhere;">${kopf.join('<br>')}</td></tr></table>`;
  return paket.htmlContent.replace(/<body[^>]*>/, treffer => `${treffer}${block}`);
}
