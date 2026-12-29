# Betriebshandbuch · Website und Dienst der „wirtschaft“ Dornbirn

Stand 11. November 2026, ergänzt am 27. Dezember 2026. Geschrieben für den Programmierer, der die Seite
übernimmt. Es beschreibt, was heute läuft, wo es läuft, wie man es
ausrollt und was regelmäßig zu tun ist. Die älteren Einstiegsdokumente
(`README.md`, `onboarding-kollege.md`, `final-cloud-handoff.md`, alle vom
August) beschreiben einen früheren Stand ohne Dienst und Wirt-Ansicht –
dieses Dokument ersetzt sie als Einstieg.

Die Sprache im Code ist Deutsch, Kommentare erklären das *Warum*. Wer eine
Regel ändert, ändert den Kommentar daneben mit.

---

## 1. Die Bausteine

| Baustein | Was es ist | Wo es läuft |
|---|---|---|
| **Gästeseite** | Statische HTML-Seiten: Start, Termine & Tickets, Mittagstisch (Reservierung), Takeaway, Locations, Agentur, Impressum, Datenschutz, Mittagskarte | Cloudflare Pages `wirtschaft-dornbirn.pages.dev` und GitHub Pages `jonasgamper-create.github.io/wirtschaft-dornbirn-test/` (derselbe Build) |
| **Dienst** | Ein Cloudflare Worker mit einem Durable Object (SQLite). Nimmt Reservierungen, Takeaway-Bestellungen, Wartelisten und Newsletter-Anmeldungen an, hält Wochenkarte und Tischplan, liest die Termine beim Ticketdienst, verschickt Mails, hat fünf Zeitpläne | `wirtschaft-reservierung.jonas-gamper.workers.dev` |
| **Probe-Dienst** | Derselbe Code als zweite Umgebung mit eigener Datenbank und ohne Zeitpläne. Keine Mail geht von dort an einen Gast: Jede liegt im Postausgang der Wirt-Ansicht (haus → Mailversand), zugestellt wird höchstens an ein einziges eingetragenes Postfach. Die Seite spricht ihn an, wenn sie mit `?probe=1` geöffnet wurde – und immer auf der Testseite `https://probe-wirtschaft-dornbirn.pages.dev` (§10) | `wirtschaft-reservierung-probe.jonas-gamper.workers.dev` |
| **Wirt-Ansicht** | Werkzeuge fürs Haus als Einzeldateien: `wirt.html` (Alltag), `kueche.html`, `uebersicht.html`, `einrichten.html` (Tischplan), `zahlen.html`, `screen.html` (Bildschirm am Eingang) | unter `/tischplan/…` neben der Gästeseite, geschützt durch den Hausschlüssel im Link (`#k=…`) |
| **Termine** | Alle Abende beider Häuser (Wirtschaft und Kulturhaus) kommen vom Ticketdienst ticketist.io. Neue Abende findet der Dienst selbst auf den eigenen Eventseiten des Hauses (§8); Kategorien und Preise liest er seit 11.11.2026 öffentlich bei Ticketist mit, die Datei im Projekt ist nur der Rückfall | `server/src/ticketist.mjs`, `site/data/termine.json`, `site/data/ticketist-preise.json` |
| **Anfragen** | Formulare auf Locations und Agentur → Dienst → Mail an `uri@eugen.family` (`ANFRAGE_MAIL`, §5) + automatische Bestätigung an den Gast; Liste in der Wirt-Ansicht | `server/src/anfrage.mjs`, `site/anfrage-senden.js` |
| **Abgleich** | Täglicher Lauf auf GitHub: steht jeder Abend der Eventseiten auf der Webseite? Mail bei Fehlschlag | `.github/workflows/termine-abgleich.yml`, `scripts/check-termine-live.mjs` |
| **Mails** | Über Brevo (SMTP-API): Bestätigungen, Absagen, Wartelisten, Tageszettel, Wochenbericht, Wochenkarte | Brevo-Konto von Jonas, Absender heute die private Adresse von Jonas (siehe §9) |
| **Push** | Web-Push an die Wirt-Ansicht („neue Bestellung“, „wieder Karten“) | VAPID-Schlüsselpaar im Dienst |

Alles kostet heute nichts: Cloudflare Gratisstufe (Worker, Durable Object,
Pages), GitHub (öffentliches Repository), Brevo Gratisstufe.

**Was Cloudflare davon an einem Tag erlaubt – und was das Haus braucht.**
Gemessen am 23.12.2026 auf Cloudflares Laufzeit im Testlauf, mit dem Bestand
eines Monats. Der gewöhnliche Tag hat 30 Reservierungen, 20 Bestellungen und
500 Seitenbesuche, der sehr volle 60, 50 und 1.500; bei jeder Reservierung
tippt das Haus „Da“ und „Fertig“. Wie viel wirklich los ist, weiß das Haus –
die Tage sind angenommen, nicht gezählt.

| Grenze je Tag (Gratisstufe) | Erlaubt | Gewöhnlicher Tag | Sehr voller Tag |
|---|---|---|---|
| geschriebene Zeilen | 100.000 | 1.735 (2 %) | 4.480 (4 %) |
| gelesene Zeilen | 5 Millionen | 0,5 Millionen (10 %) | 2,2 Millionen (44 %) |
| Aufrufe des Dienstes | 100.000 | rund 5.000 (5 %) | rund 15.000 (15 %) |

- **Bis 23.12.2026 hätte ein gewöhnlicher Tag nicht gereicht:** Jeder Tipp auf
  „Da“ oder „Fertig“ schrieb alle gespeicherten Reservierungen neu, zusammen
  175.000 Zeilen. Im Echtbetrieb gilt das, bis dieser Stand dort ausgerollt ist.
- **Ist eine Grenze erreicht**, können laut Cloudflare weitere Vorgänge mit
  einem Fehler enden, bis um 00:00 UTC neu gezählt wird – im Haus 1 Uhr, im
  Sommer 2 Uhr. Dann nimmt der Dienst womöglich keine Buchung mehr an. Der
  Verbrauch steht im Cloudflare-Dashboard beim Durable Object; ein Blick nach
  der ersten vollen Woche genügt.
- **Wird es knapp:** Workers Paid kostet mindestens 5 US-Dollar im Monat und
  hebt beide Zeilengrenzen auf ein Vielfaches an. Am Dienst ändert sich nichts.
- **Beim Weiterbauen:** Was ein Gast oder ein Bildschirm oft fragt, liest nur
  seinen Tag oder alles ab heute (`#amTag`, `#abHeute`), und ein Tipp schreibt
  nur seine eine Zeile. Den ganzen Bestand bekommt nur die Wirt-Ansicht, bei
  jeder Änderung neu: nach einem gewöhnlichen Monat rund 370 Kilobyte je
  offenem Gerät, nach einem sehr vollen 770.

---

## 2. Konten – heute und Ziel

| Konto | Heute | Ziel nach der Übergabe |
|---|---|---|
| GitHub-Repository `wirtschaft-dornbirn-test` | `jonasgamper-create`, öffentlich | Konto/Organisation des Kunden (Transfer ownership); ein GitHub-Konto des Hauses hat Sarah angelegt |
| Cloudflare (Worker, Durable Object, Pages) | Konto von Jonas, Konto-ID `76d2e486…` | eigenes Cloudflare-Konto des Kunden; Dienst dort neu ausgerollt, Bestand per Sicherung (§6) übernommen |
| Brevo (Mails) | Konto von Jonas – der Dienst sendet heute mit dessen Schlüssel | Brevo-Konto des Hauses: von Sarah angelegt, Einträge beider Domains gesetzt; offen nur ein API-Schlüssel daraus – *Authenticate* erledigt der Dienst beim Prüfen (§9). Absender `willkommen@wirtschaft-dornbirn.at` |
| Domain `wirtschaft-dornbirn.at` | Kunde (Zone bei Hetzner) | Kunde; empfohlen: Zone zu Cloudflare (siehe `umzug-domain-plan.md`) |
| Geheimnisse (Hausschlüssel, Brevo-Schlüssel, VAPID) | von Jonas erzeugt | vom neuen Betreuer **neu erzeugt**, alte gelöscht |

---

## 3. Das Repository

```
site/            Quellen der Gästeseite (HTML, CSS, JS, data/, assets/)
server/          der Dienst (wrangler.jsonc, src/index.js, src/*.mjs)
scripts/         Bau- und Prüfskripte (npm run ci ruft sie alle)
docs/            Dokumentation
dist/            der veröffentlichte Gästebuild – erzeugt, nie von Hand ändern
output/tischplan/ die gebauten Einzeldateien der Wirt-Ansicht – erzeugt
```

**Regeln**

- Nie direkt auf `main`. Jede Änderung als Pull Request; die Action `ci.yml`
  läuft auf jedem PR und muss grün sein.
- Vor jedem Commit: `npm run ci`. Es baut `dist/` und `output/`, schreibt die
  Versionsstempel (`?v=…`) in die HTML-Dateien, gleicht CSP und Termine ab
  und führt rund dreißig Prüfungen aus. Was es ändert, gehört mit in den
  Commit.
- Beim Merge auf `main` veröffentlicht `pages.yml` den Build automatisch auf
  **GitHub Pages**. **Cloudflare Pages nicht** – dafür `npm run deploy:seite`
  (siehe §4). Das ist die eine Stelle, die man vergessen kann.
- Keine externen Skripte, Fonts, Tracker. Keine Zahlungsdaten. Die Prüfung
  `check:privacy` bricht ab, wenn etwas davon auftaucht.

**Node 22**, keine Build-Abhängigkeiten außer Dev-Werkzeugen (`qrcode`,
`wrangler` per `npx`).

---

## 4. Ausrollen

### Gästeseite

| Ziel | Wie | Wann |
|---|---|---|
| GitHub Pages | automatisch durch `pages.yml` | bei jedem Merge auf `main` |
| Cloudflare Pages | `npm run deploy:seite` (baut und lädt `dist/` hoch) | von Hand nach jedem Merge. Automatisch geht es nur mit einem neuen Projekt, das von Anfang an mit dem Repository verbunden ist (Umgebungsvariable `PUBLIC_ENV` auf `production`): Ein von Hand befülltes Projekt lässt sich laut Cloudflare nachträglich nicht verbinden |

Beide zeigen dieselbe Seite. Ein Unterschied ist nicht zu sehen: Nur `npm run
deploy:seite` baut sie so, dass Google sie unter der Domain zeigen darf
(`PUBLIC_ENV=production`). Die GitHub-Kopie, die Testseite,
`wirtschaft-dornbirn.pages.dev` und `neu.` bleiben für Google gesperrt.
**Zwei Konten, zwei Projekte.** Cloudflare verlangt, dass die Domain und das
Projekt der Webseite im selben Konto liegen. Für den Umzug kommt deshalb im
Konto des Hauses ein zweites Projekt dazu, `wirtschaft-dornbirn-haus`. Das
bisherige bleibt als Rückweg und für die alten QR-Codes, bis Etappe 7 der
Übergabe erledigt ist; so lange wird in beide ausgerollt. Das Konto steht
immer ausdrücklich vor dem Befehl:

```bash
CLOUDFLARE_ACCOUNT_ID=<Konto Jonas> npm run deploy:seite
CLOUDFLARE_ACCOUNT_ID=<Konto Haus> SEITENPROJEKT=wirtschaft-dornbirn-haus npm run deploy:seite
```

### Dienst

```bash
cd server
npx --yes wrangler@4 deploy              # Echtbetrieb
npx --yes wrangler@4 deploy --env probe  # Probe
```

**Hat sich beides geändert, zuerst der Dienst, dann die Seite.** Offene Tabs und
Geräte im Haus sprechen noch eine Weile mit der alten Seite: Neue Fassungen des
Dienstes müssen die alte Seite verstehen, umgekehrt gilt das nicht.

`wrangler` verlangt eine Anmeldung (`npx wrangler@4 login`) im Konto, in dem
der Dienst liegt. Auf Jonas' Rechner braucht es
`NPM_CONFIG_CACHE=~/.wirtschaft-npm-cache` vor dem Befehl (Rechteproblem in
`~/.npm`); anderswo nicht.

**Nach jedem Deploy des Echtbetriebs die Ausgabe lesen: es müssen fünf
Zeilen `schedule:` erscheinen.** Die Gratisstufe erlaubt fünf Zeitpläne je
*Konto*; die Probe hat deshalb ausdrücklich `"crons": []`. Am 17.09. hat ein
Deploy der Probe die Zeitpläne des Echtbetriebs stillschweigend gelöscht –
drei Tage lang gingen keine Mails hinaus. Seither: zählen.

**Danach die Geheimnisse ansehen** (nur die Namen, nie die Werte):
`npx --yes wrangler@4 secret list`. Dastehen müssen `HAUS_TOKEN`, `BREVO_KEY`,
`BREVO_ABSENDER` und `VAPID_PRIVAT`. Sie überstehen einen Deploy – am
Testdienst im Dezember 2026 nach mehreren Deploys nachgesehen. Im September war
das einmal anders beobachtet worden, daher die Vorsicht und die Bemerkungen in
`deploy.sh`.

**Zurück auf den vorigen Stand** geht mit `npx --yes wrangler@4 rollback` oder
im Cloudflare-Dashboard beim Dienst unter „Deployments“. Laut Cloudflare ändert
das nur das Programm, nicht die Daten: Was inzwischen gebucht wurde, bleibt.
Danach die fünf Zeitpläne nachsehen. Ein Stand von vor dem 23.12.2026 liest je
Adresse nur eine Newsletter-Anmeldung – die bestätigte, bei zweien die
Mittagskarte. Die andere bleibt gespeichert, bekommt solange aber keine Mails,
und ihr Abmeldelink antwortet „Das ging nicht“. Meldet sich in dieser Zeit
jemand für die andere Liste an, ersetzt das seine erste Anmeldung.
Ein Stand von vor dem 29.12.2026 kennt den Ersatz für `eugen.family` nicht. Steht in
der Wirt-Ansicht unter „Mailversand“ noch „Bei Brevo fehlt noch eugen.family“, zuerst
dort auf „Zurück zum bisherigen Versand“ drücken und erst dann das Programm
zurücksetzen. Geht das nicht mehr, gleich danach. Sonst lehnt Brevo die Mails der
Terminliste und der Kulturhaus-Warteliste ab, und die Gäste warten vergeblich auf
ihre Bestätigung.

### Was beim Bauen versteckt passiert

- `sync:versions` hängt an jede CSS/JS-Referenz einen Hash (`?v=8ca3ffa7`),
  damit Browser nichts Altes zeigen. Eine CSS-Änderung ändert also auch die
  HTML-Dateien – das ist richtig so.
- `sync:csp` trägt die Dienstadressen (echt und Probe) in die
  `connect-src`-Zeilen von acht Seiten ein. Adresse des Dienstes ändern ⇒
  `site/data/haus.json` ändern, `npm run ci`, fertig.
- `build:tischplan` baut die Wirt-Ansicht als **Einzeldateien** (alles
  eingebettet, CSP mit Hash). Die Dienstadressen stehen darin fest; ein
  nachträglich eingefügtes `<style>` wird dort von der CSP blockiert.
- `sync:events-quelle` erzeugt `site/data/events.json` aus `termine.json`
  – die Startseite liest beim Öffnen zusätzlich live beim Dienst.

---

## 5. Konfiguration

### `server/wrangler.jsonc` – die Variablen

| Variable | Bedeutung |
|---|---|
| `ALLOWED_ORIGINS` | Herkünfte, die den Dienst aus dem Browser ansprechen dürfen. Die Domain steht schon darin. Am Umzugstag kommt nichts weg, sonst ginge der Rückweg nicht mehr; aufgeräumt wird erst in Etappe 7 der Übergabe. In der Probe bleibt `https://probe-wirtschaft-dornbirn.pages.dev` erlaubt (die Testseite). |
| `GAESTE_SEITE` | Adresse der Gästeseite – daraus entstehen Links in Mails, Kalendereinträgen, Push. |
| `DIENST_BASIS` | Eigene Adresse des Dienstes, für Links in Mails, die ohne Anfrage entstehen (Wochenkarte). |
| `WIRT_MAIL` | Wohin Tageszettel und Wochenbericht gehen. Seit 27.10.2026 `veranstaltungen@wirtschaft-dornbirn.at` (Hausentscheid, `docs/mailadressen-entscheidung.md`). |
| `TAKEAWAY_MAIL` | Wohin die Meldung jeder einzelnen Takeaway-Bestellung geht: `service@wirtschaft-dornbirn.at`. Leer heißt: es gilt `WIRT_MAIL`. |
| `ABSENDER_SERVICE`, `ABSENDER_WARTELISTE`, `ABSENDER_KULTURHAUS`, `EVENTS_ABSENDER` | Absender je Zweck (Reservierung/Takeaway, Warteliste „wirtschaft“, Warteliste Kulturhaus, Terminliste). **Alle leer, bis die Domains im Brevo-Konto des Hauses beglaubigt sind und dessen API-Schlüssel als `BREVO_KEY` im Dienst steht** (§9) – eine unbeglaubigte Adresse lässt Brevo gar nichts versenden. Leer heißt: es gilt `BREVO_ABSENDER`. |
| `ANFRAGE_MAIL` | Wohin Anfragen aus Locations und Agentur gehen: `uri@eugen.family` (Hausentscheid 03.11., live seit 10.11.2026; vorher `willkommen@`). Seit 11.11. zeigen auch der Notweg der Formulare (Dienst nicht erreichbar → das Formular öffnet eine Mail) und die Vorgabe im Dienst dorthin. „Antworten“ in dieser Mail geht direkt an den Gast (`replyTo`); die Bestätigung an den Gast trägt `replyTo` `uri@eugen.family`. `willkommen@` bleibt Kontaktadresse der Seite. |
| `ALT_RESERVIERUNG`, `ALT_TAKEAWAY` | Brücke ins Altsystem; leer heißt aus. Nach der Abschaltung der alten Seite beide leer. |
| `OFFEN` | `"ja"` öffnet die Wirt-Ansicht **ohne** Hausschlüssel für jeden. Nur für Testphasen. Steht auf `"nein"`. Gastprofile zeigt die Wirt-Ansicht in diesem Betrieb niemandem (seit 22.12.2026) – sie wäre sonst ohne jeden Nachweis lesbar. |
| `VAPID_OEFFENTLICH`, `VAPID_KONTAKT` | Öffentlicher Teil des Push-Ausweises (kein Geheimnis). |

**Erzeugte Dateien im Verzeichnis.** `npm run ci` baut `site/index.html`
(Terminliste und Zeitstrahl), `output/tischplan/*.html` und `dist/` neu. Weil
die Terminliste nur kommende Abende enthält, **ändert sich `site/index.html`
jeden Tag von selbst** – nach einem Lauf zeigt `git status` sie als geändert,
auch wenn niemand etwas getippt hat. Das ist richtig und kein Fehler: einfach
mitschicken oder mit `git checkout -- site/index.html` verwerfen. Die
veröffentlichte Seite ist davon nie betroffen, weil `npm run deploy:seite`
ohnehin zuerst neu baut.

Die Probe-Umgebung (`env.probe`) wiederholt die Variablen, weil wrangler sie
nicht vererbt. Was oben geändert wird, unten mitändern – außer bei
`ALLOWED_ORIGINS`: Die Probe braucht dort weiter die Testseite.

### Geheimnisse (nie in Dateien)

```bash
cd server
npx wrangler@4 secret put HAUS_TOKEN        # Hausschlüssel (bash schluessel.sh erzeugt einen neuen)
npx wrangler@4 secret put BREVO_KEY         # API-Schlüssel aus dem Brevo-Konto (heute der von Jonas, künftig der des Hauses)
npx wrangler@4 secret put BREVO_ABSENDER    # beglaubigte Absenderadresse
npx wrangler@4 secret put WIRT_MAIL_KOPIE   # Kopie von Tageszettel und Wochenbericht (cc) an die technische Betreuung
npx wrangler@4 secret put VAPID_PRIVAT      # privater Teil des Push-Ausweises
npx wrangler@4 secret put BREVO_SMS_ABSENDER # optional, SMS
```

Fehlen `BREVO_KEY`/`BREVO_ABSENDER`, versendet der Dienst schlicht nichts;
alles andere läuft weiter.

**Seit 15.11.2026 kann das Haus den Versand selbst umstellen** (Wirt-Ansicht
→ haus → Mailversand, `server/src/mailversand.mjs`, Anleitung
`docs/mailversand-selbst-umstellen.md`). Der Dienst prüft den Schlüssel aus
dem Brevo-Konto des Hauses, beglaubigt dort beide Domains, wenn nötig (§9),
schickt von jeder Absenderadresse, deren Domain bereit ist, eine Testmail und
speichert erst nach der Bestätigung Schlüssel und Absender gemeinsam – in der Tabelle `geheimnisse`, die in keiner Sicherung landet
(§6). Danach gelten diese statt `BREVO_KEY`/`BREVO_ABSENDER` und der
`ABSENDER_*`-Felder; die Geheimnisse in Cloudflare bleiben der Rückweg
(„Zurück zum bisherigen Versand“). Nach einem Umzug des Dienstes in ein anderes
Konto ist die Tabelle leer: Das Haus trägt den Schlüssel dort noch einmal ein.

**Pflicht ist nur `wirtschaft-dornbirn.at`** (seit 29.12.2026). Ist `eugen.family`
bei Brevo noch nicht beglaubigt, genügen drei Testmails. Was von `tickets@` und
`uri@eugen.family` kommen soll, kommt dann vorerst von `willkommen@`, Antworten
gehen trotzdem an die richtige Adresse. Jede Nacht und beim Knopf „Jetzt
nachsehen“ fragt der Dienst bei Brevo nach, schickt zwei Nachtrag-Testmails und
stellt den Rest selbst um.

Der Schalter `MAILVERSAND_EINRICHTEN` kennt drei Werte. `"ja"` gilt in der
Produktion. `"probe"` gilt im Testdienst: Dort liegt jede Mail im Postausgang, und
mit Schlüssel geht eine Kopie nur an das eine Postfach, das bei „Testmails an“
steht (höchstens 40 am Tag, `server/src/postausgang.mjs`). Alles andere heißt:
Hier lässt sich nichts umstellen.

Endpunkte: `GET /api/mail/versand` (Stand, nie der Schlüssel), `POST
/api/mail/versand/pruefen`, `…/umstellen` (nur mit der Kennung der zuletzt
bestandenen Prüfung), `…/nachsehen`, `…/abbrechen`, `…/zurueck` – alle nur mit dem
echten Hausschlüssel, auch wenn `OFFEN` gilt. Ebenso `/api/mail/domain` und
`/api/mail/pruefung`: Sie fragen Brevo im Dienst (`mailBrevo`, nur diese
Pfade), damit der Schlüssel ihn nie verlässt. Grenzen: 30 Prüfversuche und
6 Prüfungen mit Testmails je Stunde. Reservierungen merken sich den
Kalender-Veranstalter ihrer ersten Bestätigung (`organisator`), damit eine
Absage nach einem Absenderwechsel im Kalender des Gastes ankommt. SMS (nicht
eingeschaltet) liefe weiter über `BREVO_KEY` aus Cloudflare. Fehlt `WIRT_MAIL_KOPIE`, gibt es keine Kopie –
und so ist es heute: vorbereitet (Antwort des Hauses vom 03.11.), aber noch
nicht gesetzt. Jonas setzt es selbst; ein Geheimnis, weil die Adresse privat
ist und das Repository öffentlich. Die Probe hat nur `HAUS_TOKEN`.

Wird `HAUS_TOKEN` erneuert, brauchen alle Geräte im Haus einen neuen Link
(`…/tischplan/wirt.html#k=<neuer Schlüssel>`). Der Schlüssel im Link wird
beim ersten Öffnen im Browser gespeichert und aus der Adresszeile entfernt.

### `site/data/haus.json`

Die einzige Stelle, an der die Gästeseite die Dienstadressen kennt: `api`
(echt) und `probe`. Leer heißt: Dienst aus, Seite verhält sich wie eine
reine Infoseite.

---

## 6. Daten: Durable Object, Sicherung, Fristen

Der Dienst hält alles in **einer** SQLite-Datenbank (Durable Object
`Haus`), zehn Tabellen – neun davon stehen in der Sicherung:

| Tabelle | Inhalt |
|---|---|
| `reservierungen` | jede Reservierung als JSON (Status, Kontakt, Tisch, Verlauf) |
| `takeaway` | jede Bestellung |
| `newsletter` | Abonnenten beider Listen (Wochenkarte, Termine) mit Bestätigungs-Token |
| `einstellungen` | ~35 Schlüssel: Tischplan, Wochenkarte (+ Entwurf), Termine-Cache, Wartelisten, Zeitsperren, Öffnungszeiten, Automatik, eigene Kennungen, Papierkorb, Zähler … |
| `zahlen` | Tageszähler für die Monatszahlen |
| `sperrliste` | wer sich vom Newsletter abgemeldet hat – nur ein Fingerabdruck der Adresse |
| `mittagskarte` | die hochgeladene PDF-Karte in Teilen (BLOB) |
| `terminstopp` | wer in seiner Bestätigung keine Veranstaltungshinweise mehr will – nur ein Fingerabdruck der Adresse. In der Sicherung seit 22.12.2026 (Version 2) |
| `gastprofile` | Gastprofile mit Einwilligung (Besuche, Wünsche, freiwillig genannte Unverträglichkeit), Schlüssel ist ein Fingerabdruck. In der Sicherung seit 22.12.2026 (Version 2) |
| `geheimnisse` | seit 15.11.2026: der Brevo-Schlüssel und die Absender, wenn das Haus den Versand selbst umgestellt hat (§5). **Nicht** in der Sicherung |

**Sicherung – der ganze Bestand als Datei** (seit 30.09.):

```bash
# hinaus (Backup, Umzug):
curl -H "x-haus-token: $T" https://<dienst>/api/sicherung -o sicherung.json
# hinein (nur in einen leeren oder zu ersetzenden Dienst!):
curl -X POST -H "x-haus-token: $T" -H "content-type: application/json" \
     --data @sicherung.json "https://<dienst>/api/sicherung?ersetzen=1"
```

Der Import leert jede Tabelle und befüllt sie neu, in einer Transaktion;
ohne `ersetzen=1` passiert nichts. Beide Wege verlangen den Hausschlüssel,
auch wenn `OFFEN` gilt (seit 22.12.2026).

**Eine Ausnahme: Ein Widerspruch gilt weiter** (seit 23.12.2026). Wer sich
vom Newsletter abgemeldet hat oder keine Terminhinweise mehr will, bleibt
abgemeldet, auch wenn die Datei älter ist als die Abmeldung. `sperrliste` und
`terminstopp` werden deshalb nur ergänzt, nie geleert, und eine abgemeldete
Adresse kommt aus der Datei nicht zurück. **Alles andere kennt der Dienst nach
dem Einspielen nicht mehr:** Hat ein Gast seit der Sicherung um Löschung
gebeten, das nach dem Einspielen noch einmal erledigen. Auch was Gäste selbst
über ihren Link abgesagt oder gelöscht haben, steht wieder da, und das Haus
erfährt es nicht. Deshalb immer die jüngste Datei nehmen.

**In einem leeren Dienst gilt diese Ausnahme nicht** – beim Umzug in ein
anderes Konto oder nach einem Neuaufbau. Er kennt nur, was in der Datei steht;
was danach im alten Dienst geschah, fehlt ihm. Für den Umzug heißt das:

1. **Den Bestand unmittelbar vor dem Umstellen der Seite übernehmen**, am
   besten nach dem Mittag. Wer die Sicherung schon Tage vorher zum Üben
   eingespielt hat, zieht jetzt eine neue: Bis zum Umstellen buchen die Gäste
   im alten Dienst.
2. **Links in schon verschickten Mails führen weiter zum alten Dienst** –
   absagen, abmelden, austragen. Was ein Gast dort tut, erfährt der neue nicht.
   Der alte Dienst bleibt deshalb stehen, bis die letzte dort gebuchte
   Reservierung vorbei ist, und bis dahin schaut jemand täglich in seine
   Wirt-Ansicht und trägt Absagen im neuen Dienst nach.
3. **Abmeldungen jede Woche nachtragen – das erste Mal vor dem ersten Montag
   um 07:15, da geht die Mittagskarte hinaus.** Wer sich über eine alte Mail
   abmeldet, liest beim alten Dienst „Abgemeldet“; der neue weiß davon nichts
   und schriebe weiter. Dasselbe gilt für „keine Terminhinweise mehr“. Von
   beiden Diensten eine Sicherung ziehen und die Dateien vergleichen lassen:

   ```bash
   node scripts/abmeldungen-nachtragen.mjs alt.json neu.json https://<neuer Dienst>
   ```

   Das Skript ändert nichts. Es nennt je Person einen Link beim neuen Dienst:
   öffnen, bestätigen, fertig. Danach beide Dateien löschen. Ein letztes Mal
   unmittelbar bevor der alte Dienst gelöscht wird.

**Den Bestand dafür nicht noch einmal einspielen.** Sobald der neue Dienst in
Betrieb ist, ersetzt `ersetzen=1` auch, was seither gebucht wurde: Der Gast hat
seine Bestätigung, im Haus steht nichts mehr. Muss es doch sein (im Notfall),
dann nachts, und unmittelbar vor dem Einspielen noch einmal ziehen: Steht dort
eine andere `pruefsumme` als in der ersten Datei, hat sich inzwischen etwas
geändert – von vorn.

Vor dem Ersetzen prüft der Dienst die ganze Datei in drei Schritten, und in
jedem bleibt der Bestand bei einer Ablehnung, wie er war:

1. **Die Form.** Ist die Datei gar keine Sicherung (`kein_objekt`), kennt der
   Dienst ihre Version nicht (`version`), fehlen die Tabellen (`tabellen`), eine
   davon (`tabelle_<Name>`), eine Zeile (`<Tabelle>_<Zeile>`) oder eine Spalte
   (`<Tabelle>_<Zeile>_<Spalte>`), ist eine Zeile nicht als
   JSON lesbar (Grund endet auf `_json`) oder ist eine Einstellung, die der
   Dienst als Liste oder als Objekt liest, etwas anderes (Grund endet auf
   `_wert_liste` oder `_wert_objekt`, die Zahl davor ist die Zeile in
   `einstellungen`), lehnt er die Datei ab, bevor er etwas anfasst.
2. **Die Prüfsumme** (seit 22.12.2026). Jede Sicherung trägt im Feld
   `pruefsumme` einen Fingerabdruck ihres Inhalts (SHA-256 über die Version
   und jede Zeile jeder Tabelle). Beim Einspielen rechnet der Dienst nach.
   Stimmt die Summe nicht, ist die Datei nicht mehr die, die er geschrieben
   hat – ein Editor hat die Umlaute anders gespeichert, jemand hat eine Zeile
   geändert, eine fehlt. Grund `pruefsumme_falsch`. Fehlt das Feld, lautet
   der Grund `pruefsumme_fehlt`. Die Summe hängt nur am Inhalt, nicht an der
   Schreibweise: Einrückung und Reihenfolge der Schlüssel dürfen sich ändern.
3. **Das Probelesen.** Noch in der Transaktion baut der Dienst aus dem neuen
   Bestand, was Wirt-Ansicht, Küche und Bildschirm sehen – samt der Meldung,
   die danach an die offenen Geräte geht –, und liest die zugesperrten Tage
   und die gesperrten Zeiten.
   Scheitert das (Grund `bestand_unlesbar`), rollt er alles zurück. Das
   fängt Inhalte, die der Form nach stimmen und mit denen er trotzdem nicht
   arbeiten kann – etwa ein Menüplan ohne Inhalt. Es ist ein Fangnetz, keine
   vollständige Prüfung: Nicht probegelesen werden das Programm der Abende,
   die angemeldeten Geräte des Hauses und die Karte beim Bestellen.

Warum die Prüfsumme: Form und Probelesen sehen nicht jeden Inhalt. Eine von
Hand veränderte Datei kann beides bestehen und den Dienst später an einer
Stelle stören, die beim Einspielen niemand gelesen hat. Die Gegenprüfung der
Generalprobe fand in drei Runden jedes Mal eine tiefere solche Stelle. Was
der Dienst unverändert zurückbekommt, hat er dagegen schon einmal gelesen.

**Eine Datei ohne Prüfsumme** – jede, die vor dem 22.12.2026 gezogen wurde –
oder eine bewusst bearbeitete spielt der Dienst nur auf ausdrücklichen Wunsch
ein: `…/api/sicherung?ersetzen=1&ohne-pruefsumme=1`. Das ist der Ausnahmeweg
für ein altes Backup im Notfall; besser ist, vorher eine frische Sicherung zu
ziehen. Dann gelten Schritt 1 und 3, und anstelle der Prüfsumme vergleicht der
Dienst, was in einer Zeile doppelt steht: Kennung, Tag und Adresse führt er
einmal als Spalte und einmal im Inhalt. **Es gilt immer die Spalte.** Wer von
Hand nur den Inhalt ändert, bekäme also stillschweigend nicht, was er wollte –
deshalb weist der Dienst die Datei zurück, zum Beispiel mit dem Grund
`reservierungen_0_id_widerspruch`: Tabelle, Zeile (die erste ist 0), Spalte.
Beide Stellen angleichen oder die Zeile ganz entfernen. Eine unveränderte
Sicherung mit gültiger Prüfsumme weist der Dienst aus diesem Grund nie ab.
Steht so eine Zeile schon im Bestand, arbeitet der Dienst trotzdem damit, weil
überall die Spalte gilt; wird sie das nächste Mal gespeichert, stimmt auch der
Inhalt. Auf dem Testdienst nennt sie die Generalprobe (`npm run generalprobe`),
im Echtbetrieb meldet sie niemand.

Die Antwort sagt, was galt und was noch offen ist:

| Feld | Bedeutung |
|---|---|
| `eingespielt` | Zeilen je Tabelle **in der Datei**. Ob sie im Dienst stehen, zeigt erst eine neue Sicherung danach: ihre Zeilenzahlen mit diesen vergleichen. Weniger bei `newsletter` oder mehr bei `sperrliste` und `terminstopp` ist richtig – das sind die Widersprüche von oben |
| `pruefsumme` | `stimmt` oder `nicht geprueft` |
| `geraete` | `verstaendigt`; bei `nicht verstaendigt` ist der Bestand trotzdem eingespielt, die offenen Geräte zeigen ihn erst nach dem Neuladen |

Antwortet der Dienst mit 500 und dem Grund `fehler`, ist die Transaktion
zurückgerollt, der alte Bestand steht noch da. Bei einer von Hand bearbeiteten
Datei zuerst nach einer doppelten Zeile suchen: zweimal dieselbe Kennung in
einer Tabelle nimmt die Datenbank nicht an (nur bei `newsletter`, `sperrliste`
und `terminstopp` stört sie nicht). Bei einer unveränderten Datei ist es ein
Fehler im Dienst.

Eine Datei, die der Dienst selbst geschrieben hat und die unverändert
zurückkommt, ist damit einspielbar. Geheimnisse sind nicht in der Datei –
weder die aus Cloudflare noch die Tabelle `geheimnisse`. Die
Datei enthält **Gästedaten** – seit Version 2 auch die Gastprofile, in denen
eine freiwillig genannte Unverträglichkeit stehen kann. Deshalb: nicht ins
Repository, nicht per Mail, nach Gebrauch löschen. **Von einem wöchentlichen
Backup nur die neueste Datei behalten** und die vorige löschen, sobald die neue
da ist: Eine Sicherung hält fest, was der Dienst danach löscht. Hebt man sie 30
Tage auf, steht ein Gast darin bis zu 60 Tage nach seinem Termin – die Seite
sagt aber „spätestens 30“. Dass es solche Kopien gibt und wie lange, gehört auf
die Datenschutzseite, bevor jemand regelmäßig sichert; dort steht davon noch
nichts (entscheidet das Haus).

**Cloudflare führt selbst einen Verlauf.** Die Datenbank des Dienstes lässt sich
laut Anbieter auf jeden Stand der letzten 30 Tage zurücksetzen („point in time
recovery“); wie man das abstellt, sagt die Dokumentation nicht. Für den Notfall
ist das ein zweites Netz: Einen Knopf dafür gibt es nicht, der Dienst müsste es
im Code anstoßen. Für den Datenschutz heißt es, dass auch Gelöschtes dort noch
bis zu 30 Tage liegt – auch das gehört in dieselbe Entscheidung.

**Version 2 (22.12.2026):** Bis dahin fehlten `terminstopp` und
`gastprofile` in der Datei. Bei einem Umzug in ein anderes Konto wären die
Widersprüche gegen Terminhinweise und die Gastprofile verloren gegangen.
Eine ältere Datei (Version 1) lässt sich weiter einspielen: Sie ersetzt sechs
Tabellen, ergänzt die siebte (`sperrliste`) und rührt die beiden anderen nicht
an. `npm run ci` vergleicht
seither die Tabellen des Dienstes mit denen der Sicherung – eine neue Tabelle
ohne Sicherung fällt sofort auf. Empfehlung: einmal wöchentlich sichern (ein Cron-Job auf
irgendeinem Rechner mit dem Hausschlüssel genügt).

**Fristen** (so steht es auf der Seite, so tut es der Dienst):

| Was | Wie lange |
|---|---|
| Reservierungen, Bestellungen | bis zum 30. Tag nach dem Termin |
| Anfragen (Feste, Catering, Agentur) | 90 Tage |
| Warteliste Mittag | bis der Tag vorbei ist; ein Tag weiter voraus, als sich online buchen lässt, fällt beim nächsten Aufräumen heraus |
| Warteliste Abend | bis der Abend vorbei ist; kennt der Dienst das Datum nicht oder liegt es mehr als zwei Jahre voraus, 60 Tage |
| Newsletter, Anmeldung nicht bestätigt | 30 Tage |
| Newsletter, bestätigt | bis zur Abmeldung. Je Adresse eine Zeile, darin bis zu zwei Anmeldungen (Mittagskarte, Termine); abmelden löscht die ganze Adresse |
| Gastprofile | zwei Jahre nach dem letzten Besuch |
| Papierkorb von „Tag leeren“ | 15 Minuten, dann lässt er sich nicht mehr zurückholen |
| letzte Meldung an die Geräte des Hauses | 20 Minuten |
| Brevo-Schlüssel einer Prüfung, auf die niemand umgestellt hat | 2 Stunden |
| `sperrliste`, `terminstopp`, `zahlen` | bleiben – Fingerabdrücke und Tagessummen, keine Namen |

Gelöscht wird einmal in der Nacht. Was nur Minuten oder Stunden gilt, benutzt
der Dienst danach nicht mehr; aus dem Speicher fällt es beim nächsten
Aufräumen.

**Das nächtliche Aufräumen** gehört zum Dienst und braucht keinen Zeitplan: Er
stellt sich selbst einen Wecker (Durable Object Alarm) auf drei Uhr UTC – im
Haus vier Uhr, im Sommer fünf –, und jeder Lauf stellt den nächsten. Jeder
Schritt läuft für sich – eine unlesbare Zeile an einer Stelle hält die anderen
Fristen nicht auf; im Protokoll steht dann „Aufraeumen: … ist gescheitert“.
Steht in der Spalte `tag` etwas anderes als ein Tag in der Form 2027-01-31,
bleibt die Zeile liegen; der Dienst schreibt so etwas nicht mehr.

- **Bis 22.12.2026 lief es im Betrieb fast nie.** Jede Buchung, jeder Laufgast
  und jede Bestellung stellte denselben Wecker wieder auf „in 24 Stunden“.
  Solange an jedem Tag jemand buchte, kam er nie zum Klingeln: Die Listen
  zeigten Abgelaufenes nicht mehr, gespeichert blieb es. Im Echtbetrieb gilt
  das, bis dieser Stand dort ausgerollt ist.
- **Der erste Lauf nach dem Ausrollen löscht alles auf einmal**, was über
  seiner Frist liegt. Das ist gewollt. Man sieht es an zwei Zahlen des Hauses:
  Das Protokoll je Gericht und die Mengen auf dem Küchenzettel rechnen aus den
  gespeicherten Bestellungen, danach also aus höchstens 30 Tagen. Die
  Monatszahlen bleiben, sie stehen in einer eigenen Tabelle ohne Namen.
- **Vor dem ersten Ausrollen eine Sicherung ziehen**, danach die Zeilenzahlen
  vergleichen und die Datei löschen.
- **Nach jedem Ausrollen den Speicher einmal wecken**
  (`curl https://<dienst>/api/hinweis`): Der Dienst stellt den Wecker, sobald
  sein Speicher das erste Mal gebraucht wird. `/api/gesundheit` genügt nicht,
  diese Antwort kommt ohne den Speicher aus. Im Echtbetrieb wecken ihn die
  Zeitpläne und jeder Seitenbesuch ohnehin; der Testdienst hat keine Zeitpläne.

**Gastprofile:** Die Reservierungsseite fragt seit 23.08.2026 nicht mehr
danach, und seit 22.12.2026 legt auch der Dienst über eine Buchung keines
mehr an und ändert keines. Bis dahin nahm er den Wunsch (`profil` in der
Buchung) weiter an, wenn ihn jemand von Hand mitschickte: wer die Adresse
eines Gastes nannte, konnte dessen Besuche hochzählen und die gespeicherte
Unverträglichkeit überschreiben – ohne jeden Nachweis. Profile, die es schon
gibt, bleiben: Das Haus sieht sie in der Wirt-Ansicht an der Reservierung,
nach zwei Jahren ohne Besuch fallen sie weg. `POST /api/gast` ist öffentlich
und dient nur dem Widerruf (`widerruf: "alles"` oder `"gesundheit"`): die
Antwort ist immer dieselbe und nennt nie den Inhalt eines Profils. Bis
22.12.2026 gab dieser Weg jedem, der die Adresse eines Gastes nannte, dessen
Besuchszahl und Unverträglichkeit zurück. Der Widerruf verlangt weiterhin
keinen Nachweis – wer eine Adresse kennt, kann das Profil dazu löschen
lassen. Ob der Baustein bleibt, entscheidet das Haus; wer ihn wieder
einschaltet, braucht zuerst eine Bestätigung der Adresse (die Bausteine
liegen in `server/src/gast.mjs`, der Dienst ruft sie beim Buchen nicht mehr
auf).

**Testdaten – und Löschen auf Wunsch eines Gastes:** Namen mit `TEST` sind
Testdaten. Die Wirt-Ansicht kann einzelne Einträge der Wartelisten und
Anfragen entfernen. „Tag leeren“ gilt nur für heute: Es löscht die
Reservierungen des Tages und hakt die offenen Bestellungen ab, gelöscht werden
diese erst nach ihrer Frist. **Eine einzelne Reservierung** löscht „Entfernen“
in der Liste der Profi-Ansicht (`/tischplan/profi.html`). Für **eine einzelne
Bestellung** gibt es noch keinen Knopf. Der Dienst kann beides, mit dem
Hausschlüssel:

```bash
# die id steht in GET /api/stand (Reservierung: parties, Bestellung: takeaway)
curl -X POST -H "x-haus-token: $T" -H "content-type: application/json" \
     --data '{"art":"entfernen","id":"<id>"}' https://<dienst>/api/aktion
curl -X POST -H "x-haus-token: $T" -H "content-type: application/json" \
     --data '{"art":"entfernen","id":"<id>"}' https://<dienst>/api/takeaway/aktion
```

Die Antwort auf den ersten Befehl enthält den ganzen Stand, also auch Namen und
Kontakte anderer Gäste: nicht weiterleiten. `"grund":"unbekannt"` heißt: Unter
dieser Adresse gibt es die Kennung nicht – schon gelöscht, vertippt oder die
falsche der beiden Adressen. Erledigt ist der Wunsch erst, wenn der Eintrag in
`GET /api/stand` fehlt. **Eine einzelne Newsletter-Anmeldung** kann das Haus
nicht löschen, das geht nur über den Abmeldelink in jeder Mail.

Vor dem echten Start entweder so entfernen oder eine Sicherung ziehen, die
`TEST`-Zeilen herausnehmen und sie mit `&ohne-pruefsumme=1` einspielen – die
Prüfsumme passt nach dem Bearbeiten absichtlich nicht mehr.

---

## 7. Die fünf Zeitpläne

Alle in UTC; **die Hausuhr (Europe/Vienna) entscheidet im Code**, welcher
Lauf was tut. Deshalb stehen für Sommer- und Winterzeit je zwei Stunden.

| Eintrag | Hauszeit | Was |
|---|---|---|
| `15 5 * * 1`, `15 6 * * 1` | Montag 07:15 | Wochenkarte an die Abonnenten – nur, wenn seit dem letzten Versand eine neue Karte kam |
| `*/15 8-12 * * 1-5` | Mo–Fr 10:00–14:45 | Tischerinnerungen (Push/Mail) vor der Reservierung |
| `0 4,5,6,7,10,11 * * *` | 06:00 · 08:00 · 12:00 | 06:00 und 12:00 Termine/Wartelisten beim Ticketdienst auffrischen; 08:00 Tageszettel an `WIRT_MAIL` (`veranstaltungen@`) |
| `0 13,14,18,19 * * 5` | Freitag 15:00 · 20:00 | 15:00 Wochenbericht; 20:00 Entwurf der nächsten Wochenkarte anlegen |

Mehr als fünf geht auf der Gratisstufe nicht. Braucht es einen weiteren
Zeitpunkt: **eine weitere Stunde in einen bestehenden Eintrag** schreiben und
im Code nach Hauszeit verzweigen (so wurde 06:00/12:00 gelöst).

---

## 8. Termine und Ticketdienst

- **Neue Abende kommen von selbst** (seit 30.09./01.10.). Ticketist hat keine
  öffentliche Liste je Veranstalter. Die eigenen Eventseiten des Hauses
  (`QUELLSEITEN` in `ticketist.mjs`: `wirtschaft-dornbirn.at/event/` samt
  Blätterseiten `/page/N/`, `eugen.family/event/`) verlinken aber jeden Abend
  auf `ticketist.io/events/<kennung>`. `entdecke()` liest diese Listen –
  Blätterseiten **jedes Mal**, einzelne Abendseiten nur einmal (Merker
  `quellSeiten`). Der Dienst ruft das um 06:00, 12:00 und beim Knopf „Jetzt
  nachsehen“ auf und merkt neue Kennungen in `eigeneKennungen` vor.
  Was das Haus in der Wirt-Ansicht wieder entfernt, merkt er in
  `entfernteKennungen` und nimmt es von dort nicht noch einmal auf (seit
  23.12.2026); über den Link lässt es sich jederzeit wieder aufnehmen.
  **Achtung Domainumzug:** Wird `wirtschaft-dornbirn.at` unsere Seite, gibt
  es `/event/` nicht mehr – dann `QUELLSEITEN` anpassen (eugen.family bleibt,
  oder eine Ticketist-Verwaltungsschnittstelle, falls verfügbar).
- **Abgleich:** Nach jeder Suche prüft der Dienst, ob jede gefundene Kennung
  gelesen ist; fehlt eine zwei Durchgänge lang, kommt **eine** Push-Meldung.
  Ergebnis in der Wirt-Ansicht über den Abenden. Von außen prüft
  `npm run check:live` (Eventseiten gegen Dienst und Live-Seite) – täglich gegen
  06:30 Wien, in der Sommerzeit 07:30, als GitHub-Workflow `termine-abgleich.yml`;
  schlägt er fehl, mailt GitHub dem Besitzer des Repositorys. Was das Haus selbst aus dem
  Programm genommen hat, zählt dabei nicht als fehlend; es steht nur als Hinweis
  da, solange eine Eventseite noch darauf verlinkt.
- **Pressefotos** neuer Abende: `npm run sync:termine` nutzt dieselbe Suche,
  lädt die Bilder (1200 px und `@2x` bis 3000×1500) und schreibt
  `termine.json`. Bis dahin zeigt die Kachel ein Ersatzbild.
- **Vorverkauf:** `salesStartAt` in der Zukunft = Zustand „Vorverkauf“
  (Kachel „vorverkauf ab …“), nicht „ausverkauft“.
- Feste Kennungen stehen weiter in `KENNUNGEN` (50, Stand 01.10.); dazu die,
  die der Wirt in der Wirt-Ansicht von Hand einträgt.
- Der Dienst liest jede Eventseite `ticketist.io/events/<kennung>` alle 12 h
  (`window.event` im Quelltext: Name, Datum, Ort, Bild, Beschreibung,
  Verkaufsschalter), `ticketist.io/api/events/<nummer>` für die verkauften
  Karten und seit 11.11.2026 `ticketist.io/api/ticket-categories?eventId=<nummer>`
  für Kategorien, Preise und freie Karten (`holeKategorien`). Ausverkauft =
  Schalter zu **oder** alle Kategorien 0 frei.
- **Preise** gibt Ticketist öffentlich heraus, samt Kategorien und freien
  Karten (nachgeprüft am 10.11.2026). Der Dienst liest sie mit den
  Eventdaten – je Abend spätestens alle 12 Stunden, wie die übrigen Angaben –
  und liefert sie über `/api/termine` aus; Eventseite und Startseite zeigen
  sie. `site/data/ticketist-preise.json` ist nur noch der **Rückfall**, wenn
  Ticketist nicht antwortet: erzeugt von `npm run sync:termine` aus derselben
  Schnittstelle, nicht von Hand (das Skript liest auch alle Abende neu, lädt
  Bilder nach `site/assets/events/ticketist/` und schreibt `termine.json`).
  Ändert das Haus Preise in Ticketist, übernimmt die Seite sie von selbst.
  Ein Zugang bei Ticketist ist dafür nicht nötig.
- Zwei Wege zu einem Abend („dinner & comedy“ + „comedy only“) werden am
  Namen erkannt (`gruppiere` in `ticketist.mjs`) und auf einer Kachel gezeigt.
- Vergangene Abende bleiben sieben Tage sichtbar („schon gelaufen“), dann weg.
- Die Event-Warteliste hängt am Ticketweg. Ob ein Weg ausverkauft ist,
  entscheiden – wo gelesen – die Kategorien zusammen mit dem Schalter
  (dieselbe Regel wie die Eventseite). Der sinkende Verkaufsstand bleibt ein
  Hinweis auf Stornierungen, gilt aber nur, wenn auch etwas frei ist; ohne
  gelesene Kategorien gelten die alten Regeln. Mails an Wartende verschickt
  der Wirt selbst.
  Doku: `event-warteliste.md`.

---

## 9. Mails und Push

- Versand über die Brevo-SMTP-API (`server/src/mail.mjs`). Prüfweg:
  `GET /api/mail/pruefung?email=<Adresse>` (Hausschlüssel) fragt den
  Zustellstatus bei Brevo ab; `GET /api/mail/domain` zeigt die Beglaubigung.
  Beide fragen das Konto, dessen Schlüssel im Dienst steht – bis der
  Schlüssel des Hauses hinterlegt ist, also das von Jonas. Maßgeblich für
  *Authenticate* ist die Anzeige im Brevo-Konto des Hauses.
- **Heutiger Absender, die private Adresse von Jonas, wird von
  Gmail/GMX/Outlook meist abgewiesen** (ihr Anbieter verlangt per DMARC
  `p=reject`, fremd versandte Mails abzuweisen). Stand der
  Lösung: Sarah hat das Brevo-Konto des Hauses angelegt und mit Markus die
  Einträge für `wirtschaft-dornbirn.at` und `eugen.family` bei Hetzner
  gesetzt (DKIM, `brevo-code`, SPF, DMARC; von außen geprüft am 10.11.2026,
  `mail-absender.md`). Es fehlt nur ein API-Schlüssel aus diesem Konto
  (Rechte: *Transactional email* All, *Account* Read/write), den Sarah
  selbst in der Wirt-Ansicht einfügt (haus → Mailversand, seit 15.11.2026) –
  nicht per Mail oder Chat. *Authenticate* für beide Domains erledigt der
  Dienst beim Prüfen: Steht eine Domain im Konto, ist aber nicht beglaubigt,
  ruft er `PUT /v3/senders/domains/{domain}/authenticate`; klappt das nicht,
  nennt er aus `GET /v3/senders/domains/{domain}` den fehlenden Eintrag. Nur
  die beiden Hausdomains, nie eine andere; angelegt oder gelöscht wird
  nichts. Der Dienst stellt Schlüssel, Hausabsender
  `willkommen@` und die Absender je Zweck gemeinsam um, erst nach bestandener
  Prüfung mit Testmails (§5). Umgekehrt versendete Brevo gar nichts.
  Unter „Mailversand“ steht danach, wann zuletzt verschickt wurde und woran
  es zuletzt scheiterte (nur die Art des Fehlers, nie der Text).
- Newsletter: zwei getrennte Listen (Wochenkarte, Termine), Double-Opt-in
  über `/newsletter/ja`, Abmeldung `/newsletter/weg`. Abonnenten liegen im
  Dienst (Tabelle `newsletter`), nicht bei Brevo.
- Push: VAPID-Paar; der öffentliche Teil steht in `wrangler.jsonc`, der
  private als Geheimnis. Neues Paar erzeugen ⇒ alle Geräte melden sich neu an.
- **Automatische Antworten an Gäste** (alle über Brevo, alle mit dem
  Absender aus `BREVO_ABSENDER`): Reservierung (mit Absage-Link und .ics),
  Takeaway (Bestätigung, später „fertig“), Anfrage Locations/Agentur
  (Bestätigung mit den Angaben, seit 01.10.), Event-Warteliste (Aufnahme,
  „wieder Karten“), Mittags-Warteliste („Tisch frei“), Newsletter
  (Double-Opt-in). Ohne Brevo-Schlüssel wird nichts verschickt, alles andere
  läuft – Anfragen und Reservierungen stehen trotzdem in der Wirt-Ansicht.
- **Brevo-Gratisstufe: 300 Mails am Tag.** Reicht für den Alltag; ein
  Newsletter an viele Abonnenten kann an einem Tag darüber gehen.
- Mails direkt an `willkommen@…` laufen nicht über den Dienst. Eine
  automatische Antwort für `willkommen@` hat das Haus abgelehnt
  (Hausentscheid B9, `mailadressen-entscheidung.md`).

---

## 10. Wirt-Ansicht und Probemodus

- Alltag: `/tischplan/wirt.html` (Reiter: heute · karte · warteliste · haus).
  Zugang über den Link mit `#k=<Hausschlüssel>`; das Gerät merkt sich den
  Schlüssel. Weitere Ansichten im selben Ordner: `kueche.html`, `uebersicht.html`,
  `zahlen.html`, `screen.html`, `profi.html`. Die Adresse `/tischplan/` allein öffnet
  den Tischplan in Zahlen (Quelle: `einrichten.html`).
- **Zugangsschutz heute = ein Link.** Wer ihn hat, ist drin. Nach dem
  Domainumzug: Cloudflare Access davor (`umzug-domain-plan.md`, §4), dann
  Hausschlüssel rotieren.
- **Testseite:** `https://probe-wirtschaft-dornbirn.pages.dev` ist immer
  Testbetrieb, auch in einem neuen Tab: eigener Testdienst, eigene Daten,
  keine Mail an Gäste, kein Push. Anzusehen ist es ihr seit 27.12.2026 nicht mehr,
  nur an der Adresse. Das ist der Link zum Herzeigen (`testumgebung.md`),
  veröffentlicht mit
  `npm run deploy:probeseite`. Die Kopie auf GitHub Pages spricht dagegen
  mit dem **echten** Dienst.
- **Probemodus:** jede Seite mit `?probe=1` öffnen ⇒ dieser Tab spricht den
  Probe-Dienst an (eigene Datenbank, keine Mail an Gäste). Gilt für den Tab, ein
  neuer Tab ist Echtbetrieb. **Man sieht einem Tab nicht an, ob er im
  Probemodus ist.** `window.WIRTSCHAFT_PROBE` in der Konsole sagt es.
- Tischautomatik ist in beiden Diensten **aus**: jede Onlinereservierung
  wird angenommen, „voll“ gibt es nur durch „Tag voll melden“ oder
  Zeitsperren in der Wirt-Ansicht. Bewusste Entscheidung, vor dem Start
  nochmals prüfen (`umzug-domain-plan.md`, §6).

---

## 11. Was regelmäßig zu tun ist – im Haus

| Wann | Was | Wo | Wenn es unterbleibt |
|---|---|---|---|
| jede Woche (bis Sonntag) | Wochenkarte der kommenden Woche eintragen oder den Freitag-Entwurf bestätigen | Wirt-Ansicht → karte | Der Dienst schreibt die alte Karte mit neuem Datum fort – Gäste sehen keine alte Woche, aber auch keine neue Gerichte |
| bei jedem neuen Abend | nichts – kommt von selbst; Abgleich-Zeile im Reiter warteliste prüfen | Reiter warteliste | – |
| nach neuen Abenden | `npm run sync:termine`, PR – bringt die Pressefotos | Repository | Kachel mit Ersatzbild |
| bei Anfragen | beantworten (auf die Mail an `uri@eugen.family` antworten), „erledigt“ | Wirt-Ansicht → haus → Anfragen | – |
| bei Preisänderungen | nichts – Preise in Ticketist ändern, die Seite übernimmt sie (spätestens nach 12 Stunden); die Rückfalldatei frischt `npm run sync:termine` mit auf | Ticketist | – |
| täglich mittags | Reservierungen und Bestellungen abarbeiten, Wartende verständigen | Wirt-Ansicht → heute | – |
| bei Bedarf | Tag voll melden, Zeiten sperren, Tag absagen | Wirt-Ansicht → heute / haus | Der Dienst nimmt weiter an |
| wöchentlich | Sicherung ziehen, danach die vorige Datei löschen (§6) | `GET /api/sicherung` | Kein Backup – oder Gästedaten, die es nicht mehr geben dürfte |

---

## 12. Störungen

| Symptom | Prüfen |
|---|---|
| Seite lädt, aber keine Termine / Reservierung geht nicht | `curl https://<dienst>/api/gesundheit` (erwartet `{"ok":true,…}`); Browser-Konsole: CORS-Fehler ⇒ Herkunft fehlt in `ALLOWED_ORIGINS` |
| Keine Mails | `GET /api/mail/pruefung?email=…`; Brevo-Konto: Absender beglaubigt? Geheimnisse gesetzt? Zeitpläne vorhanden (Deploy-Ausgabe)? |
| Wirt-Ansicht „Kein Dienst eingetragen“ / leer | Hausschlüssel im Gerät? (`localStorage['wirtschaft-haus-token']`); Einzeldatei neu gebaut nach Adressänderung? |
| Tageszettel/Wochenbericht bleiben aus | Zeitpläne zählen: `npx wrangler@4 deploy` neu ausführen und fünf `schedule:`-Zeilen sehen |
| Live-Logs | `cd server && npx wrangler@4 tail` (Echtbetrieb), `--env probe` |
| Alter Stand im Browser | `?v=`-Hash fehlt/alt ⇒ `npm run ci` nicht gelaufen; Cloudflare Pages nicht neu ausgerollt ⇒ `npm run deploy:seite` |

---

## 13. Wo was steht

| Dokument | Inhalt |
|---|---|
| **`uebergabe-wirtschaft.md`** | **Die Übergabe für Hannah und Wolfgang: Konten, sieben Etappen mit Rückweg, Domainumzug, Änderungen ohne KI** |
| **`startplan.md`** | **Die zehn Schritte bis zum Umzug im Januar 2027 der Reihe nach, mit jedem Klick und jedem Satz (für Jonas)** |
| **`was-noch-zu-tun-ist.md`** | **Wer bis wann was erledigt, damit die neue Seite im Januar 2027 unter der Domain erscheint** |
| **`adressen-schritt-fuer-schritt.md`** | **Welche Mail- und Internetadresse für den Umzug wo eingetragen wird, Schritt für Schritt** |
| **`generalprobe-januar-2027.md`** | **Ergebnis der Generalprobe, offene Entscheidungen, Ja-oder-Nein-Liste, Zugänge, Mailadressen, Zeitplan** |
| `generalprobe-januar-2027-pruefprotokoll.md` | Die technischen Belege dazu: Stände, Befehle, Funde, Reste |
| **`handbuch-haus.md`** | **Für Wolfgang und das Team: was das Haus selbst ändert, was automatisch passiert** |
| **`mail-domain-hosting-plan.md`** | **Welche Mailadresse wo hinterlegt ist, was bei einer Anfrage automatisch passiert, Domain, Hosting-Top-3, Plan für die nächsten Jahre** |
| **`mailadressen-uebersicht.md`** | **Welche Adresse wo hinterlegt ist, alle Mail-Szenarien (Absender, Antwort-an, Empfänger), Änderungsliste mit Ort/heute/neu, Datenhaltung** |
| `projektstand.md` | Gesamtübersicht, offene Entscheidungen |
| `uebergabe.md` | Übergabeprotokoll mit Abnahme und Belegen |
| `umzug-domain-plan.md` | Der Umzug auf `wirtschaft-dornbirn.at`, DNS, Access |
| `mail-absender.md` | Brevo-Beglaubigung, die vier DNS-Einträge |
| `adresse.md` | Cloudflare Pages, Veröffentlichung |
| `testumgebung.md` | Testseite, Probe-Dienst und Probemodus |
| `event-warteliste.md` | Wartelisten für Abende und Mittag |
| `abschaltung-alte-seiten.md` | Was an den alten Seiten hing, Weiterleitungen |
| `floorplan-model.md` | Tischplan-Datenmodell |
| `event-data.md` | Termine-Daten und Status |
| `launch-checklist.md` | Allgemeine Abhakliste; für Januar 2027 gilt die Liste in `generalprobe-januar-2027.md`, Abschnitt 10 |
| `docs/pdf/` | die Dokumente als PDF – neu bauen mit `node scripts/build-doku-pdf.mjs docs/<datei>.md docs/pdf/<Name>.pdf` (braucht nur Chrome) |
| **veraltet, nur Historie:** `README.md`, `onboarding-kollege.md`, `final-cloud-handoff.md`, `host-cockpit-architecture.md`, `claude-*.md` | Stand August, vor Dienst und Wirt-Ansicht |
