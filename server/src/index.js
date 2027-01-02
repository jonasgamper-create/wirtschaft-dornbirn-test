// Reservierungsdienst der Wirtschaft Dornbirn.
//
// Ein Durable Object haelt den Zustand des Hauses: Tischplan, Reservierungen,
// gesperrte Tische. Das ist genau die eine Stelle, die eine statische Seite
// nicht haben kann - ohne sie hat jeder Browser seinen eigenen Zaehler und zwei
// Gaeste bekommen denselben letzten Tisch.
//
// Warum ein einzelnes Objekt und nicht viele: das Haus ist die
// Koordinationseinheit. Zwei Buchungen fuer denselben Abend muessen sich
// gegenseitig sehen, sonst ist die Zuweisung wertlos. Ein Objekt pro Haus ist
// hier kein Engpass - es geht um wenige Anfragen je Minute, nicht um Millionen.

import { DurableObject } from 'cloudflare:workers';
import { instagramAntwort } from './instagram.mjs';
export { Instagram } from './instagram.mjs';
import { holeAltFrei, bucheAlt, holeAltKarte } from './altsystem.mjs';
import {
  MITTAGSZEITEN, ONLINE_TAGE_VORAUS, ampelFuer, betroffenePartys, brauchtErinnerung, freieZeiten, loeschgrenze,
  machId, planTaugt, pruefeAnfrage, tagVersetzt, tischBekannt, verteile, wendeAktionAn
} from './haus-logik.mjs';
import standardPlan from '../../site/data/floorplan.json';
import eventDaten from '../../site/data/events.json';
import { shift } from '../../site/table-assignment.mjs';
import { gleicherKontakt, pruefeKontakt } from './kontakt.mjs';
import { HALTBAR_SEKUNDEN, pruefePushAnmeldung, schickePush } from './push.mjs';
import { fuerDieGaesteseite, ordneEigeneEvents, pruefeEigenesEvent } from './eigene-events.mjs';
import { feiertageImJahr, istFeiertag, montagVon, naechsterOffenerTag, tagPlus } from '../../site/feiertage.mjs';
import { fuerDenWirt, raeumeAufProfile, schluesselFuer, widerrufe } from './gast.mjs';
import {
  alsZeile, anmeldungenAus, bestaetige, empfaenger, listeVon, machEintrag, pruefeAnmeldung, raeumeAufOffene, sperrschluessel
} from './newsletter.mjs';
import {
  absage as absageMail, baueTermin, bestaetigung as bestaetigungsMail, brevoPaket,
  escapeHtml, newsletterFrage, sendeMail, tageszettelMail, termin_uid,
  wartelisteFreiMail, wochenberichtMail, wochenkarte as wochenkarteMail, bestellBestaetigung, neueBestellungMail,
  eventWartelisteAufnahmeMail, eventWartelisteFreiMail, anfrageAnsHaus, anfrageBestaetigung } from './mail.mjs';
import { ANFRAGEN_PRO_STUNDE, hinweisAktiv, pruefeAnfrageFormular, pruefeHinweis, raeumeAnfragenAuf } from './anfrage.mjs';
import {
  antwortVomGast, ausverkauftLautPreisen, entferneEintrag, merkeMail, nimmAufEvent, pruefeEventWartelisteEintrag,
  raeumeEventWartelisteAb, setzeNotiz, setzeStatus, wartelisteUebersicht, wegAusTermin, wegStand, wiederBuchbar
} from './event-warteliste.mjs';
import ticketistPreise from '../../site/data/ticketist-preise.json';
import terminStand from '../../site/data/termine.json';

// Ausverkauft laut hinterlegter Kartenliste - derselbe Stand, den die
// Eventseite als Rueckfall liest. Gilt nur fuer Wege, deren Kategorien der
// Dienst noch nicht live gelesen hat (seit 10.11.2026 kommen sie mit den
// Eventdaten, siehe #holeAbende). Einmal beim Start berechnet.
const AUSVERKAUFT_LAUT_PREISEN = ausverkauftLautPreisen(ticketistPreise?.preise);
import {
  entferneMittagEintrag, markiereInformiert, merkeMittagMail, mittagUebersicht, naechsterWartender,
  nimmAuf, pruefeWartelisteEintrag, raeumeWartelisteAb, setzeMittagStatus
} from './warteliste.mjs';
import { inTeile, karteKopf, pruefeKarte, zusammen } from './karte.mjs';
import {
  FRISCH_MS as TICKETIST_FRISCH_MS, gruppiere, holeKategorien, holeTermin, holeVerkauft, kategorienLesbar,
  kennungAusLink, KENNUNGEN, mitPreisen, terminGueltig, entdecke
} from './ticketist.mjs';
import {
  bestellungText, erinnerungText, fertigText, nummerFuerSms, reservierungText, sendeSms
} from './sms.mjs';
import {
  ALLERGENE, BESTELLSCHLUSS, LETZTE_ABHOLUNG, PORTIONEN_PRO_SLOT, WARTEZEIT_TEXT,
  bestelltag, freieSlots, kuechenzettel, parseKarte, pruefeBestellung, pruefeWunschtag,
  statistik, VORAUS_TAGE
} from './takeaway.mjs';
import { fortgeschrieben, montagDanach, naechsteWoche, normalisiereMenueplan, takeawayAusPlan } from './menueplan.mjs';
import {
  TABELLEN, pruefeSicherung, pruefsummeVon, tabellenFuer, widerspruchIn, zeileNachAussen, zeileNachInnen, SICHERUNG_VERSION
} from './sicherung.mjs';
import {
  BREVO_API, HAUS_ABSENDER, PRUEFUNG_GILT_MS, PRUEFUNGEN_JE_STUNDE, VERSUCHE_JE_STUNDE, absenderFuer,
  gueltigeEinrichtung, liesAdresse, liesSchluessel, mitErsatz, pruefeSpaeter, pruefeVersand, pruefungGilt, schluesselEnde, wirksameAbsender
} from './mailversand.mjs';
import { POST_HOECHSTENS, POST_JE_TAG, POST_TAGE, anPostfach, postSeite, postZeile } from './postausgang.mjs';

const HAUS = 'wirtschaft-dornbirn';

/**
 * Die naechsten Abende nach einem Datum - fuer den Hinweis in der
 * Bestaetigung. Abgesagte und pausierte bleiben draussen: ein Termin, den es
 * nicht gibt, ist in einer Mail schlimmer als kein Termin.
 *
 * Der Link fuehrt auf die Gaesteseite, zur Kachel des Abends - denselben Weg
 * nehmen die alten Adressen der Abende (site/_redirects).
 */
function naechsteEvents(abDatum, seite, wieViele = 3) {
  return (eventDaten?.events || [])
    .filter(event => event.date >= abDatum && !['cancelled', 'paused'].includes(event.status))
    .slice(0, wieViele)
    .map(event => ({
      datum: new Intl.DateTimeFormat('de-AT', { day: '2-digit', month: '2-digit' })
        .format(new Date(`${event.date}T12:00:00Z`)),
      titel: event.title,
      url: `${seite}/events#abend=${kennungAusLink(event.ticketUrl)}`
    }));
}
/**
 * Notbremse gegen Fluten - keine Kapazitaetsgrenze.
 *
 * Sie stand auf 40 je Stunde. Im Lasttest mit hundert Gaesten wurden damit
 * 60 abgewiesen, mit "gerade kommen sehr viele Anfragen" - obwohl das Haus
 * noch halb leer war. Das ist der falsche Ort fuer eine Grenze: was wirklich
 * begrenzt, sind Tische, Kuechenlimit und Sitzplatzdeckel, und die pruefen
 * sich selbst. Hier geht es nur darum, dass niemand den Speicher vollschreibt.
 *
 * Zweihundert je Stunde erreicht kein echter Mittag; ein Skript schon.
 */
const ONLINE_PRO_STUNDE = 200;

/** So lange laesst sich "Tag leeren" zuruecknehmen. Ein Korb ohne lesbare Zeit gilt als abgelaufen. */
const PAPIERKORB_MS = 15 * 60 * 1000;
const korbAbgelaufen = korb => !(Date.now() - Date.parse(korb.zeit) <= PAPIERKORB_MS);
/** So spaet kommt kein Wecker mehr: ein gescheiterter Lauf wird innerhalb weniger Minuten wiederholt. */
const WECKER_VERLOREN_MS = 60 * 60 * 1000;
/** So lange gilt die letzte Meldung an die Geraete des Hauses - laenger haelt auch der Push-Dienst sie nicht vor. */
const meldungGilt = meldung => Date.now() - Date.parse(meldung?.um) <= HALTBAR_SEKUNDEN * 1000;

/**
 * Eine Reservierung oder Bestellung lesen. Kennung und Tag stehen zweimal da:
 * als Spalte und im Inhalt. Es gilt die Spalte - nach ihr wird gesucht,
 * gespeichert und geloescht. Gaelte der Inhalt, schriebe eine Zeile mit fremder
 * Kennung beim naechsten Speichern ueber die andere (fuenfte Gegenpruefung,
 * 23.12.2026). Fuer die Anmeldungen ebenso: anmeldungenAus (newsletter.mjs).
 */
const ausZeile = ({ id, tag, daten }) => ({ ...JSON.parse(daten), id, date: tag });

/** Wer am Draht haengt. Alles Unbekannte ist die Wirt-Ansicht - sie braucht den Hausschluessel. */
const rolleAus = wert => (['schirm', 'kueche'].includes(wert) ? wert : 'haus');

/**
 * Was den Dienst verlaesst, enthaelt kein Geheimnis. Der Token ist der
 * Schluessel zur Absage: er steht in genau einer Mail und sonst nirgends.
 * Auch der Schluessel eines Gastprofils bleibt drinnen: eine interne Kennung,
 * die bis 22.12.2026 in der Antwort auf eine Buchung mitging (Gegenpruefung).
 */
const ohneGeheimnis = ({ token, gastSchluessel, gast, ...rest }) => rest;

/** Zeitstempel in der Form, die der Kalender verlangt. */
const jetztFuerKalender = () =>
  new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...extra }
  });

/**
 * Eine kleine Seite fuer die Links aus den Mails. Bewusst ohne Skript und
 * ohne fremde Schrift - sie muss in jedem Mailbrowser aufgehen.
 *
 * Und bewusst mit Knopf: Mailprogramme und Virenscanner rufen Links im
 * Hintergrund auf. Wuerde der Aufruf allein schon absagen oder eine
 * Einwilligung setzen, waeren beides Zufallsergebnisse - eine stornierte
 * Reservierung, die niemand storniert hat, und eine Einwilligung, die niemand
 * gegeben hat. Erst der abgeschickte Knopf zaehlt.
 */
function seite(titel, text, knopf = null, status = 200) {
  const inhalt = `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(titel)} · Wirtschaft Dornbirn</title>
<style>
  body{margin:0;padding:48px 20px;background:#f3efe6;color:#11110f;font:400 17px/1.6 Helvetica,Arial,sans-serif;}
  main{max-width:34rem;margin:0 auto;background:#faf7f0;border:1px solid #e0d8c8;padding:32px 28px;}
  p.kicker{margin:0;font:800 10px/1.4 Helvetica,Arial,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#8c292b;}
  h1{margin:10px 0 14px;font:400 32px/1.1 Georgia,serif;}
  p{margin:0 0 14px;}
  button{margin-top:8px;padding:14px 26px;border:0;border-radius:999px;background:#244635;color:#fff;
    font:800 12px/1 Helvetica,Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase;cursor:pointer;}
  small{display:block;margin-top:22px;color:#8f887b;font-size:13px;}
</style></head>
<body><main>
<p class="kicker">Wirtschaft Dornbirn</p>
<h1>${escapeHtml(titel)}</h1>
<p>${escapeHtml(text)}</p>
${knopf ? `<form method="post" action="${escapeHtml(knopf.ziel)}"><input type="hidden" name="t" value="${escapeHtml(knopf.token)}"><button type="submit">${escapeHtml(knopf.text)}</button></form>` : ''}
<small>Bahnhofstraße 24 · 6850 Dornbirn · +43 (0)5572 20 540</small>
</main></body></html>`;
  return new Response(inhalt, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'referrer-policy': 'no-referrer',
      'cache-control': 'no-store',
      'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'"
    }
  });
}

/** Das Token aus einem abgeschickten Formular. */
async function tokenAusKoerper(request) {
  try {
    const daten = await request.formData();
    return String(daten.get('t') || '');
  } catch {
    return '';
  }
}

/**
 * Nur die eigenen Seiten duerfen den Dienst im Browser ansprechen. ALLOWED_ORIGINS
 * ist eine Kommaliste in der Konfiguration; fehlt sie, bleibt es bei nichts -
 * eine offene Voreinstellung waere die falsche Richtung.
 */
function cors(request, env) {
  const origin = request.headers.get('Origin') || '';
  const erlaubt = String(env.ALLOWED_ORIGINS || '').split(',').map(entry => entry.trim()).filter(Boolean);
  if (!origin || !erlaubt.includes(origin)) return {};
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-headers': 'content-type,x-haus-token',
    // PUT ist "Woche vorruecken" in der Wirt-Ansicht. Es fehlte hier bis
    // 27.12.2026, und der Knopf ging deshalb in keinem Browser.
    'access-control-allow-methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'access-control-max-age': '86400',
    vary: 'Origin'
  };
}

/**
 * Vergleich ohne fruehen Ausstieg, damit die Laufzeit nichts verraet.
 *
 * Wichtig: ein leerer erwarteter Wert darf niemals passen. Fehlt das Geheimnis
 * - falsch benannt, nicht gesetzt, bei einer Umbenennung verloren -, waere
 * "leer gegen leer" sonst wahr und der interne Bereich stuende jedem offen.
 * Genau das ist hier live passiert. Im Zweifel zusperren, nicht aufsperren.
 */
function gleich(a, b) {
  const gegeben = String(a ?? '');
  const erwartet = String(b ?? '');
  if (erwartet.length < 8) return false;
  if (gegeben.length !== erwartet.length) return false;
  let diff = 0;
  for (let i = 0; i < gegeben.length; i += 1) diff |= gegeben.charCodeAt(i) ^ erwartet.charCodeAt(i);
  return diff === 0;
}

export class Haus extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    // Nur das Anlegen der Tabellen und der Wecker blockieren - nie eine Anfrage.
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS reservierungen (
          id TEXT PRIMARY KEY,
          tag TEXT NOT NULL,
          daten TEXT NOT NULL
        )
      `);
      this.ctx.storage.sql.exec('CREATE INDEX IF NOT EXISTS res_tag ON reservierungen (tag)');
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS einstellungen (
          schluessel TEXT PRIMARY KEY,
          wert TEXT NOT NULL
        )
      `);
      // Der Newsletter steht bewusst in einer eigenen Tabelle. Zwei Zwecke,
      // zwei Rechtsgrundlagen, zwei Loeschwege: wer widerruft, verliert seine
      // Adresse hier - und nichts an seiner Reservierung. Siehe
      // docs/privacy/newsletter-einwilligung.md.
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS newsletter (
          email TEXT PRIMARY KEY,
          token TEXT NOT NULL,
          daten TEXT NOT NULL
        )
      `);
      this.ctx.storage.sql.exec('CREATE INDEX IF NOT EXISTS nl_token ON newsletter (token)');
      // Takeaway-Bestellungen: eigener Speicher, gleiche Aufbewahrung wie
      // Reservierungen. Das Protokoll je Gericht rechnet daraus - deshalb
      // bleiben auch abgeholte Bestellungen die 30 Tage liegen.
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS takeaway (
          id TEXT PRIMARY KEY,
          tag TEXT NOT NULL,
          daten TEXT NOT NULL
        )
      `);
      this.ctx.storage.sql.exec('CREATE INDEX IF NOT EXISTS ta_tag ON takeaway (tag)');
      // Was das Haus verkauft, als blosse Zahl: Tag, Art, Name, Menge.
      // KEINE Personendaten - deshalb darf diese Tabelle bleiben, wenn
      // Bestellungen und Reservierungen nach 30 Tagen geloescht werden.
      // Sie ist die Quelle fuer den Monatsblick des Wirts.
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS zahlen (
          tag TEXT NOT NULL,
          art TEXT NOT NULL,
          name TEXT NOT NULL,
          menge INTEGER NOT NULL,
          PRIMARY KEY (tag, art, name)
        )
      `);
      // Fingerabdruecke widerrufener Adressen. Keine Adresse, keine Namen -
      // nur die Sperre, damit ein spaeterer Import niemanden zurueckholt.
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS sperrliste (
          fingerabdruck TEXT PRIMARY KEY,
          seit TEXT NOT NULL
        )
      `);
      // Die Mittagskarte als PDF, in Stuecken - eine Zeile darf hoechstens
      // zwei Megabyte tragen. Reihenfolge ueber nr.
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS mittagskarte (
          nr INTEGER PRIMARY KEY,
          teil BLOB NOT NULL
        )
      `);
      // Wer keine Terminhinweise mehr in der Bestaetigung will. Nur ein
      // Fingerabdruck der Adresse, keine Adresse - die Sperre muss wirken,
      // ohne dass dafuer jemand gespeichert bleibt.
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS terminstopp (
          fingerabdruck TEXT PRIMARY KEY,
          seit TEXT NOT NULL
        )
      `);
      // Gastprofile. Eigene Tabelle, eigener Zweck, eigene Loeschung: sie
      // ueberleben die Reservierung und stehen auf einer Einwilligung, nicht
      // auf dem Vertrag. Der Schluessel ist ein Hash - hier steht keine
      // Adresse und keine Nummer.
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS gastprofile (
          schluessel TEXT PRIMARY KEY,
          daten TEXT NOT NULL
        )
      `);
      // Seit 15.11.2026: was in keine Sicherung gehoert - der Brevo-Schluessel,
      // den das Haus in der Wirt-Ansicht eintraegt (mailversand.mjs). Bewusst
      // nicht in TABELLEN (sicherung.mjs): eine Sicherungsdatei wird
      // herumgereicht, ein Schluessel nie.
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS geheimnisse (
          name TEXT PRIMARY KEY,
          wert TEXT NOT NULL
        )
      `);
      // Nur im Testdienst: die Mails, die er statt an Gaeste hierher legt
      // (postausgang.mjs). Der echte Dienst bewahrt keine Mail auf - er hat
      // diese Tabelle nicht. In keiner Sicherung: kein Bestand des Hauses.
      if (this.#nurPostausgang()) {
        this.ctx.storage.sql.exec(`
          CREATE TABLE IF NOT EXISTS postausgang (
            id TEXT PRIMARY KEY,
            zeit TEXT NOT NULL,
            daten TEXT NOT NULL
          )
        `);
      }
      // Der Wecker fuers Aufraeumen (alarm) gehoert zum Dienst, nicht zu
      // einer Buchung: gibt es keinen, wird er hier gestellt, danach stellt er
      // sich selbst weiter. Bis 22.12.2026 stellte ihn jede Buchung und jede
      // Bestellung auf "in 24 Stunden" - und ein neuer Wecker ersetzt den
      // alten. Solange an jedem Tag jemand buchte, lief das Aufraeumen also
      // nie, und keine der zugesagten Loeschfristen war sicher.
      //
      // Erst nachsehen, dann stellen: der Dienst wacht auch auf, WEIL der
      // Wecker klingelt, und dann laeuft diese Stelle vor alarm(). Wer hier
      // blind neu stellte, schoebe genau den Lauf hinaus, der faellig ist.
      //
      // Seit Stunden faellig heisst dagegen: er kommt nicht mehr. Cloudflare
      // legt die Zeit erst in der Datenbank ab und meldet sie dann dem
      // Zeitplaner - geht die Meldung verloren (ein Abbruch genau dazwischen),
      // steht sie fuer immer da, und niemand weckt. Dann gleich noch einmal.
      try {
        const steht = await this.ctx.storage.getAlarm();
        if (steht === null) await this.#stelleWecker();
        else if (Date.now() - steht > WECKER_VERLOREN_MS) await this.ctx.storage.setAlarm(Date.now() + 60 * 1000);
      } catch { /* der Betrieb haengt nie am Aufraeumen - beim naechsten Start wieder */ }
    });
  }

  /**
   * Der naechste Lauf: drei Uhr Weltzeit, im Haus vier oder fuenf Uhr frueh.
   * Eine feste Stunde statt "in 24 Stunden": so wandert er nicht, und keine
   * Umstellung der Uhr schiebt ihn ueber Mitternacht und damit einen Tag weiter
   * (fuenfte Gegenpruefung, 23.12.2026).
   */
  #stelleWecker() {
    const lauf = new Date();
    lauf.setUTCHours(3, 0, 0, 0);
    if (lauf.getTime() <= Date.now()) lauf.setUTCDate(lauf.getUTCDate() + 1);
    return this.ctx.storage.setAlarm(lauf.getTime());
  }

  /**
   * "Dein Essen ist fertig" an den Gast. Still: schlaegt sie fehl, bleibt die
   * Bestellung trotzdem fertig - der Gast steht dann eben ohne Nachricht da,
   * so wie bisher immer. Eine misslungene SMS darf den Tresen nicht aufhalten.
   */
  async #meldeFertig(bestellung) {
    return this.#schickeSms(bestellung.telefon,
      fertigText({ name: bestellung.name }));
  }

  /**
   * Eine SMS verschicken, wenn der Wirt sie eingeschaltet hat. Ein Ort fuer
   * die Pruefungen: sonst vergisst man sie an der dritten Stelle.
   */
  async #schickeSms(telefon, text) {
    if (this.#lies('smsAn', false) !== true) return { ok: false, grund: 'aus' };
    const an = nummerFuerSms(telefon);
    if (!an) return { ok: false, grund: 'nummer' };
    return sendeSms(this.env, { an, text });
  }

  /**
   * Welcher Absender zu welcher Mail gehoert. Hausentscheid vom 27.10.2026
   * (Entscheidungsblatt Frage 4, Hannah Preuss): nicht eine Adresse fuer
   * alles, sondern eine je Zweck - Reservierung und Takeaway kommen vom
   * Service, die Warteliste eines Abends von den Veranstaltungen, die eines
   * Kulturhaus-Abends von Emma & Eugen. Antwortet der Gast, landet die
   * Antwort bei den Richtigen.
   *
   * Fehlt die Adresse fuer einen Zweck, bleibt es beim Hausabsender
   * (BREVO_ABSENDER). Genau das ist der Stand, solange die Domain bei Brevo
   * nicht beglaubigt ist: eine unbeglaubigte Absenderadresse laesst Brevo
   * gar nichts versenden.
   *
   * @param zweck 'service' (Reservierung, Takeaway, Mittags-Warteliste)
   *              oder 'warteliste' (Warteliste fuer einen Abend)
   * @param haus  bei 'warteliste': 'kulturhaus' oder 'wirtschaft'
   */
  #absender(zweck, haus = 'wirtschaft') {
    // Hat das Haus den Versand selbst umgestellt (Wirt-Ansicht, 15.11.2026),
    // gelten seine Absender je Zweck - alle auf einmal, zusammen mit seinem
    // Schluessel (siehe #mailEnv).
    const eigen = this.#eigeneAbsender();
    if (eigen) return absenderFuer(eigen, zweck === 'warteliste' ? 'warteliste' : 'service', haus);
    const wahl = zweck === 'warteliste'
      ? (haus === 'kulturhaus' ? this.env?.ABSENDER_KULTURHAUS : this.env?.ABSENDER_WARTELISTE)
      : this.env?.ABSENDER_SERVICE;
    return String(wahl || this.env?.BREVO_ABSENDER || '');
  }

  // ---- Mailversand: womit verschickt wird (15.11.2026, mailversand.mjs) -------
  //
  // Bis das Haus umstellt, gilt, was in Cloudflare steht (BREVO_KEY,
  // BREVO_ABSENDER, ABSENDER_*). Danach gilt die Einrichtung des Hauses aus
  // der Tabelle geheimnisse - Schluessel und alle Absender gemeinsam, nie das
  // eine ohne das andere.

  /**
   * MAILVERSAND_EINRICHTEN in wrangler.jsonc: "ja" im echten Dienst, "probe" im
   * Testdienst (alles liegt im Postausgang und geht hoechstens an ein Postfach,
   * postausgang.mjs), "nein" verschickt nie.
   */
  #schalter() {
    return String(this.env?.MAILVERSAND_EINRICHTEN || '').toLowerCase();
  }

  /** Der Testdienst: kein Gast bekommt je eine Mail. */
  #nurPostausgang() {
    return this.#schalter() === 'probe';
  }

  #mailversandErlaubt() {
    return this.#schalter() === 'ja' || this.#nurPostausgang();
  }

  /** Die Einrichtung des Hauses, wenn sie vollstaendig ist und gelten darf. */
  #mailHaus() {
    if (!this.#mailversandErlaubt()) return null;
    return gueltigeEinrichtung(this.#geheim('mailversand'));
  }

  /**
   * Die Absender des Hauses je Zweck - im echten Dienst ab dem Umstellen, im
   * Testdienst von Anfang an: er zeigt die Mails, wie sie danach aussehen.
   */
  #eigeneAbsender() {
    return this.#mailHaus()?.absender || (this.#nurPostausgang() ? HAUS_ABSENDER : null);
  }

  /** Die Umgebung fuer sendeMail: mit Schluessel und Hausabsender des Hauses, sonst die aus Cloudflare. */
  #mailEnv() {
    const eigen = this.#mailHaus();
    return eigen ? { ...this.env, BREVO_KEY: eigen.schluessel, BREVO_ABSENDER: eigen.absender.haupt } : this.env;
  }

  /** Der Hausabsender: Tageszettel, Wochenbericht, Wochenkarte, Anfragen. */
  #hausAbsender() {
    const eigen = this.#eigeneAbsender();
    return String((eigen && absenderFuer(eigen, 'haupt')) || this.env?.BREVO_ABSENDER || '');
  }

  /**
   * Der eine Weg hinaus. Merkt sich den letzten Erfolg und die Art des
   * letzten Fehlers (nie den Inhalt) - die Wirt-Ansicht zeigt unter
   * "Mailversand", ob es laeuft, und wenn nicht, warum.
   */
  async #sende(paket) {
    if (this.#schalter() === 'nein') return { ok: false, grund: 'testumgebung' };
    const haus = this.#mailHaus();
    const fertig = mitErsatz(paket, haus);
    if (this.#nurPostausgang()) return this.#inDenPostausgang(fertig, haus);
    return this.#anBrevo(fertig);
  }

  /**
   * Der Testdienst: jede Mail liegt im Postausgang (postausgang.mjs), auch
   * wenn in Cloudflare Geheimnisse fuer den Versand stehen. Hat das Haus hier
   * umgestellt, geht sie zusaetzlich hinaus - nur an sein eigenes Postfach.
   */
  async #inDenPostausgang(paket, haus) {
    const id = crypto.randomUUID();
    const { sql } = this.ctx.storage;
    const postfach = liesAdresse(haus?.testAn);
    sql.exec('INSERT INTO postausgang (id, zeit, daten) VALUES (?, ?, ?)', id, new Date().toISOString(),
      JSON.stringify({ paket, hinaus: postfach.ok ? 'unterwegs' : '' }));
    // Nur nachtragen, nie neu anlegen: waehrend Brevo antwortet, kann die Mail
    // schon entfernt sein.
    const trageNach = hinaus => sql.exec('UPDATE postausgang SET daten = ? WHERE id = ?', JSON.stringify({ paket, hinaus }), id);
    sql.exec('DELETE FROM postausgang WHERE id NOT IN (SELECT id FROM postausgang ORDER BY zeit DESC, rowid DESC LIMIT ?)', POST_HOECHSTENS);
    if (!postfach.ok) return { ok: true };
    const tag = jetztImHaus().datum;
    const bisher = this.#lies('postFenster', { tag: '', anzahl: 0 });
    const heute = bisher.tag === tag ? bisher.anzahl : 0;
    if (heute >= POST_JE_TAG) { trageNach('tagesgrenze'); return { ok: true }; }
    this.#schreib('postFenster', { tag, anzahl: heute + 1 });
    const ergebnis = await this.#anBrevo(anPostfach(paket, postfach.an));
    trageNach(ergebnis.ok ? 'ja' : 'nein');
    this.#meldeAenderung();
    return ergebnis;
  }

  /** Eine Mail aus dem Postausgang zum Ansehen. Die Kennung kennt nur, wer die Liste sehen darf. */
  postausgangMail(id) {
    if (!this.#nurPostausgang()) return null;
    const zeile = this.ctx.storage.sql.exec('SELECT daten FROM postausgang WHERE id = ?', String(id || '')).toArray()[0];
    if (!zeile) return null;
    const { paket } = JSON.parse(zeile.daten);
    return { html: postSeite({ id, paket }), anhang: paket.attachment?.[0] || null };
  }

  /** Eine Mail aus dem Postausgang nehmen: so raeumt die Generalprobe hinter sich auf. */
  postausgangEntfernen(id) {
    if (!this.#nurPostausgang()) return { ok: false, grund: 'unbekannt' };
    this.ctx.storage.sql.exec('DELETE FROM postausgang WHERE id = ?', String(id || ''));
    this.#meldeAenderung();
    return { ok: true };
  }

  /**
   * Jemand hat sich abgemeldet oder ausgetragen, und die Seite sagt "deine
   * Adresse ist geloescht": dann liegt sie auch hier nicht mehr. Die Mails zu
   * einem Eintrag erkennt man an seinem Token im Abmeldelink. Traegt eine Mail
   * auch den Link eines Eintrags, der bleibt (`uebrige`), bleibt sie liegen.
   */
  #postVergessen(token, uebrige = []) {
    if (!token || !this.#nurPostausgang()) return;
    const { sql } = this.ctx.storage;
    for (const { id, daten } of sql.exec('SELECT id, daten FROM postausgang WHERE instr(daten, ?) > 0', token).toArray()) {
      if (!uebrige.some(eintrag => eintrag.token && daten.includes(eintrag.token))) sql.exec('DELETE FROM postausgang WHERE id = ?', id);
    }
  }

  /** Bei Brevo abgeben, mit dem Schluessel, der gerade gilt. */
  async #anBrevo(paket) {
    const ergebnis = await sendeMail(this.#mailEnv(), paket);
    try {
      if (ergebnis?.grund !== 'nicht_eingerichtet') {
        const bisher = this.#lies('mailVersand', null) || {};
        const jetzt = new Date().toISOString();
        if (ergebnis?.ok) {
          // Hoechstens einmal je Minute schreiben - der Wochenkarte-Versand
          // schickt viele Mails hintereinander. Ausser nach einem Fehler: dann
          // sofort, sonst stuende der Fehler weiter als der neueste da.
          const fehlerNeuer = bisher.fehler && (!bisher.ok || Date.parse(bisher.fehler.zeit) >= Date.parse(bisher.ok));
          if (fehlerNeuer || !bisher.ok || Date.parse(jetzt) - Date.parse(bisher.ok) > 60000) this.#schreib('mailVersand', { ...bisher, ok: jetzt });
        } else {
          this.#schreib('mailVersand', { ...bisher, fehler: { zeit: jetzt, art: String(ergebnis?.art || ergebnis?.grund || 'unbekannt'), status: Number(ergebnis?.status) || 0 } });
        }
      }
    } catch { /* die Buchfuehrung darf den Versand nie aufhalten */ }
    return ergebnis;
  }

  /**
   * Was die Wirt-Ansicht unter "Mailversand" zeigt. Nie den Schluessel -
   * nur seine letzten vier Zeichen.
   */
  mailversandStand() {
    const erlaubt = this.#mailversandErlaubt();
    const eigen = this.#mailHaus();
    let probe = erlaubt ? this.#geheim('mailversandProbe') : null;
    // Eine abgelaufene Pruefung haelt noch einen Schluessel: weg damit.
    if (probe && !pruefungGilt(probe)) {
      this.#geheimSchreib('mailversandProbe', null);
      probe = null;
    }
    const versand = this.#lies('mailVersand', null);
    return {
      ok: true,
      erlaubt,
      aktiv: Boolean(eigen),
      seit: eigen?.seit || null,
      konto: eigen?.konto || null,
      schluessel: eigen ? schluesselEnde(eigen.schluessel) : '',
      absender: eigen ? wirksameAbsender(eigen) : null,
      // Domains, die bei Brevo noch fehlen: ihre Mails kommen vorerst vom
      // Hausabsender (mitErsatz).
      ersatz: eigen?.ersatz || [],
      bisher: Boolean(this.env?.BREVO_KEY && this.env?.BREVO_ABSENDER),
      pruefung: probe
        ? { id: probe.id || '', an: probe.an, geprueftAm: probe.geprueftAm, gueltigBis: probe.gueltigBis, konto: probe.konto || null,
          schluessel: schluesselEnde(probe.schluessel), ersatz: probe.ersatz || [] }
        : null,
      // Nur im Testdienst: das eine Postfach und die Mails zum Ansehen.
      ...(this.#nurPostausgang() ? { postfach: eigen?.testAn || '', ausgang: this.#postausgang() } : {}),
      zuletzt: versand && (versand.ok || versand.fehler) ? { ok: versand.ok || null, fehler: versand.fehler || null } : null
    };
  }

  /** Der Postausgang des Testdienstes, das Neueste zuerst - ohne die Inhalte. */
  #postausgang() {
    return this.ctx.storage.sql.exec('SELECT id, zeit, daten FROM postausgang ORDER BY zeit DESC, rowid DESC').toArray()
      .map(({ id, zeit, daten }) => postZeile({ id, zeit, ...JSON.parse(daten) }));
  }

  /**
   * Schritt 1: pruefen. Aendert am laufenden Versand nichts - beglaubigt, wenn
   * noetig, die beiden Domains im Brevo-Konto des Hauses, schickt die
   * Testmails und merkt sich eine bestandene Pruefung fuer zwei Stunden.
   */
  async mailversandPruefen(roh) {
    if (!this.#mailversandErlaubt()) return { ok: false, grund: 'testumgebung' };
    // Jeder neue Versuch macht eine fruehere, noch nicht umgestellte Pruefung
    // ungueltig - auch ein Tippfehler. Umgestellt wird nur, was zuletzt
    // bestanden hat, nie ein aelterer Schluessel.
    this.#geheimSchreib('mailversandProbe', null);
    const schluessel = liesSchluessel(roh?.schluessel);
    if (!schluessel.ok) return { ok: false, grund: schluessel.grund };
    const an = liesAdresse(roh?.an);
    if (!an.ok) return { ok: false, grund: 'an' };
    const jetzt = Date.now();
    // Zwei Grenzen: Anfragen bei Brevo (ein falscher Schluessel kostet keine
    // Mail) und Pruefungen, die wirklich Testmails verschicken.
    if (!this.#nochErlaubt('mailversandVersuche', VERSUCHE_JE_STUNDE)) return { ok: false, grund: 'zu_oft' };
    const vorDemVersand = () => this.#nochErlaubt('mailversandFenster', PRUEFUNGEN_JE_STUNDE);

    const ergebnis = await pruefeVersand({ schluessel: schluessel.schluessel, an: an.an, vorDemVersand });
    if (!ergebnis.ok) return { ...ergebnis, an: an.an };
    const gueltigBis = new Date(jetzt + PRUEFUNG_GILT_MS).toISOString();
    const id = crypto.randomUUID();
    this.#geheimSchreib('mailversandProbe', {
      id, schluessel: schluessel.schluessel, an: an.an, konto: ergebnis.konto, domains: ergebnis.domains, ersatz: ergebnis.ersatz,
      geprueftAm: new Date(jetzt).toISOString(), gueltigBis
    });
    return { ...ergebnis, an: an.an, gueltigBis, id, schluessel: schluesselEnde(schluessel.schluessel) };
  }

  /** Zaehlt einen Versuch mit - false, wenn in der letzten Stunde schon zu viele waren. */
  #nochErlaubt(fenster, grenze) {
    const bisher = (this.#lies(fenster, []) || []).filter(t => Number.isFinite(t) && Date.now() - t < 3600000);
    if (bisher.length >= grenze) return false;
    this.#schreib(fenster, [...bisher, Date.now()]);
    return true;
  }

  /** Schritt 2: umstellen - Schluessel und alle Absender auf einmal. */
  mailversandUmstellen(roh = {}) {
    if (!this.#mailversandErlaubt()) return { ok: false, grund: 'testumgebung' };
    const probe = this.#geheim('mailversandProbe');
    if (!probe) return { ok: false, grund: 'keine_pruefung' };
    if (!pruefungGilt(probe)) {
      this.#geheimSchreib('mailversandProbe', null);
      return { ok: false, grund: 'pruefung_abgelaufen' };
    }
    // Nur die Pruefung, deren Testmails dieses Geraet gemeldet hat - pruefen
    // zwei Geraete kurz nacheinander, gilt nicht stillschweigend die andere.
    if (!roh?.id || roh.id !== probe.id) return { ok: false, grund: 'pruefung_veraltet' };
    const einrichtung = {
      schluessel: probe.schluessel, absender: { ...HAUS_ABSENDER }, konto: probe.konto || null,
      domains: probe.domains || null, ersatz: probe.ersatz || [], testAn: probe.an, seit: new Date().toISOString()
    };
    if (!gueltigeEinrichtung(einrichtung)) return { ok: false, grund: 'unvollstaendig' };
    // Offene Reservierungen behalten im Kalender ihren Veranstalter: eine
    // Absage nach dem Umstellen kaeme sonst von einer anderen Adresse, und
    // Outlook und Google uebernehmen sie dann oft nicht (#merkeOrganisator).
    const vorher = String(this.env?.ABSENDER_SERVICE || this.env?.BREVO_ABSENDER || '');
    if (vorher) {
      const heute = jetztImHaus().datum;
      for (const party of this.#alle()) {
        if (party.date >= heute && party.status !== 'storniert' && party.kontakt?.email && !party.organisator) {
          this.#sichere({ ...party, organisator: vorher });
        }
      }
    }
    this.#geheimSchreib('mailversand', einrichtung);
    this.#geheimSchreib('mailversandProbe', null);
    // Ein frischer Anfang fuer "zuletzt verschickt / letzter Fehler".
    this.#schreib('mailVersand', null);
    return { ...this.mailversandStand(), umgestellt: true };
  }

  /**
   * Nachsehen, ob eine Domain, die beim Umstellen noch fehlte, inzwischen so
   * weit ist: der Knopf in der Wirt-Ansicht, und jede Nacht von selbst (alarm).
   * Schluessel und Postfach liegen schon hier - niemand muss sie noch einmal
   * eintragen. Druecken zwei Geraete zugleich, ist es eine Nachfrage: sonst
   * kaeme jede Testmail doppelt.
   */
  async mailversandNachsehen() {
    this.nachsehen ||= this.#seheNach().finally(() => { this.nachsehen = null; });
    return this.nachsehen;
  }

  async #seheNach() {
    const haus = this.#mailHaus();
    if (!haus?.ersatz.length) return { ...this.mailversandStand(), fertig: [] };
    if (!this.#nochErlaubt('mailversandVersuche', VERSUCHE_JE_STUNDE)) return { ok: false, grund: 'zu_oft' };
    const { fertig, schritte } = await pruefeSpaeter({
      schluessel: haus.schluessel, an: haus.testAn, ersatz: haus.ersatz, konto: haus.konto,
      vorDemVersand: () => this.#nochErlaubt('mailversandFenster', PRUEFUNGEN_JE_STUNDE)
    });
    // Frisch gelesen: inzwischen kann das Haus zurueckgestellt oder einen
    // neuen Schluessel eingetragen haben. Dann gilt das Ergebnis nicht mehr.
    const jetzt = this.#mailHaus();
    const gilt = jetzt?.schluessel === haus.schluessel;
    if (gilt && fertig.length) this.#geheimSchreib('mailversand', { ...jetzt, ersatz: jetzt.ersatz.filter(name => !fertig.includes(name)) });
    return { ...this.mailversandStand(), fertig: gilt ? fertig : [], schritte };
  }

  /** Schritt 3, falls noetig: zurueck - es gilt wieder, was in Cloudflare steht. */
  mailversandZurueck() {
    this.#geheimSchreib('mailversand', null);
    this.#geheimSchreib('mailversandProbe', null);
    this.#schreib('mailVersand', null);
    return { ...this.mailversandStand(), zurueck: true };
  }

  /** Abbrechen: die bestandene, noch nicht umgestellte Pruefung samt Schluessel weg. */
  mailversandAbbrechen() {
    this.#geheimSchreib('mailversandProbe', null);
    return { ...this.mailversandStand(), abgebrochen: true };
  }

  /**
   * Fuer die Pruef-Endpunkte (/api/mail/domain, /api/mail/pruefung): der
   * Aufruf bei Brevo mit dem Schluessel, mit dem gerade verschickt wird. Er
   * passiert hier im Dienst, damit der Schluessel ihn nie verlaesst - und nur
   * fuer diese Pfade. Der Testdienst fragt nicht: im Konto des Hauses stehen
   * auch die Mails an echte Gaeste, und er hat ein anderes Passwort.
   */
  async mailBrevo(pfad, { methode = 'GET', koerper = null } = {}) {
    const erlaubt = methode === 'GET'
      ? /^\/senders(\/domains)?$|^\/smtp\/statistics\/events\?[\w=&%.@+-]*$/.test(String(pfad))
      : methode === 'POST' && pfad === '/senders/domains';
    if (!erlaubt) return { ok: false, grund: 'pfad' };
    if (this.#nurPostausgang()) return { ok: false, grund: 'testumgebung' };
    const env = this.#mailEnv();
    const schluessel = String(env?.BREVO_KEY || '');
    if (!schluessel) return { ok: false, grund: 'nicht_eingerichtet' };
    try {
      const antwort = await fetch(`${BREVO_API}${pfad}`, {
        method: methode,
        headers: { 'api-key': schluessel, accept: 'application/json', ...(koerper ? { 'content-type': 'application/json' } : {}) },
        body: koerper ? JSON.stringify(koerper) : undefined
      });
      return {
        ok: true, status: antwort.status, daten: await antwort.json().catch(() => ({})),
        quelle: this.#mailHaus() ? 'haus' : 'cloudflare', absender: String(env?.BREVO_ABSENDER || '')
      };
    } catch {
      return { ok: false, grund: 'netz' };
    }
  }

  /** Beleg an den Gast (wenn er eine Adresse angegeben hat) und Bestellung ans Haus. */
  async #bestellMails(bestellung) {
    const absender = this.#absender('service');
    if (!absender) return;
    const seite = String(this.env?.GAESTE_SEITE || '').replace(/\/+$/, '');
    const arbeiten = [];
    if (bestellung.email) {
      const inhalt = bestellBestaetigung({
        nummer: bestellung.nummer, name: bestellung.name, tag: bestellung.date, zeit: bestellung.abholzeit,
        posten: bestellung.posten, summe: bestellung.summe, vorbestellung: bestellung.vorbestellung,
        telefon: bestellung.telefon || '', email: bestellung.email || '',
        statusLink: seite ? `${seite}/takeaway.html?bestellung=${bestellung.token}` : ''
      });
      arbeiten.push(this.#sende(brevoPaket({ absender, an: bestellung.email, anName: bestellung.name, betreff: inhalt.betreff, html: inhalt.html, text: inhalt.text })));
    }
    // Frage 7 vom 27.10.2026: die Bestellmeldung geht an den Service, nicht
    // an die Adresse des Tageszettels. Leer heisst: wie bisher WIRT_MAIL.
    const haus = String(this.env?.TAKEAWAY_MAIL || this.env?.WIRT_MAIL || '');
    if (haus) {
      const inhalt = neueBestellungMail({
        nummer: bestellung.nummer, name: bestellung.name, telefon: bestellung.telefon, tag: bestellung.date,
        zeit: bestellung.abholzeit, posten: bestellung.posten, summe: bestellung.summe,
        vorbestellung: bestellung.vorbestellung, eng: bestellung.eng,
        wirtLink: seite ? `${seite}/tischplan/wirt.html` : ''
      });
      arbeiten.push(this.#sende(brevoPaket({ absender, an: haus, betreff: inhalt.betreff, html: inhalt.html, text: inhalt.text })));
    }
    await Promise.allSettled(arbeiten);
  }

  /**
   * Die Erinnerungen eines Laufs. Rueckgabe ist die Zahl der verschickten
   * Nachrichten - der Zeitplan laeuft alle Viertelstunde, und ohne diese
   * Zahl bliebe im Protokoll offen, ob er etwas getan hat.
   */
  async erinnere(datum, zeit) {
    if (this.#lies('smsAn', false) !== true) return { ok: true, gesendet: 0, grund: 'aus' };
    const faellig = brauchtErinnerung(this.#alle(), { datum, zeit });
    let gesendet = 0;
    for (const { id } of faellig) {
      // Auch vor jeder SMS frisch gelesen: wer inzwischen abgesagt hat oder
      // herausgenommen wurde, braucht keine Erinnerung mehr.
      const party = brauchtErinnerung(this.#alle(), { datum, zeit }).find(eintrag => eintrag.id === id);
      if (!party) continue;
      // Vermerkt wird VOR der SMS. Dann schickt ein zweiter Lauf nichts
      // doppelt, und sagt der Gast ab, waehrend die SMS hinausgeht, bleibt es
      // bei der Absage. Auch ein Fehlschlag bleibt vermerkt: sonst versuchte es
      // der naechste Lauf wieder, bei einer kaputten Nummer endlos.
      this.#sichere({ ...party, erinnertUm: new Date().toISOString() });
      const ergebnis = await this.#schickeSms(party.kontakt.telefon,
        erinnerungText({ zeit: party.time, personen: party.guests }));
      if (ergebnis.ok) gesendet += 1;
    }
    if (faellig.length) this.#meldeAenderung();
    return { ok: true, gesendet, faellig: faellig.length };
  }

  /**
   * Was der Bildschirm im Eingang von den Abholungen zeigen darf: die
   * fertigen von heute, mit Nummer und Vorname. Mehr braucht niemand, um sich
   * wiederzuerkennen - und mehr hat auf einem Schirm, auf den jeder schaut,
   * nichts verloren.
   */
  #fertigeFuerSchirm() {
    const heute = jetztImHaus().datum;
    return this.#abHeute('takeaway')
      .filter(bestellung => bestellung.date === heute && bestellung.status === 'fertig')
      .map(bestellung => ({
        id: bestellung.id,
        nummer: bestellung.nummer,
        vorname: String(bestellung.name || '').trim().split(' ')[0].slice(0, 20),
        // Die angezeigte Zeit, nicht der SMS-Merker - siehe takeawayAktion.
        fertigUm: bestellung.fertigSeit || bestellung.fertigUm || null
      }))
      .sort((a, b) => a.nummer - b.nummer);
  }

  /**
   * Der Stand einer einzelnen Bestellung, fuer die Seite des Gastes. Der
   * Schluessel ist der Ausweis: ohne ihn keine Auskunft, und mit ihm nur
   * ueber diese eine Bestellung.
   */
  async takeawayStatus(token) {
    // Die Statusseite fragt alle zwanzig Sekunden, solange der Gast wartet. Den
    // ganzen Bestand liest nur ein Link von frueher.
    const passt = eintrag => eintrag.token && eintrag.token === token;
    const bestellung = this.#abHeute('takeaway').find(passt) || this.#takeawayAlle().find(passt);
    if (!bestellung) return { ok: false, grund: 'unbekannt' };
    return {
      ok: true,
      nummer: bestellung.nummer,
      status: bestellung.status,
      abholzeit: bestellung.abholzeit,
      date: bestellung.date,
      vorbestellung: bestellung.vorbestellung === true,
      // Wurde die Zeit verschoben, steht hier die urspruengliche - sonst
      // wundert sich der Gast, warum die Zeit eine andere ist als vorhin.
      verschobenVon: bestellung.verschobenVon || null,
      posten: (bestellung.posten || []).map(({ name, menge }) => ({ name, menge })),
      summe: bestellung.summe,
      // Damit die Seite den Knopf richtig zeigt, auch wenn der Gast auf einem
      // anderen Geraet zurueckkommt. Der Endpunkt selbst geht nie hinaus.
      pushAn: Boolean(bestellung.push?.endpunkt)
    };
  }

  // ---- Terminhinweise: Widerspruch -----------------------------------------

  async #willKeineTermine(kontakt) {
    const abdruck = await schluesselFuer(kontakt);
    if (!abdruck) return true;
    return this.ctx.storage.sql
      .exec('SELECT 1 FROM terminstopp WHERE fingerabdruck = ?', abdruck).toArray().length > 0;
  }

  /** Der Widerspruch aus der Mail. Der Token identifiziert die Reservierung. */
  async keineTermine(token) {
    const party = this.#alle().find(eintrag => eintrag.token && eintrag.token === token);
    if (!party) return { ok: false };
    const abdruck = await schluesselFuer(party.kontakt);
    if (!abdruck) return { ok: false };
    const schon = await this.#willKeineTermine(party.kontakt);
    this.ctx.storage.sql.exec(
      'INSERT INTO terminstopp (fingerabdruck, seit) VALUES (?, ?) ON CONFLICT(fingerabdruck) DO NOTHING',
      abdruck, new Date().toISOString()
    );
    return { ok: true, schon };
  }

  // ---- Gastprofile ---------------------------------------------------------

  #gastAlle() {
    return this.ctx.storage.sql.exec('SELECT schluessel, daten FROM gastprofile').toArray()
      .map(row => ({ ...JSON.parse(row.daten), schluessel: row.schluessel }));
  }

  #gastLies(schluessel) {
    const treffer = this.ctx.storage.sql
      .exec('SELECT daten FROM gastprofile WHERE schluessel = ?', schluessel).toArray();
    return treffer.length ? JSON.parse(treffer[0].daten) : null;
  }

  #gastSichere(schluessel, profil) {
    this.ctx.storage.sql.exec(
      'INSERT INTO gastprofile (schluessel, daten) VALUES (?, ?) '
      + 'ON CONFLICT(schluessel) DO UPDATE SET daten = excluded.daten',
      schluessel, JSON.stringify(profil)
    );
  }

  #gastLoesche(schluessel) {
    this.ctx.storage.sql.exec('DELETE FROM gastprofile WHERE schluessel = ?', schluessel);
  }

  // ---- Takeaway-Speicher ---------------------------------------------------

  #takeawayAlle() {
    return this.ctx.storage.sql.exec('SELECT id, tag, daten FROM takeaway').toArray().map(ausZeile);
  }

  /**
   * Ein Strich auf der Zaehlliste: Tag, Art ('gericht', 'bestellungen',
   * 'reservierungen', 'gaeste', 'laufkunde'), Name (beim Gericht sein Name,
   * sonst '-'), Menge. Bewusst nur ADDIEREN: Stornos rechnen nicht zurueck -
   * die Liste zeigt, was bestellt WURDE, nicht was uebrig blieb.
   */
  #zaehle(tag, art, name, menge = 1) {
    const wert = Math.trunc(Number(menge));
    if (!tag || !Number.isFinite(wert) || wert < 1) return;
    this.ctx.storage.sql.exec(
      'INSERT INTO zahlen (tag, art, name, menge) VALUES (?, ?, ?, ?) '
      + 'ON CONFLICT(tag, art, name) DO UPDATE SET menge = menge + excluded.menge',
      String(tag), String(art), String(name), wert);
  }

  #takeawaySichere(bestellung) {
    this.ctx.storage.sql.exec(
      'INSERT INTO takeaway (id, tag, daten) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET tag = excluded.tag, daten = excluded.daten',
      bestellung.id, bestellung.date, JSON.stringify(bestellung)
    );
  }

  // ---- Speicher ------------------------------------------------------------

  #lies(schluessel, vorgabe = null) {
    const row = this.ctx.storage.sql
      .exec('SELECT wert FROM einstellungen WHERE schluessel = ?', schluessel).toArray()[0];
    if (!row) return vorgabe;
    try { return JSON.parse(row.wert); } catch { return vorgabe; }
  }

  #schreib(schluessel, wert) {
    // JSON.stringify(undefined) liefert kein Textstueck, sondern undefined -
    // und die Spalte verbietet Leerwerte. Ein fehlendes Feld haette den ganzen
    // Aufruf mit 500 gesprengt statt sauber abzulehnen. Deshalb wird undefined
    // als null gespeichert.
    const text = JSON.stringify(wert === undefined ? null : wert);
    this.ctx.storage.sql.exec(
      'INSERT INTO einstellungen (schluessel, wert) VALUES (?, ?) ON CONFLICT(schluessel) DO UPDATE SET wert = excluded.wert',
      schluessel, text
    );
  }

  /** Ein Geheimnis lesen (Tabelle geheimnisse - nie in einer Sicherung). */
  #geheim(name) {
    const row = this.ctx.storage.sql.exec('SELECT wert FROM geheimnisse WHERE name = ?', name).toArray()[0];
    if (!row) return null;
    try { return JSON.parse(row.wert); } catch { return null; }
  }

  /** Ein Geheimnis schreiben - null loescht es. */
  #geheimSchreib(name, wert) {
    if (wert === null || wert === undefined) {
      this.ctx.storage.sql.exec('DELETE FROM geheimnisse WHERE name = ?', name);
      return;
    }
    this.ctx.storage.sql.exec(
      'INSERT INTO geheimnisse (name, wert) VALUES (?, ?) ON CONFLICT(name) DO UPDATE SET wert = excluded.wert',
      name, JSON.stringify(wert)
    );
  }

  #alle() {
    return this.ctx.storage.sql.exec('SELECT id, tag, daten FROM reservierungen').toArray().map(ausZeile);
  }

  #amTag(tag) {
    return this.ctx.storage.sql.exec('SELECT id, tag, daten FROM reservierungen WHERE tag = ?', tag).toArray().map(ausZeile);
  }

  /**
   * Ab heute, aus `reservierungen` oder `takeaway`: fuer alles, was oft gefragt
   * wird und Vergangenes nicht braucht. Der Bestand reicht dreissig Tage
   * zurueck, und jede gelesene Zeile zaehlt im kostenlosen Tarif gegen eine
   * Tagesgrenze. Nicht nur heute: ein Bildschirm, der ueber Nacht laeuft, hat
   * den naechsten Tag dann schon.
   */
  #abHeute(tabelle) {
    return this.ctx.storage.sql.exec(`SELECT id, tag, daten FROM ${tabelle} WHERE tag >= ?`, jetztImHaus().datum).toArray().map(ausZeile);
  }

  #sichere(party) {
    // Das Gastprofil ist nie Teil der Reservierung. Es haengt am
    // gastSchluessel und wird beim Lesen dazugeholt (#stand, als `gast`). Die
    // Seite im Haus bekommt es so mit dem Stand geliefert - schickt sie einen
    // Eintrag zurueck (/api/reservierung/intern), stuende sonst eine Kopie
    // fest in der Reservierung: Besuche und Unvertraeglichkeiten, auch nach
    // einem Widerruf und im offenen Betrieb (dritte Gegenpruefung, 22.12.2026).
    const { gast, ...ohneProfil } = party || {};
    // Den gemerkten Kalender-Veranstalter nie verlieren (#merkeOrganisator):
    // wer eine aeltere Fassung des Eintrags speichert, kennt ihn noch nicht.
    let daten = ohneProfil;
    if (party && !party.organisator) {
      const zeile = this.ctx.storage.sql.exec('SELECT daten FROM reservierungen WHERE id = ?', party.id).toArray()[0];
      try {
        const alt = zeile ? JSON.parse(zeile.daten) : null;
        if (alt?.organisator) daten = { ...ohneProfil, organisator: alt.organisator };
      } catch { /* kaputte Zeile: dann eben ohne */ }
    }
    this.ctx.storage.sql.exec(
      'INSERT INTO reservierungen (id, tag, daten) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET tag = excluded.tag, daten = excluded.daten',
      daten.id, daten.date, JSON.stringify(daten)
    );
  }

  #plan() {
    return this.#lies('floorplan') || standardPlan;
  }

  /** Ein Token fuer genau einen Link. Zufaellig, nicht ableitbar, ohne Inhalt. */
  #token() {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');
  }

  #reservierungMitToken(token) {
    return this.#alle().find(party => party.token && party.token === token) || null;
  }

  // ---- Newsletter: eigener Speicher, eigener Loeschweg ---------------------

  #newsletterAlle() {
    return this.ctx.storage.sql.exec('SELECT email, token, daten FROM newsletter').toArray().flatMap(anmeldungenAus);
  }

  /** Die Anmeldungen einer Adresse: hoechstens eine je Liste. */
  #newsletterVon(email) {
    return this.ctx.storage.sql
      .exec('SELECT email, token, daten FROM newsletter WHERE email = ?', email).toArray().flatMap(anmeldungenAus);
  }

  #newsletterMitToken(token) {
    for (const zeile of this.ctx.storage.sql.exec('SELECT email, token, daten FROM newsletter').toArray()) {
      // Zeile fuer Zeile: eine unlesbare sperrt die Links der anderen nicht.
      try {
        const treffer = anmeldungenAus(zeile).find(eintrag => eintrag.token && eintrag.token === token);
        if (treffer) return treffer;
      } catch { /* zu ihr selbst fuehrt kein Link mehr */ }
    }
    return null;
  }

  /** Eine Anmeldung ablegen: neben die fuer die andere Liste, nicht darueber. */
  #newsletterSichere(eintrag) {
    const andere = this.#newsletterVon(eintrag.email).filter(alt => listeVon(alt) !== listeVon(eintrag));
    this.#newsletterSchreib(eintrag.email, [...andere, eintrag]);
  }

  #newsletterSchreib(email, eintraege) {
    // Eine Zeile mit einem halben Zeichen faende ON CONFLICT nicht wieder (siehe
    // #newsletterLoesche), die Adresse stuende danach zweimal da.
    if (!eintraege.length || String(email).includes('\uFFFD')) this.#newsletterLoesche(email);
    if (!eintraege.length) return;
    const { token, daten } = alsZeile(eintraege);
    this.ctx.storage.sql.exec(
      'INSERT INTO newsletter (email, token, daten) VALUES (?, ?, ?) '
      + 'ON CONFLICT(email) DO UPDATE SET token = excluded.token, daten = excluded.daten',
      email, token, daten
    );
  }

  #newsletterLoesche(email) {
    const { sql } = this.ctx.storage;
    sql.exec('DELETE FROM newsletter WHERE email = ?', email);
    // Aeltere Staende nahmen eine Adresse mit einem halben Zeichen an. Die
    // Datenbank liest es als Ersatzzeichen vor, findet die Zeile darueber aber
    // nicht wieder: solche Zeilen gehen ueber ihre Nummer.
    if (!String(email).includes('\uFFFD')) return;
    for (const zeile of sql.exec('SELECT rowid AS nr, email FROM newsletter').toArray()) {
      if (zeile.email === email) sql.exec('DELETE FROM newsletter WHERE rowid = ?', zeile.nr);
    }
  }

  async #gesperrt(email) {
    const abdruck = await sperrschluessel(email);
    return this.ctx.storage.sql
      .exec('SELECT fingerabdruck FROM sperrliste WHERE fingerabdruck = ?', abdruck).toArray().length > 0;
  }

  // ---- Live: der Bildschirm haengt am Draht --------------------------------

  /**
   * Hibernation statt offener Verbindung im Speicher: der Bildschirm bleibt
   * angeschlossen, auch wenn das Objekt schlaeft. Sonst zahlt man den ganzen
   * Mittag fuer eine Verbindung, ueber die alle zehn Minuten etwas geht.
   */
  // Sonst wird hier alles ueber RPC bedient. Ein WebSocket ueberlebt den
  // RPC-Weg aber nicht - die Antwort kommt ohne Status 101 an. Deshalb genau
  // fuer den Draht ein fetch-Handler, so wie es die Cloudflare-Beispiele tun.
  async fetch(request) {
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('nur fuer den Live-Draht', { status: 400 });
    }
    const paar = new WebSocketPair();
    const [client, server] = Object.values(paar);
    // Der Bildschirm im Eingang bekommt weniger zu sehen als das Cockpit. Das
    // Etikett bleibt am Draht haengen, auch wenn das Objekt zwischendurch
    // schlaeft - sonst waere die Rolle nach dem ersten Schlaf vergessen.
    const rolle = rolleAus(new URL(request.url).searchParams.get('rolle'));
    this.ctx.acceptWebSocket(server, [rolle]);
    server.send(JSON.stringify({ art: 'start', stand: this.#stand(rolle) }));
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws) {
    // Der Bildschirm fragt nur nach dem aktuellen Stand; er schickt nie Daten.
    ws.send(JSON.stringify({ art: 'stand', stand: this.#stand(this.#rolleVon(ws)) }));
  }

  // Bis 22.12.2026 kannte diese Stelle die Kueche nicht: ueber den Draht bekam
  // sie zum Start ihren schmalen Stand und mit jeder Aenderung den ganzen - samt
  // Telefonnummern, Anfragen und Wartelisten. Den allerersten holt die
  // Kuechenseite ueber /api/stand; dort zaehlt die Rolle, die sie mitschickt.
  #rolleVon(ws) {
    return rolleAus(this.ctx.getTags(ws)[0]);
  }

  webSocketClose(ws, code, reason) {
    try { ws.close(code, reason); } catch { /* schon zu */ }
  }

  /**
   * Der Stand des Hauses. `rolle` entscheidet, wie viel davon hinausgeht: der
   * Bildschirm im Eingang zeigt Namen und Tische und braucht keine
   * Kontaktdaten - also bekommt er sie auch nicht. Datensparsamkeit ist an
   * einem Geraet, auf das jeder Gast schaut, keine Formalie.
   */
  #stand(rolle = 'haus') {
    // Die Kueche braucht die Bestellungen und sonst nichts. Keine
    // Reservierungen, keine Gaestekontakte, kein Tischplan - wer am Herd
    // steht, hat mit den Telefonnummern der Mittagsgaeste nichts zu tun.
    // Nummer und Adresse der Bestellung bleiben draussen, ebenso der
    // Schluessel zur Seite des Gastes: Nachrichten verschickt der Dienst,
    // dafuer muss sie niemand sehen.
    if (rolle === 'kueche') {
      return {
        rolle: 'kueche',
        takeaway: this.#abHeute('takeaway').map(({ telefon, email, token, push, ...rest }) => rest),
        takeawayKarte: this.#takeawayGerichte().gerichte,
        smsAn: this.#lies('smsAn', false) === true,
        // Wer fertigmeldet, muss auf beiden Bildschirmen dasselbe sein - sonst
        // steht der Knopf zweimal da oder gar nicht. Die Kueche bekommt die
        // Einstellung deshalb mit, auch wenn sie sie nicht aendern darf.
        fertigWer: this.#fertigWer(),
        stand: this.#lies('version', 0)
      };
    }
    // Der Bildschirm am Eingang bekommt weder Kontaktdaten noch das Profil
    // noch den Wunsch des Gastes: dort schaut jeder hin, und "4. Besuch,
    // glutenfrei" neben einem Namen waere genau die Art Aushang, die niemand
    // ueber sich will.
    //
    // Im offenen Betrieb (OFFEN=ja: Bedienung ohne Schluessel) geht das Profil
    // an niemanden. Der Stand ist dann ohne jeden Nachweis abrufbar, und eine
    // Unvertraeglichkeit ist ein Gesundheitsdatum (Gegenpruefung, 22.12.2026).
    //
    // Ein `gast`, das schon in der Zeile steht, geht nie hinaus: gespeichert
    // wird es nicht mehr (#sichere), aber eine eingespielte Datei oder eine
    // Zeile von frueher kann es tragen - und es ueberlebte bis 22.12.2026
    // beide Filter hier (dritte Gegenpruefung).
    const offenerBetrieb = String(this.env?.OFFEN || '').toLowerCase() === 'ja';
    const fuerRolle = party => {
      if (rolle === 'schirm') {
        // Aufgezaehlt, was er zeigt - nicht, was er nicht zeigen darf: ein
        // Feld, an das hier niemand gedacht hat, bleibt dann draussen.
        const { id, name, date, time, guests, tableIds, status, arrived, left } = party;
        return { id, name, date, time, guests, tableIds, status, arrived, left };
      }
      const { gastSchluessel, gast, ...rest } = party;
      const profil = gastSchluessel ? fuerDenWirt(this.#gastLies(gastSchluessel)) : null;
      return profil && !offenerBetrieb ? { ...rest, gast: profil } : rest;
    };
    return {
      floorplan: this.#plan(),
      // Ohne Token: er ist der Schluessel zur Absage und geht nur an den Gast
      // in seiner eigenen Mail. Im Haus wird er nie gebraucht. Wer letzte
      // Woche da war, geht den Bildschirm am Eingang nichts an.
      parties: (rolle === 'schirm' ? this.#abHeute('reservierungen') : this.#alle()).map(({ token, ...party }) => fuerRolle(party)),
      // Takeaway nur fuer die Wirt-Ansichten. Der Bildschirm am Eingang zeigt
      // Tische - wer sein Essen abholt, steht am Tresen, nicht auf dem Schirm.
      // Der Wirt sieht alle Bestellungen. Der Bildschirm im Eingang zeigt nur
      // die fertigen, und von denen nur Nummer und Vorname - kein Nachname,
      // keine Gerichte, keine Nummer, kein Schluessel. Wer dort abholt, soll
      // sich wiedererkennen, ohne dass der ganze Raum seine Bestellung liest.
      // Die Push-Anmeldung ist eine Geraetekennung des Gastes und hat auf
      // keinem Bildschirm im Haus etwas verloren - auch nicht beim Wirt. Der
      // Dienst braucht sie, niemand sonst.
      takeaway: rolle === 'haus'
        ? this.#takeawayAlle().map(({ push, ...rest }) => rest)
        : (rolle === 'schirm' ? this.#fertigeFuerSchirm() : []),
      takeawayKarte: this.#takeawayGerichte().gerichte,
      takeawayKarteText: rolle === 'haus' ? this.#lies('takeawayKarteText', '') : '',
      // Der Plan selbst nur fuer den Wirt - sein Formular fuellt sich daraus.
      menueplan: rolle === 'haus' ? this.#lies('menueplan', null) : undefined,
      blockedTables: this.#lies('blocked', []),
      standardEtage: this.#lies('standardEtage', null),
      // Automatik aus heisst: Anfragen kommen an, aber das Haus teilt ein.
      automatik: this.#lies('automatik', true) !== false,
      // Tag voll, blockierte Zeiten - die Wirt-App zeigt und schaltet sie.
      annahme: rolle === 'haus' ? this.#annahme() : undefined,
      // Die Warteliste der Abende - nur fuer den Wirt, mit Uebersicht je Weg.
      // Ohne die Geheimnisse der Gaeste: die stehen nur in ihren Mails.
      eventWarteliste: rolle === 'haus' ? this.eventWartelisteUebersicht() : undefined,
      // Die selbst aufgenommenen Abende - damit der Wirt sieht, was er
      // hinzugefuegt hat, und es wieder hergeben kann.
      eigeneKennungen: rolle === 'haus' ? this.#lies('eigeneKennungen', []) : undefined,
      abgleich: rolle === 'haus' ? this.#lies('abgleich', null) : undefined,
      anfragen: rolle === 'haus' ? this.anfragen() : undefined,
      hausHinweis: rolle === 'haus' ? this.#lies('hausHinweis', null) : undefined,
      // Die Mittags-Warteliste - nur fuers Haus. Sie stand bisher nirgends,
      // obwohl sich Gaeste laengst eintragen konnten.
      mittagWarteliste: rolle === 'haus' ? this.mittagWarteliste() : undefined,
      // Ob der Gast seine Tischnummer erfaehrt. Standard: nein - sie ist intern.
      tischAnzeigen: this.#lies('tischAnzeigen', false) === true,
      // Schickt der Dienst eine SMS, wenn das Essen fertig ist? Standard:
      // nein - sie kostet Geld, das schaltet der Wirt selbst ein.
      smsAn: this.#lies('smsAn', false) === true,
      // Wer meldet "Essen fertig": die Kueche, der Wirt oder beide. Standard
      // ist die Kueche, weil dort jemand am Bildschirm steht. Der Stand selbst
      // ist immer auf beiden Seiten sichtbar - die Einstellung entscheidet nur,
      // wo der Knopf erscheint. Wer nicht zustaendig ist, soll trotzdem sehen,
      // ob das Essen schon fertig ist; im Unklaren zu lassen waere schlimmer
      // als ein Knopf zu viel.
      fertigWer: this.#fertigWer(),
      // Liegt ein geleerter Tag im Papierkorb, kann die Ansicht Rueckgaengig
      // anbieten - nur die Eckdaten, nie der Inhalt.
      papierkorb: (() => {
        const korb = this.#lies('papierkorb', null);
        if (!korb || korbAbgelaufen(korb)) return null;
        return { tag: korb.tag, zeit: korb.zeit, anzahl: (korb.parties || []).length + (korb.takeawayIds || []).length };
      })(),
      stand: this.#lies('version', 0)
    };
  }

  /**
   * Eine Aenderung melden, in zwei Schritten: den Stand hochzaehlen und fuer
   * jede Rolle bauen - das kann scheitern -, dann verschicken - das
   * nicht. Getrennt, damit das Einspielen einer Sicherung den ersten Schritt
   * noch in seiner Transaktion gehen kann (wiederherstellen).
   */
  #bauePakete() {
    const version = (Number(this.#lies('version', 0)) || 0) + 1;
    this.#schreib('version', version);
    return {
      haus: JSON.stringify({ art: 'aenderung', stand: this.#stand('haus') }),
      schirm: JSON.stringify({ art: 'aenderung', stand: this.#stand('schirm') }),
      kueche: JSON.stringify({ art: 'aenderung', stand: this.#stand('kueche') })
    };
  }

  #verschicke(pakete) {
    for (const socket of this.ctx.getWebSockets()) {
      try { socket.send(pakete[this.#rolleVon(socket)]); } catch { /* gleich weg, kein Grund zum Abbruch */ }
    }
  }

  #meldeAenderung() {
    this.#verschicke(this.#bauePakete());
  }

  // ---- Oeffentlich: eine Onlinebuchung -------------------------------------

  async buche(roh, heute, basis = '', jetzt = '') {
    const gecheckt = pruefeAnfrage(roh, { heute });
    if (!gecheckt.ok) return { ok: false, grund: gecheckt.grund };
    // Feiertage und zugesperrte Tage: die Seite zeigt es vorher an, aber die
    // Seite ist nicht die Grenze - der Dienst ist es.
    if (this.#tagIstZu(gecheckt.anfrage?.date || roh?.date)) return { ok: false, grund: 'geschlossen' };
    // Der Wirt hat den Tag voll gemeldet oder die Zeit blockiert: online
    // kommt dann nichts mehr an. Die Seite graut die Zeit vorher aus, aber
    // die Seite ist nicht die Grenze - der Dienst ist es.
    if (this.#onlineGesperrt(gecheckt.anfrage?.date, gecheckt.anfrage?.time)) {
      return { ok: false, grund: 'voll', alternativen: [] };
    }

    // Eine Erreichbarkeit ist Pflicht. Nicht fuer Werbung, sondern damit eine
    // Absage ankommt: sagt das Haus den Mittag ab, muss jeder Gast das
    // erfahren - Mail oder Telefon, eines genuegt.
    const kontaktCheck = pruefeKontakt(roh?.kontakt || {});
    if (!kontaktCheck.ok) return { ok: false, grund: kontaktCheck.grund };

    // Nur der Mittag: Die Seite bietet nur die Zeiten zwischen den
    // Oeffnungszeiten an, aber die Seite ist nicht die Grenze. Ein Aufruf mit
    // 20:00 Uhr wurde bis 22.09. angenommen - abends ist die "wirtschaft"
    // aber zu (Tischreservierung nur mittags, abends zaehlt das Ticket).
    // Und heute nur, was noch kommt: bis 27.12.2026 ging um 12:31 Uhr ein Tisch
    // fuer 11:30 Uhr durch, samt Zusage.
    if (!this.#zeitMoeglich(gecheckt.anfrage.date, gecheckt.anfrage.time, heute, jetzt)) {
      return { ok: false, grund: 'uhrzeit' };
    }

    // Bis zum Speichern wartet diese Funktion auf nichts (kein await): vom
    // ersten Blick in den Bestand - Tag zu, Zeit gesperrt - bis #sichere()
    // laeuft sie in einem Zug. Zwei Buchungen im selben Augenblick koennen
    // einander deshalb nicht uebersehen, und was das Haus sperrt, gilt schon
    // fuer die naechste Buchung.
    //
    // Bis 22.12.2026 gab es hier zwei Pausen: die Oeffnungszeiten wurden
    // "erwartet", und fuer ein Gastprofil wurde ein Schluessel gerechnet - der
    // stand sogar zwischen "Belegung lesen" und "speichern". In der Pruefung
    // (check-generalprobe.mjs) bekamen zwei gleichzeitige Buchungen so
    // denselben Tisch. Ob die Laufzeit bei Cloudflare an diesen Stellen
    // wirklich eine zweite Buchung dazwischenlaesst, ist nicht belegt; der
    // Dienst soll davon nicht abhaengen (Gegenpruefung).
    //
    // Ein Gastprofil legt eine Buchung nicht mehr an und aendert auch keines.
    // Die Seite fragt seit 23.08.2026 nicht mehr danach, und die
    // Datenschutzerklaerung beschreibt es seither nicht mehr - der Dienst nahm
    // den Wunsch (`profil`) trotzdem weiter an. Wer eine fremde Adresse
    // nannte, konnte so deren Profil hochzaehlen und die gespeicherte
    // Unvertraeglichkeit ueberschreiben, ohne jeden Nachweis (Gegenpruefung).
    // Bestehende Profile bleiben: das Haus sieht sie an ihren Reservierungen,
    // der Widerruf loescht sie (gastAuskunft), nach zwei Jahren fallen sie
    // weg. Wer den Baustein wieder will, braucht zuerst eine Bestaetigung der
    // Adresse; die Bausteine dafuer liegen in gast.mjs.

    // Notbremse: Zaehler je angefangener Stunde, ohne irgendeine Kennung des
    // Absenders zu speichern. Eine IP zu hinterlegen waere mehr Datenhaltung,
    // als der Zweck rechtfertigt.
    const fenster = heute + String(new Date().getUTCHours());
    const zaehler = this.#lies('fenster', { fenster: '', anzahl: 0 });
    const anzahl = zaehler.fenster === fenster ? zaehler.anzahl : 0;
    if (anzahl >= ONLINE_PRO_STUNDE) return { ok: false, grund: 'zu_viele' };

    const { anfrage } = gecheckt;
    const parties = this.#alle();

    // Dieselbe Person, derselbe Tag, dieselbe Zeit: das ist ein Doppelklick,
    // keine zweite Gruppe. Seit der Generalprobe vom 22.12.2026 gilt dafuer:
    //
    // - "Dieselbe Person" heisst derselbe Name UND dieselbe Erreichbarkeit.
    //   Der Name allein genuegte bis dahin - und die Antwort trug die ganze
    //   gespeicherte Reservierung: wer Name, Tag und Zeit eines Gastes kannte,
    //   bekam dessen Mailadresse, Telefonnummer, Wunsch und den Schluessel
    //   zur Absage. Dieser Aufruf ist oeffentlich. Jetzt erfaehrt ein Fremder
    //   nichts mehr, nicht einmal, ob es die Reservierung gibt - und zwei
    //   Gaeste mit demselben Namen zur selben Zeit bekommen beide ihren Platz.
    // - Eine abgesagte Reservierung zaehlt nicht. Wer absagte und dieselbe
    //   Zeit noch einmal buchte, las "haben wir schon", waehrend im Haus nur
    //   die stornierte stand.
    // - Hinaus geht nur, was die Seite fuer ihren Satz braucht.
    const doppelt = parties.find(party => party.status !== 'storniert'
      && party.date === anfrage.date && party.time === anfrage.time
      && String(party.name || '').toLowerCase() === anfrage.name.toLowerCase()
      && gleicherKontakt(party.kontakt, kontaktCheck.kontakt));
    if (doppelt) {
      return {
        ok: true, doppelt: true,
        reservierung: { name: doppelt.name, date: doppelt.date, time: doppelt.time, guests: doppelt.guests }
      };
    }

    // Ist die Automatik aus, wird die Anfrage angenommen, aber nicht gesetzt -
    // Wolfgang teilt selbst ein. Der Gast erfaehrt das auch so.
    const automatik = this.#lies('automatik', true) !== false;
    const { result, floorplan } = automatik
      ? verteile(anfrage, {
        config: this.#plan(),
        parties,
        blocked: this.#lies('blocked', []),
        standardEtage: this.#lies('standardEtage', null),
        deckel: this.#lies('deckel', null)
      })
      : { result: { ok: false, reason: 'von_hand' }, floorplan: null };

    // Die Weiche, die vorher fehlte: "kein Ergebnis" hat zwei voellig
    // verschiedene Bedeutungen. Ist die Automatik AUS, ist das gewollt -
    // Wolfgang teilt von Hand ein, die Anfrage wird angenommen. Ist die
    // Automatik AN, heisst kein Ergebnis: es ist wirklich voll (Taktgrenze
    // oder kein Tisch). Dann muss die Antwort NEIN sein - eine gespeicherte
    // Zusage ohne Tisch waere ein Versprechen, das die Kueche nicht halten
    // kann. Genau dieser Fall rutschte bisher als "angenommen" durch; die
    // Gaesteseite verdeckte es, weil sie volle Zeiten ausgraut - aber die
    // Seite ist nicht die Grenze, der Dienst ist es.
    if (automatik && !result.ok) {
      return {
        ok: false,
        grund: 'voll',
        alternativen: (result.alternatives || []).map(entry => entry.startsAt.slice(11))
      };
    }

    const nummer = (Number(this.#lies('zaehler', 0)) || 0) + 1;
    this.#schreib('zaehler', nummer);
    const id = machId(Date.parse(`${anfrage.date}T${anfrage.time}:00Z`), nummer);
    const party = {
      id,
      ...anfrage,
      // Der Wunsch des Gastes - Fensterplatz, Kinderstuhl, glutenfrei. Er
      // steht beim Wirt an der Zeile; die Seite fragt ihn freiwillig ab.
      notiz: String(roh?.wunsch ?? '').replace(/\s+/g, ' ').trim().slice(0, 140) || null,
      kontakt: kontaktCheck.kontakt,
      // Kennung und Zaehler des Kalendereintrags kommen vom Dienst. Nur so
      // laesst sich derselbe Termin spaeter zurueckziehen.
      uid: termin_uid(id),
      sequenz: 0,
      token: this.#token(),
      status: 'offen',
      tableIds: result.ok ? result.tableIds : [],
      dishes: {},
      arrived: null,
      left: null,
      source: 'online',
      quelle: 'online',
      eingegangen: new Date().toISOString()
    };
    this.#sichere(party);
    this.#zaehle(party.date, 'reservierungen', '-', 1);
    this.#zaehle(party.date, 'gaeste', '-', Number(party.guests) || 0);
    this.#schreib('fenster', { fenster, anzahl: anzahl + 1 });
    this.#meldeAenderung();
    this.ctx.waitUntil(this.#pushHausAlle({
      art: 'reservierung',
      titel: `Neue Reservierung · ${party.time}`,
      text: `${party.name} · ${party.guests} ${Number(party.guests) === 1 ? 'Person' : 'Personen'} · ${party.date}`,
      datum: party.date
    }));

    if (!result.ok) {
      // Ohne Tischautomatik ("von Hand", seit 07.09.) ist die Reservierung
      // trotzdem fix - und der Gast bekommt seine Bestaetigung. Bis 06.10.
      // stieg der Dienst hier VOR dem Versand aus: kein Gast bekam eine
      // Bestaetigungsmail, obwohl die Seite sie versprach.
      this.#bestaetigeGast(party, { tisch: null, etage: null, basis });
      return {
        ok: true, angenommen: true, tisch: null, grund: result.reason, automatik,
        alternativen: (result.alternatives || []).map(entry => entry.startsAt.slice(11)),
        reservierung: ohneGeheimnis(party)
      };
    }
    const tisch = floorplan.tables.find(table => table.id === result.tableIds[0]);

    // Die Tischnummer ist eine interne Groesse: der Gast braucht die Zusage,
    // nicht die Nummer. Nur wenn das Haus sie ausdruecklich zeigt, geht sie
    // in Antwort und Mail - intern ist der Tisch immer zugewiesen.
    const zeigeTisch = this.#lies('tischAnzeigen', false) === true;
    const tischText = zeigeTisch ? result.numbers.join(' + ') : null;
    const etageText = zeigeTisch ? (tisch?.levelName || null) : null;

    // Die Bestaetigung geht raus, nachdem die Antwort beim Gast ist. Ein
    // langsamer oder gestoerter Mailversand darf die Reservierung nicht
    // aufhalten und schon gar nicht scheitern lassen.
    this.#bestaetigeGast(party, { tisch: tischText, etage: etageText, basis });

    return {
      ok: true, angenommen: true, fix: true,
      tisch: tischText,
      etage: etageText,
      reservierung: ohneGeheimnis(zeigeTisch ? party : { ...party, tableIds: [] })
    };
  }

  // ---- Mail: Bestaetigung und Absage --------------------------------------

  /** Mail an den Gast - oder, ohne Mail, eine SMS an seine Nummer. */
  #bestaetigeGast(party, { tisch, etage, basis }) {
    this.ctx.waitUntil(this.#schickeBestaetigung(party, { tisch, etage, basis }));
    // Eine SMS nur, wenn keine Mailadresse da ist. Sonst traegt die
    // Bestaetigungsmail dieselbe Auskunft, und die SMS waere ein zweites Mal
    // dasselbe - auf Kosten des Hauses.
    if (!party.kontakt?.email && party.kontakt?.telefon) {
      this.ctx.waitUntil(this.#schickeSms(party.kontakt.telefon, reservierungText({
        datum: new Intl.DateTimeFormat('de-AT', { day: '2-digit', month: '2-digit' })
          .format(new Date(`${party.date}T12:00:00Z`)),
        zeit: party.time,
        personen: party.guests
      })));
    }
  }

  /**
   * Der Veranstalter im Kalender des Gastes bleibt der der ersten
   * Bestaetigung (15.11.2026). Stellt das Haus den Absender um, kaeme eine
   * spaetere Absage sonst von einer anderen Adresse - und Outlook und Google
   * uebernehmen eine Absage oft nur vom urspruenglichen Veranstalter. Gemerkt
   * am Eintrag; hat er noch keinen, gilt ab jetzt dieser.
   */
  #merkeOrganisator(party, absender) {
    if (party?.organisator) return party.organisator;
    const zeile = this.ctx.storage.sql.exec('SELECT daten FROM reservierungen WHERE id = ?', party?.id).toArray()[0];
    let gespeichert = null;
    try { gespeichert = zeile ? JSON.parse(zeile.daten) : null; } catch { gespeichert = null; }
    if (gespeichert?.organisator) return gespeichert.organisator;
    if (gespeichert) this.#sichere({ ...gespeichert, organisator: absender });
    return absender;
  }

  async #schickeBestaetigung(party, { tisch, etage, basis }) {
    if (!party.kontakt?.email) return { ok: false, grund: 'keine_mail' };
    const absender = this.#absender('service');
    if (!absender) return { ok: false, grund: 'nicht_eingerichtet' };
    const organisator = this.#merkeOrganisator(party, absender);

    const termin = baueTermin({
      uid: party.uid,
      sequenz: party.sequenz,
      methode: 'REQUEST',
      jetzt: jetztFuerKalender(),
      name: party.name,
      tag: party.date,
      zeit: party.time,
      gaeste: party.guests,
      tisch,
      etage,
      absender: organisator
    });
    // Terminhinweise nur, wenn ihnen nicht widersprochen wurde. Der Block
    // faellt sonst ersatzlos weg - die Bestaetigung selbst bleibt gleich.
    const stumm = await this.#willKeineTermine(party.kontakt);
    const inhalt = bestaetigungsMail({
      name: party.name,
      tag: party.date,
      zeit: party.time,
      gaeste: party.guests,
      tisch,
      etage,
      absageLink: `${basis}/absage?t=${party.token}`,
      telefon: party.kontakt?.telefon || '',
      email: party.kontakt?.email || '',
      events: stumm ? [] : naechsteEvents(party.date, String(this.env?.GAESTE_SEITE || '').replace(/\/+$/, '')),
      widerspruchLink: stumm ? '' : `${basis}/termine/aus?t=${party.token}`
    });
    return this.#sende(brevoPaket({
      absender,
      an: party.kontakt.email,
      anName: party.name,
      betreff: inhalt.betreff,
      html: inhalt.html,
      text: inhalt.text,
      anhang: { name: `wirtschaft-dornbirn-${party.date}.ics`, inhalt: termin }
    }));
  }

  /**
   * Die Absage. Sie zieht denselben Termin zurueck, den die Bestaetigung
   * gelegt hat: gleiche Kennung, hoehere Nummer, METHOD:CANCEL. Damit
   * verschwindet der Eintrag im Kalender des Gastes von selbst.
   */
  async #schickeAbsage(party, { grund, vomHaus }) {
    if (!party.kontakt?.email) return { ok: false, grund: 'keine_mail' };
    const absender = this.#absender('service');
    if (!absender) return { ok: false, grund: 'nicht_eingerichtet' };
    // Derselbe Veranstalter wie in der Bestaetigung (#merkeOrganisator).
    const organisator = this.#merkeOrganisator(party, absender);

    const termin = baueTermin({
      uid: party.uid,
      sequenz: party.sequenz,
      methode: 'CANCEL',
      jetzt: jetztFuerKalender(),
      name: party.name,
      tag: party.date,
      zeit: party.time,
      gaeste: party.guests,
      grund,
      absender: organisator
    });
    const inhalt = absageMail({
      name: party.name, tag: party.date, zeit: party.time, gaeste: party.guests, grund, vomHaus
    });
    return this.#sende(brevoPaket({
      absender,
      an: party.kontakt.email,
      anName: party.name,
      betreff: inhalt.betreff,
      html: inhalt.html,
      text: inhalt.text,
      anhang: { name: `wirtschaft-dornbirn-${party.date}-absage.ics`, inhalt: termin }
    }));
  }

  #storniere(party, grund) {
    return {
      ...party,
      status: 'storniert',
      storniertAm: new Date().toISOString(),
      stornoGrund: grund || null,
      // Der Tisch ist ab sofort wieder frei - das ist der eigentliche Zweck.
      tableIds: [],
      sequenz: (Number(party.sequenz) || 0) + 1
    };
  }

  /** Der Gast sagt selbst ab, ueber den Link in seiner Bestaetigung. */
  async gastAbsage(token) {
    const party = this.#reservierungMitToken(String(token || ''));
    if (!party) return { ok: false, grund: 'unbekannt' };
    if (party.status === 'storniert') return { ok: true, schon: true, reservierung: ohneGeheimnis(party) };

    const storniert = this.#storniere(party, null);
    this.#sichere(storniert);
    this.#meldeAenderung();
    this.ctx.waitUntil(this.#schickeAbsage(storniert, { grund: null, vomHaus: false }));
    // Der freigewordene Platz gehoert als Erstes der Warteliste.
    this.ctx.waitUntil(this.#wartelisteAnstossen(storniert.date, storniert.guests));
    return { ok: true, reservierung: ohneGeheimnis(storniert) };
  }

  // ---- Warteliste ----------------------------------------------------------

  /** Der Gast traegt sich ein, wenn der Mittag voll ist. */
  async wartelisteEintragen(roh) {
    const geprueft = pruefeWartelisteEintrag(roh);
    if (!geprueft.ok) return geprueft;
    const heute = jetztImHaus().datum;
    // Nur so weit voraus, wie sich online buchen laesst: geloescht wird der
    // Eintrag nach seinem Tag - fuer das Jahr 2999 also nie.
    if (geprueft.eintrag.datum < heute || geprueft.eintrag.datum > tagVersetzt(heute, ONLINE_TAGE_VORAUS)) {
      return { ok: false, grund: 'datum' };
    }
    if (this.#tagIstZu(geprueft.eintrag.datum)) return { ok: false, grund: 'geschlossen' };
    const liste = raeumeWartelisteAb(this.#lies('warteliste', []), heute);
    const ergebnis = nimmAuf(liste, geprueft.eintrag, new Date().toISOString());
    if (!ergebnis.ok) return ergebnis;
    this.#schreib('warteliste', ergebnis.liste);
    this.#meldeAenderung();
    return { ok: true, schon: ergebnis.schon === true };
  }

  /**
   * Es ist etwas frei geworden: den Ersten verstaendigen, der passt.
   * Die Mail reserviert nichts - sie oeffnet die Tuer zum normalen Weg mit
   * denselben Grenzen. Fehlt die Basisadresse oder der Absender, passiert
   * still nichts; die Liste bleibt und der naechste Storno stoesst neu an.
   *
   * Nimmt der Mailversand genau diese Adresse nicht an (vertippt), ist der
   * Tisch trotzdem frei: gleich kommt der Naechste dran. Sonst hielte eine
   * falsche Adresse an erster Stelle alle dahinter auf. Bei jedem anderen
   * Fehler - Netz weg, Schluessel falsch, Stoerung - ginge es allen gleich;
   * dann ist Schluss, und der Erste bleibt der Erste.
   */
  async #wartelisteAnstossen(datum, freiePersonen) {
    // Kocht das Haus an dem Tag nicht, ist auch kein Tisch frei geworden.
    if (this.#tagIstZu(datum)) return;
    const heute = jetztImHaus().datum;
    const vergeblich = new Set();
    for (;;) {
      const liste = raeumeWartelisteAb(this.#lies('warteliste', []), heute);
      const dran = naechsterWartender(liste.filter(e => !vergeblich.has(e.email)), datum, freiePersonen);
      if (!dran) { this.#schreib('warteliste', liste); return; }
      if (!this.#absender('service') || !this.env?.GAESTE_SEITE) return;
      // Vermerkt wird VOR der Mail: sagen zwei kurz hintereinander ab, bekommt
      // nicht derselbe Wartende beide Tische. Geht die Mail nicht hinaus, wartet
      // er weiter, und der Fehlversuch steht in seiner Zeile. Bis 23.12.2026
      // stand er dann als "verstaendigt" da, und niemand erfuhr davon.
      this.#schreib('warteliste', markiereInformiert(liste, dran, new Date().toISOString()));
      const ergebnis = await this.#mittagVerstaendigen(dran);
      const frisch = raeumeWartelisteAb(this.#lies('warteliste', []), heute);
      if (frisch.some(e => e.datum === dran.datum && e.email === dran.email && e.eingetragen === dran.eingetragen)) {
        const stand = ergebnis.ok ? frisch : setzeMittagStatus(frisch, dran.datum, dran.email, 'wartet');
        this.#schreib('warteliste', merkeMittagMail(stand, dran.datum, dran.email, ergebnis, new Date().toISOString()));
        this.#meldeAenderung();
      }
      if (ergebnis.ok || ergebnis.status !== 400 || ergebnis.art !== 'brevo_fehler') return;
      vergeblich.add(dran.email);
    }
  }

  /** Nur fuers Haus: wie viele heute und kommend warten. Ohne Adressen. */
  wartelisteZahl(datum) {
    return this.#lies('warteliste', []).filter(eintrag =>
      eintrag.datum === datum && eintrag.status === 'wartet').length;
  }

  /**
   * Die Mittags-Warteliste, wie sie der Wirt sieht: je Tag eine Gruppe.
   *
   * Bis zum 21.09.2026 gab es diese Ansicht nicht. Der Gast trug sich ein,
   * der Dienst verstaendigte bei einer Absage von selbst - und im Haus sah
   * das niemand. Wer nicht drankam, blieb es stillschweigend.
   */
  mittagWarteliste() {
    const heute = jetztImHaus().datum;
    return mittagUebersicht(raeumeWartelisteAb(this.#lies('warteliste', []), heute), heute);
  }

  /**
   * Die Handgriffe des Wirts an der Mittagsliste: verstaendigen (dieselbe
   * Mail, die auch die Automatik schickt), zurueck auf wartend, entfernen.
   * Angesprochen wird ueber Tag und Mailadresse - zusammen eindeutig.
   */
  async mittagWartelisteAktion(befehl) {
    const heute = jetztImHaus().datum;
    const liste = raeumeWartelisteAb(this.#lies('warteliste', []), heute);
    const datum = String(befehl?.datum || '');
    const email = String(befehl?.email || '').trim().toLowerCase();
    const eintrag = liste.find(e => e.datum === datum && e.email === email);
    if (!eintrag) return { ok: false, grund: 'unbekannt' };
    const art = String(befehl?.art || '');

    if (art === 'mail') {
      if (this.#tagIstZu(datum)) return { ok: false, grund: 'geschlossen' };
      const ergebnis = await this.#mittagVerstaendigen(eintrag);
      // Frisch gelesen - siehe eventWartelisteAktion. Und nur derselbe Eintrag:
      // wer sich waehrend der Mail aus- und neu eingetragen hat, wartet wieder.
      const frisch = raeumeWartelisteAb(this.#lies('warteliste', []), heute);
      if (frisch.some(e => e.datum === datum && e.email === email && e.eingetragen === eintrag.eingetragen)) {
        this.#schreib('warteliste', merkeMittagMail(frisch, datum, email, ergebnis, new Date().toISOString()));
      }
      this.#meldeAenderung();
      return { ok: ergebnis.ok === true, grund: ergebnis.ok ? '' : String(ergebnis.grund || 'fehler') };
    }
    if (art === 'wartet' || art === 'informiert') {
      this.#schreib('warteliste', setzeMittagStatus(liste, datum, email, art));
      this.#meldeAenderung();
      return { ok: true };
    }
    if (art === 'entfernen') {
      this.#schreib('warteliste', entferneMittagEintrag(liste, datum, email));
      this.#meldeAenderung();
      return { ok: true };
    }
    return { ok: false, grund: 'art' };
  }

  /** Die Mail "ein Tisch ist frei geworden" - von Hand ausgeloest. */
  async #mittagVerstaendigen(eintrag) {
    const absender = this.#absender('service');
    const seite = String(this.env?.GAESTE_SEITE || '').replace(/\/+$/, '');
    if (!absender || !seite) return { ok: false, grund: 'nicht_eingerichtet' };
    const inhalt = wartelisteFreiMail({
      name: eintrag.name, tag: eintrag.datum, personen: eintrag.personen,
      buchungsLink: `${seite}/tischreservierung.html?tag=${eintrag.datum}`
    });
    return this.#sende(brevoPaket({
      absender, an: eintrag.email, anName: eintrag.name,
      betreff: inhalt.betreff, html: inhalt.html, text: inhalt.text
    }));
  }

  // ---- Warteliste fuer ausverkaufte Abende ---------------------------------
  //
  // Die Liste liegt unter EINEM Schluessel, wie die Mittags-Warteliste: es
  // sind wenige hundert Eintraege im Jahr, keine Tabelle wert. Vergangenes
  // faellt bei jedem Lesen weg - mitsamt Adresse.

  #eventWarteliste() {
    return raeumeEventWartelisteAb(this.#eventWartelisteMitDatum(), jetztImHaus().datum);
  }

  /**
   * War der Ticketdienst weg, als sich jemand eintrug, fehlt dem Eintrag das
   * Datum. Kennt der Dienst den Abend inzwischen, gilt dessen Datum - sonst
   * fiele der Eintrag nach 60 Tagen weg, auch wenn der Abend erst kommt.
   */
  #eventWartelisteMitDatum() {
    const termine = this.#lies('termine', {});
    return this.#lies('eventWarteliste', [])
      .map(eintrag => (eintrag.datum ? eintrag : { ...eintrag, datum: termine[eintrag.weg]?.termin?.date || '' }));
  }

  #eventWartelisteSchreib(liste) {
    this.#schreib('eventWarteliste', liste);
    this.#meldeAenderung();
  }

  /**
   * Die Uebersicht fuer den Wirt - Wege mit Wartenden, samt Stand beim
   * Ticketdienst. Ohne die Geheimnisse der Gaeste: die stehen in ihren
   * Mails, und wer sie braucht (Eintrag am Telefon), bekommt sie dort.
   */
  eventWartelisteUebersicht() {
    return wartelisteUebersicht(this.#eventWarteliste(), this.#lies('termine', {}), jetztImHaus().datum, AUSVERKAUFT_LAUT_PREISEN)
      .map(gruppe => ({ ...gruppe, eintraege: gruppe.eintraege.map(({ token, ...rest }) => rest) }));
  }

  /**
   * Ein Gast (oder der Wirt am Telefon) traegt sich fuer einen oder mehrere
   * Wege ein. Die Kennungen muessen beim Ticketdienst existieren; was der
   * Dienst ueber den Abend weiss, kommt aus seinem Stand - nicht aus dem
   * Browser des Gastes.
   */
  async eventWartelisteEintragen(roh, quelle = 'gast', basis = '') {
    const geprueft = pruefeEventWartelisteEintrag(roh, new Set(this.#alleKennungen()));
    if (!geprueft.ok) return geprueft;
    // Der Stand des Ticketdienstes, damit Titel und Datum stimmen. Ist er
    // leer (frischer Dienst), wird er hier gefuellt - der Gast wartet dann
    // eine Sekunde laenger, dafuer steht beim Wirt der richtige Abend.
    let termine = this.#lies('termine', {});
    if (geprueft.eintrag.wege.some(weg => !termine[weg]?.termin)) {
      await this.termine();
      termine = this.#lies('termine', {});
    }
    const heute = jetztImHaus().datum;
    const wegeInfo = {};
    const buchbare = [];
    for (const weg of geprueft.eintrag.wege) {
      const termin = termine[weg]?.termin;
      if (termin && termin.date < heute) return { ok: false, grund: 'vergangen' };
      wegeInfo[weg] = wegAusTermin(termin, weg, roh?.ersatz?.[weg] || {});
      if (wegStand(termine[weg], weg, AUSVERKAUFT_LAUT_PREISEN).buchbar === true) buchbare.push(weg);
    }
    // Fuer diesen Abend gibt es gerade Karten. Einen Gast auf eine Liste zu
    // setzen, waehrend er kaufen koennte, waere die falsche Auskunft - die
    // Seite schickt ihn stattdessen zum Ticketdienst. Der Wirt darf es
    // trotzdem: am Telefon weiss er mehr als jede Momentaufnahme.
    if (quelle === 'gast' && buchbare.length === geprueft.eintrag.wege.length) {
      return {
        ok: false,
        grund: 'buchbar',
        wege: buchbare.map(weg => ({ weg, titel: wegeInfo[weg].titel, ticketUrl: wegeInfo[weg].ticketUrl }))
      };
    }
    // Steht nur EIN Weg wieder offen, wird er stillschweigend ausgelassen:
    // die uebrigen Haken sind gemeint, und ein Fehler waere hier im Weg.
    if (quelle === 'gast' && buchbare.length) {
      geprueft.eintrag.wege = geprueft.eintrag.wege.filter(weg => !buchbare.includes(weg));
    }
    const neu = () => ({
      id: `ew-${Date.now().toString(36)}-${Math.trunc(Math.random() * 1e6).toString(36)}`,
      token: crypto.randomUUID().replace(/-/g, '')
    });
    const ergebnis = nimmAufEvent(this.#eventWarteliste(), geprueft.eintrag, wegeInfo, new Date().toISOString(), neu, quelle);
    if (!ergebnis.ok) return { ok: false, grund: ergebnis.voll.length ? 'voll' : 'weg' };
    this.#eventWartelisteSchreib(ergebnis.liste);

    // Die Aufnahme bestaetigen - mit dem Link zum Austragen. Nur fuer neue
    // Eintraege, und nur, wenn der Gast selbst kam: wer beim Wirt anruft,
    // hat seine Bestaetigung schon am Telefon bekommen.
    if (ergebnis.angelegt.length && quelle === 'gast') {
      // Deckt der Eintrag nur Kulturhaus-Abende ab, kommt die Mail von Emma
      // & Eugen; sobald ein Abend in der "wirtschaft" dabei ist, von dort.
      const nurKulturhaus = ergebnis.angelegt.every(e => e.haus === 'kulturhaus');
      const absender = this.#absender('warteliste', nurKulturhaus ? 'kulturhaus' : 'wirtschaft');
      if (absender && basis) {
        const inhalt = eventWartelisteAufnahmeMail({
          name: geprueft.eintrag.name,
          wege: ergebnis.angelegt.map(e => ({ titel: e.titel, datum: e.datum, zeit: e.zeit,
            // Die Kategorien des Weges ("dinner & konzert (sitzplatz)",
            // "Kategorie 1 / Kategorie 2") - live gelesen, sonst hinterlegt.
            kategorie: ((Array.isArray(termine[e.weg]?.preise) && termine[e.weg].preise.length
              ? termine[e.weg].preise : ticketistPreise?.preise?.[e.weg]) || [])
              .map(p => p.name).filter(Boolean).join(' / ') })),
          telefon: geprueft.eintrag.telefon || '', email: geprueft.eintrag.email || '',
          personen: geprueft.eintrag.personen || 0,
          austragLinks: ergebnis.angelegt.map(e => `${basis}/warteliste/antwort?t=${e.token}&a=austragen`)
        });
        this.ctx.waitUntil(this.#sende(brevoPaket({
          absender, an: geprueft.eintrag.email, anName: geprueft.eintrag.name,
          betreff: inhalt.betreff, html: inhalt.html, text: inhalt.text
        })));
      }
    }
    return {
      ok: true,
      neu: ergebnis.angelegt.map(e => ({
        weg: e.weg, titel: e.titel, datum: e.datum, id: e.id,
        // Nur fuers Haus: die Antwortlinks des Gastes, falls der Wirt sie
        // selbst weitergibt (Telefon, WhatsApp). Der Gast bekommt sie in
        // seiner Mail - in seiner Antwort stehen sie nie.
        ...(quelle === 'wirt' && basis ? {
          antwort: {
            gebucht: `${basis}/warteliste/antwort?t=${e.token}&a=gebucht`,
            keinBedarf: `${basis}/warteliste/antwort?t=${e.token}&a=kein_bedarf`,
            austragen: `${basis}/warteliste/antwort?t=${e.token}&a=austragen`
          }
        } : {})
      })),
      schon: ergebnis.schon,
      voll: ergebnis.voll
    };
  }

  /**
   * Die Handgriffe des Wirts: verstaendigen (eine Mail, sofort, mit
   * Zeitstempel), Stand setzen, Notiz, entfernen. `mail_alle` schickt an
   * alle Wartenden eines Weges - in der Reihenfolge der Liste.
   */
  async eventWartelisteAktion(befehl, basis = '') {
    const art = String(befehl?.art || '');
    const liste = this.#eventWarteliste();
    const jetzt = new Date().toISOString();

    if (art === 'mail' || art === 'mail_alle') {
      const ziele = art === 'mail'
        ? liste.filter(e => e.id === befehl?.id)
        : liste.filter(e => e.weg === String(befehl?.weg || '') && e.status === 'wartet');
      if (!ziele.length) return { ok: false, grund: 'unbekannt' };
      const ergebnisse = [];
      for (const { id } of ziele) {
        // Vor und nach jeder Mail frisch gelesen: waehrend die Mails
        // hinausgehen, traegt sich vielleicht jemand aus oder neu ein, oder er
        // antwortet. Bis 22.12.2026 wurde am Ende die Liste vom Anfang
        // zurueckgeschrieben - der eine stand dann wieder drauf, der andere
        // war weg.
        const eintrag = this.#eventWarteliste().find(e => e.id === id);
        if (!eintrag || (art === 'mail_alle' && eintrag.status !== 'wartet')) continue;
        // Vermerkt wird VOR der Mail: "Wieder Karten" klingelt auf jedem Geraet
        // des Hauses. Druecken zwei auf "alle verstaendigen", bekaeme sonst fast
        // jeder zwei Mails. Geht eine nicht hinaus, wartet der Gast weiter.
        const wartete = eintrag.status === 'wartet';
        if (wartete) this.#schreib('eventWarteliste', setzeStatus(this.#eventWarteliste(), id, 'informiert'));
        const ergebnis = await this.#eventWartelisteVerstaendigen(eintrag, basis, befehl?.hinweis);
        let frisch = this.#eventWarteliste();
        if (wartete && !ergebnis.ok && frisch.find(e => e.id === id)?.status === 'informiert') frisch = setzeStatus(frisch, id, 'wartet');
        this.#schreib('eventWarteliste', merkeMail(frisch, id, ergebnis, new Date().toISOString()));
        ergebnisse.push({ id: eintrag.id, ok: ergebnis.ok === true, grund: ergebnis.grund || '' });
      }
      this.#meldeAenderung();
      const gelungen = ergebnisse.filter(e => e.ok).length;
      return { ok: gelungen > 0, gesendet: gelungen, versucht: ergebnisse.length, ergebnisse, grund: gelungen ? '' : (ergebnisse[0]?.grund || 'fehler') };
    }

    const eintrag = liste.find(e => e.id === befehl?.id);
    if (!eintrag) return { ok: false, grund: 'unbekannt' };
    if (art === 'gebucht' || art === 'kein_bedarf' || art === 'wartet') {
      this.#eventWartelisteSchreib(setzeStatus(liste, eintrag.id, art, { von: 'wirt', jetzt, notiz: befehl?.notiz }));
      return { ok: true };
    }
    if (art === 'notiz') {
      this.#eventWartelisteSchreib(setzeNotiz(liste, eintrag.id, befehl?.notiz));
      return { ok: true };
    }
    if (art === 'entfernen') {
      this.#eventWartelisteSchreib(entferneEintrag(liste, eintrag.id));
      return { ok: true };
    }
    return { ok: false, grund: 'art' };
  }

  /** Die Mail "es gibt wieder Karten" an einen Wartenden. */
  async #eventWartelisteVerstaendigen(eintrag, basis, hinweis) {
    const absender = this.#absender('warteliste', eintrag.haus);
    if (!absender || !basis) return { ok: false, grund: 'nicht_eingerichtet' };
    const termin = this.#lies('termine', {})[eintrag.weg]?.termin;
    const inhalt = eventWartelisteFreiMail({
      name: eintrag.name,
      titel: termin?.title || eintrag.titel,
      datum: termin?.date || eintrag.datum,
      zeit: termin?.zeit || eintrag.zeit,
      personen: eintrag.personen,
      ticketUrl: termin?.ticketUrl || `https://www.ticketist.io/events/${eintrag.weg}`,
      gebuchtLink: `${basis}/warteliste/antwort?t=${eintrag.token}&a=gebucht`,
      keinBedarfLink: `${basis}/warteliste/antwort?t=${eintrag.token}&a=kein_bedarf`,
      austragLink: `${basis}/warteliste/antwort?t=${eintrag.token}&a=austragen`,
      hinweis: String(hinweis || '').trim().slice(0, 300)
    });
    return this.#sende(brevoPaket({
      absender, an: eintrag.email, anName: eintrag.name,
      betreff: inhalt.betreff, html: inhalt.html, text: inhalt.text
    }));
  }

  /** Der Gast antwortet ueber den Link in seiner Mail. */
  async eventWartelisteAntwort(token, art) {
    const ergebnis = antwortVomGast(this.#eventWarteliste(), token, art, new Date().toISOString());
    if (!ergebnis.ok) return ergebnis;
    this.#eventWartelisteSchreib(ergebnis.liste);
    if (art === 'austragen') this.#postVergessen(ergebnis.eintrag.token, ergebnis.liste);
    return { ok: true, art, titel: ergebnis.eintrag.titel };
  }

  // ---- Geschlossene Tage ---------------------------------------------------

  /**
   * Welche Tage der Wirt zugesperrt hat - nur Zukunft (heute einschliesslich),
   * sortiert. Vergangenes faellt beim Lesen weg; eine Liste alter Sperren
   * schaut niemand mehr an.
   */
  /**
   * Alles, was fuer die Kueche "zu" heisst: vom Wirt gesperrte Tage plus die
   * Feiertage des laufenden und des naechsten Jahres - Ende Dezember zeigt
   * die Vorbestellung sonst auf den Neujahrstag.
   */
  #zuMenge() {
    const jahr = Number(jetztImHaus().datum.slice(0, 4));
    const zu = new Set(this.#geschlossen());
    for (const tag of feiertageImJahr(jahr)) zu.add(tag);
    for (const tag of feiertageImJahr(jahr + 1)) zu.add(tag);
    return zu;
  }

  #geschlossen() {
    const heute = jetztImHaus().datum;
    return [...new Set(this.#lies('geschlosseneTage', []))]
      .filter(tag => tag >= heute)
      .sort();
  }

  /** Ist an diesem Tag zu - vom Wirt gesperrt oder gesetzlicher Feiertag? */
  #tagIstZu(datum) {
    return istFeiertag(datum) || this.#geschlossen().includes(String(datum));
  }

  async geschlosseneTage() {
    return { ok: true, tage: this.#geschlossen() };
  }

  /** Einen Tag zusperren oder wieder oeffnen. Sperren stoppt NEUE Buchungen -
   *  bestehende sagt erst die Tagesabsage ab; das sind zwei Entscheidungen. */
  // ---- Annahme online: Tag voll, Zeiten blockiert ---------------------------
  //
  // Reservierungsmodell seit 06.09. (Jonas): keine Tischautomatik, die App
  // zeigt nur, wer kommt und wie viele. Die Grenze setzt der Wirt selbst -
  // ein Tag ist "voll", oder eine Zeit ist blockiert. Beides gilt nur fuer
  // Online-Reservierungen; was der Wirt selbst eintraegt, geht immer. Und
  // beides ist getrennt vom Zusperren: "voll" heisst, es wird gekocht, nur
  // online kommt nichts mehr an.

  #annahme() {
    return { voll: this.#lies('reservierungVoll', []), sperren: this.#lies('zeitSperren', []) };
  }

  /** null = frei; sonst 'voll' (ganzer Tag) oder 'zeit' (blockiertes Fenster). */
  #onlineGesperrt(datum, zeit = null) {
    const { voll, sperren } = this.#annahme();
    if (voll.includes(String(datum))) return 'voll';
    if (zeit && sperren.some(sp => sp.datum === String(datum) && sp.von <= zeit && zeit < sp.bis)) return 'zeit';
    return null;
  }

  async setzeAnnahme(roh) {
    // Die Tischautomatik laesst sich hier mit abschalten (Modell A: der
    // Dienst vergibt keine Tische, die App zeigt nur wer und wie viele).
    if (typeof roh?.automatik === 'boolean') {
      this.#schreib('automatik', roh.automatik);
      this.#meldeAenderung();
      if (roh?.datum === undefined) return { ok: true, automatik: roh.automatik, annahme: this.#annahme() };
    }
    const datum = String(roh?.datum || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(datum)) return { ok: false, grund: 'datum' };
    const heute = jetztImHaus().datum;
    // Vergangenes faellt beim Schreiben heraus - die Liste soll nicht wachsen.
    const liste = new Set(this.#lies('reservierungVoll', []).filter(tag => tag >= heute));
    if (roh?.voll) liste.add(datum); else liste.delete(datum);
    this.#schreib('reservierungVoll', [...liste].sort());
    this.#meldeAenderung();
    return { ok: true, annahme: this.#annahme() };
  }

  async setzeZeitsperre(roh, weg = false) {
    const datum = String(roh?.datum || '');
    const von = String(roh?.von || '');
    const bis = String(roh?.bis || '');
    const zeit = /^\d{2}:\d{2}$/;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(datum)) return { ok: false, grund: 'datum' };
    if (!zeit.test(von) || !zeit.test(bis) || von >= bis) return { ok: false, grund: 'zeit' };
    const heute = jetztImHaus().datum;
    const liste = this.#lies('zeitSperren', [])
      .filter(sp => sp.datum >= heute)
      .filter(sp => !(sp.datum === datum && sp.von === von && sp.bis === bis));
    if (!weg) liste.push({ datum, von, bis });
    if (liste.length > 60) return { ok: false, grund: 'zu_viele' };
    liste.sort((a, b) => (a.datum + a.von).localeCompare(b.datum + b.von));
    this.#schreib('zeitSperren', liste);
    this.#meldeAenderung();
    return { ok: true, annahme: this.#annahme() };
  }

  async setzeTagZu(datum, zu) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(datum || ''))) return { ok: false, grund: 'datum' };
    // Eine App, die ueber Nacht offen blieb, meint mit "morgen" noch gestern.
    // Ein "ok" hiesse fuer das Haus: heute ist zu.
    if (zu && String(datum) < jetztImHaus().datum) return { ok: false, grund: 'vergangen' };
    const liste = new Set(this.#geschlossen());
    if (zu) liste.add(String(datum)); else liste.delete(String(datum));
    this.#schreib('geschlosseneTage', [...liste].sort());
    this.#meldeAenderung();
    const betroffen = zu
      ? this.#amTag(String(datum)).filter(party => party.status !== 'storniert').length
      : 0;
    return { ok: true, tage: [...liste].sort(), reservierungen: betroffen };
  }

  /**
   * Das Mittagsfenster, wie es auf der Gaesteseite steht. Leitplanken statt
   * Freitext: Viertelstunden-Raster, zwischen 10:00 und 16:00, mindestens
   * eine Stunde - ein Vertipper wie 01:30 soll nie den Mittag "sperren".
   */
  // ---- Anfragen (Locations, Agentur) und Hinweis auf der Startseite -------

  /**
   * Eine Anfrage annehmen (01.10.): speichern, ans Haus mailen ("Antworten"
   * geht an den Gast), dem Gast automatisch bestaetigen, aufs Telefon melden.
   * Gespeichert wird zuerst - so geht keine Anfrage verloren, auch wenn die
   * Mail nicht ankommt; sie steht in der Wirt-Ansicht unter "haus".
   */
  async anfrageAnnehmen(roh) {
    const geprueft = pruefeAnfrageFormular(roh);
    if (!geprueft.ok) return geprueft.grund === 'spam' ? { ok: true } : geprueft;
    const fenster = new Date().toISOString().slice(0, 13);
    const zaehler = this.#lies('anfrageFenster', { fenster: '', anzahl: 0 });
    const anzahl = zaehler.fenster === fenster ? zaehler.anzahl : 0;
    if (anzahl >= ANFRAGEN_PRO_STUNDE) return { ok: false, grund: 'zu_viele' };
    this.#schreib('anfrageFenster', { fenster, anzahl: anzahl + 1 });

    const anfrage = { id: `an-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      zeit: new Date().toISOString(), status: 'neu', ...geprueft.anfrage };
    this.#schreib('anfragen', raeumeAnfragenAuf([...this.#lies('anfragen', []), anfrage], jetztImHaus().datum));
    this.#meldeAenderung();

    const absender = this.#hausAbsender();
    // Hausentscheid 03.11.2026: Anfragen an Emma & Eugen - auch dann, wenn
    // die Einstellung einmal fehlt.
    const ans = String(this.env?.ANFRAGE_MAIL || 'uri@eugen.family');
    let mailHaus = { ok: false, grund: 'nicht_eingerichtet' };
    if (absender) {
      const anHaus = anfrageAnsHaus(anfrage);
      mailHaus = await this.#sende(brevoPaket({ absender, an: ans, betreff: anHaus.betreff, html: anHaus.html, text: anHaus.text,
        antwortAn: { email: anfrage.email, name: anfrage.name } }));
      const anGast = anfrageBestaetigung(anfrage);
      this.ctx.waitUntil(this.#sende(brevoPaket({ absender, an: anfrage.email, anName: anfrage.name,
        betreff: anGast.betreff, html: anGast.html, text: anGast.text, antwortAn: { email: ans } })));
    }
    this.ctx.waitUntil(this.#pushHausAlle({
      art: 'warteliste', titel: `Neue Anfrage: ${anfrage.betreff}`.slice(0, 80),
      text: `${anfrage.name} · ${anfrage.email}`, datum: ''
    }));
    return { ok: true, mail: Boolean(mailHaus?.ok) };
  }

  anfragen() {
    const liste = raeumeAnfragenAuf(this.#lies('anfragen', []), jetztImHaus().datum);
    return liste.slice().reverse();
  }

  async anfrageAktion(befehl) {
    const liste = raeumeAnfragenAuf(this.#lies('anfragen', []), jetztImHaus().datum);
    const i = liste.findIndex(a => a.id === befehl?.id);
    if (i < 0) return { ok: false, grund: 'unbekannt' };
    if (befehl.art === 'entfernen') liste.splice(i, 1);
    else if (befehl.art === 'erledigt' || befehl.art === 'neu') liste[i] = { ...liste[i], status: befehl.art };
    else return { ok: false, grund: 'art' };
    this.#schreib('anfragen', liste);
    this.#meldeAenderung();
    return { ok: true };
  }

  hinweis() {
    const h = this.#lies('hausHinweis', null);
    return hinweisAktiv(h, jetztImHaus().datum) ? { ok: true, text: h.text, bis: h.bis } : { ok: true, text: '', bis: null, gespeichert: h || null };
  }

  async setzeHinweis(roh) {
    const geprueft = pruefeHinweis(roh);
    if (!geprueft.ok) return geprueft;
    this.#schreib('hausHinweis', geprueft.hinweis);
    this.#meldeAenderung();
    return { ok: true, ...this.hinweis() };
  }

  /** Die Mittagszeiten des Hauses. Ohne Warten lesbar - siehe buche(). */
  #oeffnung() {
    const roh = this.#lies('oeffnungszeiten', null);
    return { von: roh?.von || '11:30', bis: roh?.bis || '13:30' };
  }

  /** Gibt es diese Uhrzeit an dem Tag (noch)? Innerhalb der Mittagszeiten, und heute nur, was noch kommt. */
  #zeitMoeglich(datum, zeit, heute, jetzt) {
    const { von, bis } = this.#oeffnung();
    return zeit >= von && zeit <= bis && !(datum === heute && zeit < jetzt);
  }

  async oeffnung() {
    return { ok: true, ...this.#oeffnung() };
  }

  async setzeOeffnung(von, bis) {
    const zuMinuten = wert => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(wert || ''))
      ? Number(String(wert).slice(0, 2)) * 60 + Number(String(wert).slice(3, 5))
      : null;
    const start = zuMinuten(von);
    const ende = zuMinuten(bis);
    if (start === null || ende === null) return { ok: false, grund: 'format' };
    if (start % 15 || ende % 15) return { ok: false, grund: 'raster' };
    if (start < 600 || ende > 960) return { ok: false, grund: 'rahmen' };
    if (ende - start < 60) return { ok: false, grund: 'zu-kurz' };
    this.#schreib('oeffnungszeiten', { von: String(von), bis: String(bis) });
    this.#meldeAenderung();
    return { ok: true, von: String(von), bis: String(bis) };
  }

  /**
   * Wolfgang sagt einen ganzen Mittag ab. Jeder Gast mit Mailadresse bekommt
   * die Absage samt zurueckgezogenem Termin; wer nur eine Nummer hinterlassen
   * hat, steht in der Anrufliste. Diese Liste ist der ehrliche Teil: sie
   * verschwindet nicht, nur weil der Rest automatisch ging - und seit
   * 27.12.2026 steht auch darauf, wessen Mail nicht hinausging.
   */
  async tagAbsage(tag, eigenerGrund) {
    // Am Grund erkennt die Wirt-Ansicht, dass das Haus abgesagt hat und nicht
    // der Gast. Leer bleibt er deshalb nie.
    const grund = String(eigenerGrund || '').trim() || 'Wir kochen an diesem Tag leider nicht mittags.';
    // Absagen und offen lassen widerspricht sich: wer den Mittag absagt,
    // sperrt ihn. Sonst bucht die naechste Person eine Minute spaeter neu.
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(tag || ''))) {
      const liste = new Set(this.#geschlossen());
      liste.add(String(tag));
      this.#schreib('geschlosseneTage', [...liste].sort());
    }
    // Wer schon da ist oder war, braucht keine Absage - auch nicht, wenn das
    // Haus mitten im Mittag zusperren muss.
    const betroffen = this.#amTag(String(tag || ''))
      .filter(party => party.status !== 'storniert' && !party.arrived && !party.left);
    // Erst steht alles als abgesagt und offen da, dann gehen die Mails hinaus:
    // bricht mittendrin etwas ab, ist hoechstens einer zu viel anzurufen.
    const abgesagt = betroffen.map(party => ({ ...this.#storniere(party, grund), absageOffen: true }));
    for (const party of abgesagt) this.#sichere(party);
    const nichtErreicht = await Promise.all(abgesagt.map(async party => {
      const ergebnis = await this.#schickeAbsage(party, { grund, vomHaus: true }).catch(() => ({ ok: false }));
      if (!ergebnis.ok) return [party];
      // Frisch gelesen: waehrend der Mail kann das Haus den Eintrag geaendert
      // oder entfernt haben.
      const { absageOffen, ...frisch } = this.#amTag(party.date).find(eintrag => eintrag.id === party.id) || {};
      if (absageOffen) this.#sichere(frisch);
      return [];
    }));
    const anrufen = nichtErreicht.flat().map(party => ({
      name: party.name, zeit: party.time, telefon: party.kontakt?.telefon || null, email: party.kontakt?.email || null
    }));
    if (betroffen.length) this.#meldeAenderung();
    return { ok: true, abgesagt: betroffen.length, anrufen, stand: this.#stand() };
  }

  // ---- Newsletter ----------------------------------------------------------

  async newsletterAnmeldung(roh, basis) {
    const gecheckt = pruefeAnmeldung(roh);
    if (!gecheckt.ok) return { ok: false, grund: gecheckt.grund };
    const { email, quelle, liste } = gecheckt.anmeldung;

    // Wer widerrufen hat, wird nicht wieder angeschrieben - auch nicht, wenn
    // jemand anderes die Adresse eintraegt.
    if (await this.#gesperrt(email)) return { ok: true, gesperrt: true };

    // Pro Liste nachsehen, nicht pro Adresse: wer die Mittagskarte hat, darf
    // sich trotzdem fuer die Termine eintragen - das sind zwei Einwilligungen.
    const vorhanden = this.#newsletterVon(email).find(eintrag => listeVon(eintrag) === liste);
    if (vorhanden?.status === 'bestaetigt') return { ok: true, schon: true };

    const eintrag = vorhanden
      ? { ...vorhanden, angefragtAm: new Date().toISOString() }
      : machEintrag({ email, quelle, liste, token: this.#token(), jetzt: new Date().toISOString() });
    this.#newsletterSichere(eintrag);

    this.ctx.waitUntil((async () => {
      // Die Terminliste ist Sache von Emma & Eugen: sie bekommt ihren eigenen
      // Absender (EVENTS_ABSENDER, muss bei Brevo bestaetigt sein), sonst den des Hauses.
      const eigen = this.#eigeneAbsender();
      const absender = eigen
        ? absenderFuer(eigen, eintrag.liste === 'events' ? 'events' : 'haupt')
        : String((eintrag.liste === 'events' && this.env?.EVENTS_ABSENDER) || this.env?.BREVO_ABSENDER || '');
      if (!absender) return;
      const inhalt = newsletterFrage({
        jaLink: `${basis}/newsletter/ja?t=${eintrag.token}`,
        wortlaut: eintrag.wortlaut,
        liste: eintrag.liste || 'mittagskarte'
      });
      await this.#sende(brevoPaket({
        absender, an: eintrag.email, betreff: inhalt.betreff, html: inhalt.html, text: inhalt.text
      }));
      // Am Stand des Hauses aendert eine Anmeldung nichts - nur die Mail zum
      // Ansehen ist neu, und die offene Liste soll sie gleich zeigen.
      if (this.#nurPostausgang()) this.#meldeAenderung();
    })());
    return { ok: true, gefragt: true };
  }

  /** Zu welcher Liste ein Token gehoert - fuer den Wortlaut der Bestaetigungsseite. */
  newsletterListe(token) {
    const eintrag = this.#newsletterMitToken(String(token || ''));
    return eintrag ? listeVon(eintrag) : 'mittagskarte';
  }

  /** Der Klick in der Bestaetigungsmail. Erst hier entsteht die Einwilligung. */
  async newsletterJa(token) {
    const eintrag = this.#newsletterMitToken(String(token || ''));
    if (!eintrag) return { ok: false, grund: 'unbekannt' };
    const ergebnis = bestaetige(eintrag, new Date().toISOString());
    if (!ergebnis.ok) return ergebnis;
    this.#newsletterSichere(ergebnis.eintrag);
    return { ok: true, schon: ergebnis.schon === true };
  }

  /**
   * Der Widerruf. Loescht die Adresse, auch bei der anderen Liste - so steht es
   * auf der Seite dahinter. Zurueck bleibt nur die Sperre.
   */
  async newsletterWeg(token) {
    const eintrag = this.#newsletterMitToken(String(token || ''));
    if (!eintrag) return { ok: false, grund: 'unbekannt' };
    const abdruck = await sperrschluessel(eintrag.email);
    for (const { token: auch } of this.#newsletterVon(eintrag.email)) this.#postVergessen(auch);
    this.#newsletterLoesche(eintrag.email);
    this.ctx.storage.sql.exec(
      'INSERT INTO sperrliste (fingerabdruck, seit) VALUES (?, ?) ON CONFLICT(fingerabdruck) DO NOTHING',
      abdruck, new Date().toISOString()
    );
    if (this.#nurPostausgang()) this.#meldeAenderung();
    return { ok: true };
  }

  /** Nur fuer das Haus: wie viele bestaetigte Adressen es gibt. Ohne Adressen. */
  async newsletterZahlen() {
    const alle = this.#newsletterAlle();
    return {
      ok: true,
      bestaetigt: alle.filter(eintrag => eintrag.status === 'bestaetigt').length,
      offen: alle.filter(eintrag => eintrag.status !== 'bestaetigt').length,
      events: alle.filter(eintrag => eintrag.status === 'bestaetigt' && eintrag.liste === 'events').length
    };
  }

  // ---- Mittagskarte --------------------------------------------------------
  //
  // Der Ablauf: Wolfgang laedt hoch, der Dienst prueft und speichert, die
  // Gaesteseite zeigt. Der Moment des Uploads ist der Moment der
  // Veroeffentlichung - dazwischen liegt nichts.

  async karteSetzen(bytes) {
    const geprueft = pruefeKarte(bytes);
    if (!geprueft.ok) return { ok: false, grund: geprueft.grund };
    // Erst alles rein, dann der Eintrag mit dem Stand: der Stand ist das
    // Signal "fertig". Eine halb geschriebene Karte haette keinen Stand.
    this.ctx.storage.sql.exec('DELETE FROM mittagskarte');
    inTeile(bytes).forEach((teil, nr) => {
      this.ctx.storage.sql.exec('INSERT INTO mittagskarte (nr, teil) VALUES (?, ?)', nr, teil);
    });
    const info = { stand: new Date().toISOString(), groesse: geprueft.groesse };
    this.#schreib('karteStand', info);
    return { ok: true, ...info };
  }

  async karteWeg() {
    this.ctx.storage.sql.exec('DELETE FROM mittagskarte');
    this.#schreib('karteStand', null);
    return { ok: true };
  }

  /** Oeffentlich: gibt es eine Karte, und von wann ist sie? Keine Inhalte. */
  async karteInfo() {
    // Liegt ein Menueplan vor, IST er die Karte - die Seite mittagskarte.html
    // setzt ihn druckfertig. Ein daneben noch liegendes PDF waere eine zweite
    // Wahrheit; es bleibt liegen, wird aber nicht mehr genannt.
    const plan = this.#lies('menueplan', null);
    if (plan) return { ok: true, da: true, art: 'plan', stand: plan.stand, pfad: 'mittagskarte.html' };
    const info = this.#lies('karteStand', null);
    // "Da" heisst: die Datei ist auch wirklich abrufbar. Der Stand allein ist
    // nur ein Merker. Lag er da, waehrend die Stuecke fehlten - ein halber
    // Upload, ein Umzug des Speichers -, zeigte die Gaesteseite einen Link
    // zur Mittagskarte, der 404 liefert. Genau dieser Fall stand live an:
    // "da: true, 67 KB" und daneben ein PDF-Link ins Leere. Ein Zaehler
    // kostet nichts und macht die Auskunft wahr.
    const zeilen = info
      ? this.ctx.storage.sql.exec('SELECT COUNT(*) AS anzahl FROM mittagskarte').toArray()
      : [];
    const da = Boolean(info) && Number(zeilen[0]?.anzahl || 0) > 0;
    return { ok: true, da, art: 'pdf', ...(da ? info : {}) };
  }

  /** Die Datei selbst, zusammengesetzt. null, wenn keine da ist. */
  async karte() {
    if (!this.#lies('karteStand', null)) return null;
    const teile = this.ctx.storage.sql
      .exec('SELECT teil FROM mittagskarte ORDER BY nr').toArray()
      .map(row => row.teil);
    if (!teile.length) return null;
    return zusammen(teile).buffer;
  }

  // ---- Menueplan der Woche -------------------------------------------------
  //
  // Seit 01.09. traegt der Wirt die Gerichte hier ein, nicht mehr als PDF
  // plus Textliste. Aus dem einen Plan entstehen die Takeaway-Karte, die
  // Mittagskarte zum Ansehen (mittagskarte.html) und die Faltkarte. Liegt
  // ein Plan vor, hat er Vorrang vor PDF und Textliste; fehlt er, gilt
  // weiter das Alte - der Uebergang bricht nichts.

  // ---- Sicherung: der ganze Bestand als eine Datei --------------------------
  // Eingefuehrt am 30.09.2026 fuer die Uebergabe an den Kunden: ein Durable
  // Object laesst sich nicht zwischen Konten verschieben, also muss der
  // Bestand als Datei hinaus und im neuen Konto wieder hinein. Dieselbe
  // Datei ist danach das Backup, das es bis dahin nicht gab (docs/uebergabe.md).

  async sicherung() {
    const tabellen = {};
    for (const name of Object.keys(TABELLEN)) {
      tabellen[name] = this.ctx.storage.sql.exec(`SELECT * FROM ${name}`).toArray()
        .map(row => zeileNachAussen(name, row));
    }
    const datei = { version: SICHERUNG_VERSION, erstellt: new Date().toISOString(), dienst: 'wirtschaft-dornbirn', tabellen };
    // Die Pruefsumme steht vor den Tabellen, damit man sie in der Datei findet.
    return { version: datei.version, erstellt: datei.erstellt, dienst: datei.dienst, pruefsumme: await pruefsummeVon(datei), tabellen };
  }

  /**
   * Eine Sicherung einspielen. Nur mit `ersetzen: true` - dann wird jede
   * Tabelle geleert und neu befuellt, in EINER Transaktion: entweder steht
   * danach der ganze Bestand aus der Datei, oder es hat sich nichts geruehrt.
   * Ein Zusammenmischen von altem und neuem Bestand gibt es absichtlich
   * nicht; das ist die Art Bequemlichkeit, die Wochen spaeter niemand mehr
   * erklaeren kann.
   *
   * Mit einer Ausnahme: ein Widerspruch gilt weiter, auch wenn die Datei aelter
   * ist als er. Sperrliste und Terminstopp werden nur ergaenzt, und wer sich
   * vom Newsletter abgemeldet hat, kommt aus der Datei nicht zurueck. Bis
   * 22.12.2026 stand ein Abgemeldeter nach dem Einspielen wieder als
   * bestaetigt da - und niemand haette es gemerkt, denn ausser der Sperrliste
   * weiss es keiner.
   *
   * Eingespielt wird nur eine Datei, die noch so ist, wie der Dienst sie
   * geliefert hat - das sagt ihre Pruefsumme (sicherung.mjs). Eine Datei ohne
   * Pruefsumme (jede vor dem 22.12.2026 gezogene) oder eine bewusst
   * bearbeitete geht nur mit `ohnePruefsumme: true`. Dann gelten die
   * Formpruefung, der Abgleich von Spalte und Inhalt und das Probelesen unten -
   * und die sehen nicht jeden Inhalt.
   */
  async wiederherstellen(roh, { ersetzen = false, ohnePruefsumme = false } = {}) {
    if (ersetzen !== true) return { ok: false, grund: 'ersetzen_fehlt' };
    const geprueft = pruefeSicherung(roh);
    if (!geprueft.ok) return geprueft;
    // Nur ein ausdrueckliches Ja schaltet die Pruefsumme ab - nicht irgendein
    // Wert, der als wahr gilt.
    const mitPruefsumme = ohnePruefsumme !== true;
    if (mitPruefsumme) {
      if (roh.pruefsumme === undefined || roh.pruefsumme === null || roh.pruefsumme === '') return { ok: false, grund: 'pruefsumme_fehlt' };
      if (roh.pruefsumme !== await pruefsummeVon(roh)) return { ok: false, grund: 'pruefsumme_falsch' };
    } else {
      const grund = widerspruchIn(roh);
      if (grund) return { ok: false, grund };
    }
    // Der Abdruck jeder Adresse in der Datei, fuer den Abgleich mit der
    // Sperrliste. Vorher gerechnet, weil die Transaktion nicht warten darf.
    const abdruecke = new Map();
    for (const { email } of roh.tabellen.newsletter) abdruecke.set(email, await sperrschluessel(email));
    let unlesbar = false;
    let pakete = null;
    try {
      this.ctx.storage.transactionSync(() => {
        // Ersetzt wird genau, was die Datei traegt: eine aeltere Datei kennt
        // zwei Tabellen noch nicht und darf sie deshalb auch nicht leeren.
        for (const [name, spalten] of Object.entries(tabellenFuer(roh.version))) {
          const widerspruch = name === 'sperrliste' || name === 'terminstopp';
          if (!widerspruch) this.ctx.storage.sql.exec(`DELETE FROM ${name}`);
          const platzhalter = spalten.map(() => '?').join(', ');
          // Zwei alte Adressen mit verschiedenen halben Zeichen liest die
          // Datenbank als dieselbe vor. Die zweite faellt weg - sonst liesse
          // sich die eigene Sicherung nicht mehr einspielen.
          const doppeltGeht = widerspruch || name === 'newsletter';
          for (const zeile of roh.tabellen[name]) {
            this.ctx.storage.sql.exec(
              `INSERT ${doppeltGeht ? 'OR IGNORE ' : ''}INTO ${name} (${spalten.join(', ')}) VALUES (${platzhalter})`,
              ...zeileNachInnen(name, zeile)
            );
          }
        }
        const gesperrt = new Set(this.ctx.storage.sql.exec('SELECT fingerabdruck FROM sperrliste').toArray()
          .map(zeile => zeile.fingerabdruck));
        for (const [email, abdruck] of abdruecke) if (gesperrt.has(abdruck)) this.#newsletterLoesche(email);
        // Probelesen, noch in der Transaktion: baut der Dienst aus dem neuen
        // Bestand seinen Stand - fuer Wirt, Bildschirm und Kueche - und liest
        // er, was jede Buchung zuerst liest (Tag zu, Tag voll, Zeit
        // gesperrt), kann er damit arbeiten. Scheitert das, rollt die
        // Transaktion zurueck und der alte Bestand steht unveraendert da.
        //
        // pruefeSicherung() sieht nur die Form: Text ist Text, JSON ist JSON,
        // eine Liste ist eine Liste. Eine Datei mit einem Menueplan ohne
        // Inhalt kam bis 22.12.2026 durch, wurde festgeschrieben - und danach
        // scheiterte jeder Aufruf der Wirt-Ansicht (Gegenpruefung). Jeden
        // denkbaren Inhalt einzeln zu verbieten waere ein zweites Schema, das
        // veraltet - und eines, das eine echte Sicherung irrtuemlich ablehnen
        // kann. Der Dienst selbst ist der genauere Pruefer: was er vor der
        // Sicherung lesen konnte, kann er auch danach lesen.
        //
        // Nicht gelesen wird, was nur in einzelnen Ablaeufen vorkommt (das
        // Programm der Abende, die angemeldeten Geraete des Hauses, die Karte
        // beim Bestellen). Das Probelesen ist deshalb ein Fangnetz, keine
        // vollstaendige Pruefung - die leistet die Pruefsumme oben: was der
        // Dienst unveraendert zurueckbekommt, hat er schon einmal gelesen.
        //
        // Der Stand fuer Wirt und Bildschirm entsteht dabei in #bauePakete():
        // das ist die Meldung an die offenen Geraete, bis aufs Verschicken.
        // Bis 22.12.2026 lief sie erst NACH dem Festschreiben - scheiterte sie
        // dort (ein Zaehlerstand, der keine Zahl ist), stand der neue Bestand
        // fest, und der Aufruf meldete trotzdem einen Fehler (dritte
        // Gegenpruefung). Verschickt wird erst, wenn alles feststeht.
        //
        // Gelesen wird, ohne nach einem bestimmten Tag zu fragen: an einem
        // Feiertag saehe #tagIstZu() die zugesperrten Tage gar nicht an, und
        // waere heute "voll", kaemen die gesperrten Zeiten nicht mehr dran.
        try {
          this.#geschlossen();
          this.#onlineGesperrt('', '12:00');
          pakete = this.#bauePakete();
        } catch (fehler) {
          unlesbar = true;
          throw fehler;
        }
      });
    } catch (fehler) {
      if (unlesbar) return { ok: false, grund: 'bestand_unlesbar' };
      throw fehler;
    }
    // Ab hier steht der neue Bestand fest, und die Antwort sagt das auch:
    // kein Schritt danach darf aus einem gelungenen Einspielen einen Fehler
    // machen. Offen ist nur noch die Meldung an die Geraete - geht sie nicht
    // hinaus, steht es in der Antwort, und sie holen den Stand beim naechsten
    // Laden. (Der Wecker fuers Aufraeumen gehoert zum Dienst, siehe oben im
    // Konstruktor: auch ein frisch umgezogener hat schon einen.)
    let geraete = 'verstaendigt';
    try { this.#verschicke(pakete); } catch { geraete = 'nicht verstaendigt'; }
    return {
      ok: true, eingespielt: geprueft.zaehler,
      // Aus der Datei uebernommen und von niemandem geprueft: nur als Text.
      erstellt: typeof roh.erstellt === 'string' ? roh.erstellt : null,
      pruefsumme: mitPruefsumme ? 'stimmt' : 'nicht geprueft',
      geraete
    };
  }

  async menueplan() {
    return {
      ok: true,
      // Fortgeschrieben auf die laufende Woche, falls niemand eingetragen
      // hat (Jonas, 17.09.) - gespeichert bleibt der Plan, wie er war.
      plan: fortgeschrieben(this.#lies('menueplan', null), jetztImHaus().datum),
      // Der Entwurf ist Arbeitsstand des Hauses, keine Gaesteinformation -
      // die Gaesteseiten lesen ihn nie, sie zeigen den bestaetigten Plan.
      entwurf: this.#lies('menueplanEntwurf', null)
    };
  }

  async setzeMenueplan(roh) {
    const geprueft = normalisiereMenueplan(roh, new Date().toISOString());
    if (!geprueft.ok) return geprueft;
    this.#schreib('menueplan', geprueft.plan);
    // Ein Entwurf, der jetzt bestaetigt wurde, hat seinen Zweck erfuellt. Es
    // zaehlt die Woche, fuer die der Plan ab jetzt gilt: am Wochenende ist das
    // schon die kommende, auch wenn im Formular noch die alte steht.
    // Bleibt er liegen, wurde die laufende Woche berichtigt: er ist deren Abschrift
    // und bekommt die Berichtigung mit. Sonst kaeme der alte Preis naechste Woche
    // wieder.
    const alt = this.#lies('menueplanEntwurf', null);
    const entwurf = alt && alt.montag > fortgeschrieben(geprueft.plan, jetztImHaus().datum).montag
      ? { ...geprueft.plan, montag: alt.montag } : null;
    if (alt) this.#schreib('menueplanEntwurf', entwurf);
    this.#meldeAenderung();
    return { ok: true, plan: geprueft.plan, entwurf, unpassend: this.#unpassendeBestellungen(geprueft.plan.montag) };
  }

  /**
   * Offene Bestellungen, deren Gericht es am Abholtag nicht mehr gibt: am
   * Samstag bestellt, als auf der Seite noch die Gerichte der alten Woche
   * standen. Die Kueche kocht etwas anderes, also muss jemand anrufen - bis
   * 27.12.2026 erfuhr es niemand. Bestellungen fuer Tage vor `montag` gehoeren
   * zur Woche davor und bleiben, wie sie sind.
   */
  #unpassendeBestellungen(montag) {
    const passt = bestellung => {
      const karte = new Map(this.#takeawayGerichte(bestellung.date).gerichte.map(gericht => [gericht.id, gericht.name]));
      return (bestellung.posten || []).every(posten => karte.get(posten.id) === posten.name);
    };
    return this.#abHeute('takeaway')
      .filter(bestellung => bestellung.status === 'offen' && bestellung.date >= montag && !passt(bestellung))
      .map(({ nummer, name, telefon, date }) => ({ nummer, name, telefon, date }));
  }

  /**
   * Freitagabend: den Entwurf fuer die kommende Woche bereitlegen.
   *
   * Nur wenn es einen gueltigen Plan gibt, nur wenn dessen Woche wirklich
   * vorbei ist, und nur einmal - liegt schon ein Entwurf fuer diese Woche,
   * bleibt er unberuehrt. Sonst wuerde die Arbeit vom Samstag am Sonntag
   * wieder ueberschrieben.
   */
  async legeEntwurfAn(heute) {
    const plan = this.#lies('menueplan', null);
    if (!plan) return { ok: true, grund: 'kein_plan' };
    const zielMontag = montagDanach(heute);
    if (plan.montag >= zielMontag) return { ok: true, grund: 'schon_aktuell' };
    const vorhanden = this.#lies('menueplanEntwurf', null);
    if (vorhanden?.montag === zielMontag) return { ok: true, grund: 'entwurf_liegt_schon' };
    const entwurf = { ...naechsteWoche(plan, new Date().toISOString()), montag: zielMontag };
    this.#schreib('menueplanEntwurf', entwurf);
    this.#meldeAenderung();
    return { ok: true, entwurf: entwurf.montag };
  }

  async menueplanWeg() {
    this.#schreib('menueplan', null);
    this.#meldeAenderung();
    return { ok: true };
  }

  /**
   * Was bestellbar ist - aus dem Plan, sonst aus der Textkarte. Mit Abholtag
   * nur das, was es an dem Tag gibt; ohne Datum die ganze Woche.
   */
  #takeawayGerichte(datum = '') {
    const plan = fortgeschrieben(this.#lies('menueplan', null), jetztImHaus().datum);
    if (plan) return takeawayAusPlan(plan, datum);
    return { gruppen: null, gerichte: this.#lies('takeawayKarte', []) };
  }

  // ---- Nur fuer das Haus ---------------------------------------------------

  async stand(rolle) { return this.#stand(rolleAus(rolle)); }

  /** Freie Zeiten fuer die Gaesteseite. Ohne Namen, ohne Belegungsdetails. */
  async frei(datum, personen, heute = '', jetzt = '') {
    const automatik = this.#lies('automatik', true) !== false;
    // Eine Zeit, die es nicht (mehr) gibt, steht nicht in der Antwort - die
    // Seite sperrt sie dann.
    const zeiten = MITTAGSZEITEN.filter(zeit => this.#zeitMoeglich(datum, zeit, heute, jetzt));
    if (!automatik) {
      // Ohne Automatik entscheidet das Haus, was frei ist: jede Zeit ist
      // anfragbar - ausser der Wirt hat den Tag voll gemeldet oder die
      // Zeit blockiert. Genau das sieht der Gast dann als ausgegraut.
      return {
        ok: true,
        automatik,
        zeiten: zeiten.map(zeit => ({ zeit, frei: !this.#onlineGesperrt(datum, zeit) }))
      };
    }
    return {
      ok: true,
      automatik,
      zeiten: freieZeiten({
        config: this.#plan(),
        parties: this.#amTag(datum),
        blocked: this.#lies('blocked', []),
        standardEtage: this.#lies('standardEtage', null),
        deckel: this.#lies('deckel', null),
        guests: personen,
        zeiten,
        date: datum
      }).map(eintrag => ({ ...eintrag, frei: eintrag.frei && !this.#onlineGesperrt(datum, eintrag.zeit) }))
    };
  }

  /**
   * Laufkundschaft: Gaeste stehen an der Tuer, der Wirt drueckt eine Zahl.
   * Der Dienst waehlt den kleinsten passenden freien Tisch und setzt die
   * Gruppe sofort als angekommen - eine Buchung ohne Namen, ohne Kontakt,
   * ohne Mail. Pacing gilt hier nicht: wer schon da ist, wird nicht von
   * einer Rechenregel weggeschickt. Zwei Geraete koennen nicht denselben
   * Tisch vergeben, weil alle Anfragen hier nacheinander laufen.
   */
  async laufkunde(personen, datum, zeit) {
    const guests = Math.trunc(Number(personen));
    if (!Number.isFinite(guests) || guests < 1 || guests > 24) return { ok: false, grund: 'personen' };

    const parties = this.#alle();
    const { result, floorplan, minuten } = verteile(
      { name: 'Laufkundschaft', date: datum, time: zeit, guests },
      {
        config: this.#plan(),
        parties,
        blocked: this.#lies('blocked', []),
        standardEtage: this.#lies('standardEtage', null),
        deckel: this.#lies('deckel', null),
        ohnePacing: true
      }
    );
    if (!result.ok) return { ok: false, grund: 'voll' };

    const nummer = (Number(this.#lies('zaehler', 0)) || 0) + 1;
    this.#schreib('zaehler', nummer);
    const lfd = parties.filter(party => party.date === datum && party.quelle === 'laufkunde').length + 1;
    const party = {
      id: machId(Date.parse(`${datum}T${zeit}:00Z`), nummer),
      name: `Laufkundschaft ${lfd}`,
      date: datum,
      time: zeit,
      guests,
      kontakt: null,
      status: 'offen',
      tableIds: result.tableIds,
      dishes: {},
      arrived: zeit,
      left: null,
      source: 'laufkunde',
      quelle: 'laufkunde',
      eingegangen: new Date().toISOString()
    };
    this.#sichere(party);
    this.#zaehle(party.date, 'laufkunde', '-', 1);
    this.#zaehle(party.date, 'gaeste', '-', guests);
    this.#meldeAenderung();

    const tisch = floorplan.tables.find(table => table.id === result.tableIds[0]);
    return {
      ok: true,
      id: party.id,
      tisch: result.numbers.join(' + '),
      etage: tisch?.levelName || null,
      bis: shift(`${datum}T${zeit}`, minuten)?.slice(11) || null,
      reservierung: party
    };
  }

  /**
   * Eine telefonische Reservierung aus der Wirt-Ansicht: vier Angaben, Tisch
   * kommt automatisch. Ohne Pacing - der Wirt hat schon zugesagt, als er den
   * Hoerer aufgelegt hat.
   */
  async legeEinfach({ name, date, time, guests, telefon }) {
    const wer = String(name || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    if (wer.length < 2) return { ok: false, grund: 'name' };
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, grund: 'datum' };
    if (typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return { ok: false, grund: 'uhrzeit' };
    const anzahl = Math.trunc(Number(guests));
    if (!Number.isFinite(anzahl) || anzahl < 1 || anzahl > 24) return { ok: false, grund: 'personen' };

    const parties = this.#alle();
    const { result, floorplan } = verteile({ name: wer, date, time, guests: anzahl }, {
      config: this.#plan(),
      parties,
      blocked: this.#lies('blocked', []),
      standardEtage: this.#lies('standardEtage', null),
      deckel: this.#lies('deckel', null),
      ohnePacing: true
    });

    const nummer = (Number(this.#lies('zaehler', 0)) || 0) + 1;
    this.#schreib('zaehler', nummer);
    const party = {
      id: machId(Date.parse(`${date}T${time}:00Z`), nummer),
      name: wer,
      date,
      time,
      guests: anzahl,
      kontakt: telefon ? { email: null, telefon: String(telefon).trim().slice(0, 25) } : null,
      status: 'offen',
      // Auch ohne freien Tisch wird angenommen - der Wirt hat zugesagt und
      // teilt notfalls von Hand ein. Die Liste zeigt "ohne Tisch" ehrlich an.
      tableIds: result.ok ? result.tableIds : [],
      dishes: {},
      arrived: null,
      left: null,
      source: 'haus',
      quelle: 'haus',
      eingegangen: new Date().toISOString()
    };
    this.#sichere(party);
    this.#zaehle(party.date, 'reservierungen', '-', 1);
    this.#zaehle(party.date, 'gaeste', '-', anzahl);
    this.#meldeAenderung();
    const tisch = result.ok ? floorplan.tables.find(table => table.id === result.tableIds[0]) : null;
    return {
      ok: true,
      tisch: result.ok ? result.numbers.join(' + ') : null,
      etage: tisch?.levelName || null,
      reservierung: ohneGeheimnis(party)
    };
  }

  /**
   * Der Tagesabschluss auf einen Griff: heutige Reservierungen raus, offene
   * Abholungen abgehakt. Kein "bist du sicher?" - sondern Rueckgaengig: der
   * geraeumte Stand liegt eine Viertelstunde im Papierkorb. Kuenftige Tage
   * bleiben unberuehrt.
   */
  async leereTag(datum) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(datum || ''))) return { ok: false, grund: 'datum' };
    const parties = this.#amTag(datum);
    const offene = this.#takeawayAlle().filter(bestellung =>
      bestellung.date === datum && bestellung.status === 'offen');
    if (!parties.length && !offene.length) return { ok: true, geleert: 0 };

    this.#schreib('papierkorb', {
      tag: datum,
      zeit: new Date().toISOString(),
      // Ohne Gastprofil - wie jede gespeicherte Reservierung (#sichere). Eine
      // Zeile von frueher kann noch eine Kopie tragen.
      parties: parties.map(({ gast, ...party }) => party),
      takeawayIds: offene.map(bestellung => bestellung.id)
    });
    this.ctx.storage.sql.exec('DELETE FROM reservierungen WHERE tag = ?', datum);
    // Offene Abholungen werden abgehakt, nicht geloescht - das Protokoll je
    // Gericht soll den Tag behalten.
    for (const bestellung of offene) {
      bestellung.status = 'abgeholt';
      bestellung.abgeholtUm = null;
      this.#takeawaySichere(bestellung);
    }
    this.#meldeAenderung();
    return { ok: true, geleert: parties.length + offene.length };
  }

  async stelleTagWiederHer() {
    const korb = this.#lies('papierkorb', null);
    if (!korb) return { ok: false, grund: 'leer' };
    // Nach einer Viertelstunde ist der Abschluss gewollt - dann kein Zurueck.
    if (korbAbgelaufen(korb)) {
      this.#schreib('papierkorb', null);
      return { ok: false, grund: 'abgelaufen' };
    }
    for (const party of korb.parties || []) this.#sichere(party);
    const zurueck = new Set(korb.takeawayIds || []);
    for (const bestellung of this.#takeawayAlle()) {
      if (!zurueck.has(bestellung.id)) continue;
      bestellung.status = 'offen';
      bestellung.abgeholtUm = null;
      this.#takeawaySichere(bestellung);
    }
    this.#schreib('papierkorb', null);
    this.#meldeAenderung();
    return { ok: true, zurueck: (korb.parties || []).length + zurueck.size };
  }

  /**
   * Montag frueh: die Wochenkarte an alle bestaetigten Abonnenten - aber nur,
   * wenn seit dem letzten Versand eine neue Karte hochgeladen wurde. Dieselbe
   * Karte zweimal zu schicken waere die schnellste Abmeldung der Welt.
   */
  /**
   * Der Tageszettel an den Wirt, werktags am Morgen: der Tag auf einen
   * Blick, bevor die Tuer aufsperrt - und das Lebenszeichen des Dienstes.
   */
  async tageszettel() {
    const an = String(this.env?.WIRT_MAIL || '');
    const absender = this.#hausAbsender();
    if (!an || !absender) return { ok: false, grund: 'nicht_eingerichtet' };
    // Hausentscheid 03.11.2026 (Antwort auf Frage 2): die technische
    // Betreuung bekommt eine Kopie - der Tageszettel ist ihr Lebenszeichen,
    // dass der Dienst laeuft. Die Adresse ist ein Geheimnis
    // (`wrangler secret put WIRT_MAIL_KOPIE`), weil sie privat ist und das
    // Repository oeffentlich. Leer heisst: keine Kopie.
    const kopie = String(this.env?.WIRT_MAIL_KOPIE || '');
    const heute = jetztImHaus().datum;
    const parties = this.#amTag(heute).filter(party => party.status !== 'storniert');
    const vorbestellungen = this.#takeawayAlle().filter(bestellung =>
      bestellung.date === heute && bestellung.status === 'offen');
    const inhalt = tageszettelMail({
      tag: heute,
      reservierungen: parties.length,
      personen: parties.reduce((summe, party) => summe + (Number(party.guests) || 0), 0),
      vorbestellungen: vorbestellungen.length,
      portionen: vorbestellungen.reduce((summe, bestellung) =>
        summe + (bestellung.posten || []).reduce((n, posten) => n + posten.menge, 0), 0),
      karteDa: (await this.karteInfo()).da,
      warteliste: this.wartelisteZahl(heute),
      geschlossen: this.#geschlossen().includes(heute)
    });
    const ergebnis = await this.#sende(brevoPaket({
      absender, an, kopie, betreff: inhalt.betreff, html: inhalt.html, text: inhalt.text
    }));
    return { ok: ergebnis.ok === true };
  }

  /**
   * Der Wochenbericht am Freitagnachmittag: die Woche in Zahlen, die ohnehin
   * da sind. Montag bis Freitag der laufenden Woche.
   */
  async wochenbericht() {
    const an = String(this.env?.WIRT_MAIL || '');
    const absender = this.#hausAbsender();
    if (!an || !absender) return { ok: false, grund: 'nicht_eingerichtet' };
    // Dieselbe Kopie wie beim Tageszettel (siehe dort).
    const kopie = String(this.env?.WIRT_MAIL_KOPIE || '');
    const heute = new Date(`${jetztImHaus().datum}T12:00:00Z`);
    // Zurueck zum Montag dieser Woche.
    const montag = new Date(heute);
    montag.setUTCDate(montag.getUTCDate() - ((montag.getUTCDay() + 6) % 7));
    const tage = [];
    const tagesnamen = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag'];
    let gaeste = 0, reservierungen = 0, nichtDa = 0, bestellungen = 0, portionen = 0, umsatz = 0;
    const alleBestellungen = this.#takeawayAlle();
    const jeGericht = new Map();
    let von = '', bis = '';
    for (let i = 0; i < 5; i += 1) {
      const tag = new Date(montag);
      tag.setUTCDate(tag.getUTCDate() + i);
      const iso = tag.toISOString().slice(0, 10);
      if (i === 0) von = iso;
      bis = iso;
      const parties = this.#amTag(iso).filter(party => party.status !== 'storniert');
      const heutigeBestellungen = alleBestellungen.filter(bestellung => bestellung.date === iso);
      const heutigePortionen = heutigeBestellungen.reduce((summe, bestellung) =>
        summe + (bestellung.posten || []).reduce((n, posten) => n + posten.menge, 0), 0);
      const tagGaeste = parties.reduce((summe, party) => summe + (Number(party.guests) || 0), 0);
      tage.push({ name: tagesnamen[i], gaeste: tagGaeste, portionen: heutigePortionen });
      gaeste += tagGaeste;
      reservierungen += parties.length;
      nichtDa += parties.filter(party => party.nichtDa).length;
      bestellungen += heutigeBestellungen.length;
      portionen += heutigePortionen;
      for (const bestellung of heutigeBestellungen) {
        for (const posten of bestellung.posten || []) {
          const stand = jeGericht.get(posten.name) || { name: posten.name, portionen: 0 };
          stand.portionen += posten.menge;
          jeGericht.set(posten.name, stand);
          umsatz += posten.preis * posten.menge;
        }
      }
    }
    const bestseller = [...jeGericht.values()].sort((a, b) => b.portionen - a.portionen).slice(0, 5);
    const inhalt = wochenberichtMail({
      von, bis, tage, gaeste, reservierungen, nichtDa, bestellungen, portionen,
      umsatz: Math.round(umsatz * 100) / 100, bestseller
    });
    const ergebnis = await this.#sende(brevoPaket({
      absender, an, kopie, betreff: inhalt.betreff, html: inhalt.html, text: inhalt.text
    }));
    return { ok: ergebnis.ok === true };
  }

  /**
   * Die Wochenkarte auf Knopfdruck - nur im Testdienst: er hat keinen Zeitplan,
   * und dort darf sie auch zweimal kommen. Im echten Dienst ginge sie an alle
   * Abonnenten; dort schickt sie nur der Montagmorgen.
   */
  async wochenkarteJetzt(basis) {
    if (!this.#nurPostausgang()) return { ok: false, grund: 'unbekannt' };
    this.#schreib('wochenkarteMarke', null);
    return this.wochenkarteVersand(basis);
  }

  async wochenkarteVersand(basis) {
    // Mit Plan geht die Mail auf die gesetzte Karte auf der Webseite, sonst
    // wie bisher auf das hochgeladene PDF beim Dienst.
    const plan = this.#lies('menueplan', null);
    const seite = String(this.env?.GAESTE_SEITE || '').replace(/\/+$/, '');
    const karte = plan ? { stand: plan.stand } : this.#lies('karteStand', null);
    if (!karte) return { ok: true, versendet: 0, grund: 'keine_karte' };
    // "Das kochen wir diese Woche": gilt der Plan erst ab einem spaeteren
    // Montag (im Urlaub vorbereitet), wartet die Mail auf diesen. Bis 27.12.2026
    // kam sie in der geschlossenen Woche - und zum Start keine mehr.
    const heute = jetztImHaus().datum;
    if (plan && plan.montag > heute) return { ok: true, versendet: 0, grund: 'kommende_woche' };
    // Und ist die ganze Woche zu, kochen wir nichts: sie kommt am ersten
    // Montag, in dessen Woche wieder gekocht wird.
    if (naechsterOffenerTag(heute, this.#geschlossen()) > tagPlus(montagVon(heute), 4)) return { ok: true, versendet: 0, grund: 'woche_zu' };
    const marke = String(karte.stand || JSON.stringify(karte));
    if (this.#lies('wochenkarteMarke', null) === marke) {
      return { ok: true, versendet: 0, grund: 'unveraendert' };
    }
    const alle = empfaenger(this.#newsletterAlle(), 'mittagskarte');
    let versendet = 0;
    for (const { email } of alle) {
      // Frisch gelesen: wer sich waehrend des Versands abmeldet, bekommt keine
      // Mail mehr.
      const [eintrag] = empfaenger(this.#newsletterVon(email), 'mittagskarte');
      if (!eintrag) continue;
      const inhalt = wochenkarteMail({
        karteLink: plan && seite ? `${seite}/mittagskarte.html` : `${basis}/mittagskarte.pdf`,
        abmeldeLink: `${basis}/newsletter/weg?t=${eintrag.token}`
      });
      const ergebnis = await this.#sende(brevoPaket({
        absender: this.#hausAbsender(),
        an: eintrag.email,
        betreff: inhalt.betreff,
        html: inhalt.html,
        text: inhalt.text
      }));
      if (ergebnis.ok) versendet += 1;
    }
    // Die Marke wird auch ohne Abonnenten gesetzt: die Karte gilt als
    // verschickt, sonst ginge sie beim ersten Abonnenten Wochen spaeter raus.
    this.#schreib('wochenkarteMarke', marke);
    return { ok: true, versendet, abonnenten: alle.length };
  }

  // ---- Takeaway ------------------------------------------------------------

  /** Die bestellbare Karte. Oeffentlich: Name, Preis und Allergene. */
  async takeawayKarte(heute = null, jetzt = null, wunsch = '') {
    // Welche Abholzeiten noch Luft haben. Ohne diese Angabe waehlt der Gast
    // eine volle Zeit und erfaehrt es erst beim Abschicken - dieselbe Huerde,
    // die bei den Uhrzeiten der Reservierung laengst wegfaellt.
    //
    // Nennt der Gast einen Wunschtag, gilt der - aber die Antwort sagt auch,
    // wenn er nicht geht, und warum. Die Seite kennt weder Feiertage noch die
    // Sperren des Wirts; sie fragt hier nach, statt selbst zu raten.
    const zu = this.#zuMenge();
    const naechster = heute ? bestelltag({ heute, jetzt, zu }) : null;
    let tag = naechster;
    let wunschGrund = null;
    if (heute && wunsch) {
      const erlaubt = pruefeWunschtag(wunsch, { heute, jetzt, zu });
      if (erlaubt.ok) tag = { datum: wunsch, vorbestellung: wunsch !== heute };
      else wunschGrund = erlaubt.grund;
    }
    return {
      ok: true,
      // Was der Wunschtag beantwortet hat: null heisst "geht".
      wunschGrund,
      // Die Grenzen fuer das Datumsfeld - eine Quelle, nicht zwei.
      frueheste: tag?.datum ?? null,
      spaeteste: heute ? this.#spaetesterTag(heute, naechster.datum) : null,
      ...this.#takeawayGerichte(tag?.datum || ''),
      // Liegt ein Plan vor, fuehrt der Kartenlink auf die gesetzte Karte
      // statt auf ein hochgeladenes PDF.
      karte: this.#lies('menueplan', null) ? { file: 'mittagskarte.html', label: 'Mittagskarte ansehen' } : undefined,
      slots: tag
        ? freieSlots({
          bestellungen: this.#abHeute('takeaway'), datum: tag.datum,
          vorbestellung: tag.vorbestellung, jetzt
        })
        : null,
      vorbestellung: tag?.vorbestellung ?? null,
      // Fuer welchen Tag gerade bestellt wird. Die Seite nennt ihn beim Namen,
      // statt selbst zu rechnen - sie kennt weder Feiertage noch Sperren.
      bestelltag: tag?.datum ?? null,
      proSlot: PORTIONEN_PRO_SLOT,
      // Die Klarnamen zu den Allergen-Codes - eine Quelle fuer alle Seiten.
      allergenNamen: ALLERGENE,
      schluss: BESTELLSCHLUSS,
      letzteAbholung: LETZTE_ABHOLUNG,
      wartezeit: WARTEZEIT_TEXT
    };
  }

  /**
   * Wie weit voraus bestellt werden darf - als Datum fuer das Eingabefeld. Der
   * naechste Kochtag geht immer, auch nach einem langen Urlaub (pruefeWunschtag).
   */
  #spaetesterTag(heute, naechster) {
    const grenze = new Date(`${heute}T12:00:00Z`);
    grenze.setUTCDate(grenze.getUTCDate() + VORAUS_TAGE);
    return [grenze.toISOString().slice(0, 10), naechster].sort().pop();
  }

  /**
   * Der Wirt setzt die Karte: die Zeilen aus dem Mittagskarten-PDF, pro Zeile
   * links das Gericht, rechts der Preis. Geparst wird hier - eine zweite
   * Rechenregel im Browser waere der sicherste Weg zu zwei Wahrheiten.
   */
  async setzeTakeawayKarte(text) {
    const gerichte = parseKarte(text);
    this.#schreib('takeawayKarte', gerichte);
    this.#schreib('takeawayKarteText', String(text || '').slice(0, 4000));
    this.#meldeAenderung();
    return { ok: true, gerichte, text: this.#lies('takeawayKarteText', '') };
  }

  /** Eine Bestellung von der Gaesteseite. */
  async bestelleTakeaway(roh, heute, jetzt) {
    // Dieselbe Notbremse wie bei Reservierungen: ein Haus dieser Groesse
    // verkauft das nie ehrlich aus.
    const fenster = `${heute}T${String(jetzt).slice(0, 2)}`;
    const zaehler = this.#lies('taFenster', { fenster: '', anzahl: 0 });
    const anzahl = zaehler.fenster === fenster ? zaehler.anzahl : 0;
    if (anzahl >= ONLINE_PRO_STUNDE) return { ok: false, grund: 'zu_viele' };

    const gecheckt = pruefeBestellung(roh, {
      // Was es am Abholtag gibt - nicht, was irgendwann in der Woche. Bis
      // 27.12.2026 ging das Gericht von heute auch fuer morgen durch.
      gerichte: tag => this.#takeawayGerichte(tag).gerichte, heute, jetzt, zu: this.#zuMenge(),
      // Die schon angenommenen Bestellungen sind die eigentliche Grenze: die
      // Kueche schafft nur so viel je Viertelstunde.
      bestehende: this.#takeawayAlle()
    });
    // Doppelklick: gleicher Name, gleiche Nummer, dieselben Gerichte am selben
    // ABHOLTAG ist keine zweite Bestellung. Bis 22.12.2026 verglich diese
    // Stelle mit dem Tag von heute - eine Vorbestellung fuer morgen fand sich
    // deshalb nie wieder, und wer nach einer haengenden Verbindung noch einmal
    // drueckte, stand zweimal in der Kueche (Generalprobe).
    //
    // Drei Dinge hat die Gegenpruefung am selben Tag nachgeschaerft:
    //
    // - Verglichen werden die Gerichte selbst, nicht nur die Summe. Zwei
    //   Gerichte kosten oft gleich viel; wer nach dem ersten ein anderes zum
    //   selben Preis bestellte, las "haben wir schon" und bekam es nie.
    // - Hat der Gast eine Abholzeit GENANNT, gehoert sie dazu - heute wie bei
    //   einer Vorbestellung. Dieselbe Person darf ein zweites Mal dasselbe
    //   bestellen, nur eben nicht zur selben Zeit. Ohne genannte Zeit ("so
    //   bald wie moeglich") rechnet der Dienst sie aus der Uhr, sie waere beim
    //   zweiten Klick eine andere - dort zaehlt sie deshalb nicht.
    // - Die Frage kommt VOR der Kuechengrenze. Fuellt die erste Bestellung
    //   die Viertelstunde, hiess es beim zweiten Klick sonst "ausgelastet,
    //   waehl eine andere Zeit" - und der Gast bestellte ein zweites Mal.
    //
    // Und zwei aus der zweiten Runde der Gegenpruefung:
    //
    // - Verglichen wird die Zeit, die der Gast GENANNT hat. Verschiebt die
    //   Kueche die Bestellung ("dauert laenger"), traegt sie eine neue
    //   Abholzeit - wer dann noch einmal dieselbe Bestellung schickte, stand
    //   zweimal da. Die urspruengliche Zeit steht in `verschobenVon`.
    // - Die Reihenfolge der Gerichte zaehlt nicht: derselbe Korb bleibt
    //   derselbe, egal wie er sortiert ankommt.
    const neu = gecheckt.bestellung;
    const zeitZaehlt = Boolean(neu) && (neu.vorbestellung || gecheckt.zeitGenannt === true);
    const gerichte = bestellung => JSON.stringify((bestellung.posten || [])
      .map(posten => [posten.id, posten.name, posten.menge]).sort());
    const doppelt = neu && this.#takeawayAlle().find(bestellung => bestellung.status === 'offen'
      && bestellung.date === neu.date
      && (!zeitZaehlt || (bestellung.verschobenVon || bestellung.abholzeit) === neu.abholzeit)
      && String(bestellung.name || '').toLowerCase() === neu.name.toLowerCase()
      && bestellung.telefon === neu.telefon
      && gerichte(bestellung) === gerichte(neu));
    if (doppelt) {
      return {
        ok: true, doppelt: true, nummer: doppelt.nummer, abholzeit: doppelt.abholzeit,
        // Der Tag gehoert dazu: ohne ihn nannte die Seite "demnaechst".
        date: doppelt.date, vorbestellung: doppelt.vorbestellung === true, summe: doppelt.summe
      };
    }
    if (!gecheckt.ok) return { ok: false, grund: gecheckt.grund, frei: gecheckt.frei || null };

    const laufend = (Number(this.#lies('taZaehler', 0)) || 0) + 1;
    this.#schreib('taZaehler', laufend);

    // Die Nummer des Tages kam bisher aus der Laenge der heutigen Liste. Das
    // stimmt nur, solange nie etwas verschwindet. Entfernt der Wirt eine
    // Bestellung oder macht er einen Tagesabschluss rueckgaengig, schrumpft
    // die Liste - und der naechste Gast bekommt eine Nummer, die schon jemand
    // hat. Am Tresen stehen dann zwei Leute auf denselben Ruf.
    //
    // Deshalb ein eigener Tageszaehler: er steigt nur, egal was aus der Liste
    // verschwindet, und faengt mit einem neuen Datum wieder bei eins an.
    //
    // Der Zaehler startet nicht bei null, sondern bei der hoechsten Nummer,
    // die der Tag schon traegt. Sonst gaebe es an genau einem Tag noch einmal
    // eine doppelte Nummer: an dem, an dem dieser Zaehler eingefuehrt wurde -
    // die Liste war voll, der Zaehler leer. Dieselbe Zeile repariert den Tag
    // auch dann, wenn der gespeicherte Wert je verloren geht.
    //
    // Und: gezaehlt wird je ABHOLTAG, nicht je Bestelltag. Die Nummer wird am
    // Tresen des Abholtags gerufen - zwei Vorbestellungen fuer Montag, am
    // Samstag und am Sonntag aufgegeben, bekaemen sonst beide die Eins. Die
    // Generalprobe hat genau diesen Fall gefunden.
    const abholtag = gecheckt.bestellung.date;
    const zaehlerJeTag = this.#lies('taNummern', {});
    const inDerListe = this.#takeawayAlle()
      .filter(eintrag => eintrag.date === abholtag)
      .reduce((groesste, b) => Math.max(groesste, Number(b.lauf ?? b.nummer) || 0), 0);
    const tagesnummer = Math.max(Number(zaehlerJeTag[abholtag]) || 0, inDerListe) + 1;
    zaehlerJeTag[abholtag] = tagesnummer;
    // Gerufen wird 51 bis 60, dann wieder 51 (Haus, 21.10.): keine Eins am
    // Tresen, und zweistellig hoert man besser. 'lauf' bleibt die echte
    // Zaehlung je Tag - nur sie bestimmt die naechste Nummer.
    const nummer = 51 + ((tagesnummer - 1) % 10);
    // Vergangene Tage fallen aus dem Zaehler, sonst waechst er ewig.
    for (const alterTag of Object.keys(zaehlerJeTag)) {
      if (alterTag < heute) delete zaehlerJeTag[alterTag];
    }
    this.#schreib('taNummern', zaehlerJeTag);

    const bestellung = {
      id: `t-${Date.now().toString(36)}-${String(laufend).padStart(4, '0')}`,
      // Die Nummer des Tages - sie wird am Tresen gerufen und steht auf dem
      // Bildschirm im Eingang.
      nummer,
      lauf: tagesnummer,
      // Der Schluessel zur eigenen Statusseite. Er steht in genau einer
      // Adresse und sonst nirgends - ohne ihn koennte jeder mit einer
      // geratenen Nummer fremde Bestellungen mitlesen.
      token: this.#token(),
      ...gecheckt.bestellung,
      status: 'offen',
      eingegangen: new Date().toISOString()
    };
    this.#takeawaySichere(bestellung);
    this.#zaehle(bestellung.date, 'bestellungen', '-', 1);
    for (const posten of bestellung.posten || []) {
      this.#zaehle(bestellung.date, 'gericht', posten.name, posten.menge);
    }
    this.#schreib('taFenster', { fenster, anzahl: anzahl + 1 });
    this.#meldeAenderung();
    // "Wir haben deine Bestellung." Beim Takeaway ist die Nummer die einzige
    // Erreichbarkeit - ohne diese SMS haette der Gast nur die Bildschirmseite
    // als Beleg, und die ist weg, sobald er sie schliesst.
    this.ctx.waitUntil(this.#schickeSms(bestellung.telefon, bestellungText({
      nummer: bestellung.nummer,
      zeit: bestellung.abholzeit,
      wann: bestellung.vorbestellung ? 'am naechsten Werktag' : 'heute'
    })));
    // Der Beleg per Mail an den Gast und die Bestellung ans Haus - beides
    // zusaetzlich zur Wirt-Ansicht, in der sie sofort steht. Scheitert eine
    // Mail, bleibt die Bestellung trotzdem; die Kueche hat sie.
    this.ctx.waitUntil(this.#bestellMails(bestellung));
    // Und das Telefon im Haus klingelt.
    const portionen = (bestellung.posten || []).reduce((summe, posten) => summe + (Number(posten.menge) || 0), 0);
    this.ctx.waitUntil(this.#pushHausAlle({
      art: 'takeaway',
      titel: `Neue Bestellung Nr. ${bestellung.nummer}`,
      text: `${bestellung.abholzeit} Uhr · ${bestellung.name} · ${portionen} ${portionen === 1 ? 'Portion' : 'Portionen'}`,
      datum: bestellung.date || null
    }));

    return {
      ok: true, nummer: bestellung.nummer, abholzeit: bestellung.abholzeit,
      // Das ECHTE Abholdatum. Ohne es rechnete die Seite selbst nach - und
      // zwar ohne Feiertage und ohne gesperrte Tage. Faellt der Montag auf
      // einen Feiertag, sagte sie "morgen", waehrend der Dienst laengst auf
      // Dienstag gelegt hatte. Nur eine Stelle darf diese Rechnung machen.
      date: bestellung.date, vorbestellung: bestellung.vorbestellung === true,
      summe: bestellung.summe, eng: bestellung.eng === true,
      // Der Schluessel geht genau einmal hinaus: an den Gast, der gerade
      // bestellt hat. Mit ihm sieht er seinen Stand, sonst niemand.
      schluessel: bestellung.token
    };
  }

  /**
   * Der Gast meldet sich fuer Push an. Sein Bestellschluessel ist der Ausweis -
   * derselbe, mit dem er ohnehin seinen Stand abfragt. Die Anmeldung haengt
   * damit an genau einer Bestellung und verschwindet mit ihr: keine Liste von
   * Geraeten, die den Tag ueberdauert, kein Verteiler.
   */
  async pushAnmelden(token, roh) {
    const bestellung = this.#takeawayAlle().find(eintrag => eintrag.token === token);
    if (!bestellung) return { ok: false, grund: 'unbekannt' };
    const geprueft = pruefePushAnmeldung(roh);
    if (!geprueft.ok) return geprueft;
    bestellung.push = geprueft.anmeldung;
    this.#takeawaySichere(bestellung);
    return { ok: true };
  }

  /** Und wieder abmelden. Muss so einfach sein wie das Anmelden. */
  async pushAbmelden(token) {
    const bestellung = this.#takeawayAlle().find(eintrag => eintrag.token === token);
    if (!bestellung) return { ok: false, grund: 'unbekannt' };
    delete bestellung.push;
    this.#takeawaySichere(bestellung);
    return { ok: true };
  }

  // ---- Push fuers Haus -----------------------------------------------------
  //
  // Das Telefon des Wirts klingelt, wenn eine Bestellung oder eine
  // Reservierung hereinkommt - ohne dass die App offen ist. Gespeichert
  // werden nur Endpunkte (wie beim Gast), hoechstens 20 Geraete. Der Inhalt
  // der Meldung geht nicht ueber Apple und Google: der Service Worker holt
  // ihn sich mit dem Hausschluessel beim Dienst (pushHausStand).

  async pushHausAnmelden(roh) {
    const geprueft = pruefePushAnmeldung(roh);
    if (!geprueft.ok) return geprueft;
    const liste = this.#lies('pushHaus', []).filter(a => a.endpunkt !== geprueft.anmeldung.endpunkt);
    liste.push({
      ...geprueft.anmeldung,
      geraet: String(roh?.geraet || '').replace(/\s+/g, ' ').trim().slice(0, 40),
      seit: new Date().toISOString()
    });
    this.#schreib('pushHaus', liste.slice(-20));
    return { ok: true, anzahl: Math.min(liste.length, 20) };
  }

  async pushHausAbmelden(roh) {
    const endpunkt = String(roh?.endpunkt || '');
    const liste = this.#lies('pushHaus', []).filter(a => a.endpunkt !== endpunkt);
    this.#schreib('pushHaus', liste);
    return { ok: true, anzahl: liste.length };
  }

  /**
   * Wie viele Geraete klingeln, was zuletzt gemeldet wurde - und wie viel
   * am gemeldeten Tag offen ist. Die Zahl setzt der Service Worker ans
   * App-Symbol, waehrend die App selbst zu ist.
   */
  async pushHausStand() {
    const gemerkt = this.#lies('pushHausLetzte', null);
    const letzte = meldungGilt(gemerkt) ? gemerkt : null;
    const datum = letzte?.datum || jetztImHaus().datum;
    const parties = this.#amTag(datum).filter(p => p.status !== 'storniert' && !p.left);
    const bestellungen = this.#abHeute('takeaway').filter(b => b.date === datum && b.status === 'offen');
    return { ok: true, anzahl: this.#lies('pushHaus', []).length, letzte, offen: parties.length + bestellungen.length };
  }

  /**
   * An alle Geraete des Hauses klopfen. Erloschene Anmeldungen (404/410)
   * fallen dabei still heraus. Laeuft im waitUntil - eine langsame
   * Push-Zentrale darf weder Bestellung noch Reservierung aufhalten.
   */
  async #pushHausAlle(meldung) {
    const liste = this.#lies('pushHaus', []);
    if (!liste.length) return 'keine';
    this.#schreib('pushHausLetzte', { ...meldung, um: new Date().toISOString() });
    const erloschen = new Set();
    for (const anmeldung of liste) {
      const ergebnis = await schickePush(anmeldung, {
        privatSchluessel: this.env?.VAPID_PRIVAT,
        oeffentlich: this.env?.VAPID_OEFFENTLICH,
        kontakt: this.env?.VAPID_KONTAKT
      });
      if (ergebnis.entfernen) erloschen.add(anmeldung.endpunkt);
    }
    // Frisch gelesen: ein Geraet, das sich waehrend des Anklopfens an- oder
    // abgemeldet hat, behaelt seinen neuen Stand.
    if (erloschen.size) this.#schreib('pushHaus', this.#lies('pushHaus', []).filter(a => !erloschen.has(a.endpunkt)));
    return 'gesendet';
  }

  /**
   * Anklopfen beim Geraet des Gastes. Ohne Inhalt - was drinsteht, holt sich
   * der Service Worker selbst; siehe push.mjs.
   *
   * Faellt die Anmeldung weg (der Gast hat die Erlaubnis entzogen oder die
   * Seite vom Home-Bildschirm geworfen), wird sie hier geloescht. Sonst
   * klopft der Dienst bis zum Ende der Aufbewahrung an eine Tuer, die es
   * nicht mehr gibt.
   */
  async #meldePush(bestellung) {
    if (!bestellung?.push?.endpunkt) return 'keine';
    const ergebnis = await schickePush(bestellung.push, {
      privatSchluessel: this.env?.VAPID_PRIVAT,
      oeffentlich: this.env?.VAPID_OEFFENTLICH,
      kontakt: this.env?.VAPID_KONTAKT
    });
    if (ergebnis.entfernen) {
      // Frisch gelesen: waehrend des Anklopfens kann die Bestellung abgeholt
      // oder entfernt worden sein - die Fassung von vorhin holte sie zurueck.
      const frisch = this.#takeawayAlle().find(eintrag => eintrag.id === bestellung.id);
      if (frisch?.push?.endpunkt === bestellung.push.endpunkt) {
        delete frisch.push;
        this.#takeawaySichere(frisch);
      }
      return 'weg';
    }
    return ergebnis.ok ? 'gesendet' : (ergebnis.grund || 'fehler');
  }

  // ---- Eigene Termine des Hauses -------------------------------------------

  /** Oeffentlich: die eigenen Termine in der Form der Gaesteseite. */
  async eigeneEvents() {
    const heute = jetztImHaus().datum;
    const liste = ordneEigeneEvents(this.#lies('wirtEvents', []), heute);
    return { ok: true, events: liste.map(fuerDieGaesteseite) };
  }

  /**
   * Die Abende beider Haeuser, gelesen beim Ticketdienst.
   *
   * Eine Quelle fuer alles, was auf der Eventseite steht - und zwar die,
   * bei der ohnehin verkauft wird. Die beiden alten Webseiten kommen nicht
   * mehr vor (Jonas, 13.09.): eine neue Seite, die ihre Termine von der
   * Seite holt, die sie ersetzen soll, waere am Tag der Abschaltung leer.
   *
   * Jeder Abend liegt einzeln im Speicher und haelt zwoelf Stunden. Bei
   * jedem Aufruf werden hoechstens sechs veraltete nachgeholt, die
   * aeltesten zuerst, und zwar NACH der Antwort (waitUntil): der Gast
   * wartet nie auf einen fremden Dienst. Beim ersten Mal - wenn noch
   * nichts gespeichert ist - holen wir acht sofort, damit die Seite nicht
   * leer bleibt.
   *
   * Ein Abend, der beim Dienst nicht mehr zu lesen ist, bleibt mit seinem
   * letzten bekannten Stand stehen. Verschwinden soll er erst, wenn sein
   * Tag vorbei ist.
   */
  /**
   * Die Abende beider Haeuser, gelesen beim Ticketdienst.
   *
   * Eine Quelle, und zwar die, bei der verkauft wird. Die Kennungen stehen
   * in ticketist.mjs; sie kommen aus dem Verwaltungsbereich des Dienstes
   * und sind damit dieselben, unter denen dort verkauft wird - geraten
   * wird nichts (Jonas, 14.09.).
   *
   * Jeder Abend liegt einzeln im Speicher und haelt zwoelf Stunden. Je
   * Aufruf werden hoechstens sechs veraltete nachgeholt, die aeltesten
   * zuerst, und zwar NACH der Antwort (waitUntil): der Gast wartet nie auf
   * einen fremden Dienst. Beim ersten Mal holen wir acht sofort, damit die
   * Seite nicht leer bleibt.
   *
   * Zum Schluss werden die zwei Wege zu einem Abend zusammengelegt -
   * "dinner & comedy" und "comedy only" sind beim Dienst zwei
   * Veranstaltungen, fuer den Gast aber ein Abend mit zwei Moeglichkeiten.
   */
  /**
   * Alle Abende, die der Dienst kennt: die fest eingebauten und die, die
   * der Wirt selbst aufgenommen hat (ein eingefuegter Link genuegt).
   *
   * Warum beides: die eingebauten sind der Grundstock, damit ein frisch
   * aufgesetzter Dienst nicht leer dasteht. Ein neuer Abend soll aber
   * keinen Programmierer und keine Veroeffentlichung brauchen - sonst
   * fehlt er auf der Seite UND in der Warteliste, und niemand merkt es.
   */
  #alleKennungen() {
    const eigene = this.#lies('eigeneKennungen', []);
    const entfernt = this.#lies('entfernteKennungen', []);
    const importiert = this.env?.TERMINE_PROBE_ABGLEICH === 'ja'
      ? terminStand.termine.filter(t => t.date >= jetztImHaus().datum)
        .flatMap(t => [t.id, ...(t.varianten || []).map(v => v.id)]).filter(k => !entfernt.includes(k))
      : [];
    return [...new Set([...KENNUNGEN, ...importiert, ...(Array.isArray(eigene) ? eigene : [])])];
  }

  /**
   * Einen Abend aufnehmen. Der Wirt fuegt den Link vom Ticketdienst ein,
   * der Dienst liest ihn sofort und behaelt die Kennung. Ab diesem Moment
   * steht der Abend auf der Eventseite, im Kalender und - wenn er
   * ausverkauft ist - mit seiner Warteliste da. Ein Handgriff, eine Quelle.
   */
  async kennungAufnehmen(roh) {
    const kennung = kennungAusLink(roh?.link ?? roh?.kennung);
    if (!kennung) return { ok: false, grund: 'link' };
    if (this.#alleKennungen().includes(kennung)) return { ok: true, schon: true, kennung };
    // Erst lesen, dann behalten: eine Kennung, die es beim Ticketdienst
    // nicht gibt, waere eine Zeile, die bei jedem Durchgang ins Leere greift.
    const termin = await holeTermin(kennung);
    if (!terminGueltig(termin)) return { ok: false, grund: 'unbekannt' };
    const verkauft = await holeVerkauft(termin.eventId);
    const preise = await holeKategorien(termin.eventId);
    // Kennung und Abend zusammen, wenn alles gelesen ist: laege ein Abruf
    // dazwischen, koennte das Haus den Abend waehrenddessen wieder hergeben -
    // und er staende trotzdem im Programm.
    const eigene = this.#lies('eigeneKennungen', []);
    this.#schreib('eigeneKennungen', [...new Set([...(Array.isArray(eigene) ? eigene : []), kennung])].slice(-80));
    this.#schreib('entfernteKennungen', this.#lies('entfernteKennungen', []).filter(k => k !== kennung));
    const stand = { ...this.#lies('termine', {}) };
    stand[kennung] = { geholtAm: Date.now(), termin, verkauft, verkauftMax: verkauft, preise: Array.isArray(preise) ? preise : null };
    this.#schreib('termine', stand);
    this.#meldeAenderung();
    return {
      ok: true,
      kennung,
      termin: { titel: termin.title, datum: termin.date, zeit: termin.zeit, haus: termin.haus, buchbar: termin.buchbar !== false }
    };
  }

  /**
   * Einen selbst aufgenommenen Abend wieder hergeben. Er bleibt weg, auch wenn
   * die eigenen Eventseiten ihn noch verlinken: bis 23.12.2026 nahm ihn der
   * naechste Durchgang (06:00 oder 12:00) von dort wieder auf und meldete ihn
   * als "neuen Abend" - das Haus hatte da laengst "Entfernt." gelesen (fuenfte
   * Gegenpruefung). Wieder aufnehmen laesst er sich jederzeit ueber den Link.
   */
  async kennungEntfernen(wert) {
    const kennung = kennungAusLink(wert);
    const eigene = this.#lies('eigeneKennungen', []);
    if (!kennung || !Array.isArray(eigene) || !eigene.includes(kennung)) {
      return { ok: false, grund: KENNUNGEN.includes(kennung) ? 'fest' : 'unbekannt' };
    }
    this.#schreib('eigeneKennungen', eigene.filter(k => k !== kennung));
    this.#schreib('entfernteKennungen', [...new Set([...this.#lies('entfernteKennungen', []), kennung])].slice(-120));
    const stand = { ...this.#lies('termine', {}) };
    delete stand[kennung];
    this.#schreib('termine', stand);
    this.#meldeAenderung();
    return { ok: true, kennung };
  }

  /**
   * Die genannten Abende beim Ticketdienst nachlesen und behalten.
   *
   * Zwei Aufrufer: der Zwoelfstundentakt (ein paar Abende im Hintergrund)
   * und der Knopf des Wirts, wenn er JETZT wissen will, ob Karten
   * zurueckgekommen sind. Deshalb steht die Schleife hier und nicht mehr
   * in termine() - zwei Kopien waeren zwei Wahrheiten.
   *
   * @param mitKategorien  Auch die Ticketkategorien lesen (ein Abruf mehr
   *   je Abend). Ohne bleibt der zuletzt gelesene Stand; ein Abend, der
   *   noch nie Kategorien hatte, holt sie mit dem naechsten termine() nach.
   */
  async #holeAbende(kennungen, { mitKategorien = true } = {}) {
    const jetzt = Date.now();
    // Erst alles abrufen. Zu jedem Teil gehoert die Zeit VOR seinem Abruf: an
    // ihr zeigt sich unten, welche von zwei Lesungen die juengere ist.
    const gelesen = new Map();
    for (const kennung of kennungen) {
      const um = { termin: Date.now() };
      const termin = await holeTermin(kennung);
      if (!terminGueltig(termin)) continue;
      um.verkauft = Date.now();
      const verkauft = await holeVerkauft(termin.eventId);
      um.preise = Date.now();
      const preise = mitKategorien ? await holeKategorien(termin.eventId) : undefined;
      gelesen.set(kennung, { um, termin, verkauft, preise });
    }
    // Dann in den Stand von JETZT schreiben: die Abrufe dauern Sekunden,
    // inzwischen kann ein zweiter Durchgang fertig sein oder der Wirt einen
    // Abend aufgenommen haben. Ein Teil ersetzt den gespeicherten nur, wenn er
    // wirklich gelesen wurde und juenger ist - ein Durchgang ohne Antwort oder
    // ohne Kategorien verdraengt so nie, was ein anderer gelesen hat. Und ein
    // Abend, den der Wirt hergegeben hat, kommt nicht wieder auf die Seite -
    // auch dann nicht, wenn noch jemand auf ihn wartet.
    const alt = this.#lies('termine', {});
    const bekannt = new Set(this.#alleKennungen());
    const neu = { ...alt };
    for (const kennung of kennungen) {
      if (!bekannt.has(kennung)) continue;
      const bisher = alt[kennung] || { termin: null };
      const lesung = gelesen.get(kennung);
      // geholtAm sagt, wann es zuletzt VERSUCHT wurde. Auch ohne Antwort zaehlt
      // der Versuch: sonst fragte jeder Aufruf erneut nach einer Seite, die es
      // nicht gibt.
      const abend = { ...bisher, geholtAm: Math.max(Number(bisher.geholtAm) || 0, jetzt), um: { ...bisher.um } };
      const nimm = (teil, lesbar) => {
        if (!lesbar || abend.um[teil] > lesung.um[teil]) return;
        abend[teil] = lesung[teil];
        abend.um[teil] = lesung.um[teil];
      };
      if (lesung) {
        nimm('termin', true);
        // Wie viele Karten verkauft sind. Faellt die Zahl spaeter unter ihren
        // Hoechststand, sind Karten zurueckgekommen - ein Hinweis fuer den
        // Wirt; was wirklich frei ist, sagen die Kategorien.
        nimm('verkauft', Number.isFinite(lesung.verkauft));
        if (!Number.isFinite(abend.verkauft)) abend.verkauft = null;
        const staende = [bisher.verkauftMax, abend.verkauft].filter(Number.isFinite);
        abend.verkauftMax = staende.length ? Math.max(...staende) : null;
        // Kategorien, Preise und freie Karten (seit 10.11.2026). Eine LEERE
        // Antwort oder eine ganz ohne Zahlen "frei" (kategorienLesbar) ersetzt
        // eine gelesene Liste nicht: sonst fiele der Weg fuer einen Abruf auf
        // die hinterlegte Liste zurueck, und ein live ausverkaufter Abend
        // meldete sich als "wieder buchbar" (wie scripts/sync-termine.mjs: leer
        // heisst, der bisherige Eintrag bleibt).
        nimm('preise', kategorienLesbar(lesung.preise));
      }
      // Noch nie Kategorien bekommen: null heisst "versucht, nichts bekommen".
      // So fragt nicht jeder Aufruf aufs Neue, sondern erst wieder nach zwoelf
      // Stunden.
      if (mitKategorien && !kategorienLesbar(abend.preise)) {
        abend.preise = (Array.isArray(lesung?.preise) ? lesung.preise : abend.preise) ?? null;
      }
      neu[kennung] = abend;
    }
    this.#schreib('termine', neu);
    // Ist ein Abend mit Wartenden wieder buchbar geworden, klingelt es
    // beim Haus: das ist der Moment, in dem der Wirt verstaendigen kann.
    const wieder = wiederBuchbar(alt, neu, this.#lies('eventWarteliste', []), AUSVERKAUFT_LAUT_PREISEN);
    if (wieder.length) {
      const wege = new Set(wieder.map(w => w.weg));
      const wartende = this.#lies('eventWarteliste', []).filter(e => e.status === 'wartet' && wege.has(e.weg));
      const erster = wieder[0];
      const titel = neu[erster.weg]?.termin?.title || erster.weg;
      this.#meldeAenderung();
      this.ctx.waitUntil(this.#pushHausAlle({
        art: 'warteliste',
        titel: `Wieder Karten: ${titel}`,
        text: `${erster.zurueck > 0 ? `${erster.zurueck} ${erster.zurueck === 1 ? 'Karte' : 'Karten'} zurück · ` : ''}`
          + `${wartende.length} ${wartende.length === 1 ? 'Person wartet' : 'Personen warten'} – jetzt verständigen`,
        datum: neu[erster.weg]?.termin?.date || ''
      }));
    }
  }

  /**
   * Auf Zuruf beim Ticketdienst nachsehen - fuer die Abende, um die es
   * gerade geht: die ausverkauften und die mit Wartenden. Nicht fuer alle:
   * ein Knopf, der fuenfzig Abfragen ausloest, waere unhoeflich gegenueber
   * dem Dienst und langsam fuer den Wirt.
   */
  /**
   * Der Takt: zweimal am Tag von selbst nachsehen.
   *
   * Der Merker verhindert einen zweiten Lauf zur selben Minute. Noetig,
   * weil sich zwei Zeitplaene an Werktagen um 12:00 ueberschneiden (das
   * Erinnerungsfenster laeuft dort alle Viertelstunde) - und weil
   * Cloudflare einen Lauf wiederholen darf, wenn er nicht durchkam.
   */
  async wartelisteTakt(marke) {
    if (this.#lies('wartelisteTakt', '') === marke) return { ok: true, schon: true };
    this.#schreib('wartelisteTakt', marke);
    return this.wartelisteAuffrischen();
  }

  /**
   * Neue Abende von den eigenen Eventseiten des Hauses aufnehmen (30.09.).
   * Laeuft um 06:00 und 12:00 und beim Knopf "jetzt nachsehen". Jede neue
   * Kennung geht durch kennungAufnehmen - also nur, wenn es den Abend beim
   * Ticketdienst wirklich gibt. Das Haus bekommt eine Meldung aufs Telefon.
   */
  async entdeckeAbende() {
    const { kennungen: verlinkt, gesehen, neuGelesen, abrufe } = await entdecke(this.#lies('quellSeiten', {}), { hoechstens: 2 });
    this.#schreib('quellSeiten', gesehen);
    // Was das Haus hergegeben hat, gilt hier als nicht verlinkt - sonst naehme
    // es dieser Durchgang wieder auf, oder der Abgleich meldete es als fehlend.
    const entfernt = new Set(this.#lies('entfernteKennungen', []));
    const kennungen = verlinkt.filter(k => !entfernt.has(k));
    const bekannt = new Set(this.#alleKennungen());
    const neu = kennungen.filter(k => !bekannt.has(k)).slice(0, 60);
    // Sofort vormerken statt jeden einzeln beim Ticketdienst zu pruefen
    // (01.10.: 28 neue Abende auf einmal). Die Kennungen stammen von den
    // eigenen Seiten des Hauses; gelesen werden sie beim naechsten Abruf
    // der Termine, wie jeder andere Abend auch. Gibt es einen beim
    // Ticketdienst nicht, bleibt er unsichtbar (terminGueltig).
    if (neu.length) {
      const eigene = this.#lies('eigeneKennungen', []);
      this.#schreib('eigeneKennungen', [...new Set([...(Array.isArray(eigene) ? eigene : []), ...neu])].slice(-120));
      this.ctx.waitUntil(this.#pushHausAlle({
        art: 'warteliste',
        titel: neu.length === 1 ? 'Neuer Abend auf der Seite' : `${neu.length} neue Abende auf der Seite`,
        text: 'Gefunden auf den eigenen Eventseiten – sie stehen jetzt unter Termine & Tickets.',
        datum: ''
      }));
    }
    const aufgenommen = neu.map(kennung => ({ kennung }));
    return { gefunden: kennungen.length, kennungen, neuGelesen, aufgenommen, abrufe };
  }

  /**
   * Der Abgleich (01.10.): steht jeder Abend, den die eigenen Eventseiten
   * verlinken, auch auf der Webseite? Fehlt einer, wird er sofort beim
   * Ticketdienst gelesen. Fehlt er danach in zwei Durchgaengen hintereinander,
   * bekommt das Haus eine Meldung - einmal, nicht bei jedem Durchgang.
   * Das Ergebnis steht in der Wirt-Ansicht ueber den Abenden.
   */
  async #abgleich(aufSeiten) {
    if (!Array.isArray(aufSeiten) || !aufSeiten.length) return this.#lies('abgleich', null);
    const heute = jetztImHaus().datum;
    let stand = this.#lies('termine', {});
    const ohne = aufSeiten.filter(k => !stand[k]?.termin);
    if (ohne.length) {
      // Ohne Kategorien: zwei Abrufe je Abend reichen hier, die Kategorien
      // holt der naechste Aufruf der Eventseite nach (Abrufgrenze, siehe
      // wartelisteAuffrischen).
      await this.#holeAbende(ohne.slice(0, 6), { mitKategorien: false }).catch(() => {});
      stand = this.#lies('termine', {});
    }
    const fehlen = aufSeiten.filter(k => !stand[k]?.termin);
    const vorher = this.#lies('abgleich', null);
    const dauerhaft = fehlen.filter(k => (vorher?.fehlen || []).includes(k));
    const kommend = aufSeiten.filter(k => stand[k]?.termin && stand[k].termin.date >= heute).length;
    const ergebnis = {
      zeit: new Date().toISOString(), aufSeiten: aufSeiten.length, kommend,
      fehlen, dauerhaft, gemeldet: vorher?.gemeldet || []
    };
    if (dauerhaft.length && JSON.stringify(dauerhaft) !== JSON.stringify(ergebnis.gemeldet)) {
      ergebnis.gemeldet = dauerhaft;
      this.ctx.waitUntil(this.#pushHausAlle({
        art: 'warteliste',
        titel: `${dauerhaft.length} ${dauerhaft.length === 1 ? 'Abend fehlt' : 'Abende fehlen'} auf der Webseite`,
        text: `Auf den Eventseiten verlinkt, beim Ticketdienst aber nicht lesbar: ${dauerhaft.join(', ')}`.slice(0, 160),
        datum: ''
      }));
    }
    if (!dauerhaft.length) ergebnis.gemeldet = [];
    this.#schreib('abgleich', ergebnis);
    return ergebnis;
  }

  async wartelisteAuffrischen() {
    const entdeckt = await this.entdeckeAbende().catch(() => ({ aufgenommen: [], kennungen: [], abrufe: 0 }));
    const vorher = this.#lies('termine', {});
    const zuHolen = Math.min(6, (entdeckt.kennungen || []).filter(k => !vorher[k]?.termin).length);
    const abgleich = await this.#abgleich(entdeckt.kennungen).catch(() => null);
    // Ein Durchgang darf nicht mehr als rund fuenfzig Abrufe machen (Grenze
    // des kostenlosen Tarifs). Gezaehlt wird, was schon verbraucht ist: die
    // Suche auf den alten Seiten (heute vier Listen, dazu hoechstens zwei
    // neue Abende), der Abgleich (je fehlendem Abend zwei Abrufe) - und jede
    // Meldung ans Haus, die einen Abruf JE GERAET kostet: "neuer Abend",
    // "Abende fehlen" und am Ende "Wieder Karten". Was uebrig bleibt, geht an
    // die Wege, je Weg drei Abrufe (Termin, verkaufte Karten, Kategorien),
    // hoechstens acht. Wege, auf die jemand wartet, kommen zuerst - fuer sie
    // ist der Durchgang da; was nicht hineinpasst, frischt die Eventseite
    // alle zwoelf Stunden ohnehin auf.
    const geraete = Math.min(20, (this.#lies('pushHaus', []) || []).length);
    const verbraucht = (Number.isFinite(entdeckt.abrufe) ? entdeckt.abrufe : 6)
      + (entdeckt.aufgenommen?.length ? geraete : 0)
      + 2 * zuHolen + (zuHolen ? geraete : 0);
    const uebrig = 48 - verbraucht - geraete;
    const wieViele = Math.max(1, Math.min(8, Math.floor(uebrig / 3)));
    const gruppen = this.eventWartelisteUebersicht();
    const wege = [...new Set([...gruppen.filter(g => g.wartend > 0), ...gruppen].map(g => g.weg))].slice(0, wieViele);
    if (wege.length) await this.#holeAbende(wege);
    this.#meldeAenderung();
    return { ok: true, geprueft: wege.length, neueAbende: entdeckt.aufgenommen, abgleich, gruppen: this.eventWartelisteUebersicht() };
  }

  async termine() {
    const stand = this.#lies('termine', {});
    const jetzt = Date.now();
    // Die Probe hat keinen eigenen Cron. Beim Besuch im Hintergrund suchen,
    // ohne den Gast aufzuhalten oder den Abruf bei jedem Seitenaufruf zu wiederholen.
    if (this.env?.TERMINE_PROBE_ABGLEICH === 'ja' && jetzt - this.#lies('probeTerminAbgleich', 0) >= 10 * 60 * 1000) {
      this.#schreib('probeTerminAbgleich', jetzt);
      this.ctx.waitUntil(this.entdeckeAbende().catch(error => console.warn('Probe-Terminabgleich:', error.message)));
    }
    const importiertAm = this.env?.TERMINE_PROBE_ABGLEICH === 'ja'
      ? Date.parse(terminStand.abgerufenAm || '') || 0 : 0;
    const aeltesterFrischerAbruf = Math.max(jetzt - TICKETIST_FRISCH_MS, importiertAm);
    const veraltet = this.#alleKennungen()
      .filter(k => !stand[k] || (stand[k].geholtAm || 0) < aeltesterFrischerAbruf
        // Vor dem 10.11.2026 Gelesenes hat noch keine Kategorien: einmal
        // nachholen, nicht zwoelf Stunden warten.
        || (stand[k].termin && stand[k].preise === undefined))
      .sort((a, b) => (stand[a]?.geholtAm || 0) - (stand[b]?.geholtAm || 0));

    const leer = !Object.values(stand).some(e => e?.termin);
    if (veraltet.length) {
      if (leer) await this.#holeAbende(veraltet.slice(0, 8));
      else this.ctx.waitUntil(this.#holeAbende(veraltet.slice(0, 6)));
    }

    // Abende, die vorbei sind, verschwinden nicht sofort: eine Woche lang
    // bleiben sie in der Liste, damit ein geteilter Link oder ein Plakat
    // nicht ins Leere fuehrt. Die Eventseite stellt sie blass und mit
    // "verpasst" ans Ende; die Startseite zeigt sie gar nicht
    // (Jonas, 17.09.). Danach sind sie weg.
    const heute = jetztImHaus().datum;
    const nachlauf = new Date(`${heute}T12:00:00Z`);
    nachlauf.setUTCDate(nachlauf.getUTCDate() - 7);
    const grenze = nachlauf.toISOString().slice(0, 10);
    const aktuell = this.#lies('termine', {});
    const gelesen = Object.values(aktuell)
      .map(e => e?.termin)
      .filter(t => t && t.date >= grenze)
      // Die Adresse des Bildes beim Dienst bleibt hier: die Bilder liegen
      // bei uns, und niemand soll versehentlich von aussen nachladen.
      .map(({ bildQuelle, ...rest }) => rest);

    // Mit den Kategorien je Weg (Name, Preis, frei): live gelesen, sonst die
    // hinterlegte Liste. Dazu, wie viele Wege schon live gelesen sind - die
    // Zahl zeigt nach dem Ausrollen, wie weit das Nachholen ist.
    const abende = mitPreisen(gruppiere(gelesen), aktuell, ticketistPreise?.preise || {});
    const wege = abende.flatMap(a => [a.id, ...(a.varianten || []).map(v => v.id)]);
    return {
      ok: true,
      termine: abende,
      kennungen: this.#alleKennungen().length,
      // Was das Haus aus dem Programm genommen hat. Der taegliche Abgleich
      // (scripts/check-termine-live.mjs) meldete es sonst jeden Morgen als
      // fehlend, solange eine eigene Eventseite noch darauf verlinkt.
      entfernt: this.#lies('entfernteKennungen', []),
      kategorien: { wege: wege.length, live: wege.filter(k => kategorienLesbar(aktuell[k]?.preise)).length }
    };
  }

  /** Der Wirt legt einen Termin an. Die Liste haelt sich selbst sortiert. */
  async eigenesEventAnlegen(roh) {
    const geprueft = pruefeEigenesEvent(roh);
    if (!geprueft.ok) return geprueft;
    const heute = jetztImHaus().datum;
    // Gestern anlegen ergibt einen Termin, der beim naechsten Schreiben
    // wortlos verschwindet - besser gleich ehrlich ablehnen.
    if (geprueft.event.datum < heute) return { ok: false, grund: 'vergangen' };
    const event = { id: `we-${Date.now().toString(36)}-${Math.trunc(Math.random() * 1e6).toString(36)}`, ...geprueft.event };
    const liste = ordneEigeneEvents([...this.#lies('wirtEvents', []), event], heute);
    this.#schreib('wirtEvents', liste);
    this.#meldeAenderung();
    return { ok: true, event, anzahl: liste.length };
  }

  async eigenesEventEntfernen(id) {
    const vorher = this.#lies('wirtEvents', []);
    const nachher = vorher.filter(event => event.id !== String(id || ''));
    if (nachher.length === vorher.length) return { ok: false, grund: 'unbekannt' };
    this.#schreib('wirtEvents', ordneEigeneEvents(nachher, jetztImHaus().datum));
    this.#meldeAenderung();
    return { ok: true };
  }

  /** Abgeholt, zurueckgenommen oder entfernt - die drei Griffe des Wirts. */
  async takeawayAktion(befehl) {
    const bestellung = this.#takeawayAlle().find(eintrag => eintrag.id === befehl?.id);
    if (!bestellung) return { ok: false, grund: 'unbekannt' };
    if (befehl.art === 'fertig') {
      // Zustaendigkeit im Haus: meldet die Kueche fertig, kommt vom Wirt kein
      // "fertig" durch - und umgekehrt. Faengt den offen stehenden Bildschirm
      // ab, der den alten Knopf noch zeigt. Siehe #fertigWer.
      if (!this.#darfFertig(befehl.rolle === 'kueche' ? 'kueche' : 'haus')) {
        return { ok: false, grund: 'nicht_zustaendig', fertigWer: this.#fertigWer() };
      }
      // Zweimal "fertig" darf keine zweite SMS ausloesen - im Betrieb wird
      // ein Knopf schneller doppelt gedrueckt, als einem lieb ist.
      const schonGemeldet = bestellung.status === 'fertig' || bestellung.fertigUm;
      bestellung.status = 'fertig';
      bestellung.fertigUm = bestellung.fertigUm || befehl.zeit || null;
      // fertigUm ist der Merker fuer die SMS und bleibt deshalb beim
      // Zuruecknehmen stehen. Als Uhrzeit taugt es danach nicht mehr: wer
      // zuruecknimmt und spaeter erneut fertigmeldet, saehe sonst die alte
      // Zeit von vorhin. Was angezeigt wird, steht deshalb hier.
      bestellung.fertigSeit = befehl.zeit || bestellung.fertigSeit || null;
      this.#takeawaySichere(bestellung);
      this.#meldeAenderung();
      if (schonGemeldet) return { ok: true, sms: 'schon' };
      // Die SMS haelt den Betrieb nicht auf: sie geht hinterher raus, und
      // scheitert sie, bleibt die Bestellung trotzdem fertig.
      // Push und SMS sind zwei Wege zum selben Gast, keine Alternativen:
      // Push kostet nichts und erreicht, wer sich angemeldet hat; die SMS
      // erreicht den Rest, kostet aber. Wer beides hat, bekommt beides -
      // doppelt Bescheid ist besser als gar nicht.
      const gedrueckt = await this.#meldePush(bestellung);
      const meldung = await this.#meldeFertig(bestellung);
      return { ok: true, sms: meldung.grund || 'gesendet', push: gedrueckt };
    }
    if (befehl.art === 'spaeter') {
      // Die nuetzlichste Nachricht ueberhaupt: die Abholzeit kennt der Gast
      // schon, aber nicht, dass sie nicht haelt. Die urspruengliche Zeit
      // bleibt vermerkt - sonst wundert er sich, warum dort etwas anderes
      // steht als vorhin.
      const minuten = Math.max(5, Math.min(60, Math.trunc(Number(befehl.minuten) || 10)));
      const [stunde, minute] = String(bestellung.abholzeit).split(':').map(Number);
      if (!Number.isFinite(stunde) || !Number.isFinite(minute)) return { ok: false, grund: 'zeit' };
      const gesamt = stunde * 60 + minute + minuten;
      if (gesamt >= 24 * 60) return { ok: false, grund: 'zeit' };
      bestellung.verschobenVon = bestellung.verschobenVon || bestellung.abholzeit;
      bestellung.abholzeit = `${String(Math.floor(gesamt / 60)).padStart(2, '0')}:${String(gesamt % 60).padStart(2, '0')}`;
      this.#takeawaySichere(bestellung);
      this.#meldeAenderung();
      // Genau hier bricht die Zusage, die der Gast bekommen hat. Wenn ihn je
      // etwas erreichen soll, dann jetzt - auch wenn er nicht auf der Seite ist.
      const geschoben = await this.#meldePush(bestellung);
      return { ok: true, abholzeit: bestellung.abholzeit, push: geschoben };
    }
    if (befehl.art === 'abgeholt') {
      bestellung.status = 'abgeholt';
      bestellung.abgeholtUm = befehl.zeit || null;
      this.#takeawaySichere(bestellung);
    } else if (befehl.art === 'offen') {
      bestellung.status = 'offen';
      bestellung.abgeholtUm = null;
      // fertigUm bleibt stehen: die SMS ist raus, sie laesst sich nicht
      // zuruecknehmen. Wer zurueckstellt, soll deshalb keine zweite ausloesen.
      this.#takeawaySichere(bestellung);
    } else if (befehl.art === 'entfernen') {
      this.ctx.storage.sql.exec('DELETE FROM takeaway WHERE id = ?', befehl.id);
    } else {
      return { ok: false, grund: 'unbekannt' };
    }
    this.#meldeAenderung();
    return { ok: true };
  }

  /** Das Protokoll: was lief in den letzten 30 Tagen. */
  /**
   * Der Kuechenzettel eines Tages. Intern: er nennt zwar keine Gastnamen,
   * verraet aber die Auslastung des Hauses - das geht niemanden ausser dem
   * Wirt etwas an.
   */
  /**
   * Der Monat in Zahlen, fuer den Wirt: welche Gerichte wie oft bestellt
   * wurden, wie viele Bestellungen, Reservierungen, Gaeste - je Tag und in
   * Summe. Alles aus der anonymen Zaehlliste, die die 30-Tage-Loeschung
   * ueberlebt, weil sie nie einen Namen enthielt.
   *
   * Beim allerersten Abruf zaehlt sie nach, was an Bestellungen und
   * Reservierungen noch im Haus liegt - sonst begaenne der Monatsblick
   * bei null, obwohl die letzten 30 Tage noch da sind. Ein Flag sorgt
   * dafuer, dass das genau einmal passiert, und nur bei leerer Liste: ein
   * neuer Dienst hat seine ersten Buchungen schon beim Eingang gezaehlt.
   */
  async zahlen(monat) {
    if (!this.#lies('zahlenGestartet', false)) {
      if (!this.ctx.storage.sql.exec('SELECT 1 FROM zahlen LIMIT 1').toArray().length) {
        for (const bestellung of this.#takeawayAlle()) {
          this.#zaehle(bestellung.date, 'bestellungen', '-', 1);
          for (const posten of bestellung.posten || []) {
            this.#zaehle(bestellung.date, 'gericht', posten.name, posten.menge);
          }
        }
        for (const party of this.#alle()) {
          const gruppe = party.quelle === 'laufkunde' ? 'laufkunde' : 'reservierungen';
          this.#zaehle(party.date, gruppe, '-', 1);
          this.#zaehle(party.date, 'gaeste', '-', Number(party.guests) || 0);
        }
      }
      this.#schreib('zahlenGestartet', new Date().toISOString());
    }

    const gewaehlt = /^\d{4}-(0[1-9]|1[0-2])$/.test(String(monat || ''))
      ? String(monat)
      : new Date().toISOString().slice(0, 7);
    const zeilen = this.ctx.storage.sql
      .exec('SELECT tag, art, name, menge FROM zahlen WHERE tag LIKE ? ORDER BY tag', `${gewaehlt}-%`)
      .toArray();

    const gerichte = new Map();
    const proTag = new Map();
    const summen = { bestellungen: 0, portionen: 0, reservierungen: 0, laufkunde: 0, gaeste: 0 };
    for (const zeile of zeilen) {
      const menge = Number(zeile.menge) || 0;
      if (zeile.art === 'gericht') {
        gerichte.set(zeile.name, (gerichte.get(zeile.name) || 0) + menge);
        summen.portionen += menge;
      } else if (zeile.art in summen) {
        summen[zeile.art] += menge;
      }
      const tag = proTag.get(zeile.tag) || { bestellungen: 0, gaeste: 0 };
      if (zeile.art === 'bestellungen') tag.bestellungen += menge;
      if (zeile.art === 'gaeste') tag.gaeste += menge;
      proTag.set(zeile.tag, tag);
    }

    // Welche Monate ueberhaupt Zahlen tragen - fuer die Blaetter-Knoepfe.
    const monate = this.ctx.storage.sql
      .exec("SELECT DISTINCT substr(tag, 1, 7) AS monat FROM zahlen ORDER BY monat")
      .toArray().map(zeile => zeile.monat);

    return {
      ok: true,
      monat: gewaehlt,
      seit: this.#lies('zahlenGestartet', null),
      summen,
      gerichte: [...gerichte.entries()]
        .map(([name, menge]) => ({ name, menge }))
        .sort((a, b) => b.menge - a.menge),
      proTag: [...proTag.entries()]
        .map(([tag, werte]) => ({ tag, ...werte }))
        .sort((a, b) => a.tag.localeCompare(b.tag)),
      monate
    };
  }

  async kuechenzettel(datum) {
    return {
      ok: true,
      ...kuechenzettel({
        gerichte: this.#takeawayGerichte(datum).gerichte,
        bestellungen: this.#takeawayAlle(),
        parties: this.#alle(),
        date: datum
      })
    };
  }

  /**
   * Widerruf zum eigenen Profil. `widerruf` ist entweder 'alles' - dann faellt
   * das Profil weg - oder 'gesundheit', dann bleibt die Besuchszahl und nur
   * die Unvertraeglichkeit geht.
   *
   * Dieser Aufruf ist oeffentlich und verlangt nichts als eine Adresse oder
   * Nummer. Deshalb gibt er NICHTS preis: die Antwort ist dieselbe, ob es ein
   * Profil gibt oder nicht, und sie traegt nie dessen Inhalt.
   *
   * Bis 22.12.2026 stand das hier nur als Absicht. Tatsaechlich bekam jeder,
   * der die Mailadresse oder Telefonnummer eines Gastes nannte, dessen
   * Besuchszahl und die gespeicherte Unvertraeglichkeit zurueck - ein
   * Gesundheitsdatum (Art. 9 DSGVO), ohne jeden Nachweis, dass die Adresse die
   * eigene ist. Und an "widerrufen" liess sich ablesen, wer hier ein Profil
   * hat (Gegenpruefung). Die Reservierungsseite fragt das Profil seit
   * 23.08.2026 nicht mehr ab; der Weg war trotzdem offen.
   *
   * Der Widerruf bleibt: er muss so einfach sein wie die Zustimmung (Art. 7
   * Abs. 3 DSGVO), und er kann nur loeschen. Auskunft ueber den Inhalt gibt
   * das Haus selbst - es weiss, mit wem es spricht.
   */
  async gastAuskunft(kontakt, widerruf) {
    const umfang = widerruf === 'alles' || widerruf === 'gesundheit' ? widerruf : null;
    if (!umfang) return { ok: true, profil: null };
    const schluessel = await schluesselFuer(kontakt);
    const profil = schluessel ? this.#gastLies(schluessel) : null;
    if (profil && umfang === 'alles') this.#gastLoesche(schluessel);
    if (profil && umfang === 'gesundheit') this.#gastSichere(schluessel, widerrufe(profil, 'gesundheit'));
    return { ok: true, profil: null, widerrufen: umfang };
  }

  /**
   * SMS an- oder abschalten. Ohne eingerichteten Absender bleibt sie aus -
   * ein Schalter, der nichts bewirkt, waere schlimmer als kein Schalter.
   */
  async setzeSms(an) {
    const eingerichtet = Boolean(this.env?.BREVO_KEY && this.env?.BREVO_SMS_ABSENDER);
    if (an && !eingerichtet) return { ok: false, grund: 'nicht_eingerichtet' };
    this.#schreib('smsAn', an === true);
    this.#meldeAenderung();
    return { ok: true, an: an === true };
  }

  /**
   * Wer meldet "Essen fertig": 'kueche', 'wirt' oder 'beide'.
   *
   * Ein unbekannter Wert faellt auf die Kueche zurueck.
   *
   * Das ist eine Absprache im Haus, keine Sperre: Kueche und Wirt benutzen
   * denselben Hausschluessel, der Dienst kann sie also nicht auseinander
   * halten. Die Rolle im Befehl ist eine Angabe des Bildschirms, kein Ausweis.
   * Geprueft wird sie trotzdem - sie faengt den Fall ab, der im Betrieb
   * wirklich vorkommt: ein Bildschirm, der noch offen steht und den alten
   * Knopf zeigt, nachdem der Wirt die Zustaendigkeit umgestellt hat.
   */
  #fertigWer() {
    const wert = this.#lies('fertigWer', 'kueche');
    return ['kueche', 'wirt', 'beide'].includes(wert) ? wert : 'kueche';
  }

  /** Darf diese Rolle gerade fertigmelden? */
  #darfFertig(rolle) {
    const wer = this.#fertigWer();
    if (wer === 'beide') return true;
    // Der Bildschirm am Eingang meldet nie etwas - er zeigt nur an.
    if (rolle === 'schirm') return false;
    return wer === 'kueche' ? rolle === 'kueche' : rolle !== 'kueche';
  }

  async setzeFertigWer(wert) {
    if (!['kueche', 'wirt', 'beide'].includes(wert)) return { ok: false, grund: 'wert' };
    this.#schreib('fertigWer', wert);
    // Beide Bildschirme muessen es sofort erfahren - sonst steht der Knopf
    // beim einen noch da, waehrend der andere ihn schon hat.
    this.#meldeAenderung();
    return { ok: true, fertigWer: wert };
  }

  async takeawayProtokoll() {
    return { ok: true, ...statistik(this.#takeawayAlle()) };
  }

  /** Die Ampel fuer die Gaesteseite. Nur Zahlen und eine Stufe, keine Namen. */
  async ampel(datum, jetzt) {
    const automatik = this.#lies('automatik', true) !== false;
    if (!automatik) {
      // Ohne Automatik weiss nur das Haus, was frei ist - dann lieber keine
      // Ampel als eine, die raet.
      return { ok: true, automatik, stufe: null };
    }
    return {
      ok: true,
      automatik,
      ...ampelFuer({
        config: this.#plan(),
        parties: this.#amTag(datum),
        blocked: this.#lies('blocked', []),
        standardEtage: this.#lies('standardEtage', null),
        deckel: this.#lies('deckel', null),
        // Dieselben Zeiten wie in frei(): was das Haus gesperrt hat oder nicht
        // anbietet, zaehlt nicht als Platz.
        zeiten: MITTAGSZEITEN.filter(zeit => this.#zeitMoeglich(datum, zeit) && !this.#onlineGesperrt(datum, zeit)),
        date: datum,
        jetzt
      })
    };
  }

  async setzePlan(config, standardEtage, blocked, deckel, automatik, tischAnzeigen) {
    // Einen unbrauchbaren Plan anzunehmen waere schlimmer als ihn abzulehnen:
    // der Dienst wuerde ab dann jede Onlinebuchung ins Leere zuweisen.
    if (!planTaugt(config)) return { ok: false, grund: 'plan' };
    this.#schreib('floorplan', config);
    if (standardEtage !== undefined) this.#schreib('standardEtage', standardEtage);
    if (Array.isArray(blocked)) this.#schreib('blocked', blocked);
    // Die Tischnummer ist eine interne Groesse. Standardmaessig bekommt der
    // Gast nur "dein Platz ist fix" - so machen es auch die grossen
    // Reservierungssysteme. Wer die Nummer nennen will, schaltet sie zu.
    if (tischAnzeigen !== undefined) this.#schreib('tischAnzeigen', tischAnzeigen === true);
    if (deckel !== undefined) this.#schreib('deckel', deckel);
    if (automatik !== undefined) this.#schreib('automatik', automatik !== false);
    // Ein neuer Plan kann bestehende Reservierungen entwurzeln: Tisch weg,
    // Tisch kleiner, Tisch gesperrt. Die werden hier sofort neu gesetzt und
    // gemeldet - sonst merkt es der Wirt erst, wenn der Gast vor einem Tisch
    // steht, den es nicht mehr gibt.
    const umgesetzt = this.#setzeBetroffeneUm();
    this.#meldeAenderung();
    return { ok: true, stand: this.#stand(), umgesetzt };
  }

  /**
   * Reservierungen, die der aktuelle Plan nicht mehr traegt, neu zuteilen.
   * Ohne Pacing: die Gaeste sind laengst zugesagt - eine Auslastungsbremse
   * darf aus einer Planaenderung keine heimatlosen Reservierungen machen.
   * Wer trotzdem keinen Platz findet, steht mit leerer Tischliste in der
   * Wirt-Ansicht und in der Rueckmeldung - von Hand einteilen.
   */
  #setzeBetroffeneUm() {
    const config = this.#plan();
    const blocked = this.#lies('blocked', []);
    const heute = jetztImHaus().datum;
    const alle = this.#alle();
    const betroffene = betroffenePartys(alle, { config, blocked, heute });
    const meldungen = [];
    for (const party of betroffene) {
      const andere = alle.filter(eintrag => eintrag.id !== party.id);
      const { result } = verteile(
        { date: party.date, time: party.time, guests: party.guests },
        {
          config,
          parties: andere,
          blocked,
          standardEtage: this.#lies('standardEtage', null),
          deckel: null,
          ohnePacing: true
        }
      );
      party.tableIds = result.ok ? result.tableIds : [];
      this.#sichere(party);
      meldungen.push({
        name: party.name, date: party.date, time: party.time,
        tische: result.ok ? result.tableIds : null
      });
    }
    return meldungen;
  }

  /**
   * Ein Tisch faellt aus oder kommt zurueck - der eine Handgriff des Alltags.
   * Er aendert nur die Sperrliste, nie den Plan selbst; Reservierungen auf
   * einem gesperrten Tisch werden sofort umgesetzt.
   */
  async setzeTischsperre(tischId, gesperrt) {
    const id = String(tischId || '');
    if (!id) return { ok: false, grund: 'tisch' };
    if (!tischBekannt(this.#plan(), id)) return { ok: false, grund: 'unbekannt' };
    const liste = new Set(this.#lies('blocked', []));
    if (gesperrt) liste.add(id); else liste.delete(id);
    this.#schreib('blocked', [...liste]);
    const umgesetzt = gesperrt ? this.#setzeBetroffeneUm() : [];
    this.#meldeAenderung();
    return { ok: true, gesperrt: [...liste], umgesetzt };
  }

  async aktion(befehl) {
    // Wer da war, bevor er verschwindet: "entfernen" gibt Platz frei, und
    // der gehoert der Warteliste - aber nur, wenn wirklich etwas wegfiel.
    const vorher = befehl?.art === 'entfernen'
      ? this.#alle().find(party => party.id === befehl.id)
      : null;
    const ergebnis = wendeAktionAn(this.#alle(), befehl);
    if (!ergebnis.ok) return { ok: false, grund: ergebnis.grund };
    // Geschrieben wird nur die eine Zeile, um die es geht. Bis 23.12.2026 lief
    // bei jedem "Da" und "Fertig" die ganze Tabelle neu - vier geschriebene
    // Zeilen je gespeicherter Reservierung. Bei dreissig Gaesten am Tag waeren
    // damit mitten im Mittag die hunderttausend Zeilen verbraucht gewesen, die
    // Cloudflare im kostenlosen Tarif am Tag erlaubt, und danach haette bis zum
    // naechsten Tag keine Buchung mehr geschrieben werden koennen (fuenfte
    // Gegenpruefung). Und eine einzige kaputte Zeile hielt jeden Tipp auf.
    if (befehl.art === 'entfernen') this.ctx.storage.sql.exec('DELETE FROM reservierungen WHERE id = ?', befehl.id);
    else this.#sichere(ergebnis.parties.find(party => party.id === befehl.id));
    this.#meldeAenderung();
    if (vorher && vorher.status !== 'storniert') {
      this.ctx.waitUntil(this.#wartelisteAnstossen(vorher.date, vorher.guests));
    }
    return { ok: true, stand: this.#stand() };
  }

  /** Eine im Haus angelegte Reservierung uebernehmen. */
  async lege(party) {
    // Kennung und Tag als Text, der Tag als Datum: danach wird gesucht und
    // spaeter geloescht. Ein Tag namens "morgen" fiele nie unter die Frist.
    if (typeof party?.id !== 'string' || !party.id
      || typeof party.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(party.date)) {
      return { ok: false, grund: 'unvollstaendig' };
    }
    this.#sichere(party);
    this.#meldeAenderung();
    return { ok: true, stand: this.#stand() };
  }

  /**
   * Das Aufraeumen, einmal am Tag. Hier werden die Fristen wahr, die auf der
   * Seite stehen (datenschutz-sicherheit.html). Den Wecker dafuer stellt der
   * Konstruktor, danach stellt er sich hier selbst weiter - immer, auch wenn
   * gerade nichts zu raeumen ist.
   */
  async alarm() {
    // Der Tag im Haus, nicht der auf dem Server: kurz nach Mitternacht ist es
    // dort noch gestern, und die Frist waere um einen Lauf zu lang.
    const heute = jetztImHaus().datum;
    const jetzt = new Date().toISOString();
    const { sql } = this.ctx.storage;
    // Jeder Schritt fuer sich: eine unlesbare Zeile an einer Stelle haelt die
    // Fristen der anderen nicht auf. Ins Protokoll kommt nur, welcher Schritt
    // es war - der Text des Fehlers kann ein Stueck der Zeile enthalten.
    const raeume = (was, arbeit) => {
      try { arbeit(); } catch { console.error(`Aufraeumen: ${was} ist gescheitert`); }
    };

    // Reservierungen und Bestellungen: am dreissigsten Tag nach dem Termin
    // weg. Geloescht wird ueber die Spalte `tag`, ohne eine Zeile zu lesen.
    // Verglichen wird Text, deshalb nur Tage in der Form 2027-01-31: ein
    // "01.02.2027" laege sonst vor jeder Grenze und waere sofort weg.
    const grenze = loeschgrenze(heute);
    const faellig = "tag <= ? AND tag GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'";
    raeume('Reservierungen', () => sql.exec(`DELETE FROM reservierungen WHERE ${faellig}`, grenze));
    raeume('Bestellungen', () => sql.exec(`DELETE FROM takeaway WHERE ${faellig}`, grenze));
    // Traegt eine Zeile von frueher noch eine Kopie des Gastprofils, faellt
    // sie hier heraus (#sichere).
    raeume('Profilkopien', () => {
      for (const party of this.#alle()) if ('gast' in party) this.#sichere(party);
    });

    // Gastprofile ohne Besuch verfallen. Eine Einwilligung ist kein
    // Dauerauftrag: wer zwei Jahre nicht da war, steht auch nicht mehr im
    // Speicher - ohne dass jemand daran denken muss.
    raeume('Gastprofile', () => {
      const profile = this.#gastAlle();
      const bleiben = new Set(raeumeAufProfile(profile, jetzt).map(profil => profil.schluessel));
      for (const profil of profile) if (!bleiben.has(profil.schluessel)) this.#gastLoesche(profil.schluessel);
    });

    // Eine Anmeldung ohne Bestaetigung ist keine Einwilligung. Sie faellt
    // nach der Frist weg, ohne dass jemand daran denken muss.
    raeume('Anmeldungen', () => {
      const eintraege = this.#newsletterAlle();
      const bleiben = raeumeAufOffene(eintraege, jetzt);
      for (const { email } of eintraege.filter(e => !bleiben.includes(e))) {
        this.#newsletterSchreib(email, bleiben.filter(e => e.email === email));
      }
    });

    // Anfragen und die beiden Wartelisten liegen je unter einem Schluessel,
    // nicht in einer Tabelle. Gelesen wurden sie immer ohne das Abgelaufene -
    // geloescht wurde es bis 22.12.2026 aber erst, wenn jemand die Liste
    // wieder anfasste. Kam keine neue Anfrage, blieb die alte liegen, mit
    // Name, Adresse und Nummer.
    for (const [schluessel, liste, ohneAltes] of [
      ['anfragen', () => this.#lies('anfragen', []), raeumeAnfragenAuf],
      ['warteliste', () => this.#lies('warteliste', []), raeumeWartelisteAb],
      ['eventWarteliste', () => this.#eventWartelisteMitDatum(), raeumeEventWartelisteAb]
    ]) {
      raeume(schluessel, () => {
        const alle = liste();
        const bleibt = ohneAltes(alle, heute);
        if (bleibt.length < alle.length) this.#schreib(schluessel, bleibt);
      });
    }

    // Was nur kurz gilt, blieb bis 22.12.2026 ebenso liegen: der Papierkorb
    // von "Tag leeren" mit allen Reservierungen des Tages, die letzte Meldung
    // an die Geraete des Hauses mit Name und Adresse eines Gastes, und der
    // Brevo-Schluessel einer Pruefung, auf die niemand umgestellt hat.
    raeume('Papierkorb', () => {
      const korb = this.#lies('papierkorb', null);
      if (korb && korbAbgelaufen(korb)) this.#schreib('papierkorb', null);
    });
    raeume('letzte Meldung', () => {
      const letzte = this.#lies('pushHausLetzte', null);
      if (letzte && !meldungGilt(letzte)) this.#schreib('pushHausLetzte', null);
    });
    raeume('Mailpruefung', () => {
      const probe = this.#geheim('mailversandProbe');
      if (probe && !pruefungGilt(probe)) this.#geheimSchreib('mailversandProbe', null);
    });
    if (this.#nurPostausgang()) {
      // Der Wecker kommt einmal am Tag: was bis zum naechsten Mal zu alt wuerde, geht jetzt.
      raeume('Postausgang', () => sql.exec('DELETE FROM postausgang WHERE zeit < ?', new Date(Date.now() - (POST_TAGE - 1) * 86400000).toISOString()));
    }

    await this.#stelleWecker();
    // Erst wenn alles geraeumt und der naechste Lauf gestellt ist: fehlt beim
    // Mailversand noch eine Domain, einmal am Tag nachsehen.
    try { await this.mailversandNachsehen(); } catch { console.error('Mailversand: Nachsehen ist gescheitert'); }
  }
}

// ---- Der Worker davor ------------------------------------------------------

/**
 * Datum und Uhrzeit im Haus, nicht auf dem Server. Der Worker rechnet in UTC;
 * fuer die Ampel zaehlt aber, wie spaet es in Dornbirn ist - sonst meldet sie
 * im Sommer eine Stunde lang "vorbei", obwohl noch gekocht wird.
 */
function jetztImHaus(zeitpunkt = Date.now()) {
  const teile = new Intl.DateTimeFormat('de-AT', {
    timeZone: 'Europe/Vienna', hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
  }).formatToParts(new Date(zeitpunkt));
  const wert = art => teile.find(teil => teil.type === art)?.value || '00';
  const datum = `${wert('year')}-${wert('month')}-${wert('day')}`;
  return {
    datum,
    zeit: `${wert('hour')}:${wert('minute')}`,
    // 0 = Sonntag ... 6 = Samstag, aus dem HAUSDATUM gerechnet - nicht aus
    // der UTC-Uhr, die um Mitternacht einen anderen Tag haben kann.
    wochentag: new Date(`${datum}T12:00:00Z`).getUTCDay()
  };
}

function stub(env) {
  // Der Zustand bleibt in der EU. Das ist eine Einstellung zum Speicherort,
  // keine Zusicherung ueber Protokolldaten - die liegen laut Cloudflare
  // ausserhalb der Rechtsraum-Grenze.
  //
  // Die oertliche Laufzeit (workerd) kennt keine Rechtsraeume und wirft. Ohne
  // diesen Auffang laeuft nichts mehr lokal, und der Fehler saehe aus wie ein
  // Fehler im Dienst.
  try {
    const raum = env.HAUS.jurisdiction('eu');
    return raum.get(raum.idFromName(HAUS));
  } catch {
    return env.HAUS.get(env.HAUS.idFromName(HAUS));
  }
}

export default {
  /**
   * Montag 7:15 im Haus: die Wochenkarte an die Abonnenten. Zwei UTC-Plaene
   * decken Sommer- und Winterzeit ab; die Ortszeit entscheidet, welcher der
   * beiden der echte ist - der andere Lauf endet hier sofort.
   */
  async scheduled(event, env, ctx) {
    // Die GEPLANTE Zeit des Laufs, nicht die Uhr beim Start: Cloudflare
    // startet einen Zeitplan manchmal einige Sekunden spaeter. Gemessen an
    // Date.now() war es dann schon 08:01, und der Tageszettel fiel still aus
    // (02., 05. und 06.10.2026 fehlten).
    const uhr = jetztImHaus(event?.scheduledTime || Date.now());

    // Zweimal am Tag beim Ticketdienst nachsehen: frueh um sechs, bevor
    // jemand aufsperrt, und mittags um zwoelf. Dazwischen liegt der
    // Zwoelfstundentakt ohnehin richtig; diese beiden Laeufe machen den
    // Stand zu einer Uhrzeit verlaesslich, auf die man sich verlassen kann.
    // Nachgesehen wird nur bei den Abenden, um die es geht - ausverkaufte
    // und solche mit Wartenden.
    if (uhr.zeit === '06:00' || uhr.zeit === '12:00') {
      ctx.waitUntil(stub(env).wartelisteTakt(`${uhr.datum} ${uhr.zeit}`));
      // Um 06:00 ist sonst nichts zu tun. Um 12:00 laeuft das
      // Erinnerungsfenster weiter - hier auszusteigen haette die
      // Tischerinnerungen dieser Viertelstunde verschluckt.
      if (uhr.zeit === '06:00') return;
    }

    // Die Wochenkarte, montags um 07:15.
    if (uhr.zeit === '07:15') {
      const basis = String(env.DIENST_BASIS || '').replace(/\/+$/, '');
      if (basis) ctx.waitUntil(stub(env).wochenkarteVersand(basis));
      return;
    }

    // Der Tageszettel, werktags um 08:00. Der Zeitplan feuert zur Sicherheit
    // in beiden moeglichen UTC-Stunden (Sommer- und Winterzeit) - welche die
    // richtige ist, entscheidet die Hausuhr.
    if (uhr.zeit === '08:00' && uhr.wochentag >= 1 && uhr.wochentag <= 5) {
      ctx.waitUntil(stub(env).tageszettel());
      return;
    }

    // Der Wochenbericht, freitags um 15:00 - nach dem Mittag, vor dem Einkauf.
    // Freitagabend, nach dem Betrieb: den Entwurf fuer die kommende Woche
    // bereitlegen. Live geht davon nichts - der Wirt bestaetigt ihn.
    if (uhr.zeit === '20:00' && uhr.wochentag === 5) {
      ctx.waitUntil(stub(env).legeEntwurfAn(uhr.datum));
    }

    if (uhr.zeit === '15:00' && uhr.wochentag === 5) {
      ctx.waitUntil(stub(env).wochenbericht());
      return;
    }

    // Erinnerungen an die Tische von heute. Der Zeitplan laeuft im Fenster
    // vor dem Mittag alle Viertelstunde; welche Reservierung faellig ist,
    // entscheidet der Dienst selbst - nicht die Uhr des Zeitplans. So macht
    // ein ausgefallener oder verspaeteter Lauf nichts kaputt.
    ctx.waitUntil(stub(env).erinnere(uhr.datum, uhr.zeit));
  },

  async fetch(request, env) {
    const url = new URL(request.url);
    const kopf = cors(request, env);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: kopf });
    if (url.pathname === '/api/instagram' || url.pathname.startsWith('/api/instagram/')) {
      return instagramAntwort(url.pathname, request.method, env, kopf);
    }

    const haus = stub(env);

    // Offener Betrieb. Bewusst gesetzt und bewusst sichtbar: die Oberflaeche
    // zeigt einen Hinweis, solange er gilt. In dieser Etappe zaehlt allein,
    // dass die Bedienung ohne Huerde funktioniert; die Absicherung ist der
    // naechste Schritt und braucht dann nur diese eine Zeile in wrangler.jsonc.
    //
    // Was das heisst, ohne Beschoenigung: wer die Adresse kennt, sieht die
    // Reservierungen mit Namen und kann die Einteilung aendern.
    const offen = String(env.OFFEN || '').toLowerCase() === 'ja';
    const darf = () => offen || gleich(request.headers.get('x-haus-token'), env.HAUS_TOKEN);
    // Fuer alles rund um den Brevo-Schluessel des Hauses: nie ueber OFFEN.
    const echterSchluessel = () => gleich(request.headers.get('x-haus-token'), env.HAUS_TOKEN);
    // Der Tag im Haus, nicht der auf dem Server: kurz nach Mitternacht ist es
    // dort noch gestern - und fuer gestern liesse sich dann noch buchen.
    const heute = jetztImHaus().datum;

    try {
      // Live-Draht fuer den Gaestebildschirm und die Seite im Haus.
      if (url.pathname === '/api/live') {
        if (request.headers.get('Upgrade') !== 'websocket') return json({ ok: false }, 426, kopf);
        // Der Token steht in der Adresse, weil ein WebSocket keine eigenen
        // Kopfzeilen mitschicken kann.
        if (!offen && !gleich(url.searchParams.get('token'), env.HAUS_TOKEN)) {
          return json({ ok: false }, 401, kopf);
        }
        return haus.fetch(request);
      }

      if (url.pathname === '/api/reservierung' && request.method === 'POST') {
        const roh = await request.json().catch(() => ({}));
        if (env.ALT_RESERVIERUNG) {
          // Die Buchung landet dort, wo der Betrieb sie liest. Der eigene
          // Dienst bucht in diesem Modus nicht mit - eine Wahrheit genuegt.
          try {
            const ergebnis = await bucheAlt(env, roh);
            return json(ergebnis, ergebnis.ok ? 200 : 400, kopf);
          } catch (fehler) {
            return json({ ok: false, grund: 'altsystem', detail: String(fehler.message || fehler) }, 502, kopf);
          }
        }
        const ergebnis = await haus.buche(roh, heute, url.origin, jetztImHaus().zeit);
        return json(ergebnis, ergebnis.ok ? 200 : 400, kopf);
      }

      // ---- Links aus den Mails ----------------------------------------
      //
      // Sie liegen bewusst nicht unter /api: der Gast sieht sie in der
      // Adresszeile, und dort soll etwas Lesbares stehen.

      if (url.pathname === '/absage') {
        const token = request.method === 'POST'
          ? await tokenAusKoerper(request)
          : url.searchParams.get('t') || '';
        if (request.method === 'GET') {
          return seite('Reservierung absagen',
            'Möchtest du deine Reservierung wirklich absagen? Wir geben den Tisch dann weiter.',
            { ziel: '/absage', token, text: 'Ja, absagen' });
        }
        if (request.method !== 'POST') return json({ ok: false }, 405, kopf);
        const ergebnis = await haus.gastAbsage(token);
        if (!ergebnis.ok) {
          return seite('Das ging nicht',
            'Diese Reservierung kennen wir nicht mehr. Vielleicht ist sie schon abgesagt oder der Tag ist vorbei. '
            + 'Ruf uns kurz an, dann klären wir es: +43 (0)5572 20 540.', null, 404);
        }
        return seite('Abgesagt',
          ergebnis.schon
            ? 'Diese Reservierung war schon abgesagt. Es ist alles in Ordnung.'
            : 'Danke für die Nachricht. Dein Tisch ist wieder frei, und der Termin verschwindet aus deinem Kalender.');
      }

      // Keine Terminhinweise mehr. Derselbe Weg wie die Absage: erst fragen,
      // dann handeln - Mailprogramme rufen Links im Hintergrund auf, und ein
      // Widerspruch, den niemand erklaert hat, waere ein Zufallsergebnis.
      if (url.pathname === '/termine/aus') {
        const token = request.method === 'POST'
          ? await tokenAusKoerper(request)
          : url.searchParams.get('t') || '';
        if (request.method === 'GET') {
          return seite('Keine Terminhinweise mehr',
            'Sollen wir dir unter deinen Reservierungsbestätigungen keine Veranstaltungshinweise mehr schicken? '
            + 'Deine Reservierungen und die Bestätigungen selbst bleiben davon unberührt.',
            { ziel: '/termine/aus', token, text: 'Ja, keine Hinweise mehr' });
        }
        if (request.method !== 'POST') return json({ ok: false }, 405, kopf);
        const ergebnis = await haus.keineTermine(token);
        if (!ergebnis.ok) {
          return seite('Das ging nicht',
            'Diesen Link kennen wir nicht mehr. Ruf uns kurz an, dann tragen wir es von Hand ein: '
            + '+43 (0)5572 20 540.', null, 404);
        }
        return seite('Eingetragen',
          ergebnis.schon
            ? 'Du bekommst schon bisher keine Terminhinweise. Es bleibt dabei.'
            : 'Erledigt. In deinen künftigen Bestätigungen stehen keine Veranstaltungshinweise mehr.');
      }

      if (url.pathname === '/newsletter/ja') {
        const token = request.method === 'POST'
          ? await tokenAusKoerper(request)
          : url.searchParams.get('t') || '';
        // Die Seite muss sagen, WOFUER bestaetigt wird: wer sich fuer die
        // Termine eingetragen hat, las hier bisher "Mittagskarte" (Haus, 21.10.).
        const liste = await haus.newsletterListe(token);
        const was = liste === 'events'
          ? { ding: 'unsere Veranstaltungstermine', danach: 'Du erfährst ab jetzt per E-Mail, wenn neue Termine feststehen.' }
          : { ding: 'die Mittagskarte', danach: 'Du bekommst die Mittagskarte ab jetzt per E-Mail.' };
        if (request.method === 'GET') {
          return seite('Anmeldung bestätigen',
            `Bestätige hier, dass du ${was.ding} per E-Mail bekommen möchtest. `
            + 'Abmelden kannst du dich jederzeit mit einem Klick in jeder Mail.',
            { ziel: '/newsletter/ja', token, text: 'Ja, bitte schicken' });
        }
        if (request.method !== 'POST') return json({ ok: false }, 405, kopf);
        const ergebnis = await haus.newsletterJa(token);
        if (!ergebnis.ok) {
          return seite('Das ging nicht',
            'Dieser Link ist abgelaufen oder wurde schon benutzt. Trag dich einfach neu ein.', null, 404);
        }
        return seite('Danke, das war es schon', `${was.danach} In jeder Mail steht ein Abmeldelink.`);
      }

      if (url.pathname === '/newsletter/weg') {
        const token = request.method === 'POST'
          ? await tokenAusKoerper(request)
          : url.searchParams.get('t') || '';
        if (request.method === 'GET') {
          return seite('Abmelden',
            'Möchtest du keine Mittagskarte und keine Termine mehr per E-Mail bekommen? Wir löschen deine Adresse dann vollständig.',
            { ziel: '/newsletter/weg', token, text: 'Ja, abmelden' });
        }
        if (request.method !== 'POST') return json({ ok: false }, 405, kopf);
        const ergebnis = await haus.newsletterWeg(token);
        if (!ergebnis.ok) {
          return seite('Das ging nicht',
            'Diese Adresse haben wir nicht mehr. Dann bekommst du auch keine Mail mehr von uns.', null, 404);
        }
        return seite('Abgemeldet',
          'Deine Adresse ist gelöscht. Wir schreiben dir nicht mehr.');
      }

      // Eine Mail aus dem Postausgang des Testdienstes ansehen. Der echte
      // Dienst hat keinen: dort gibt es diese Adresse nicht. Ohne Skript, und
      // die Kennung steht nur in der Liste der Wirt-Ansicht.
      const post = request.method === 'GET' && url.pathname.match(/^\/post\/([0-9a-f-]{36})(\/anhang)?$/);
      if (post) {
        const mail = await haus.postausgangMail(post[1]);
        const anhang = post[2] ? mail?.anhang : null;
        if (!mail || (post[2] && !anhang)) {
          return seite('Diese Mail gibt es nicht mehr', 'Es liegen immer nur die neuesten hier.', null, 404);
        }
        return new Response(anhang ? Uint8Array.from(atob(anhang.content), zeichen => zeichen.charCodeAt(0)) : mail.html, {
          headers: {
            ...(anhang
              ? { 'content-type': 'text/calendar; charset=utf-8', 'content-disposition': `attachment; filename="${anhang.name}"` }
              : { 'content-type': 'text/html; charset=utf-8' }),
            'referrer-policy': 'no-referrer',
            'cache-control': 'no-store',
            'x-robots-tag': 'noindex',
            'x-content-type-options': 'nosniff',
            'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'"
          }
        });
      }

      // ---- Die Mittagskarte als PDF -----------------------------------

      // Oeffentlich: die Karte selbst. Mit nosniff und ohne Zwischenspeicher -
      // siehe karte.mjs, warum beides nicht verhandelbar ist.
      if (url.pathname === '/mittagskarte.pdf' && request.method === 'GET') {
        const datei = await haus.karte();
        if (!datei) return json({ ok: false, grund: 'keine_karte' }, 404, kopf);
        return new Response(datei, { status: 200, headers: { ...karteKopf(), ...kopf } });
      }

      if (url.pathname === '/api/mittagskarte') {
        if (request.method === 'GET') return json(await haus.karteInfo(), 200, kopf);
        if (!darf()) return json({ ok: false, grund: 'token' }, 401, kopf);
        if (request.method === 'DELETE') return json(await haus.karteWeg(), 200, kopf);
        if (request.method === 'POST') {
          // Die Grenze zuerst am Tor pruefen: einen zu grossen Koerper gar
          // nicht erst einlesen, wenn die Laenge ihn schon verraet.
          const laenge = Number(request.headers.get('content-length') || 0);
          if (laenge > 8 * 1024 * 1024) return json({ ok: false, grund: 'zu_gross' }, 413, kopf);
          const bytes = await request.arrayBuffer();
          const ergebnis = await haus.karteSetzen(bytes);
          return json(ergebnis, ergebnis.ok ? 200 : 400, kopf);
        }
        return json({ ok: false }, 405, kopf);
      }

      // ---- Der Menueplan der Woche ----------------------------------------
      // Oeffentlich lesbar - er steht ohnehin auf der Webseite. Schreiben und
      // entfernen darf nur das Haus.
      if (url.pathname === '/api/menueplan') {
        if (request.method === 'GET') return json(await haus.menueplan(), 200, kopf);
        if (!darf()) return json({ ok: false, grund: 'token' }, 401, kopf);
        if (request.method === 'DELETE') return json(await haus.menueplanWeg(), 200, kopf);
        // Die Woche von Hand vorruecken. Denselben Weg geht der Dienst
        // Freitagabend von selbst; hier kann der Wirt frueher anfangen oder
        // nachholen, wenn der Abend einmal ausgefallen ist.
        if (request.method === 'PUT') {
          return json(await haus.legeEntwurfAn(jetztImHaus().datum), 200, kopf);
        }
        if (request.method === 'POST') {
          const roh = await request.json().catch(() => ({}));
          const ergebnis = await haus.setzeMenueplan(roh);
          return json(ergebnis, ergebnis.ok ? 200 : 400, kopf);
        }
        return json({ ok: false }, 405, kopf);
      }

      // Anmeldung zur Mittagskarte. Eigener Weg, eigener Zweck: sie ist nie
      // Voraussetzung fuer eine Reservierung.
      if (url.pathname === '/api/newsletter' && request.method === 'POST') {
        const roh = await request.json().catch(() => ({}));
        const ergebnis = await haus.newsletterAnmeldung(roh, url.origin);
        return json(ergebnis, ergebnis.ok ? 200 : 400, kopf);
      }

      if (url.pathname === '/api/newsletter/zahlen' && request.method === 'GET') {
        if (!darf()) return json({ ok: false, grund: 'token' }, 401, kopf);
        return json(await haus.newsletterZahlen(), 200, kopf);
      }

      // Der Monat in Zahlen. Nur fuer den Wirt: die Zaehlliste verraet
      // zwar keinen einzigen Gast, aber sehr wohl, wie das Geschaeft laeuft.
      if (url.pathname === '/api/zahlen' && request.method === 'GET') {
        if (!darf()) return json({ ok: false, grund: 'token' }, 401, kopf);
        return json(await haus.zahlen(url.searchParams.get('monat')), 200, kopf);
      }

      if (url.pathname === '/api/stand' && request.method === 'GET') {
        if (!darf()) return json({ ok: false, grund: 'token' }, 401, kopf);
        return json({ ok: true, stand: await haus.stand(url.searchParams.get('rolle')) }, 200, kopf);
      }

      // Sicherung: alles hinaus (GET) und alles hinein (POST, nur mit
      // ?ersetzen=1). Nur mit Hausschluessel - das ist der ganze Bestand.
      // Und zwar immer mit dem Schluessel, auch im offenen Betrieb: OFFEN=ja
      // oeffnet die Bedienung im Haus, nicht den Abzug aller Gaestedaten und
      // schon gar nicht das Ersetzen des ganzen Bestands (seit 22.12.2026).
      if (url.pathname === '/api/sicherung' && request.method === 'GET') {
        if (!echterSchluessel()) return json({ ok: false, grund: 'token' }, 401, kopf);
        const datei = await haus.sicherung();
        return new Response(JSON.stringify(datei), {
          status: 200,
          headers: {
            ...kopf,
            'content-type': 'application/json; charset=utf-8',
            'content-disposition': `attachment; filename="wirtschaft-sicherung-${datei.erstellt.slice(0, 10)}.json"`,
            'cache-control': 'no-store'
          }
        });
      }
      if (url.pathname === '/api/sicherung' && request.method === 'POST') {
        if (!echterSchluessel()) return json({ ok: false, grund: 'token' }, 401, kopf);
        const roh = await request.json().catch(() => null);
        const ergebnis = await haus.wiederherstellen(roh, {
          ersetzen: url.searchParams.get('ersetzen') === '1',
          ohnePruefsumme: url.searchParams.get('ohne-pruefsumme') === '1'
        });
        return json(ergebnis, ergebnis.ok ? 200 : 400, kopf);
      }

      if (url.pathname === '/api/tisch/sperre' && request.method === 'POST') {
        if (!darf()) return json({ ok: false, grund: 'token' }, 401, kopf);
        const body = await request.json().catch(() => ({}));
        return json(await haus.setzeTischsperre(body?.id, body?.gesperrt === true), 200, kopf);
      }

      if (url.pathname === '/api/plan' && request.method === 'POST') {
        if (!darf()) return json({ ok: false, grund: 'token' }, 401, kopf);
        const body = await request.json().catch(() => ({}));
        const ergebnis = await haus.setzePlan(
          body.floorplan, body.standardEtage, body.blockedTables, body.deckel, body.automatik,
          body.tischAnzeigen
        );
        return json(ergebnis, ergebnis.ok ? 200 : 400, kopf);
      }

      // Laufkundschaft: der Wirt drueckt eine Personenzahl, der Dienst setzt
      // die Gruppe auf den kleinsten passenden freien Tisch - jetzt, nicht
      // zu einer Slotzeit. Nur fuers Haus.
      // Telefonische Reservierung aus der Wirt-Ansicht: vier Angaben genuegen.
      if (url.pathname === '/api/reservierung/einfach' && request.method === 'POST') {
        if (!darf()) return json({ ok: false, grund: 'token' }, 401, kopf);
        const body = await request.json().catch(() => ({}));
        return json(await haus.legeEinfach(body), 200, kopf);
      }

      // Tagesabschluss und sein Rueckgaengig.
      if (url.pathname === '/api/tag/leeren' && request.method === 'POST') {
        if (!darf()) return json({ ok: false, grund: 'token' }, 401, kopf);
        const body = await request.json().catch(() => ({}));
        return json(await haus.leereTag(body.datum || jetztImHaus().datum), 200, kopf);
      }
      if (url.pathname === '/api/tag/wiederherstellen' && request.method === 'POST') {
        if (!darf()) return json({ ok: false, grund: 'token' }, 401, kopf);
        return json(await haus.stelleTagWiederHer(), 200, kopf);
      }

      if (url.pathname === '/api/laufkunde' && request.method === 'POST') {
        if (!darf()) return json({ ok: false }, 401, kopf);
        const body = await request.json().catch(() => ({}));
        const hausUhr = jetztImHaus();
        return json(await haus.laufkunde(body.personen, hausUhr.datum, hausUhr.zeit), 200, kopf);
      }

      if (url.pathname === '/api/aktion' && request.method === 'POST') {
        if (!darf()) return json({ ok: false, grund: 'token' }, 401, kopf);
        const body = await request.json().catch(() => ({}));
        // Der ganze Mittag faellt aus. Eigener Weg, weil hier Mails
        // hinausgehen - das ist keine Umsortierung im Haus.
        if (body?.art === 'tagesabsage') {
          const ergebnis = await haus.tagAbsage(body.tag, String(body.grund || '').slice(0, 200));
          return json(ergebnis, 200, kopf);
        }
        return json(await haus.aktion(body), 200, kopf);
      }

      // Tag voll / Zeiten blockieren - nur mit Hausschluessel.
      if (url.pathname === '/api/reservierung/annahme' && request.method === 'POST') {
        if (!darf()) return json({ ok: false, grund: 'token' }, 401, kopf);
        const body = await request.json().catch(() => ({}));
        return json(await haus.setzeAnnahme(body), 200, kopf);
      }
      if (url.pathname === '/api/reservierung/zeitsperre' && (request.method === 'POST' || request.method === 'DELETE')) {
        if (!darf()) return json({ ok: false, grund: 'token' }, 401, kopf);
        const body = await request.json().catch(() => ({}));
        return json(await haus.setzeZeitsperre(body, request.method === 'DELETE'), 200, kopf);
      }

      if (url.pathname === '/api/reservierung/intern' && request.method === 'POST') {
        if (!darf()) return json({ ok: false, grund: 'token' }, 401, kopf);
        const body = await request.json().catch(() => ({}));
        return json(await haus.lege(body.reservierung), 200, kopf);
      }

      // ---- Takeaway --------------------------------------------------------

      // Oeffentlich: die bestellbare Karte - Name und Preis, sonst nichts.
      if (url.pathname === '/api/takeaway/karte' && request.method === 'GET') {
        const uhr = jetztImHaus();
        // Brueckenbetrieb: die Karte kommt vom Lieferservice-Altsystem. Der
        // Dienst uebernimmt sie als seine eigene, sobald sie sich aendert -
        // so sehen Anzeige, Bestellpruefung und Kuechenzettel dieselbe Karte.
        // Ist das Altsystem gerade nicht erreichbar, gilt der letzte Stand.
        // Mit Menueplan ist der Plan die Karte - das Altsystem darf sie dann
        // nicht mehr ueberschreiben, sonst staende nach jedem Abruf wieder
        // die alte Liste da.
        if (env.ALT_TAKEAWAY && !(await haus.menueplan()).plan) {
          try {
            const altKarte = await holeAltKarte(env);
            const text = altKarte.gerichte
              .map(gericht => `${gericht.titel} ${gericht.preis || ''}`.trim())
              .filter(zeile => /\d,\d{2}/.test(zeile))
              .join('\n');
            // Vergleich ueber die Gerichte selbst: nur wenn sich etwas
            // geaendert hat, wird geschrieben - sonst schriebe jeder Abruf.
            const stand = await haus.takeawayKarte(uhr.datum, uhr.zeit, '');
            const alt = (stand.gerichte || []).map(g => `${g.name}|${g.preis}`).join('~');
            const neu = parseKarte(text).map(g => `${g.name}|${g.preis}`).join('~');
            if (neu && neu !== alt) await haus.setzeTakeawayKarte(text);
          } catch { /* letzter Stand gilt */ }
        }
        return json(await haus.takeawayKarte(uhr.datum, uhr.zeit, String(url.searchParams.get('datum') || '').slice(0, 10)), 200, kopf);
      }
      // Der Wirt setzt die Karte: die Zeilen aus dem Mittagskarten-PDF.
      if (url.pathname === '/api/takeaway/karte' && request.method === 'POST') {
        if (!darf()) return json({ ok: false }, 401, kopf);
        const body = await request.json().catch(() => ({}));
        return json(await haus.setzeTakeawayKarte(String(body.text || '')), 200, kopf);
      }
      // Oeffentlich: eine Bestellung. Die Uhr des Hauses entscheidet ueber
      // Bestellschluss und Abholzeit, nie die des Gastes.
      if (url.pathname === '/api/takeaway/bestellung' && request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const uhr = jetztImHaus();
        return json(await haus.bestelleTakeaway(body, uhr.datum, uhr.zeit), 200, kopf);
      }
      if (url.pathname === '/api/takeaway/aktion' && request.method === 'POST') {
        if (!darf()) return json({ ok: false }, 401, kopf);
        const body = await request.json().catch(() => ({}));
        return json(await haus.takeawayAktion(body), 200, kopf);
      }
      if (url.pathname === '/api/takeaway/protokoll' && request.method === 'GET') {
        if (!darf()) return json({ ok: false }, 401, kopf);
        return json(await haus.takeawayProtokoll(), 200, kopf);
      }
      // Wer im Haus fertigmeldet. Umgestellt wird das in der Wirt-Ansicht -
      // die Kueche bekommt die Einstellung nur mit.
      if (url.pathname === '/api/takeaway/fertig-wer' && request.method === 'POST') {
        if (!darf()) return json({ ok: false }, 401, kopf);
        const body = await request.json().catch(() => ({}));
        return json(await haus.setzeFertigWer(String(body?.wer || '')), 200, kopf);
      }

      // Tageszettel und Wochenbericht von Hand ausloesen - fuer den Test und
      // fuer den Wirt, der den Zettel jetzt sehen will statt morgen um acht.
      if (url.pathname === '/api/tageszettel' && request.method === 'POST') {
        if (!darf()) return json({ ok: false, grund: 'token' }, 401, kopf);
        return json(await haus.tageszettel(), 200, kopf);
      }
      if (url.pathname === '/api/wochenbericht' && request.method === 'POST') {
        if (!darf()) return json({ ok: false, grund: 'token' }, 401, kopf);
        return json(await haus.wochenbericht(), 200, kopf);
      }
      if (url.pathname === '/api/wochenkarte' && request.method === 'POST') {
        if (!darf()) return json({ ok: false, grund: 'token' }, 401, kopf);
        return json(await haus.wochenkarteJetzt(url.origin), 200, kopf);
      }

      // Die Mittags-Warteliste aus Sicht des Hauses: verstaendigen, Stand,
      // entfernen. Lesen geht ueber den Live-Stand.
      if (url.pathname === '/api/warteliste/aktion' && request.method === 'POST') {
        if (!darf()) return json({ ok: false, grund: 'token' }, 401, kopf);
        const body = await request.json().catch(() => ({}));
        return json(await haus.mittagWartelisteAktion(body), 200, kopf);
      }

      // Warteliste: der Gast traegt sich ein, wenn der Mittag voll ist.
      if (url.pathname === '/api/warteliste' && request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        return json(await haus.wartelisteEintragen(body), 200, kopf);
      }

      // Geschlossene Tage: lesen darf jeder (die Gaesteseite graut sie aus),
      // setzen nur das Haus.
      // Einen Abend aufnehmen: der Wirt fuegt den Ticketist-Link ein. Ab
      // dann steht der Abend auf der Seite und in der Warteliste - ohne
      // Programmieren, ohne Veroeffentlichen.
      if (url.pathname === '/api/termine/kennung' && request.method === 'POST') {
        if (!darf()) return json({ ok: false, grund: 'token' }, 401, kopf);
        const body = await request.json().catch(() => ({}));
        return json(await haus.kennungAufnehmen(body), 200, kopf);
      }
      if (url.pathname === '/api/termine/kennung/entfernen' && request.method === 'POST') {
        if (!darf()) return json({ ok: false, grund: 'token' }, 401, kopf);
        const body = await request.json().catch(() => ({}));
        return json(await haus.kennungEntfernen(body?.kennung ?? body?.link), 200, kopf);
      }

      // Warteliste fuer ausverkaufte Abende: der Gast traegt sich ein (ohne
      // Schluessel), der Wirt liest, verstaendigt und raeumt (mit Schluessel).
      if (url.pathname === '/api/event-warteliste' && request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        return json(await haus.eventWartelisteEintragen(body, 'gast', url.origin), 200, kopf);
      }
      if (url.pathname === '/api/event-warteliste' && request.method === 'GET') {
        if (!darf()) return json({ ok: false, grund: 'token' }, 401, kopf);
        return json({ ok: true, gruppen: await haus.eventWartelisteUebersicht() }, 200, kopf);
      }
      if (url.pathname === '/api/event-warteliste/intern' && request.method === 'POST') {
        if (!darf()) return json({ ok: false, grund: 'token' }, 401, kopf);
        const body = await request.json().catch(() => ({}));
        return json(await haus.eventWartelisteEintragen(body, 'wirt', url.origin), 200, kopf);
      }
      // Jetzt beim Ticketdienst nachsehen - der Knopf des Wirts.
      if (url.pathname === '/api/event-warteliste/auffrischen' && request.method === 'POST') {
        if (!darf()) return json({ ok: false, grund: 'token' }, 401, kopf);
        return json(await haus.wartelisteAuffrischen(), 200, kopf);
      }
      if (url.pathname === '/api/event-warteliste/aktion' && request.method === 'POST') {
        if (!darf()) return json({ ok: false, grund: 'token' }, 401, kopf);
        const body = await request.json().catch(() => ({}));
        return json(await haus.eventWartelisteAktion(body, url.origin), 200, kopf);
      }
      // Der Gast antwortet aus seiner Mail: gebucht, kein Bedarf, austragen.
      // Das Geheimnis aus der Mail ist der Ausweis.
      if (url.pathname === '/warteliste/antwort') {
        const art = url.searchParams.get('a') || '';
        const token = request.method === 'POST'
          ? await tokenAusKoerper(request)
          : url.searchParams.get('t') || '';
        // Erst fragen, dann handeln, wie bei der Absage. Ein Mailprogramm, das
        // Links vorab prueft, ruft beim Zustellen alle drei auf: bis 22.12.2026
        // war der Gast damit ausgetragen, und auch "kein Bedarf" genuegt, damit
        // ihn niemand mehr verstaendigt.
        const fragen = {
          gebucht: ['Hast du gebucht?', 'Dann vermerken wir das, und du bekommst dafür keine Mail mehr von uns.', 'Ja, ich habe gebucht'],
          kein_bedarf: ['Brauchst du keine Karten mehr?', 'Dann vermerken wir das, und du bekommst dafür keine Mail mehr von uns.', 'Ja, brauche keine mehr'],
          austragen: ['Von der Warteliste austragen', 'Möchtest du wirklich nicht mehr auf der Warteliste stehen? Dein Eintrag wird dann samt Adresse und Telefonnummer gelöscht.', 'Ja, austragen']
        };
        if (request.method === 'GET' && Object.hasOwn(fragen, art)) {
          const [titel, text, knopf] = fragen[art];
          return seite(titel, text, { ziel: `/warteliste/antwort?a=${art}`, token, text: knopf });
        }
        if (request.method !== 'GET' && request.method !== 'POST') return json({ ok: false }, 405, kopf);
        const ergebnis = await haus.eventWartelisteAntwort(token, art);
        if (!ergebnis.ok && art === 'austragen') {
          // Meist zweimal gedrueckt: das erste Mal hat gewirkt.
          return seite('Du stehst nicht auf der Liste',
            'Zu diesem Link gibt es keinen Eintrag mehr auf der Warteliste. Wenn du wieder darauf stehen willst, trag dich einfach neu ein.', null, 404);
        }
        if (!ergebnis.ok) {
          return seite('Das ging nicht',
            'Dieser Link ist abgelaufen oder der Eintrag ist schon weg. Wenn du weiter auf der Liste stehen willst, trag dich einfach neu ein.', null, 404);
        }
        const texte = {
          gebucht: ['Danke, gute Wahl', `Wir haben vermerkt, dass du für „${ergebnis.titel}“ gebucht hast. Bis dann!`],
          kein_bedarf: ['Alles klar', `Wir haben vermerkt, dass du für „${ergebnis.titel}“ keine Karten mehr brauchst. Dein Eintrag bleibt zur Nachvollziehbarkeit bis zum Abend stehen und wird danach gelöscht.`],
          austragen: ['Ausgetragen', `Du stehst für „${ergebnis.titel}“ nicht mehr auf der Warteliste. Deine Angaben dazu sind gelöscht.`]
        };
        const [titel, text] = texte[ergebnis.art] || texte.austragen;
        return seite(titel, text);
      }

      if (url.pathname === '/api/geschlossen' && request.method === 'GET') {
        return json(await haus.geschlosseneTage(), 200, kopf);
      }
      if (url.pathname === '/api/tag/zu' && request.method === 'POST') {
        if (!darf()) return json({ ok: false, grund: 'token' }, 401, kopf);
        const body = await request.json().catch(() => ({}));
        return json(await haus.setzeTagZu(body?.datum, body?.zu === true), 200, kopf);
      }

      // Oeffnungszeiten: lesen darf jeder (die Gaesteseite zeigt sie an),
      // setzen nur das Haus. Sie steuern die Anzeige - die Buchung selbst
      // laeuft ueber die verlinkte Reservierungsseite.
      // Anfragen aus Locations und Agentur: oeffentlich, mit Fangfeld und
      // Stundendeckel. Lesen und abhaken nur mit Hausschluessel.
      if (url.pathname === '/api/anfrage' && request.method === 'POST') {
        const roh = await request.json().catch(() => ({}));
        const ergebnis = await haus.anfrageAnnehmen(roh);
        return json(ergebnis, ergebnis.ok ? 200 : 400, kopf);
      }
      if (url.pathname === '/api/anfrage/aktion' && request.method === 'POST') {
        if (!darf()) return json({ ok: false, grund: 'token' }, 401, kopf);
        const ergebnis = await haus.anfrageAktion(await request.json().catch(() => ({})));
        return json(ergebnis, ergebnis.ok ? 200 : 400, kopf);
      }
      // Der Hinweis auf der Startseite ("Am 24.12. geschlossen"): lesen darf
      // jeder, setzen nur das Haus.
      if (url.pathname === '/api/hinweis' && request.method === 'GET') {
        return json(await haus.hinweis(), 200, kopf);
      }
      if (url.pathname === '/api/hinweis' && request.method === 'POST') {
        if (!darf()) return json({ ok: false, grund: 'token' }, 401, kopf);
        const ergebnis = await haus.setzeHinweis(await request.json().catch(() => ({})));
        return json(ergebnis, ergebnis.ok ? 200 : 400, kopf);
      }
      if (url.pathname === '/api/oeffnung' && request.method === 'GET') {
        return json(await haus.oeffnung(), 200, kopf);
      }
      if (url.pathname === '/api/oeffnung' && request.method === 'POST') {
        if (!darf()) return json({ ok: false, grund: 'token' }, 401, kopf);
        const body = await request.json().catch(() => ({}));
        const ergebnis = await haus.setzeOeffnung(body?.von, body?.bis);
        return json(ergebnis, ergebnis.ok ? 200 : 400, kopf);
      }

      // Eigene Termine: lesen darf jeder (sie stehen ohnehin auf der
      // Gaesteseite), schreiben nur das Haus.
      if (url.pathname === '/api/events' && request.method === 'GET') {
        return json(await haus.eigeneEvents(), 200, kopf);
      }
      // Die Abende beider Haeuser, gelesen beim Ticketdienst - oeffentlich
      // wie die eigenen Termine.
      if (url.pathname === '/api/termine' && request.method === 'GET') {
        return json(await haus.termine(), 200, kopf);
      }
      if (url.pathname === '/api/events' && request.method === 'POST') {
        if (!darf()) return json({ ok: false, grund: 'token' }, 401, kopf);
        const body = await request.json().catch(() => ({}));
        return json(await haus.eigenesEventAnlegen(body), 200, kopf);
      }
      if (url.pathname === '/api/events/entfernen' && request.method === 'POST') {
        if (!darf()) return json({ ok: false, grund: 'token' }, 401, kopf);
        const body = await request.json().catch(() => ({}));
        return json(await haus.eigenesEventEntfernen(body?.id), 200, kopf);
      }

      // Der oeffentliche Teil des VAPID-Schluessels. Er gehoert in jede Seite,
      // die sich anmelden will - er ist der Absenderausweis, kein Geheimnis.
      if (url.pathname === '/api/push/schluessel' && request.method === 'GET') {
        return json({
          ok: true,
          schluessel: env.VAPID_OEFFENTLICH || '',
          moeglich: Boolean(env.VAPID_OEFFENTLICH && env.VAPID_PRIVAT)
        }, 200, kopf);
      }
      // An- und Abmelden. Kein Hausschluessel: der Bestellschluessel des Gastes
      // ist der Ausweis, genau wie bei seiner Statusabfrage. Er kann damit
      // ausschliesslich sein eigenes Geraet eintragen.
      if (url.pathname === '/api/push/anmelden' && request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const token = String(body?.t || '');
        if (token.length < 8) return json({ ok: false, grund: 'unbekannt' }, 404, kopf);
        return json(await haus.pushAnmelden(token, body?.anmeldung), 200, kopf);
      }
      if (url.pathname === '/api/push/abmelden' && request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const token = String(body?.t || '');
        if (token.length < 8) return json({ ok: false, grund: 'unbekannt' }, 404, kopf);
        return json(await haus.pushAbmelden(token), 200, kopf);
      }

      // Push fuers Haus: nur mit Hausschluessel. GET sagt, wie viele Geraete
      // klingeln und was zuletzt gemeldet wurde - das liest auch der Service
      // Worker, wenn es klopft. POST meldet ein Geraet an, DELETE ab.
      if (url.pathname === '/api/push/haus') {
        if (!darf()) return json({ ok: false, grund: 'token' }, 401, kopf);
        if (request.method === 'GET') return json(await haus.pushHausStand(), 200, kopf);
        const body = await request.json().catch(() => ({}));
        if (request.method === 'POST') return json(await haus.pushHausAnmelden(body), 200, kopf);
        if (request.method === 'DELETE') return json(await haus.pushHausAbmelden(body), 200, kopf);
      }

      // Oeffentlich mit Schluessel: der Stand der eigenen Bestellung. Kein
      // Token des Hauses - der Schluessel der Bestellung ist der Ausweis, und
      // er gibt nur ueber diese eine Bestellung Auskunft.
      if (url.pathname === '/api/takeaway/status' && request.method === 'GET') {
        const token = String(url.searchParams.get('t') || '');
        if (token.length < 8) return json({ ok: false, grund: 'unbekannt' }, 404, kopf);
        const stand = await haus.takeawayStatus(token);
        return json(stand, stand.ok ? 200 : 404, kopf);
      }

      // Intern: SMS an- oder abschalten. Sie kostet Geld, also gehoert der
      // Schalter dem Wirt und keiner Konfigurationsdatei.
      // Mail-Pruefung fuers Haus: was sagt Brevo zu den Mails an eine Adresse
      // (zugestellt, abgewiesen, Spam) und sind die Absender bestaetigt? Nur
      // mit Hausschluessel; der Brevo-Schluessel bleibt im Dienst.
      // Die Absenderdomain bei Brevo: welche Eintraege im DNS stehen muessen,
      // damit Mails des Hauses ueberall ankommen - und ob sie schon stehen.
      //
      // Warum ueber den Dienst und nicht von Hand in der Brevo-Oberflaeche:
      // die Werte sind kontoeigen (DKIM-Schluessel, Pruefcode) und muessen
      // Zeichen fuer Zeichen ins DNS. Abgetippt geht dabei etwas schief;
      // hier kommen sie so heraus, wie sie hineingehoeren.
      //
      // GET liest, POST legt eine Domain an (Brevo gibt dann dieselben
      // Eintraege zurueck). Beides nur mit Hausschluessel.
      // Seit 15.11.2026: nur mit dem echten Hausschluessel (auch wenn OFFEN
      // gilt) und ueber den Schluessel, mit dem gerade verschickt wird - nach
      // dem Umstellen der des Hauses. Der Aufruf bei Brevo passiert im Dienst
      // (mailBrevo); der Schluessel verlaesst ihn nie.
      if (url.pathname === '/api/mail/domain' && (request.method === 'GET' || request.method === 'POST')) {
        if (!echterSchluessel()) return json({ ok: false, grund: 'token' }, 401, kopf);
        if (request.method === 'POST') {
          const body = await request.json().catch(() => ({}));
          const name = String(body?.domain || '').trim().toLowerCase();
          if (!/^[a-z0-9.-]{4,120}\.[a-z]{2,}$/.test(name)) return json({ ok: false, grund: 'domain' }, 200, kopf);
          const angelegt = await haus.mailBrevo('/senders/domains', { methode: 'POST', koerper: { name } });
          if (!angelegt.ok) return json({ ok: false, grund: angelegt.grund }, 200, kopf);
          return json({ ok: angelegt.status < 300, status: angelegt.status, antwort: angelegt.daten }, 200, kopf);
        }
        const liste = await haus.mailBrevo('/senders/domains');
        if (!liste.ok) return json({ ok: false, grund: liste.grund }, 200, kopf);
        return json({
          ok: liste.status < 300,
          status: liste.status,
          quelle: liste.quelle,
          absenderEingetragen: liste.absender,
          domains: liste.daten?.domains || liste.daten || null
        }, 200, kopf);
      }

      // Den Mailversand selbst umstellen (15.11.2026, mailversand.mjs). Alles
      // nur mit dem echten Hausschluessel - auch dann, wenn die Wirt-Ansicht
      // zu Testzwecken offen steht (OFFEN). Der Schluessel des Hauses kommt in
      // keiner Antwort wieder heraus.
      if (url.pathname === '/api/mail/versand' && request.method === 'GET') {
        if (!echterSchluessel()) return json({ ok: false, grund: 'token' }, 401, kopf);
        return json(await haus.mailversandStand(), 200, kopf);
      }
      if (url.pathname.startsWith('/api/mail/versand/') && request.method === 'POST') {
        if (!echterSchluessel()) return json({ ok: false, grund: 'token' }, 401, kopf);
        const schritt = url.pathname.slice('/api/mail/versand/'.length);
        const body = await request.json().catch(() => ({}));
        if (schritt === 'pruefen') return json(await haus.mailversandPruefen({ schluessel: body?.schluessel, an: body?.an }), 200, kopf);
        if (schritt === 'umstellen') return json(await haus.mailversandUmstellen({ id: String(body?.id || '') }), 200, kopf);
        if (schritt === 'nachsehen') return json(await haus.mailversandNachsehen(), 200, kopf);
        if (schritt === 'entfernen') return json(await haus.postausgangEntfernen(body?.id), 200, kopf);
        if (schritt === 'abbrechen') return json(await haus.mailversandAbbrechen(), 200, kopf);
        if (schritt === 'zurueck') return json(await haus.mailversandZurueck(), 200, kopf);
        return json({ ok: false, grund: 'unbekannt' }, 404, kopf);
      }

      if (url.pathname === '/api/mail/pruefung' && request.method === 'GET') {
        if (!echterSchluessel()) return json({ ok: false, grund: 'token' }, 401, kopf);
        const email = String(url.searchParams.get('email') || '').trim().toLowerCase().slice(0, 120);
        const [ereignisse, absender] = await Promise.all([
          email ? haus.mailBrevo(`/smtp/statistics/events?email=${encodeURIComponent(email)}&limit=30&sort=desc`) : Promise.resolve(null),
          haus.mailBrevo('/senders')
        ]);
        if (!absender.ok) return json({ ok: false, grund: absender.grund }, 200, kopf);
        return json({
          ok: true,
          quelle: absender.quelle,
          absenderEingetragen: absender.absender,
          absender: (absender.daten?.senders || []).map(s => ({ email: s.email, aktiv: s.active === true })),
          ereignisse: (ereignisse?.daten?.events || []).map(e => ({
            wann: e.date, was: e.event, betreff: String(e.subject || '').slice(0, 80), von: e.from, grund: String(e.reason || '').slice(0, 160)
          })),
          brevoStatus: { ereignisse: ereignisse?.status ?? null, absender: absender.status }
        }, 200, kopf);
      }

      if (url.pathname === '/api/sms' && request.method === 'POST') {
        if (!darf()) return json({ ok: false }, 401, kopf);
        const body = await request.json().catch(() => ({}));
        return json(await haus.setzeSms(body?.an === true), 200, kopf);
      }

      // Intern: der Kuechenzettel. Wie viel wird heute ungefaehr gebraucht.
      if (url.pathname === '/api/kuechenzettel' && request.method === 'GET') {
        if (!darf()) return json({ ok: false }, 401, kopf);
        const datum = url.searchParams.get('datum') || jetztImHaus().datum;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(datum)) return json({ ok: false, grund: 'datum' }, 400, kopf);
        return json(await haus.kuechenzettel(datum), 200, kopf);
      }

      // Oeffentlich: das eigene Gastprofil widerrufen.
      //
      // Ohne diesen Weg waere die Einwilligung wertlos - ein Widerruf muss so
      // einfach sein wie die Zustimmung (Art. 7 Abs. 3 DSGVO). Kein Token,
      // und deshalb auch keine Auskunft: die Antwort ist immer dieselbe und
      // traegt nie den Inhalt eines Profils (siehe gastAuskunft).
      if (url.pathname === '/api/gast' && request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const geprueft = pruefeKontakt(body?.kontakt);
        if (!geprueft.ok) return json({ ok: false, grund: geprueft.grund }, 400, kopf);
        return json(await haus.gastAuskunft(geprueft.kontakt, body?.widerruf || null), 200, kopf);
      }

      // Oeffentlich: die Ampel - wie voll ist der Mittag heute. Nur Zahlen
      // und eine Stufe; sie steht sichtbar auf der Gaesteseite.
      if (url.pathname === '/api/ampel' && request.method === 'GET') {
        const hausUhr = jetztImHaus();
        const datum = url.searchParams.get('datum') || hausUhr.datum;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(datum)) return json({ ok: false, grund: 'datum' }, 400, kopf);
        // Am Wochenende gibt es keinen Mittag - dann gibt es auch keine Ampel.
        const wochentag = new Date(`${datum}T12:00:00Z`).getUTCDay();
        if (wochentag === 0 || wochentag === 6) return json({ ok: true, automatik: true, stufe: null }, 200, kopf);
        // Fuer heute zaehlen nur die Zeiten, die noch vor uns liegen; ein
        // vergangener Tag ist vorbei, ein kuenftiger noch ganz offen.
        const jetzt = datum === hausUhr.datum ? hausUhr.zeit : (datum < hausUhr.datum ? '23:59' : null);
        return json(await haus.ampel(datum, jetzt), 200, kopf);
      }

      // Oeffentlich: was ist wann noch frei. Enthaelt keine Namen - diese
      // Antwort geht an die Gaesteseite.
      if (url.pathname === '/api/frei' && request.method === 'GET') {
        const datum = url.searchParams.get('datum') || heute;
        const personen = Math.max(1, Math.min(24, Number(url.searchParams.get('personen')) || 2));
        const geprueft = pruefeAnfrage({ name: 'xx', date: datum, time: '12:00', guests: personen }, { heute });
        if (!geprueft.ok) return json({ ok: false, grund: geprueft.grund }, 400, kopf);
        // Brueckenbetrieb: ist das Altsystem konfiguriert, zaehlen dessen
        // Tage und Zeiten - die Oberflaeche merkt keinen Unterschied.
        if (env.ALT_RESERVIERUNG) {
          try { return json(await holeAltFrei(env, datum), 200, kopf); }
          catch (fehler) { return json({ ok: false, grund: 'altsystem', detail: String(fehler.message || fehler) }, 502, kopf); }
        }
        return json(await haus.frei(datum, personen, heute, jetztImHaus().zeit), 200, kopf);
      }

      // Hier fragt die Oberflaeche, ob sie ueberhaupt nach einem Schluessel
      // fragen muss - und ob sie den Hinweis auf den offenen Betrieb zeigt.
      if (url.pathname === '/api/gesundheit') {
        return json({ ok: true, dienst: 'wirtschaft-dornbirn', offen }, 200, kopf);
      }

      return json({ ok: false, grund: 'unbekannt' }, 404, kopf);
    } catch (fehler) {
      // Nie die interne Meldung nach aussen geben.
      console.error('Fehler', fehler?.stack || fehler);
      return json({ ok: false, grund: 'fehler' }, 500, kopf);
    }
  }
};
