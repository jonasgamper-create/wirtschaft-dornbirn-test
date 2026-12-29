// Die Eintragsliste der Domain (28.12.2026): lesen, wie sie bei Hetzner unter
// „Edit zone file“ steht, und so schreiben, dass Cloudflare sie einlesen kann.
// Zwei Befehle brauchen das: zone:datei macht die Datei, check:zone vergleicht
// danach beide Seiten. Geprueft in check-zonentext.mjs.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const fuehreAus = promisify(execFile);

export const DOMAIN = 'wirtschaft-dornbirn.at';
export const ALTER_SERVER = '78.47.8.180';
export const ALTER_DNS = process.env.ALTER_DNS || 'hydrogen.ns.hetzner.com';

// Was nachweislich in der Liste steht, von aussen gelesen am 28.12.2026.
// default2203._domainkey ist die Unterschrift der Postfaecher bei Hetzner. Sie
// stand bis dahin in keiner Unterlage, und der Suchlauf von Cloudflare kennt
// solche Namen nicht: Fehlt sie nach dem Umzug, gelten die Mails, die das Haus
// selbst schreibt, als nicht unterschrieben und landen eher im Spam.
export const BEKANNT = ['@ A', 'www A', 'mail A', '@ MX', '@ TXT', '_dmarc TXT',
  'brevo1._domainkey CNAME', 'brevo2._domainkey CNAME', 'default2203._domainkey TXT'];
// Was auf dem alten Server bleibt und heute nur ueber den Platzhalter laeuft.
// www.gutscheine und die anderen mit www davor gibt es danach nicht mehr: Dort
// kommt schon heute nur eine Zertifikatswarnung (gemessen am 29.12.2026).
export const BLEIBT_DORT = ['gutscheine', 'lieferservice', 'tischreservierung'];

const ARTEN = /^(A|AAAA|CAA|CNAME|DS|HTTPS|MX|NS|PTR|SOA|SRV|SSHFP|SVCB|TLSA|TXT)$/;
// An welcher Stelle hinter der Art ein Servername steht.
const NAME_AN = { CNAME: 0, NS: 0, PTR: 0, MX: 1, SRV: 3 };
// So viele Werte gehoeren zu einer Art. Sind es mehr, sind zwei Zeilen ineinandergelaufen.
const ANZAHL = { A: 1, AAAA: 1, CNAME: 1, NS: 1, PTR: 1, MX: 2, SRV: 4, CAA: 3 };

// Manche Programme schreiben in Texten „\;“ statt „;“. Es bedeutet dasselbe. „\\“ ist ein echter Backslash und bleibt.
const ohneStrich = text => text.replace(/\\(.)/g, (paar, zeichen) => (/[\d"\\]/.test(zeichen) ? paar : zeichen));

/** Zerlegt den Text in { name, art, wert[] }. Was nicht zu verstehen ist, steht in `unklar`. */
export function leseZonentext(text) {
  const eintraege = [];
  const unklar = [];
  let ursprung = DOMAIN;
  let letzter = '';
  let offen = null;
  const ganz = name => (name === '@' ? ursprung : name.endsWith('.') ? name.slice(0, -1) : `${name}.${ursprung}`).toLowerCase();
  // Aus einer Mail oder einem Chat kopiert, werden aus geraden Anfuehrungszeichen gern krumme.
  const zeilen = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/[\u201C\u201D\u201E\u201F]/g, '"').replace(/[\u00A0\uFEFF]/g, ' ').split('\n');
  for (const [i, zeile] of zeilen.entries()) {
    const worte = (zeile.match(/"(?:[^"\\]|\\.)*"|"|;.*|[()]|(?:\\.|[^\s";()])+/g) || []).filter(w => !w.startsWith(';'));
    if (!worte.length) continue;
    if (!offen) offen = { nr: i + 1, zeile: zeile.trim(), eingerueckt: /^\s/.test(zeile), worte: [], tiefe: 0 };
    for (const wort of worte) {
      if (wort === '(') offen.tiefe += 1;
      else if (wort === ')') offen.tiefe -= 1;
      else offen.worte.push(wort);
    }
    if (offen.tiefe > 0) continue;
    const { nr, zeile: anfang, eingerueckt, worte: alle } = offen;
    offen = null;
    if (/^\$ORIGIN$/i.test(alle[0]) && alle[1]) { ursprung = ganz(alle[1]); continue; }
    if (/^\$TTL$/i.test(alle[0])) continue;
    if (!eingerueckt) letzter = ganz(alle.shift());
    while (alle.length > 1 && /^((\d+[smhdw]?)+|IN)$/i.test(alle[0])) alle.shift();
    const art = (alle.shift() || '').toUpperCase();
    const name = letzter === DOMAIN ? '@' : letzter.endsWith(`.${DOMAIN}`) ? letzter.slice(0, -DOMAIN.length - 1) : '';
    // Ein Name „in“ heisst: davor stand etwas, das beim Kopieren verschwunden ist, etwa der Stern.
    const nameGut = /^(@|[a-z0-9_*.-]+)$/.test(name) && name !== 'in';
    const inZitat = alle.filter(w => w.startsWith('"')).length;
    const zahlGut = art === 'TXT' ? [0, alle.length].includes(inZitat) : !(art in ANZAHL) || alle.length === ANZAHL[art];
    if (!ARTEN.test(art) || !nameGut || !zahlGut || !alle.length || alle.includes('"')) { unklar.push({ nr, zeile: anfang }); continue; }
    if (art in NAME_AN) alle[NAME_AN[art]] = ganz(alle[NAME_AN[art]]);
    eintraege.push({ name, art, wert: art === 'TXT' ? alle.map(w => ohneStrich(w.startsWith('"') ? w : `"${w}"`)) : alle });
  }
  if (offen) unklar.push({ nr: offen.nr, zeile: offen.zeile });
  return { eintraege, unklar };
}

/**
 * Die Datei fuer Cloudflare und was daran anders ist als bei Hetzner.
 *
 * - Jeder Name ist ausgeschrieben und endet mit einem Punkt: So steht es in der
 *   Anleitung von Cloudflare, Kurzformen haengen sonst die Domain doppelt an.
 * - cf-proxied:false ist die graue Wolke. Beim Einlesen ist sonst die orange
 *   voreingestellt, und durch die kommt keine Post.
 * - 300 Sekunden Merkdauer: Jede Korrektur und der Rueckweg gelten nach fuenf Minuten.
 */
export function fuerCloudflare(eintraege) {
  const zeilen = [];
  const hinweise = [];
  const auf = name => eintraege.filter(e => e.name === name && ['A', 'AAAA'].includes(e.art)).map(e => e.wert[0]);
  const schreibe = (name, art, wert) => {
    const worte = wert.map((w, i) => (NAME_AN[art] === i ? `${w}.` : w)).join(' ');
    const wolke = ['A', 'AAAA', 'CNAME'].includes(art) ? ' ; cf_tags=cf-proxied:false' : '';
    zeilen.push(`${name === '@' ? '' : `${name}.`}${DOMAIN}. 300 IN ${art} ${worte}${wolke}`);
  };
  for (const { name, art, wert } of eintraege) {
    if (art === 'SOA' || (art === 'NS' && name === '@')) continue;
    if (art === 'CNAME' && [DOMAIN, `www.${DOMAIN}`].includes(wert[0])) {
      schreibe(name, 'A', [ALTER_SERVER]);
      hinweise.push(`${name} folgte der Hauptadresse und zeigt jetzt selbst auf ${ALTER_SERVER}. Sonst zöge es am Umzugstag mit um.`);
      continue;
    }
    // Ein Ziel in der eigenen Domain, das es dort nicht gibt: beim Eintragen wurde der Punkt am Ende vergessen.
    if (art === 'NS' && wert[0].endsWith(`.${DOMAIN}`) && !auf(wert[0].slice(0, -DOMAIN.length - 1)).length) {
      hinweise.push(`${name} ist weggelassen: Der Eintrag verweist auf Nameserver, die es nicht gibt. Er wirkt schon heute nicht.`);
      continue;
    }
    if (art === 'AAAA' && ['@', 'www'].includes(name)) hinweise.push(`Achtung: ${name} hat auch eine IPv6-Adresse (AAAA). Am Umzugstag muss sie mit weg, sonst sieht ein Teil der Gäste weiter die alte Seite.`);
    if (['MX', 'SRV'].includes(art) && [DOMAIN, `www.${DOMAIN}`].includes(wert[NAME_AN[art]])) hinweise.push(`Achtung: ${name} (${art}) zeigt auf die Hauptadresse und zieht am Umzugstag mit um. Als Ziel mail.${DOMAIN} eintragen.`);
    if (art === 'CAA') hinweise.push(`Achtung: ${name} hat einen CAA-Eintrag. Er legt fest, wer Zertifikate ausstellen darf, und kann das von Cloudflare verhindern.`);
    schreibe(name, art, wert);
  }
  // Eigene Eintraege, damit sie nicht mehr am Platzhalter haengen. „neu“ ist fuer die Uebung vor dem Umzug.
  for (const name of [...BLEIBT_DORT, 'neu']) {
    if (eintraege.some(e => e.name === name)) continue;
    schreibe(name, 'A', [ALTER_SERVER]);
    hinweise.push(`${name} ist dazugekommen und zeigt auf ${ALTER_SERVER}.`);
  }
  return { zeilen, hinweise: [...new Set(hinweise)] };
}

/** Fragt einen Nameserver direkt. „host:port“ geht auch, fuer Proben am eigenen Rechner. Ohne Server fragt es den, den der Rechner sonst nimmt. */
export async function frage(server, name, art) {
  const [host, port = '53'] = server.split(':');
  const voll = name === '@' ? DOMAIN : `${name}.${DOMAIN}`;
  const { stdout } = await fuehreAus('dig', ['+noall', '+answer', '+comments', '+time=5', '+tries=2', ...(host ? ['-p', port, `@${host}`] : []), voll, art]);
  const eintraege = [...stdout.matchAll(/^[^;\s]\S*\s+(\d+)\s+\S+\s+(\S+)\s+(.*)$/gm)].map(([, ttl, sorte, wert]) => ({ ttl: Number(ttl), sorte, wert }));
  return { antwortet: /status: (NOERROR|NXDOMAIN)/.test(stdout), eintraege };
}

// Lange Texte sind in Stuecke geteilt, und jeder Anbieter teilt anders. Es zaehlt der ganze Text.
const vergleichbar = (art, wert) => (art === 'TXT' ? ohneStrich(wert.replace(/" "/g, '')) : wert.toLowerCase().replace(/\.$/, ''));
/** Alle Werte einer Art aus einer Antwort, vergleichbar gemacht. */
export const werte = (antwort, art) => antwort.eintraege.filter(e => e.sorte === art).map(e => vergleichbar(art, e.wert)).sort().join(' | ');
/** Dasselbe aus dem gelesenen Text. */
export const werteImText = (eintraege, name, art) => eintraege.filter(e => e.name === name && e.art === art)
  .map(e => vergleichbar(art, e.wert.join(' '))).sort().join(' | ');
/** Was sicher in der Liste steht, in diesem Text aber nicht: Dann ist er abgeschnitten, leer oder von einer anderen Domain. */
export const fehltImText = eintraege => BEKANNT.filter(paar => !werteImText(eintraege, ...paar.split(' ')));
