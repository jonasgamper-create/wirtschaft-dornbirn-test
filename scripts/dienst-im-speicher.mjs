// Der Dienst im Arbeitsspeicher: die echte Klasse `Haus` und der echte Worker
// davor, mit einer nachgebauten Datenbank (node:sqlite) statt Cloudflare.
//
// Fuer Pruefungen ohne Netz. check-generalprobe.mjs prueft damit den Dienst,
// generalprobe-trocken.mjs laesst dieselbe Generalprobe dagegen laufen, die
// sonst gegen den Testdienst geht.

import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'cloudflare:workers') {
      return { url: 'data:text/javascript,export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }', shortCircuit: true };
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url.startsWith('file:') && url.endsWith('.json')) {
      return { format: 'module', source: `export default ${readFileSync(fileURLToPath(url), 'utf8')};`, shortCircuit: true };
    }
    if (url.startsWith('file:') && url.endsWith('.js')) {
      return { format: 'module', source: readFileSync(fileURLToPath(url), 'utf8'), shortCircuit: true };
    }
    return next(url, context);
  }
});
// Was Node nicht kennt: das Paar fuer den Live-Draht und eine Antwort mit
// Status 101. Der Dienst braucht beides nur dort, wo sich ein Geraet anhaengt.
globalThis.WebSocketPair = class { 0 = {}; 1 = {}; };
globalThis.Response = class extends Response {
  constructor(koerper, wie = {}) {
    super(koerper, wie.status === 101 ? {} : wie);
    if (wie.status === 101) Object.defineProperties(this, { status: { value: 101 }, webSocket: { value: wie.webSocket } });
  }
};
const { Haus, default: dienst } = await import('../server/src/index.js');
export { dienst };

/**
 * Ein Dienst mit eigener, leerer Datenbank. `speicher` ist fuer neustart():
 * derselbe Bestand und derselbe Wecker unter einem neu gestarteten Dienst.
 */
export function baueHaus(umgebung = {}, speicher = {}) {
  const db = speicher.db || new DatabaseSync(':memory:');
  // Der Wecker wie bei Cloudflare: es gibt hoechstens einen, ein neuer ersetzt
  // ihn, und solange er klingelt (alarm laeuft), ist keiner gestellt.
  // `gestellt` merkt sich jedes Stellen.
  const wecker = speicher.wecker || { zeit: null, gestellt: [] };
  let inTransaktion = false;
  const sql = {
    exec(abfrage, ...werte) {
      const anweisung = db.prepare(abfrage);
      const lesend = /^\s*(SELECT|PRAGMA|WITH)\b/i.test(abfrage) || /\bRETURNING\b/i.test(abfrage);
      const zeilen = lesend ? anweisung.all(...werte) : (anweisung.run(...werte), []);
      return { toArray: () => zeilen, one: () => zeilen[0], [Symbol.iterator]: () => zeilen[Symbol.iterator]() };
    }
  };
  const offen = [];
  const sockets = [];
  const ctx = {
    storage: {
      sql,
      setAlarm: async zeit => { wecker.zeit = zeit; wecker.gestellt.push(zeit); },
      getAlarm: async () => wecker.zeit,
      deleteAlarm: async () => { wecker.zeit = null; },
      // Wie im Dienst: alles oder nichts.
      transactionSync(arbeit) {
        db.exec('BEGIN');
        inTransaktion = true;
        try { const wert = arbeit(); db.exec('COMMIT'); return wert; } catch (fehler) { db.exec('ROLLBACK'); throw fehler; } finally { inTransaktion = false; }
      }
    },
    blockConcurrencyWhile: arbeit => { const lauf = arbeit(); offen.push(lauf); return lauf; },
    waitUntil: versprechen => { offen.push(Promise.resolve(versprechen).catch(() => {})); },
    getWebSockets: () => sockets,
    getTags: socket => socket.tags,
    // Ein Geraet merkt sich, was es hoert - und wie oft es etwas hoerte, das
    // noch gar nicht feststand.
    acceptWebSocket(socket, tags) {
      Object.assign(socket, { tags, gesendet: [], verfrueht: 0, send(text) { if (inTransaktion) socket.verfrueht += 1; socket.gesendet.push(text); } });
      sockets.push(socket);
    }
  };
  // Wie der Testdienst: jede Mail liegt im Postausgang, keine geht hinaus.
  const env = { HAUS_TOKEN: 'test', OFFEN: 'nein', MAILVERSAND_EINRICHTEN: 'probe', GAESTE_SEITE: 'https://seite.example.org', ...umgebung };
  const haus = new Haus(ctx, env);
  // Der Worker davor (die Adressen des Dienstes) erreicht das Haus ueber
  // env.HAUS. Hier ohne Umweg: dasselbe Haus, dieselbe Datenbank.
  env.HAUS = { jurisdiction() { throw new Error('gibt es oertlich nicht'); }, idFromName: wert => wert, get: () => haus };
  return {
    haus, db, env, ctx, wecker,
    /** Warten, bis der Start und alles Nachgelagerte (waitUntil) durch ist. */
    fertig: async () => { while (offen.length) await Promise.all(offen.splice(0)); },
    /** Derselbe Bestand, derselbe Wecker, ein neu gestarteter Dienst. */
    neustart: () => baueHaus(umgebung, { db, wecker }),
    /** Der Wecker klingelt: waehrend alarm() laeuft, ist keiner gestellt. */
    klingle: async () => { wecker.zeit = null; await haus.alarm(); },
    /**
     * Ein Geraet haengt sich an, wie es die Seiten tun: die Wirt-Ansicht
     * ('haus'), der Bildschirm am Eingang ('schirm') oder die Kueche
     * ('kueche'). `start` ist die Begruessung, `gesendet` alles danach.
     */
    geraet(rolle = 'haus') {
      haus.fetch(new Request(`https://haus.example.org/api/live?rolle=${rolle}`, { headers: { Upgrade: 'websocket' } }));
      const neu = sockets.at(-1);
      neu.start = neu.gesendet.shift();
      return neu;
    }
  };
}
