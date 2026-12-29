// Pruefung: der Kasten "Mailversand" in der Wirt-Ansicht, bedient wie im Haus
// (29.12.2026). Was check-mailversand.mjs am Dienst prueft, zeigt sich hier so,
// wie es jemand am Handy liest: die Knoepfe gedrueckt, die Meldungen gelesen.
//
// Echt sind dabei der Abschnitt aus site/wirt.js, die Aufrufe aus
// site/haus-api.js und der Dienst dahinter. Nachgebaut sind nur das Nötigste
// vom Browser und Brevo. Ein Kasten, den es in wirt.html nicht gibt, fehlt
// auch hier.
//
// Kein Netz, keine echten Schluessel, keine echten Adressen.

import { readFileSync } from 'node:fs';
import { mock } from 'node:test';
import { baueHaus, dienst } from './dienst-im-speicher.mjs';

let fehler = 0;
const check = (was, ok, detail = '') => { if (!ok) { fehler += 1; console.error(`  ✗ ${was}${detail ? ` - ${detail}` : ''}`); } };
const lies = datei => readFileSync(new URL(`../${datei}`, import.meta.url), 'utf8');

const BASIS = 'https://dienst.example.org';
const SCHLUESSEL = `xkeysib-${'a'.repeat(64)}-HAUSschluessel01`;
const HAUSSCHLUESSEL = 'hausschluessel-zum-pruefen';
const SARAH = 'sarah@example.org';
const wrangler = JSON.parse(lies('server/wrangler.jsonc').replace(/^\s*\/\/.*$/gm, ''));
const ECHT = { ...wrangler.vars, BREVO_KEY: 'xkeysib-aus-cloudflare', BREVO_ABSENDER: 'privat@example.org' };
const TESTDIENST = { ...wrangler.env.probe.vars, TERMINE_PROBE_ABGLEICH: '' };

// Samstag, neunter Jaenner 2027: diese Woche wird nicht mehr gekocht.
mock.timers.enable({ apis: ['Date'], now: Date.parse('2027-01-09T09:00:00Z') });

// ---- Brevo und das Netz -------------------------------------------------------

/** Wie es bei Brevo gerade steht. eugen: 'fehlt' | 'offen' | 'bereit'. */
let konto = {};
let mails = [];
/** Was mit dem naechsten Aufruf beim Dienst passiert: nichts, 'kein-netz', oder etwas an der Antwort. */
let stoerung = null;
let d = null;

const antwort = (status, daten) => new Response(JSON.stringify(daten), { status, headers: { 'content-type': 'application/json' } });
function brevo(pfad, { method: methode = 'GET', headers, body } = {}) {
  if (headers['api-key'] !== SCHLUESSEL || konto.geloescht) return antwort(401, { code: 'unauthorized', message: 'Key not found' });
  if (pfad === '/account') return antwort(200, { companyName: 'wirtschaft', email: 'konto@example.org' });
  if (pfad === '/senders/domains') {
    return antwort(200, { domains: [{ domain_name: 'wirtschaft-dornbirn.at', authenticated: true },
      ...(konto.eugen === 'fehlt' ? [] : [{ domain_name: 'eugen.family', authenticated: false }])] });
  }
  if (pfad.startsWith('/senders/domains/eugen.family')) {
    if (konto.eugen === 'fehlt') return antwort(404, { code: 'document_not_found', message: 'Domain does not exist' });
    if (konto.eugen === 'bereit') return antwort(200, { authenticated: true });
    return methode === 'PUT' ? antwort(400, { code: 'DNS records not properly configured', message: 'Domain could not be authenticated' })
      : antwort(200, { authenticated: false, dns_records: { dkim_record: { status: false } } });
  }
  if (konto.gesperrt) return antwort(403, { code: 'permission_denied', message: 'Your SMTP account is not yet activated' });
  mails.push(JSON.parse(body));
  return antwort(201, { messageId: '<x@brevo>' });
}
globalThis.fetch = async (adresse, wie = {}) => {
  if (!String(adresse).startsWith(BASIS)) { await konto.wartet; return brevo(String(adresse).replace('https://api.brevo.com/v3', ''), wie); }
  const was = stoerung;
  if (was === 'kein-netz') throw new TypeError('Failed to fetch');
  const echt = await dienst.fetch(new Request(adresse, wie), d.env, { waitUntil() {}, passThroughOnException() {} });
  return was ? was(echt) : echt;
};

// ---- Ein Geraet ---------------------------------------------------------------

const seite = lies('site/wirt.html');
class Element {
  constructor(anfang = '') {
    this.hidden = /\shidden(?=[\s>])/.test(anfang);
    this.open = true;
    Object.assign(this, { text: '', kinder: [], dataset: {}, value: '', horcht: {} });
    const jetzt = anfang.match(/data-jetzt="(\w+)"/);
    if (jetzt) this.dataset.jetzt = jetzt[1];
  }
  get textContent() { return this.kinder.length ? this.kinder.map(kind => kind.textContent).join('\n') : this.text; }
  set textContent(text) { this.kinder = []; this.text = String(text); }
  get children() { return this.kinder; }
  append(...kinder) { this.kinder.push(...kinder); }
  replaceChildren(...kinder) { this.kinder = kinder; }
  setAttribute() {}
  addEventListener(was, tun) { (this.horcht[was] ||= []).push(tun); }
  async tu(was) { for (const tun of this.horcht[was] || []) await tun({ preventDefault() {} }); }
}
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => HAUSSCHLUESSEL, setItem() {}, removeItem() {} } });
globalThis.window = { WIRTSCHAFT_HAUS: { api: BASIS } };
const api = await import('../site/haus-api.js');
const wirt = lies('site/wirt.js');
const ab = (von, bis) => wirt.slice(wirt.indexOf(von), wirt.indexOf(bis));
const quelle = `${ab("function sag(wo, text, art = '')", '// ---- Welcher Tag')}
${ab('// ---- Mailversand selbst umstellen', '// ---- Anfragen aus Locations')}
return { verdrahteMailversand, frischeMailAusgang };`;
const rufe = wirt.match(/\b(holeMailversand|pruefeMailversand|stelleMailversandUm|brecheMailversandAb|mailversandZurueck|seheMailversandNach|schickeJetzt|hausToken|apiAdresse)\b/g);
const namen = [...new Set(rufe)];

/** Die Wirt-Ansicht auf einem Geraet, frisch geladen. */
async function geraet() {
  const elemente = new Map();
  const byId = id => {
    if (!elemente.has(id)) elemente.set(id, new RegExp(`<[^<>]*\\sid="${id}"[^<>]*>`).test(seite) ? new Element(seite.match(new RegExp(`<[^<>]*\\sid="${id}"[^<>]*>`))[0]) : null);
    return elemente.get(id);
  };
  const knoepfe = [...seite.matchAll(/<button[^<>]*data-jetzt="\w+"[^<>]*>/g)].map(([anfang]) => new Element(anfang));
  const document = { hidden: false, createElement: () => new Element(), addEventListener() {}, querySelectorAll: was => (was === '[data-jetzt]' ? knoepfe : []) };
  // Die Sekunde vor dem Auffrischen vergeht erst, wenn die Pruefung es sagt.
  let wartet = null;
  const teile = new Function('byId', 'document', 'confirm', 'setTimeout', 'clearTimeout', ...namen, quelle)(
    byId, document, () => true, tun => { wartet = tun; return 1; }, () => { wartet = null; }, ...namen.map(name => api[name]));
  await teile.verdrahteMailversand();
  const lage = id => (byId(id).hidden ? '' : byId(id).textContent);
  return {
    byId, lage,
    art: id => byId(id).dataset.art || '',
    druecke: id => byId(id).tu('click'),
    jetzt: was => knoepfe.find(knopf => knopf.dataset.jetzt === was).tu('click'),
    pruefe: async () => { byId('mailSchluessel').value = SCHLUESSEL; byId('mailAn').value = SARAH; await byId('mailForm').tu('submit'); },
    frisch: () => { teile.frischeMailAusgang(); const tun = wartet; wartet = null; return tun?.(); }
  };
}

// ---- 1. Der echte Dienst, solange eugen.family bei Brevo haengt ---------------
{
  d = baueHaus({ ...ECHT, HAUS_TOKEN: HAUSSCHLUESSEL });
  konto = { eugen: 'offen' };
  const g = await geraet();
  check('Vorher: noch nicht umgestellt, das Formular ist da, kein Weg zurueck', /^Noch nicht umgestellt: Die Mails gehen über das Brevo-Konto von Jonas/.test(g.lage('mailStand'))
    && !g.byId('mailForm').hidden && g.byId('mailZurueckKasten').hidden && g.byId('mailAusgangKasten').hidden, g.lage('mailStand'));
  await g.pruefe();
  const zeilen = g.lage('mailSchritte').split('\n');
  check('Geprueft: drei Testmails, und die Liste sagt, dass eugen.family nicht aufhaelt', mails.length === 3 && zeilen.length === 6
    && zeilen[2] === 'eugen.family: Brevo findet noch nicht alle Einträge (fehlt: DKIM) – das hält nicht auf', zeilen.join(' | '));
  check('Geprueft: die Meldung nennt drei Testmails und ihre Absender, der Knopf ist da', /Es müssen drei Testmails da sein, je eine von willkommen@, service@ und veranstaltungen@wirtschaft-dornbirn\.at –/.test(g.lage('mailInfo'))
    && g.art('mailInfo') === 'gut' && !g.byId('mailUmstellenKasten').hidden, g.lage('mailInfo'));
  check('Geprueft: der Schluessel steht nicht mehr im Feld', g.byId('mailSchluessel').value === '');
  // Dieselbe Pruefung auf einem zweiten Geraet, das erst jetzt aufgeht.
  check('Zweites Geraet: sieht dieselbe Pruefung, mit derselben Zahl', /sind drei Testmails unterwegs/.test((await geraet()).lage('mailInfo')));

  await g.druecke('mailUmstellen');
  check('Umgestellt: Stand, Absender und der Weg zurueck', /^Umgestellt: Seit /.test(g.lage('mailStand')) && !/eugen\.family/.test(g.lage('mailStand'))
    && !g.byId('mailZurueckKasten').hidden && /^Umgestellt\. Ab sofort/.test(g.lage('mailInfo')), g.lage('mailStand'));
  check('Umgestellt: der Kasten sagt, was noch fehlt und von wem die Mails so lange kommen',
    !g.byId('mailErsatzKasten').hidden && /^Bei Brevo fehlt noch eugen\.family\. Bis dahin kommen .* von willkommen@wirtschaft-dornbirn\.at;/.test(g.lage('mailErsatz')), g.lage('mailErsatz'));

  const siehtNach = async (was, lage, text, art, geraetDazu = g) => {
    konto = lage;
    await geraetDazu.druecke('mailNachsehen');
    check(`Nachsehen, ${was}: „${String(text).slice(1, 40)}…“`, text.test(geraetDazu.lage('mailInfo')) && geraetDazu.art('mailInfo') === art, `${geraetDazu.lage('mailInfo')} <${geraetDazu.art('mailInfo')}>`);
  };
  const zweites = await geraet();
  const drittes = await geraet();
  mails = [];
  await siehtNach('noch nicht so weit', { eugen: 'offen' }, /^Bei Brevo ist es noch nicht so weit \(siehe oben\)/, '');
  // Hier hilft kein Warten: jemand muss etwas tun, und die Meldung sagt, was.
  await siehtNach('die Domain steht nicht im Konto', { eugen: 'fehlt' }, /^Eine Domain fehlt in eurem Brevo-Konto/, 'fehler');
  await siehtNach('der Schluessel ist geloescht', { geloescht: true }, /^Brevo kennt diesen Schlüssel nicht/, 'fehler');
  await siehtNach('das Konto ist noch nicht freigeschaltet', { eugen: 'bereit', gesperrt: true }, /^Brevo hat den Versand in eurem Konto noch nicht freigeschaltet/, 'fehler');
  check('Bis dahin keine Testmail, und der Ersatz gilt weiter', mails.length === 0 && !g.byId('mailErsatzKasten').hidden);
  // Die Antwort geht unterwegs verloren, und jemand drueckt noch einmal.
  stoerung = () => { throw new TypeError('Failed to fetch'); };
  await siehtNach('kein Netz', { eugen: 'bereit' }, /^Brevo oder der Dienst war nicht erreichbar/, 'fehler');
  stoerung = null;
  await siehtNach('inzwischen erledigt', { eugen: 'bereit' }, /^Schon erledigt: Alle Mails kommen inzwischen von der eigenen Adresse\./, 'gut');
  check('Erledigt: zwei Testmails, der Kasten ist weg, die Absender stehen da', mails.length === 2 && g.byId('mailErsatzKasten').hidden
    && /tickets@eugen\.family, uri@eugen\.family\.$/.test(g.lage('mailStand')), g.lage('mailStand'));
  await siehtNach('ein Geraet von gestern', { eugen: 'bereit' }, /^Schon erledigt/, 'gut', zweites);
  await g.druecke('mailZurueck');
  check('Zurueck: es gilt der bisherige Versand', /^Zurückgestellt: Es gilt wieder/.test(g.lage('mailInfo')) && /^Noch nicht umgestellt/.test(g.lage('mailStand')) && g.byId('mailZurueckKasten').hidden);
  await siehtNach('ein anderes Geraet hat zurueckgestellt', { eugen: 'bereit' }, /^Inzwischen wurde zurückgestellt/, '', drittes);

  // Und wenn alles klappt: in einem Zug, mit fuenf Testmails.
  mails = [];
  konto = { eugen: 'bereit' };
  await g.pruefe();
  check('Beide Domains da: fuenf Testmails', mails.length === 5 && /Es müssen fünf Testmails da sein/.test(g.lage('mailInfo')), g.lage('mailInfo'));
  await g.druecke('mailAbbrechen');
  check('Abgebrochen: der Knopf zum Umstellen ist weg', g.byId('mailUmstellenKasten').hidden && /^Abgebrochen/.test(g.lage('mailInfo')));
}

// ---- 2. In einem Zug freigeschaltet, und ein Dienst von gestern ---------------
{
  d = baueHaus({ ...ECHT, HAUS_TOKEN: HAUSSCHLUESSEL });
  konto = { eugen: 'offen' };
  const g = await geraet();
  await g.pruefe();
  await g.druecke('mailUmstellen');
  konto = { eugen: 'bereit' };
  await g.druecke('mailNachsehen');
  check('Freigeschaltet: gesagt, gruen, und die Schritte stehen da', /^eugen\.family ist jetzt freigeschaltet: Ab sofort/.test(g.lage('mailInfo')) && g.art('mailInfo') === 'gut'
    && g.lage('mailSchritte') === 'eugen.family ist beglaubigt\nTestmail von tickets@eugen.family an Brevo übergeben\nTestmail von uri@eugen.family an Brevo übergeben', g.lage('mailSchritte'));
  // Ein Dienst vor dem 28.12.2026 kennt das Feld `ersatz` nicht - der Weg zurueck muss trotzdem da sein.
  stoerung = async echt => { const daten = await echt.json(); delete daten.ersatz; return antwort(200, daten); };
  const alt = await geraet();
  stoerung = null;
  check('Aelterer Dienst: Stand und Weg zurueck sind da', /^Umgestellt: Seit /.test(alt.lage('mailStand')) && !alt.byId('mailZurueckKasten').hidden && alt.byId('mailErsatzKasten').hidden);
}

// ---- 3. Die Testadresse: die Mails zum Ansehen --------------------------------
{
  d = baueHaus({ ...TESTDIENST, HAUS_TOKEN: HAUSSCHLUESSEL });
  konto = { eugen: 'offen' };
  stoerung = 'kein-netz';
  const g = await geraet();
  check('Beim Laden kein Netz: das steht da, sonst nichts', /nicht erreichbar/.test(g.lage('mailStand')) && g.byId('mailAusgangKasten').hidden && g.byId('mailForm').hidden);
  await g.frisch();
  stoerung = null;
  await g.frisch();
  check('Netz wieder da: der Kasten holt sich den Rest', /^Unter dieser Adresse bekommt kein Gast eine Mail/.test(g.lage('mailStand')) && !g.byId('mailForm').hidden
    && /^Noch keine – zum Beispiel/.test(g.lage('mailAusgang')), g.lage('mailStand'));

  await g.jetzt('tageszettel');
  await g.frisch();
  const liste = () => g.byId('mailAusgang').children;
  check('Tageszettel: liegt in der Liste, mit Absender, Empfaenger und Knopf', liste().length === 1
    && /^Tageszettel Samstag, 9\. Jänner 2027.*\n.* · von willkommen@wirtschaft-dornbirn\.at an veranstaltungen@wirtschaft-dornbirn\.at\nansehen$/.test(liste()[0].textContent)
    && liste()[0].children[1].href.startsWith(`${BASIS}/post/`) && /^Liegt gleich hier/.test(g.lage('mailAusgangInfo')), g.lage('mailAusgang'));
  // Der Plan dieser Woche steht, aber heute ist Samstag. Zugesperrt ist nichts.
  await g.jetzt('wochenkarte');
  check('Wochenkarte ohne Karte: sagt, wo man eine veroeffentlicht', /^Es gibt noch keine Mittagskarte/.test(g.lage('mailAusgangInfo')), g.lage('mailAusgangInfo'));
  await d.haus.setzeMenueplan({ montag: '2027-01-04', preise: { mittag: '12,50', vital: '13,50' },
    tage: ['Gulasch', 'Schnitzel', 'Knödel', 'Fisch', 'Nudeln'].map(name => ({ gerichte: [{ name }] })), vital: [], alacarte: [] });
  await g.jetzt('wochenkarte');
  check('Wochenkarte am Samstag: niemand sucht einen Schliesstag, den es nicht gibt', g.lage('mailAusgangInfo') === 'Diese Woche wird nicht mehr gekocht – dann kommt auch keine Wochenkarte.', g.lage('mailAusgangInfo'));

  // Zwei Abfragen ueberholen sich: es zaehlt die neuere.
  let weiter;
  stoerung = async echt => { const text = await echt.text(); await new Promise(ok => { weiter = ok; }); return new Response(text); };
  const alte = g.frisch();
  for (let i = 0; !weiter && i < 1000; i += 1) await new Promise(ok => { setImmediate(ok); });
  check('Die offene Liste fragt den Dienst', Boolean(weiter));
  stoerung = null;
  await g.jetzt('wochenbericht');
  await g.frisch();
  weiter?.();
  await alte;
  check('Zwei Abfragen ueberholen sich: die aeltere Antwort loescht nichts mehr', liste().length === 2, String(liste().length));

  // Mit Schluessel und Postfach. Nimmt Brevo eine Mail nicht, steht der Grund da - ohne neu zu laden.
  await g.pruefe();
  await g.druecke('mailUmstellen');
  check('Umgestellt: nur an das eine Postfach, und das steht da', g.lage('mailInfo') === `Umgestellt. Ab sofort kommt jede Mail von hier bei ${SARAH} an – und nur dort.` && g.lage('mailStand').includes(`kommen sie nur bei ${SARAH} an`), g.lage('mailInfo'));
  // Brevo laesst sich Zeit: so lange steht "geht gerade" da, und danach erfaehrt es die offene Liste.
  const wirt = d.geraet('haus');
  let antworte;
  konto = { eugen: 'offen', wartet: new Promise(ok => { antworte = ok; }) };
  const langsam = g.jetzt('tageszettel');
  await new Promise(ok => { setImmediate(ok); });
  await g.frisch();
  check('Brevo antwortet noch: die Zeile sagt es', liste()[0].textContent.includes(' · geht gerade an euer Postfach'), liste()[0].textContent);
  const gehoert = wirt.gesendet.length;
  antworte();
  await langsam;
  await g.frisch();
  check('Brevo hat geantwortet: die offene Liste erfaehrt es, und die Zeile stimmt', wirt.gesendet.length > gehoert && liste()[0].textContent.includes(' · an euer Postfach geschickt'), `${wirt.gesendet.length - gehoert} ${liste()[0].textContent}`);
  mock.timers.tick(60_000);
  konto = { eugen: 'offen', gesperrt: true };
  const laut = console.error;
  console.error = () => {};
  await g.jetzt('tageszettel');
  console.error = laut;
  await g.frisch();
  check('Von Brevo abgelehnt: in der Zeile und oben der Grund', / · von Brevo nicht angenommen/.test(liste()[0].textContent)
    && /^Zuletzt erfolgreich verschickt: .*\. Letzter Fehler beim Versand \(.*\): Brevo hat den Versand in eurem Konto noch nicht freigeschaltet/.test(g.lage('mailZuletzt')), g.lage('mailZuletzt'));
  await g.druecke('mailZurueck');
  check('Zurueckgestellt: die Mails liegen wieder nur da', /^Zurückgestellt: Die Mails liegen wieder nur hier/.test(g.lage('mailInfo')) && g.lage('mailZuletzt') === '');
}

mock.timers.reset();
if (fehler) {
  console.error(`Mailversand in der Wirt-Ansicht FEHLGESCHLAGEN: ${fehler} Punkt(e).`);
  process.exit(1);
}
console.log('Mailversand in der Wirt-Ansicht OK: prüfen, umstellen, nachsehen in jeder Lage, zurück, mit einem älteren Dienst, ohne Netz beim Laden, die Mails zum Ansehen und der Grund, wenn Brevo ablehnt.');
