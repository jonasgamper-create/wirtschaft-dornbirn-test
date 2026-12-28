// Echt oder Probe: das entscheidet diese Datei, allein nach der Adresse.
//
// Die Testseite und die echte Seite sind dieselben Seiten. Unter einem
// Testnamen sprechen sie den Testdienst an - eigene Datenbank, kein Klingeln,
// keine Mail an einen Gast (sie liegen im Postausgang, siehe
// server/src/postausgang.mjs) -, unter jedem anderen Namen den echten. Beim
// Domainumzug ist an der Seite deshalb nichts umzuschalten: der Name entscheidet.
//
// Anzusehen ist es ihr nicht (Kunde, 22.09.; Jonas, 27.12.2026): kein Band,
// kein Zusatz. Sie sieht aus und verhaelt sich wie das spaetere Original, wer
// wissen will, wo er ist, liest die Adresse.
//
// Auf einer echten Adresse schaltet ?probe=1 denselben Testdienst fuer diesen
// einen Tab ein, auch beim Weiterklicken. Ein neuer Tab faengt wieder im
// Echtbetrieb an; das ist Absicht. sessionStorage und nicht localStorage genau
// deswegen: ein Probemodus, der ein halbes Jahr spaeter noch im Browser des
// Wirts steckt, waere schlimmer als gar keiner.
//
// Diese Datei laeuft VOR allen anderen (erstes defer-Skript der Seite) und
// setzt nur ein Fenstermerkmal. Wer die Dienstadresse braucht, liest es:
//
//   window.WIRTSCHAFT_PROBE ? haus.probe : haus.api
//
// Fehlt die Probeadresse, bleibt der Dienst fuer diesen Tab aus.
// Der Echtbetrieb ist im Probemodus kein Ersatz.

(() => {
  'use strict';

  const MERKER = 'wirtschaft-probe';

  const ausAdresse = () => {
    const suche = window.location.search || '';
    const raute = window.location.hash || '';
    return /(^|[?&])probe=1(&|$)/.test(suche) || /(^|#|&)probe(&|$)/.test(raute);
  };

  const lies = () => {
    try { return sessionStorage.getItem(MERKER) === '1'; } catch { return false; }
  };
  const merke = () => {
    try { sessionStorage.setItem(MERKER, '1'); } catch { /* privater Modus: dann gilt nur die Adresse */ }
  };

  // Eine Testseite erkennt sich an ihrem EIGENEN NAMEN: test, probe oder
  // staging. Wer den Link weitergibt, speichert oder einem Gast schickt,
  // landet so nie im echten Bestand - auch ohne ?probe=1.
  //
  // ACHTUNG, Unterscheidung vom 29.10.2026: "neu" gehoert NICHT dazu.
  // neu.wirtschaft-dornbirn.at ist die ECHTE neue Seite unter dem eigenen
  // Namen des Hauses - echte Datenbank, echte Mails, echte Reservierungen.
  // Nur eben noch nicht unter der Hauptadresse.
  //
  // Gesucht wird in JEDEM Namensteil, nicht nur im ersten:
  //
  //   probe-wirtschaft-dornbirn.pages.dev           -> Teil 1
  //   f2afe30d.probe-wirtschaft-dornbirn.pages.dev  -> Teil 2
  //
  // Der zweite Fall ist der wichtige. Cloudflare haengt jeder einzelnen
  // Veroeffentlichung eine eigene Adresse mit Kennung davor. Wer so einen
  // Link weitergibt, landete sonst auf einer Seite, die sich fuer die echte
  // haelt.
  //
  // Die echten Namen bestehen aus wirtschaft-dornbirn, neu, www, pages, dev,
  // at, jonasgamper-create, github, io. Keiner davon faengt mit einem der
  // drei Testwoerter an, ein Fehlgriff in die andere Richtung ist also nicht
  // moeglich. Geprueft wird das bei jedem Lauf, an echten und an Testnamen
  // (scripts/check-testseite.mjs). Zweite Schranke ist der Dienst selbst: der
  // echte nimmt eine Testadresse gar nicht an (ALLOWED_ORIGINS in
  // server/wrangler.jsonc).
  const TESTWORT = /^(test|probe|staging)(-|$)/i;
  const istTestseite = String(window.location.hostname || '').split('.').some(teil => TESTWORT.test(teil));

  if (ausAdresse()) merke();
  window.WIRTSCHAFT_PROBE = istTestseite || ausAdresse() || lies();
})();
