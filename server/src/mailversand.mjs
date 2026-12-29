// Den Mailversand selbst umstellen (15.11.2026).
//
// Wozu: Bis hierher verschickt der Dienst ueber das Brevo-Konto von Jonas.
// Schluessel (BREVO_KEY) und Absender (BREVO_ABSENDER) stehen als Geheimnisse
// im Cloudflare-Konto, in dem der Dienst laeuft - an die kommt das Haus nicht
// heran. Das Haus hat ein eigenes Brevo-Konto (Sarah, Anfang November). Damit
// es den Versand selbst umstellen kann, ohne Zugang zu Cloudflare und ohne den
// Schluessel jemandem zu schicken, nimmt der Dienst ihn in der Wirt-Ansicht
// entgegen (Reiter haus, "Mailversand").
//
// Die Regel, die alles traegt: Schluessel und Absender wechseln GEMEINSAM und
// erst, wenn Brevo bewiesen hat, dass es klappt. Mit dem Schluessel des Hauses
// und dem alten Absender verschickte Brevo nichts (die alte Adresse gehoert
// nicht zu diesem Konto) - mit dem alten Schluessel und den neuen Absendern
// ebenso wenig. Deshalb in drei Schritten:
//
//   1. pruefen   - Schluessel gueltig? Beide Domains beglaubigt? Wenn nicht,
//                  beglaubigt der Dienst sie selbst bei Brevo (seit
//                  15.11.2026 - die Eintraege bei Hetzner stehen schon, es
//                  fehlte nur Sarahs Klick). Von jeder der fuenf Adressen eine
//                  Testmail an eine Adresse, die das Haus angibt - von Brevo
//                  angenommen? Am laufenden Versand aendert sich dabei NICHTS.
//   2. umstellen - erst, wenn im Postfach alle Testmails angekommen sind.
//                  Dann gelten der neue Schluessel und alle neuen Absender
//                  auf einmal.
//   3. zurueck   - ein Knopf, und es gilt wieder, was in Cloudflare steht.
//
// Seit 28.12.2026 haelt eugen.family das nicht mehr auf. Von dieser Domain
// kommen nur zwei der fuenf Absender (Warteliste fuers Kulturhaus, Terminliste).
// Fehlt sie bei Brevo noch, gehen deren Mails vorerst vom Hausabsender hinaus,
// Antworten kommen trotzdem bei den Richtigen an (mitErsatz), und der Dienst
// sieht jede Nacht nach, ob sie so weit ist (pruefeSpaeter).
//
// Der Schluessel liegt danach in einer eigenen Tabelle des Dienstes, die in
// keine Sicherungsdatei wandert (siehe sicherung.mjs), und kommt in keiner
// Antwort des Dienstes je wieder heraus - nur seine letzten vier Zeichen, damit
// man zwei Schluessel auseinanderhalten kann.
//
// Diese Datei ist rein: kein Speicher, kein Dienst. Gespraechspartner (fetch)
// und Paketbauer werden hereingereicht, damit das Pruefskript alles ohne Netz
// durchspielen kann (scripts/check-mailversand.mjs).

import { brevoPaket, deuteBrevo, escapeHtml } from './mail.mjs';

export { deuteBrevo };

export const BREVO_API = 'https://api.brevo.com/v3';

/** Die beiden Domains des Hauses. */
export const HAUS_DOMAINS = Object.freeze(['wirtschaft-dornbirn.at', 'eugen.family']);

/** Ohne sie geht nichts: von ihr kommt, was jeder Gast bekommt - Reservierung, Bestellung, Absage. */
export const PFLICHT_DOMAIN = HAUS_DOMAINS[0];

const domainVon = email => String(email || '').split('@')[1] || '';

/**
 * Die Absender aus dem Hausentscheid (docs/mailadressen-entscheidung.md,
 * Abschnitt 5). "haupt" ist der Hausabsender fuer alles ohne eigenen Zweck:
 * Tageszettel, Wochenbericht, Wochenkarte, Anfragen, Rueckfragen zur
 * Mittagskarte. scripts/check-absender.mjs haelt die Liste und das Dokument
 * gleich.
 */
export const HAUS_ABSENDER = Object.freeze({
  haupt: 'willkommen@wirtschaft-dornbirn.at',
  service: 'service@wirtschaft-dornbirn.at',
  warteliste: 'veranstaltungen@wirtschaft-dornbirn.at',
  kulturhaus: 'tickets@eugen.family',
  events: 'uri@eugen.family'
});

/** Der Name, den Brevo neben der Adresse zeigt - derselbe wie im Betrieb (brevoPaket). */
export const ABSENDER_NAME = 'Wirtschaft Dornbirn';

/**
 * Von JEDER Adresse eine Testmail - nicht nur eine je Domain. Brevo prueft
 * den Absender je Adresse: eine fehlende stuende sonst erst im Betrieb fest,
 * mit der ersten Reservierungsbestaetigung, die nicht ankommt. Und im
 * Postfach sieht das Haus bei jeder Mail, ob wirklich diese Adresse als
 * Absender dasteht (Brevo ersetzt eine unzulaessige sonst stillschweigend).
 */
export const TEST_ABSENDER = Object.freeze([
  HAUS_ABSENDER.haupt, HAUS_ABSENDER.service, HAUS_ABSENDER.warteliste, HAUS_ABSENDER.kulturhaus, HAUS_ABSENDER.events
].map(email => ({ email, name: ABSENDER_NAME })));

/** So lange reicht eine bestandene Pruefung zum Umstellen. */
export const PRUEFUNG_GILT_MS = 2 * 60 * 60 * 1000;

/** Hoechstens so viele Pruefungen mit Testmails je Stunde - jede verschickt fuenf Mails. */
export const PRUEFUNGEN_JE_STUNDE = 6;

/**
 * Hoechstens so viele Anfragen bei Brevo je Stunde. Ein falsch kopierter
 * Schluessel verschickt nichts und zaehlt deshalb nicht gegen die sechs
 * Pruefungen mit Testmails - nur gegen diese Grenze.
 */
export const VERSUCHE_JE_STUNDE = 30;

/**
 * Welcher Absender des Hauses fuer welchen Zweck. Dieselbe Regel nutzt der
 * Dienst fuer jede Mail (#absender, #hausAbsender, Terminliste) - hier rein,
 * damit das Pruefskript jede Zuordnung einzeln pruefen kann.
 *
 * @param zweck 'service' | 'warteliste' | 'events' | 'haupt'
 * @param haus  bei 'warteliste': 'kulturhaus' oder 'wirtschaft'
 */
export function absenderFuer(eigen, zweck, haus = 'wirtschaft') {
  if (zweck === 'warteliste') return haus === 'kulturhaus' ? eigen.kulturhaus : eigen.warteliste;
  if (zweck === 'service') return eigen.service;
  if (zweck === 'events') return eigen.events;
  return eigen.haupt;
}

/**
 * Was das Haus eingefuegt hat. Leerzeichen und Zeilenumbrueche kommen beim
 * Kopieren gern mit und gehoeren nie zu einem Schluessel. Ein SMTP-Schluessel
 * (xsmtpsib-) sieht aehnlich aus, taugt fuer die Schnittstelle aber nicht -
 * der haeufigste Griff daneben, deshalb mit eigenem Grund.
 */
export function liesSchluessel(roh) {
  const text = String(roh ?? '').replace(/\s+/g, '');
  if (!text) return { ok: false, grund: 'leer' };
  if (/^xsmtpsib-/i.test(text)) return { ok: false, grund: 'smtp_schluessel' };
  if (text.length < 20 || text.length > 300 || !/^[\x21-\x7e]+$/.test(text)) return { ok: false, grund: 'form' };
  return { ok: true, schluessel: text };
}

/** Die Adresse, an die die Testmails gehen. */
export function liesAdresse(roh) {
  const an = String(roh ?? '').trim().toLowerCase();
  if (an.length > 200 || !/^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[a-z]{2,}$/.test(an)) return { ok: false, grund: 'an' };
  return { ok: true, an };
}

/** Die letzten vier Zeichen - genug, um zwei Schluessel zu unterscheiden. */
export const schluesselEnde = schluessel => {
  const text = String(schluessel || '');
  return text.length >= 8 ? `…${text.slice(-4)}` : '';
};

/**
 * Fehlt eine Domain des Hauses bei Brevo noch, kommt ihre Mail vom
 * Hausabsender - und "Antworten" geht an die eigentliche Adresse. Brevo
 * verschickte von ihr sonst nichts oder unter einem fremden Namen.
 */
export function mitErsatz(paket, einrichtung) {
  const eigentlich = paket.sender.email;
  if (!einrichtung?.ersatz.includes(domainVon(eigentlich))) return paket;
  return { ...paket, sender: { ...paket.sender, email: einrichtung.absender.haupt }, replyTo: paket.replyTo || { email: eigentlich } };
}

/** Von welcher Adresse die Mails je Zweck gerade wirklich kommen. */
export const wirksameAbsender = einrichtung => Object.fromEntries(Object.entries(einrichtung.absender)
  .map(([zweck, email]) => [zweck, einrichtung.ersatz.includes(domainVon(email)) ? einrichtung.absender.haupt : email]));

/** Ein Aufruf bei Brevo. Wirft nie; ein Netzfehler ist ein Grund wie jeder andere. */
export async function brevoRuf(schluessel, pfad, { methode = 'GET', koerper = null, fetchImpl = fetch } = {}) {
  const kopf = { 'api-key': String(schluessel || ''), accept: 'application/json' };
  if (koerper) kopf['content-type'] = 'application/json';
  try {
    const antwort = await fetchImpl(`${BREVO_API}${pfad}`, {
      method: methode,
      headers: kopf,
      body: koerper ? JSON.stringify(koerper) : undefined,
      signal: AbortSignal.timeout(20000)
    });
    const text = await antwort.text().catch(() => '');
    let daten = null;
    try { daten = text ? JSON.parse(text) : null; } catch { daten = null; }
    if (antwort.ok) return { ok: true, status: antwort.status, daten };
    const meldung = `${daten?.code || ''} ${daten?.message || (daten ? '' : text)}`;
    // eindeutig: Brevos Text allein nennt den Grund - nicht nur der Statuscode.
    return { ok: false, status: antwort.status, daten: null, grund: deuteBrevo(antwort.status, meldung),
      eindeutig: deuteBrevo(0, meldung) !== 'brevo_fehler' };
  } catch {
    return { ok: false, status: 0, daten: null, grund: 'netz' };
  }
}

/** Wem das Brevo-Konto gehoert - so, wie Brevo es nennt. */
export function kontoKurz(daten) {
  if (!daten || typeof daten !== 'object') return null;
  const person = [daten.firstName, daten.lastName].filter(Boolean).join(' ');
  const name = String(daten.companyName || person || '').trim().slice(0, 80);
  const email = String(daten.email || '').trim().toLowerCase().slice(0, 120);
  return name || email ? { name, email } : null;
}

/** Stehen beide Domains im Konto, und sind sie beglaubigt? */
export function bewerteDomains(daten) {
  const liste = Array.isArray(daten?.domains) ? daten.domains : null;
  if (!liste) return null;
  return HAUS_DOMAINS.map(name => {
    const eintrag = liste.find(d => String(d?.domain_name || '').trim().toLowerCase() === name);
    return { name, da: Boolean(eintrag), beglaubigt: eintrag?.authenticated === true };
  });
}

/**
 * Was eine Pruefung sicher beendet, egal bei welchem Schritt: Schluessel
 * unbekannt (laut Brevos Text, nicht nur laut Statuscode), IP-Sperre, Konto
 * nicht freigeschaltet oder gesperrt, Netz, Stoerung, Bremse. Alles andere
 * entscheiden die naechsten Schritte.
 */
const ENDGUELTIG = Object.freeze(['ip_gesperrt', 'konto_nicht_freigeschaltet', 'konto_gesperrt', 'netz', 'brevo_stoerung', 'zu_viele']);
export const istEndgueltig = r => ENDGUELTIG.includes(r?.grund) || (r?.grund === 'schluessel_ungueltig' && Boolean(r?.eindeutig));

/** Brevos Eintraege einer Domain, so benannt wie bei Hetzner und in der Anleitung. */
const EINTRAG_NAMEN = Object.freeze([[/brevo/i, 'Brevo-Code'], [/dkim/i, 'DKIM'], [/dmarc/i, 'DMARC'], [/spf/i, 'SPF']]);

/**
 * Welche Eintraege Brevo bei einer Domain noch vermisst
 * (GET /senders/domains/{domain}: je Eintrag "status"). Nur was Brevo
 * ausdruecklich als falsch meldet - eine fehlende Angabe ist keine Luecke.
 */
export function dnsLuecken(daten) {
  const eintraege = daten?.dns_records;
  if (!eintraege || typeof eintraege !== 'object') return [];
  const luecken = [];
  for (const [name, eintrag] of Object.entries(eintraege)) {
    if (!eintrag || typeof eintrag !== 'object' || eintrag.status !== false) continue;
    const bekannt = EINTRAG_NAMEN.find(([muster]) => muster.test(name));
    const lesbar = bekannt ? bekannt[1] : String(name).replace(/[^\w.-]/g, '').slice(0, 30);
    if (lesbar && !luecken.includes(lesbar)) luecken.push(lesbar);
  }
  return luecken;
}

/**
 * Eine Domain des Hauses, die im Konto steht, aber noch nicht beglaubigt ist,
 * beglaubigt der Dienst selbst (seit 15.11.2026) - derselbe Schritt wie der
 * Knopf "Diese E-Mail-Domain authentifizieren" in Brevo: Brevo prueft die
 * Eintraege, die bei Hetzner schon stehen. Am DNS aendert sich nichts, am
 * laufenden Versand auch nicht. Der Schluessel braucht dafuer bei "Account"
 * das Recht "Read/write" (Brevo: account:write deckt /senders/domains).
 *
 * Klappt es nicht, fragt der Dienst nach, welcher Eintrag fehlt - damit die
 * Wirt-Ansicht ihn beim Namen nennen kann. Nur die beiden Hausdomains; eine
 * andere beglaubigt dieser Weg nie.
 *
 * @returns {{ beglaubigt: boolean, grund?: string, fehlt?: string[], endgueltig?: boolean }}
 */
export async function beglaubigeDomain(schluessel, name, { fetchImpl = fetch } = {}) {
  if (!HAUS_DOMAINS.includes(name)) return { beglaubigt: false, grund: 'nicht_beglaubigt' };
  const pfad = `/senders/domains/${encodeURIComponent(name)}`;
  const versuch = await brevoRuf(schluessel, `${pfad}/authenticate`, { methode: 'PUT', fetchImpl });
  if (!versuch.ok) {
    if (istEndgueltig(versuch)) return { beglaubigt: false, grund: versuch.grund, endgueltig: true };
    // Derselbe Schluessel hat Konto und Domains eben lesen duerfen: wird er
    // beim Schreiben abgewiesen, steht "Account" nicht auf "Read/write" -
    // auch wenn Brevo das nicht in Worte fasst.
    if (versuch.grund === 'keine_berechtigung' || versuch.status === 401 || versuch.status === 403) {
      return { beglaubigt: false, grund: 'darf_nicht_beglaubigen' };
    }
  }
  // Nachsehen, was Brevo jetzt fuehrt - auch nach einem "geklappt". Es gilt
  // nur "authenticated: true"; sonst nennt Brevo je Eintrag, was fehlt.
  const stand = await brevoRuf(schluessel, pfad, { fetchImpl });
  if (stand.ok && stand.daten?.authenticated === true) return { beglaubigt: true };
  if (!stand.ok && istEndgueltig(stand)) return { beglaubigt: false, grund: stand.grund, endgueltig: true };
  // Brevo hat "beglaubigt" gesagt und laesst sich nur nicht nachfragen: dann
  // gilt seine Antwort - die Testmails pruefen den Versand ohnehin.
  if (versuch.ok && !stand.ok) return { beglaubigt: true };
  // Brevo kennt sie gar nicht (mehr): da hilft kein Warten, sie gehoert neu angelegt.
  if (stand.status === 404) return { beglaubigt: false, grund: 'domain_fehlt' };
  const fehlt = stand.ok ? dnsLuecken(stand.daten) : [];
  return fehlt.length ? { beglaubigt: false, grund: 'dns_unvollstaendig', fehlt } : { beglaubigt: false, grund: 'nicht_beglaubigt' };
}

/**
 * Die Testmail. Sie erklaert sich selbst - falls sie jemand anderer liest.
 * Mit `nachtrag` ist es die fuer eine Domain, die erst nach dem Umstellen so
 * weit war: da gibt es nichts mehr zu druecken.
 */
export function testMail({ absender, nummer, gesamt, konto, nachtrag = false }) {
  // Betreff nennt den Absender: so lassen sich fuenf Mails im Postfach abhaken.
  const wessen = konto?.name ? `„${konto.name}“` : 'eures Hauses';
  const absaetze = [
    `Diese Testmail kommt von ${absender}. Steht oben als Absender genau diese Adresse? Dann ist sie in Ordnung.`,
    ...(nachtrag ? [
      `Die Domain ${domainVon(absender)} ist jetzt auch im Brevo-Konto ${wessen} freigeschaltet. Nimmt Brevo alle ${gesamt} Testmails an, kommen ihre Mails ab sofort von der eigenen Adresse.`,
      'Es ist nichts weiter zu tun, und diese Mail braucht keine Antwort.'
    ] : [
      `Der Dienst der Webseite hat sie über das Brevo-Konto ${wessen} verschickt, um zu prüfen, ob der Versand klappt. Am laufenden Versand hat sich dabei noch nichts geändert.`,
      `Sind alle ${gesamt} Testmails angekommen, drückt in der Wirt-Ansicht unter „haus → Mailversand“ auf „jetzt umstellen“. Diese Mail braucht keine Antwort.`
    ])
  ];
  return {
    betreff: `Testmail ${nummer} von ${gesamt} – Absender ${absender}`,
    text: `${absaetze.join('\n\n')}\n`,
    html: `<!doctype html><html lang="de"><body style="margin:0;padding:24px;background:#f3efe6;">`
      + absaetze.map(a => `<p style="margin:0 0 14px;font:400 15px/1.6 Helvetica,Arial,sans-serif;color:#11110f;">${escapeHtml(a)}</p>`).join('')
      + '</body></html>'
  };
}

/**
 * Was bei eugen.family warten kann: alles, was bei Brevo oder im DNS liegt.
 * Brevos eigene Eintraege fuer diese Domain gab es seit 18.11.2026 wochenlang
 * nicht - und solange kam jede Reservierungsbestaetigung von einer privaten
 * Adresse. Was am Schluessel liegt, haelt weiter auf: das behebt das Haus in
 * einer Minute.
 */
const KANN_WARTEN = Object.freeze(['domain_fehlt', 'dns_unvollstaendig', 'nicht_beglaubigt']);

/** Je Absenderadresse eine Testmail. Bricht bei der ersten ab, die Brevo nicht annimmt. */
async function schickeTestmails({ schluessel, an, absender, konto, nachtrag, fetchImpl }) {
  const schritte = [];
  for (const [i, { email, name }] of absender.entries()) {
    const inhalt = testMail({ absender: email, nummer: i + 1, gesamt: absender.length, konto, nachtrag });
    const paket = brevoPaket({ absender: email, absenderName: name, an, betreff: inhalt.betreff, html: inhalt.html, text: inhalt.text });
    const versand = await brevoRuf(schluessel, '/smtp/email', { methode: 'POST', koerper: paket, fetchImpl });
    schritte.push({ was: 'testmail', absender: email, ok: versand.ok, grund: versand.ok ? null : versand.grund });
    if (!versand.ok) return { grund: versand.grund, schritte };
  }
  return { grund: null, schritte };
}

/**
 * Die Pruefung. Sie aendert nichts am laufenden Versand - sie schickt nur die
 * Testmails und sagt, ob und woran es scheitert. Einzig im Brevo-Konto des
 * Hauses kann sie etwas tun: eine Domain beglaubigen, die dort steht, aber
 * noch nicht beglaubigt ist (beglaubigeDomain) - Sarahs Klick, ohne Sarah.
 *
 * Fehlen dem Schluessel die Rechte, das Konto oder die Domains zu lesen (ein
 * eingeschraenkter Schluessel), entscheiden die Testmails allein: nimmt Brevo
 * sie von allen Adressen an, ist der Versand bewiesen - und das Haus sieht im
 * Postfach, ob jede mit ihrem richtigen Absender ankam.
 *
 * `ersatz`: Domains, die noch fehlen und trotzdem nichts aufhalten (KANN_WARTEN).
 *
 * @returns {{ ok: boolean, grund?: string, schritte: object[], konto: object|null, domains: object[]|null, ersatz?: string[] }}
 */
export async function pruefeVersand({ schluessel, an, fetchImpl = fetch, vorDemVersand = null }) {
  const schritte = [];
  const ende = (grund, extra = {}) => ({ ok: false, grund, schritte, konto: extra.konto ?? null, domains: extra.domains ?? null });
  // Konto und Domains lesen darf ein eingeschraenkter Schluessel womoeglich
  // nicht (Recht "Account" auf "None"). Deshalb bricht hier nur ab, was sicher
  // ist (istEndgueltig). Alles andere entscheiden die Testmails.
  const endgueltig = istEndgueltig;

  const konto = await brevoRuf(schluessel, '/account', { fetchImpl });
  if (!konto.ok && endgueltig(konto)) {
    schritte.push({ was: 'schluessel', ok: false, grund: konto.grund });
    return ende(konto.grund);
  }
  const kontoInfo = konto.ok ? kontoKurz(konto.daten) : null;
  schritte.push({ was: 'schluessel', ok: true, konto: kontoInfo });

  const domainAntwort = await brevoRuf(schluessel, '/senders/domains', { fetchImpl });
  let domains = null;
  const ersatz = [];
  if (domainAntwort.ok) {
    domains = bewerteDomains(domainAntwort.daten);
    if (!domains) {
      schritte.push({ was: 'domains', ok: false, grund: 'brevo_fehler' });
      return ende('brevo_fehler', { konto: kontoInfo });
    }
    for (const d of domains) {
      // Im Konto, aber nicht beglaubigt: der Dienst beglaubigt selbst.
      if (d.da && !d.beglaubigt) {
        const b = await beglaubigeDomain(schluessel, d.name, { fetchImpl });
        if (b.endgueltig) {
          schritte.push({ was: 'domain', name: d.name, ok: false, grund: b.grund });
          return ende(b.grund, { konto: kontoInfo, domains });
        }
        if (b.beglaubigt) Object.assign(d, { beglaubigt: true, eben: true });
        else Object.assign(d, { grund: b.grund, fehlt: b.fehlt || [] });
      }
      if (!d.beglaubigt && !d.grund) d.grund = 'domain_fehlt';
      const wartet = !d.beglaubigt && d.name !== PFLICHT_DOMAIN && KANN_WARTEN.includes(d.grund);
      if (wartet) ersatz.push(d.name);
      // ok: null - nicht in Ordnung, aber auch kein Hindernis.
      const schritt = { was: 'domain', name: d.name, ok: wartet ? null : d.beglaubigt, grund: d.beglaubigt ? null : d.grund };
      if (d.eben) schritt.eben = true;
      if (d.fehlt?.length) schritt.fehlt = d.fehlt;
      schritte.push(schritt);
    }
    const offen = domains.filter(d => !d.beglaubigt && !ersatz.includes(d.name)).map(d => d.grund);
    if (offen.length) {
      // Was am Schluessel liegt, zuerst: es zu beheben, hilft bei beiden Domains.
      const grund = ['darf_nicht_beglaubigen', 'domain_fehlt', 'dns_unvollstaendig', 'nicht_beglaubigt'].find(g => offen.includes(g)) || offen[0];
      return ende(grund, { konto: kontoInfo, domains });
    }
  } else if (endgueltig(domainAntwort)) {
    schritte.push({ was: 'domains', ok: false, grund: domainAntwort.grund });
    return ende(domainAntwort.grund, { konto: kontoInfo });
  } else {
    schritte.push({ was: 'domains', ok: null, grund: 'keine_berechtigung' });
  }

  // Erst jetzt gehen Mails hinaus - und nur, wenn die Grenze es erlaubt.
  if (vorDemVersand && !(await vorDemVersand())) return ende('zu_oft', { konto: kontoInfo, domains });

  const mails = await schickeTestmails({
    schluessel, an, konto: kontoInfo, fetchImpl, absender: TEST_ABSENDER.filter(({ email }) => !ersatz.includes(domainVon(email)))
  });
  schritte.push(...mails.schritte);
  // Ohne das Recht "Account" weiss der Dienst nicht, dass eugen.family noch
  // fehlt, und verlangt sie. Mit dem Recht ginge es ohne sie: dann ist das der
  // Handgriff, nicht die Domain.
  if (mails.grund) return ende(!domains && mails.grund === 'absender_ungueltig' ? 'keine_berechtigung' : mails.grund, { konto: kontoInfo, domains });
  return { ok: true, schritte, konto: kontoInfo, domains, ersatz };
}

/**
 * Nach dem Umstellen: ist eine Domain, die damals noch fehlte, jetzt so weit?
 * Dann beglaubigt der Dienst sie und schickt von ihren Adressen je eine
 * Testmail an dasselbe Postfach. Fertig ist sie erst, wenn Brevo alle annimmt.
 * `vorDemVersand` ist dieselbe Grenze fuer Testmails wie in pruefeVersand.
 *
 * @returns {{ fertig: string[], schritte: object[] }}
 */
export async function pruefeSpaeter({ schluessel, an, ersatz, konto = null, fetchImpl = fetch, vorDemVersand = null }) {
  const fertig = [];
  const schritte = [];
  for (const name of ersatz) {
    const b = await beglaubigeDomain(schluessel, name, { fetchImpl });
    schritte.push({ was: 'domain', name, ok: b.beglaubigt || null, grund: b.beglaubigt ? null : b.grund, ...(b.fehlt?.length ? { fehlt: b.fehlt } : {}) });
    if (!b.beglaubigt) continue;
    if (vorDemVersand && !(await vorDemVersand())) {
      schritte.push({ was: 'testmails', ok: false, grund: 'zu_oft' });
      continue;
    }
    const mails = await schickeTestmails({
      schluessel, an, konto, fetchImpl, nachtrag: true, absender: TEST_ABSENDER.filter(({ email }) => domainVon(email) === name)
    });
    schritte.push(...mails.schritte);
    if (!mails.grund) fertig.push(name);
  }
  return { fertig, schritte };
}

/**
 * Die gespeicherte Einrichtung lesen - streng: nur was vollstaendig ist,
 * gilt. Eine halbe Einrichtung (Schluessel ohne Absender) wuerde den Versand
 * stilllegen, deshalb lieber gar keine.
 */
export function gueltigeEinrichtung(wert) {
  if (!wert || typeof wert !== 'object') return null;
  const schluessel = liesSchluessel(wert.schluessel);
  if (!schluessel.ok) return null;
  // Kommt spaeter ein Zweck dazu, gilt fuer ihn die Vorgabe aus dem
  // Hausentscheid - sonst fiele eine gespeicherte Einrichtung still weg und
  // der Versand liefe wieder ueber das alte Konto.
  const gespeichert = wert.absender && typeof wert.absender === 'object' ? wert.absender : {};
  const absender = { ...HAUS_ABSENDER, ...gespeichert };
  for (const zweck of Object.keys(HAUS_ABSENDER)) {
    if (!liesAdresse(absender[zweck]).ok) return null;
  }
  const ersatz = HAUS_DOMAINS.filter(name => name !== PFLICHT_DOMAIN && Array.isArray(wert.ersatz) && wert.ersatz.includes(name));
  return { ...wert, schluessel: schluessel.schluessel, absender, ersatz };
}

/** Eine bestandene Pruefung, die noch zum Umstellen reicht? */
export function pruefungGilt(wert, jetzt = Date.now()) {
  if (!wert || typeof wert !== 'object' || !liesSchluessel(wert.schluessel).ok) return false;
  const gilt = Date.parse(wert.gueltigBis || '');
  return Number.isFinite(gilt) && gilt > jetzt;
}
