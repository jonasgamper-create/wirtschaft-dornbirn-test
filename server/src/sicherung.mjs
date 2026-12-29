// Sicherung: der ganze Bestand des Dienstes als eine Datei - und zurueck.
//
// Wozu: Bis 30.09.2026 gab es keinen Weg, die Daten des Dienstes
// herauszuholen. Sie liegen in einem Durable Object, und ein Durable Object
// laesst sich nicht zwischen Cloudflare-Konten verschieben. Fuer die Uebergabe
// an den Kunden (eigenes Konto) braucht es deshalb Export und Import - und
// dieselbe Datei ist danach das Backup, das bisher fehlte.
//
// Was drin ist: alle neun Tabellen mit Bestand, Zeile fuer Zeile, so wie sie
// liegen. Die JSON-Spalten (daten, wert) bleiben Text - nichts wird gedeutet
// oder bereinigt, damit der Import exakt das zurueckschreibt, was der Export
// gelesen hat. Die PDF-Teile der Mittagskarte (BLOB) gehen als Base64.
//
// Was NICHT drin ist: die Geheimnisse (HAUS_TOKEN, BREVO_KEY, VAPID_PRIVAT)
// und die Tabelle `geheimnisse`. Die gehoeren nie in eine Datei, die
// herumgereicht wird; der neue Betreuer erzeugt eigene.
//
// Version 2 (22.12.2026): `terminstopp` und `gastprofile` sind dazugekommen.
// Beide Tabellen gab es schon, als die Sicherung entstand - sie fehlten in
// der Datei. Bei einem Umzug in ein anderes Konto waeren damit die
// Widersprueche gegen Terminhinweise verloren gegangen (wer "keine Hinweise
// mehr" gesagt hat, haette wieder welche bekommen) und die Gastprofile, denen
// Gaeste ausdruecklich zugestimmt haben. Gefunden in der Generalprobe.
// Dateien der Version 1 lassen sich weiter einspielen: sie ersetzen sechs der
// sieben Tabellen, die sie tragen, ergaenzen die Sperrliste (wiederherstellen)
// und ruehren die beiden neuen nicht an.
//
// Seit 22.12.2026 traegt jede Datei eine Pruefsumme (pruefsummeVon). Der
// Dienst spielt nur ein, was noch so ist, wie er es geliefert hat; eine Datei
// ohne Pruefsumme - jede aeltere - nur auf ausdruecklichen Wunsch.

export const SICHERUNG_VERSION = 2;

/** Die Tabellen in der Reihenfolge, in der sie gesichert werden. */
export const TABELLEN = {
  reservierungen: ['id', 'tag', 'daten'],
  einstellungen: ['schluessel', 'wert'],
  newsletter: ['email', 'token', 'daten'],
  takeaway: ['id', 'tag', 'daten'],
  zahlen: ['tag', 'art', 'name', 'menge'],
  sperrliste: ['fingerabdruck', 'seit'],
  mittagskarte: ['nr', 'teil'],
  terminstopp: ['fingerabdruck', 'seit'],
  gastprofile: ['schluessel', 'daten']
};

/** Was eine Datei der Version 1 noch nicht kannte. */
const ERST_SEIT_VERSION_2 = ['terminstopp', 'gastprofile'];

/**
 * Einstellungen, die der Dienst als Liste liest - und solche, die er als
 * Objekt liest. Er schreibt sie selbst nie anders; steht in einer Datei
 * trotzdem etwas anderes (ein Objekt statt der Warteliste, ein leerer Wert
 * statt der Abende), scheitert jeder Ablauf, der sie liest. Welche das sind,
 * steht im Dienst an den Vorgaben (`#lies('name', [])`, `#lies('name', {...})`;
 * dazu die zwei Stundenfenster der Mailpruefung) - check-generalprobe.mjs
 * vergleicht beide Listen damit, damit hier keine neue Einstellung fehlt.
 */
export const EINSTELLUNG_LISTEN = [
  'anfragen', 'blocked', 'eigeneKennungen', 'entfernteKennungen', 'eventWarteliste', 'geschlosseneTage', 'mailversandFenster',
  'mailversandVersuche', 'pushHaus', 'reservierungVoll', 'takeawayKarte', 'warteliste', 'wirtEvents', 'zeitSperren'
];
export const EINSTELLUNG_OBJEKTE = ['anfrageFenster', 'fenster', 'postFenster', 'quellSeiten', 'taFenster', 'taNummern', 'termine'];

/** Was doppelt dasteht: als Spalte und noch einmal im Inhalt (widerspruchIn). */
const DOPPELT_GEFUEHRT = {
  reservierungen: { id: 'id', tag: 'date' },
  newsletter: { email: 'email', token: 'token' },
  takeaway: { id: 'id', tag: 'date' }
};

/**
 * Welche Tabellen traegt eine Datei dieser Version? Unbekannte Version: null.
 * Diese eine Stelle entscheidet, was beim Einspielen ersetzt wird.
 */
export function tabellenFuer(version) {
  if (version === SICHERUNG_VERSION) return TABELLEN;
  if (version === 1) {
    return Object.fromEntries(Object.entries(TABELLEN).filter(([name]) => !ERST_SEIT_VERSION_2.includes(name)));
  }
  return null;
}

/** Bytes -> Base64 (ohne Node-Buffer, laeuft im Worker wie im Test). */
export function alsBase64(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let text = '';
  for (let i = 0; i < u8.length; i += 0x8000) {
    text += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  }
  return btoa(text);
}

export function ausBase64(text) {
  const bin = atob(String(text || ''));
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) u8[i] = bin.charCodeAt(i);
  return u8;
}

/**
 * Laesst sich der Text als JSON lesen - und ist er, wo der Dienst ein Objekt
 * erwartet, auch eines? `null`, eine Zahl oder eine Liste sind gueltiges JSON,
 * aber keine Reservierung.
 */
const istObjekt = wert => wert !== null && typeof wert === 'object' && !Array.isArray(wert);

function istJson(text, alsObjekt) {
  try {
    const wert = JSON.parse(text);
    return !alsObjekt || istObjekt(wert);
  } catch { return false; }
}

/**
 * Eine Sicherung pruefen, bevor sie eingespielt wird.
 *
 * Streng: jede Tabelle ihrer Version muss da sein (auch leer), jede Zeile
 * muss genau die Spalten tragen, Text muss Text sein und Zahlen Zahlen. Eine
 * Datei, die halb passt, wird ganz abgelehnt - lieber "unbrauchbar" als ein
 * Bestand, in dem die Haelfte fehlt.
 *
 * Seit 22.12.2026 gehoert dazu, dass die JSON-Spalten lesbar sind. Der Dienst
 * liest `daten` ohne Fangnetz (JSON.parse): eine einzige kaputte Zeile - eine
 * von Hand bearbeitete Datei genuegt - haette nach dem Einspielen jeden Aufruf
 * gesprengt, der die Tabelle liest. Und das Einspielen war zu dem Zeitpunkt
 * schon festgeschrieben, der alte Bestand also weg (Gegenpruefung).
 *
 * Und dass eine Einstellung, die der Dienst als Liste oder als Objekt liest,
 * auch eine ist (zweite Runde der Gegenpruefung). Was darueber hinausgeht -
 * ob der Dienst mit dem Inhalt arbeiten kann -, prueft er beim Einspielen
 * selbst, indem er den neuen Bestand probeliest (wiederherstellen).
 */
export function pruefeSicherung(roh) {
  if (!roh || typeof roh !== 'object') return { ok: false, grund: 'kein_objekt' };
  const erwartet = tabellenFuer(roh.version);
  if (!erwartet) return { ok: false, grund: 'version' };
  const tabellen = roh.tabellen;
  if (!tabellen || typeof tabellen !== 'object') return { ok: false, grund: 'tabellen' };

  const zaehler = {};
  for (const [name, spalten] of Object.entries(erwartet)) {
    const zeilen = tabellen[name];
    if (!Array.isArray(zeilen)) return { ok: false, grund: `tabelle_${name}` };
    for (const [n, zeile] of zeilen.entries()) {
      if (!zeile || typeof zeile !== 'object') return { ok: false, grund: `${name}_${n}` };
      for (const spalte of spalten) {
        const wert = zeile[spalte];
        const zahl = (name === 'zahlen' && spalte === 'menge') || (name === 'mittagskarte' && spalte === 'nr');
        if (zahl ? !Number.isInteger(wert) : typeof wert !== 'string') {
          return { ok: false, grund: `${name}_${n}_${spalte}` };
        }
        // `daten` ist immer ein Objekt, `wert` (Einstellungen) irgendein JSON.
        if ((spalte === 'daten' || spalte === 'wert') && !istJson(wert, spalte === 'daten')) {
          return { ok: false, grund: `${name}_${n}_${spalte}_json` };
        }
      }
      if (name === 'einstellungen') {
        const wert = JSON.parse(zeile.wert);
        if (EINSTELLUNG_LISTEN.includes(zeile.schluessel) && !Array.isArray(wert)) {
          return { ok: false, grund: `${name}_${n}_wert_liste` };
        }
        if (EINSTELLUNG_OBJEKTE.includes(zeile.schluessel) && !istObjekt(wert)) {
          return { ok: false, grund: `${name}_${n}_wert_objekt` };
        }
      }
    }
    zaehler[name] = zeilen.length;
  }
  return { ok: true, zaehler };
}

/**
 * Sagt eine Zeile zweimal Verschiedenes? Kennung und Tag (bei der Anmeldung
 * Adresse und Schluessel) stehen als Spalte da und noch einmal im Inhalt. Der
 * Dienst schreibt beides aus demselben Eintrag und liest die Spalte. Gehen sie
 * in einer Datei auseinander, hat jemand nur eine der beiden Stellen geaendert -
 * und bekaeme stillschweigend nicht das, was er wollte (vierte Gegenpruefung,
 * 22.12.2026).
 *
 * Abgelehnt wird deswegen nur eine Datei, fuer die keine Pruefsumme buergt.
 * Stimmt die Summe, kommt die Datei so aus dem Dienst, und das Einspielen
 * stellt genau seinen Stand wieder her - auch einen mit einer solchen Zeile.
 * Eine echte Sicherung daran scheitern zu lassen, waere der groessere Schaden:
 * eine einzige Anmeldung mit einem halben Zeichen in der Adresse haette
 * genuegt, und keine Sicherung waere mehr einspielbar gewesen (Gegenprobe zum
 * eigenen Entwurf). Schaden richtet so eine Zeile dort nicht an: gelesen wird
 * ueberall die Spalte. Auf dem Testdienst nennt sie die Generalprobe.
 *
 * Verglichen wird, was die Datenbank aus dem Inhalt macht: Text. Ein halbes
 * Zeichen zaehlt nicht mit - in der Spalte steht dafuer ein Ersatzzeichen oder
 * mehrere, je nach Datenbank. Und aus der Zahl 4711 wird in einer Textspalte
 * "4711.0". Aeltere Staende nahmen beides noch an, eine Zahl als Kennung und ein
 * zerschnittenes Emoji in der Adresse, und ihre Sicherungen sollen im Notfall
 * einspielbar bleiben (fuenfte Gegenpruefung, 23.12.2026).
 *
 * Fuer eine Datei, die pruefeSicherung() bestanden hat. Liefert den Grund der
 * ersten Zeile, an der es nicht stimmt, sonst ''.
 */
const wieGespeichert = wert => (['string', 'number'].includes(typeof wert)
  ? String(wert).replace(/[\p{Surrogate}\uFFFD]/gu, '').replace(/^(-?\d+)\.0$/, '$1') : null);
export function widerspruchIn(roh) {
  for (const [name, paare] of Object.entries(DOPPELT_GEFUEHRT)) {
    for (const [n, zeile] of roh.tabellen[name].entries()) {
      const inhalt = JSON.parse(zeile.daten);
      for (const [spalte, feld] of Object.entries(paare)) {
        if (wieGespeichert(inhalt[feld]) !== wieGespeichert(zeile[spalte])) return `${name}_${n}_${spalte}_widerspruch`;
      }
    }
  }
  return '';
}

/**
 * Die Pruefsumme einer Sicherung: SHA-256 ueber die Version und jede Zeile
 * jeder Tabelle, Spalte fuer Spalte in fester Reihenfolge. Sie haengt nicht
 * daran, wie die Datei geschrieben ist (Einrueckung, Reihenfolge der
 * Schluessel), nur daran, was drinsteht.
 *
 * Wozu: pruefeSicherung() sieht die Form, das Probelesen beim Einspielen
 * sieht, ob der Dienst seinen Stand bauen kann. Jeden denkbaren Inhalt sieht
 * beides nicht - drei Runden Gegenpruefung fanden jedes Mal eine tiefere
 * Stelle, an der eine von Hand veraenderte Datei durchkam. Ein Regelwerk fuer
 * jeden Inhalt waere ein zweiter Dienst neben dem Dienst, und es wuerde nie
 * fertig. Was der Dienst selbst geliefert hat, kann er dagegen lesen. Die
 * Pruefsumme sagt, ob die Datei noch die ist, die er geliefert hat: ein
 * Editor, der Umlaute anders speichert, eine Aenderung von Hand, eine Zeile
 * zu wenig fallen auf, bevor etwas ersetzt wird.
 *
 * Ein Schutz gegen Absicht ist sie nicht (wer die Datei aendern will, kann
 * die Summe neu berechnen) - den braucht es hier nicht: einspielen darf nur,
 * wer den Hausschluessel hat.
 *
 * Gedacht fuer eine Datei, die pruefeSicherung() schon bestanden hat. Fehlt
 * einer Datei eine Tabelle, eine Zeile oder die Version, gibt es keine Summe
 * (null).
 */
export async function pruefsummeVon(roh) {
  let inhalt;
  try {
    inhalt = [roh.version, Object.entries(tabellenFuer(roh.version)).map(([name, spalten]) => [
      name, roh.tabellen[name].map(zeile => spalten.map(spalte => zeile[spalte]))
    ])];
  } catch { return null; }
  const summe = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(inhalt)));
  return [...new Uint8Array(summe)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

/** Eine Zeile aus der Datenbank in die Form der Sicherung bringen. */
export function zeileNachAussen(name, row) {
  if (name === 'mittagskarte') return { nr: row.nr, teil: alsBase64(row.teil) };
  const zeile = {};
  for (const spalte of TABELLEN[name]) zeile[spalte] = row[spalte];
  return zeile;
}

/** Und zurueck: die Werte in der Reihenfolge der Spalten, fuer INSERT. */
export function zeileNachInnen(name, zeile) {
  if (name === 'mittagskarte') return [zeile.nr, ausBase64(zeile.teil)];
  return TABELLEN[name].map(spalte => zeile[spalte]);
}

/** Der Rahmen einer leeren Sicherung - fuer Tests und als Vorlage. */
export function leereSicherung(erstellt = new Date().toISOString()) {
  const tabellen = {};
  for (const name of Object.keys(TABELLEN)) tabellen[name] = [];
  return { version: SICHERUNG_VERSION, erstellt, tabellen };
}
