# Übergabe der Webseite an die „wirtschaft“

Stand 29. Dezember 2026. Für Hannah, Wolfgang und den Programmierer, der die
Seite betreut. Dieses Dokument erklärt in einfacher Sprache, wie die
„wirtschaft“ die Webseite, den Reservierungsdienst und alle Konten
übernimmt, wie die Seite auf **https://wirtschaft-dornbirn.at** umzieht –
und warum dabei nichts kaputtgehen kann.

---

## 1. Auf einen Blick

| | |
|---|---|
| **Ziel** | Die neue Seite steht unter `wirtschaft-dornbirn.at`. Alle Konten gehören der „wirtschaft“. Jonas hat danach keinen Zugang mehr. |
| **Wer übernimmt** | **Hannah** als Verantwortliche; die Konten gehören dem Haus (Brevo und GitHub hat **Sarah** Anfang November angelegt); ein **Programmierer** für die technischen Schritte; **Wolfgang** entscheidet und nimmt ab |
| **Dauer** | rund zwei Wochen, davon zwei bis vier Stunden echte Arbeit; der Rest ist Warten und Beobachten |
| **Kosten** | 0 € laufend für Seite, Dienst, Testseite und Mailversand (Gratisstufen von GitHub, Cloudflare, Brevo), heute und nach dem Umzug. Wie bisher: das Hetzner-Paket (Domain, Postfächer, alte Seite) und die Ticketist-Gebühren. Nach dem Umzug fällt das Hetzner-Paket nicht ganz weg, höchstens wird es kleiner |
| **KI nötig?** | Nein. Ein Browser reicht. Abschnitt 7 erklärt, wie ihr ohne KI Änderungen macht |
| **Grundsatz** | **Nichts wird überschrieben, bevor das Neue geprüft ist. Jeder Schritt hat einen Rückweg.** |

**Warum ihr keine Angst haben müsst.** Die alte WordPress-Seite wird nicht
gelöscht und nicht verändert. Sie bleibt auf dem Server bei Hetzner. Beim
Umzug ändert sich nur, **wohin der Name `wirtschaft-dornbirn.at` zeigt**.
Zeigt er auf die neue Seite und etwas stimmt nicht, zeigt er mit einem
Klick wieder auf die alte. Das dauert fünf Minuten. Vorher läuft die neue
Seite eine Zeit lang unter `neu.wirtschaft-dornbirn.at` (ab Etappe 5) – echt,
nur noch nicht unter der Hauptadresse –, und die alte Seite bleibt dabei
unberührt. Ohne Folgen ausprobieren lässt sich die Seite auf der Testseite
**https://probe-wirtschaft-dornbirn.pages.dev** (Abschnitt 6).

---

## 2. Was es gibt – die Bausteine

| Baustein | Was es ist | Wo es heute liegt | Wem es nach der Übergabe gehört |
|---|---|---|---|
| **Gästeseite** | Startseite, Termine & Tickets, Mittagstisch, Takeaway, Locations, Agentur, Impressum, Datenschutz | Cloudflare Pages (`wirtschaft-dornbirn.pages.dev`) | Cloudflare-Konto der „wirtschaft“, unter `wirtschaft-dornbirn.at` |
| **Reservierungsdienst** | nimmt Reservierungen, Bestellungen, Wartelisten, Anfragen an; schickt Mails; holt neue Abende | Cloudflare Worker im Konto von Jonas | Cloudflare-Konto der „wirtschaft“ |
| **Wirt-Ansicht** | das Werkzeug fürs Haus (heute · karte · warteliste · haus) | Teil der Gästeseite, geschützt durch den Hausschlüssel | mit der Gästeseite |
| **Quellcode** | alles oben, dazu die Anleitungen | GitHub, Konto von Jonas | GitHub-Konto der „wirtschaft“ (von Sarah angelegt) |
| **Mails** | Bestätigungen, Tageszettel, Anfragen | Brevo; der Dienst sendet noch über das Konto von Jonas | Brevo-Konto der „wirtschaft“ (von Sarah angelegt) |
| **Domain, Mailpostfächer, WordPress** | `wirtschaft-dornbirn.at`, `willkommen@…`, alte Seite, Gutscheine, Lieferservice | Hetzner, Konto der „wirtschaft“ | bleibt, wie es ist |
| **Tickets** | alle Abende mit Ticketkategorien und Preisen – der Dienst liest sie öffentlich mit | ticketist.io | bleibt, wie es ist |

---

## 3. Die Konten – wer was anlegt

Alle neuen Konten legt das Haus an, mit einer Adresse des Hauses, nicht
mit einer privaten. Entschieden am 27.10.2026:
**`veranstaltungen@wirtschaft-dornbirn.at`** – das Postfach besteht schon.
So hängt nichts an einer Person. Zweite Person mit vollem Zugang ist
**Sarah**. Brevo und GitHub hat Sarah Anfang November angelegt; offen ist
noch Cloudflare.

| Konto | Anlegen | Mit welcher Adresse | Was der Programmierer bekommt | Kosten |
|---|---|---|---|---|
| **GitHub** (Quellcode) | angelegt (Sarah); danach eine **Organisation** „wirtschaft-dornbirn“ (Free) | veranstaltungen@ | Mitglied der Organisation mit Rolle *Owner* | 0 € |
| **Cloudflare** (Seite, Dienst, später DNS) | zwei Wege, siehe Etappe 1 | veranstaltungen@ | Zugang mit der Rolle *Administrator* | 0 € |
| **Brevo** (Mails) | angelegt (Sarah), Free | veranstaltungen@ | nichts – den API-Schlüssel fügt Sarah selbst in der Wirt-Ansicht ein (Etappe 4); ein zweiter Benutzer kostet laut Brevo 9 € im Monat | 0 € (300 Mails am Tag) |
| **Hetzner** (Domain, Postfächer, WordPress) | besteht schon | – | nichts – die zwei Handgriffe dort macht das Haus selbst (Etappe 6, Teil B) | wie bisher |
| **ticketist.io** | besteht schon | – | nichts – Abende, Kategorien und Preise sind öffentlich, ein Zugang ist nicht nötig | wie bisher |

**Für jedes Konto, ohne Ausnahme:**

- **Zwei-Faktor-Anmeldung** einschalten (Code-App am Handy, z. B. Google
  Authenticator oder 1Password). Die Wiederherstellungscodes ausdrucken und
  im Büro ablegen.
- Passwörter in einem **Passwortmanager** des Hauses, nicht im Kopf einer
  Person.
- Mindestens **zwei Personen** mit vollem Zugang (Hannah und Wolfgang oder
  der Programmierer). Fällt einer aus, ist das Haus nicht ausgesperrt.

**Was Jonas überträgt – und wie**

| Was | Wie | Ergebnis |
|---|---|---|
| Quellcode mit Verlauf | GitHub → Repository → Settings → *Transfer ownership* an die Organisation | Repository gehört der „wirtschaft“, Verlauf und Anleitungen bleiben |
| Reservierungsdienst | lässt sich zwischen Cloudflare-Konten nicht verschieben; der Programmierer rollt ihn im neuen Konto **neu** aus | gleicher Code, neues Konto |
| Alle Daten (Reservierungen, Bestellungen, Wochenkarte, Wartelisten, Newsletter, Anfragen) | Jonas zieht eine **Sicherung** aus dem alten Dienst, der Programmierer spielt sie in den neuen ein | alles ist drüben, was bis zu diesem Moment gespeichert war. Was Gäste danach noch über alte Mails tun, wird nachgetragen (Etappe 3). Die Datei wird danach gelöscht |
| Geheimnisse (Hausschlüssel, Brevo-Schlüssel, Push-Schlüssel) | werden **nicht übertragen, sondern neu erzeugt** | Jonas' alte Schlüssel sind wertlos |

---

## 4. Der Ablauf in sieben Etappen

Jede Etappe hat ein Häkchen, einen Verantwortlichen und – wo nötig – einen
Rückweg. Bis Etappe 6 sehen Gäste keinen Unterschied.

### Etappe 1 · Konten anlegen (Sarah, ½ Stunde)

- [x] Haus-Adresse: `veranstaltungen@wirtschaft-dornbirn.at` – besteht bereits (27.10.2026)
- [x] GitHub-Konto angelegt (Sarah, Anfang November)
- [ ] Organisation „wirtschaft-dornbirn“; Programmierer eingeladen
- [ ] Cloudflare-Konto des Hauses. **Ohne dieses Konto kann die Domain nicht umziehen:** Cloudflare verlangt, dass Domain und Webseite im selben Konto liegen (Etappe 6). Zwei Wege führen dorthin:
  - **Für Januar 2027 empfohlen:** Jonas legt es in seiner eigenen Anmeldung als zweites kostenloses Konto an: Kontoname oben links → *Create Account* → Name „Wirtschaft Dornbirn“. Cloudflare erlaubt bis zu fünf zusätzliche. Dann lädt er `veranstaltungen@` als Mitinhaber ein: *Manage Account → Members → Invite members*, Umfang das ganze Konto, Rolle *Super Administrator - All Privileges*, *Create policy*, *Invite members*. So wartet niemand auf ein Ende der Feiertage, und das Haus hat vor dem Umzug vollen Zugang. Am einfachsten registriert sich Sarah vorher selbst mit `veranstaltungen@` auf dash.cloudflare.com und bestätigt die Mail. Sie sieht danach zwei Konten; gearbeitet wird nur in „Wirtschaft Dornbirn“.
  - Bis zur Übergabe hängt die Domain auch an der Anmeldung von Jonas. Deshalb braucht es vor dem Nameserver-Wechsel ein schriftliches Ja von Wolfgang. Nach der Übergabe nimmt das Haus Jonas unter *Members* heraus (*Remove member*). **Das Benutzerprofil von Jonas dafür nie löschen** (*Delete this user*): Die Anleitungen von Cloudflare widersprechen sich, ob dabei auch Konten verschwinden, und an diesem Konto hängt dann die Domain.
  - Oder Sarah legt es an: dash.cloudflare.com → *Sign up* mit `veranstaltungen@`, die eigene Mailadresse bestätigen (sonst lässt sich niemand einladen), dann *Manage Account → Members → Invite members* mit der Rolle *Administrator* für den Programmierer.
- [x] Brevo-Konto angelegt (Sarah, Anfang November); statt einer Einladung bekommt der Dienst einen API-Schlüssel aus diesem Konto (Etappe 4)
- [ ] Sarah oder Markus hat nachgesehen, dass der Zugang bei Hetzner für beide Stellen reicht: für die Einträge der Domain (console.hetzner.com → Projekt → *DNS*) und für die Nameserver (konsoleh.hetzner.com → *Produktübersicht* → Domain → *DNS* → *Nameserver ändern*). Nur öffnen, nichts ändern.
- [ ] Beim selben Besuch: Stimmen in konsoleH die **Inhaberdaten der Domain** (Firma, Anschrift, Telefon, Mailadresse)? Liegt Post von Hetzner oder nic.at unbeantwortet im Postfach? Seit 1. Oktober 2026 verlangt nic.at, die Vergabestelle für `.at`, auch bei bestehenden Domains eine Telefonnummer. Bleibt eine Aufforderung zur Prüfung 21 Tage lang ohne Antwort, schaltet sie die Domain ab: Webseite und Post sind dann weg. Eine Korrektur kommt vor dem Nameserver-Wechsel, nicht gleichzeitig. Fehlt nur die Telefonnummer, wird nur sie ergänzt. Die Mailadresse bleibt vorerst, wie sie ist: Zu einer neuen kann eine Bestätigungsmail von einem fremden Absender kommen, und wer sie übersieht, dem wird die Domain gesperrt.
- [ ] überall Zwei-Faktor an, Wiederherstellungscodes abgelegt

### Etappe 2 · Quellcode übernehmen (Jonas + Programmierer, ½ Stunde)

- [ ] Jonas überträgt das Repository an die Organisation
- [ ] Programmierer klont es, `npm run ci` läuft grün
- [ ] Programmierer verbindet Cloudflare Pages mit dem Repository
  (Cloudflare → Workers & Pages → *Create* → *Pages* → *Connect to Git*;
  Build-Befehl `npm ci && npm run ci`, Ausgabeordner `dist`, zwei
  Umgebungsvariablen: `NODE_VERSION = 22` und `PUBLIC_ENV = production`. Ohne
  die zweite baut Cloudflare den Testbau: Er sieht gleich aus, aber Google zeigt
  die Seite nach dem Umzug nicht an). **Ab jetzt
  veröffentlicht jede freigegebene Änderung von selbst** – das ist die
  Voraussetzung für Abschnitt 7.
- [ ] Die neue Seite läuft unter `<projekt>.pages.dev` im Konto der „wirtschaft“
- [ ] **Liegt die Domain dann schon auf `wirtschaft-dornbirn-haus`** (so ist es für Januar 2027 geplant), zieht sie noch einmal um, denn dieses Projekt lässt sich nicht nachträglich mit GitHub verbinden ([Cloudflare](https://developers.cloudflare.com/pages/get-started/direct-upload/)): Das verbundene ist ein neues. Zuerst kommt seine Adresse `https://<projekt>.pages.dev` in die **erste** Liste `ALLOWED_ORIGINS` (`server/wrangler.jsonc`), Dienst ausrollen, neue Adresse mit `check:umzug` prüfen. Dann im alten Projekt *Remove domain* und im neuen *Set up a custom domain*, zuerst mit `www`, dann mit der Hauptadresse. Dazwischen sehen Gäste ein paar Minuten lang eine Fehlermeldung, also am Abend nach der Küche.

### Etappe 3 · Dienst und Daten übernehmen (Programmierer, 1 Stunde)

Der alte Dienst bei Jonas läuft weiter, bis Etappe 6 vorbei ist. Gäste
merken nichts.

- [ ] Vor jedem Befehl in diesem Abschnitt steht die Kontonummer des Hauses (`CLOUDFLARE_ACCOUNT_ID=…`, siehe Etappe 5). Ohne sie legt `wrangler secret put` im falschen Konto stillschweigend einen zweiten, leeren Dienst an.
- [ ] Neue Geheimnisse erzeugt (`bash server/schluessel.sh`, Push-Schlüsselpaar, Brevo-Schlüssel)
- [ ] Alle Adressen in einem Zug umgestellt – erst Vorschau, dann mit `--schreiben` (Befehl unten)
- [ ] Dienst ausgerollt (`npx wrangler@4 deploy`, dann `--env probe`); **fünf Zeilen `schedule:`** in der Ausgabe
- [ ] Sicherung vom alten Dienst **zum Üben** eingespielt; danach aus dem neuen Dienst selbst eine Sicherung gezogen und die Zeilenzahlen verglichen
- [ ] `SEITE=https://neu.wirtschaft-dornbirn.at npm run check:umzug`: grün. Liegt die Domain noch nicht bei Cloudflare, geht dasselbe mit `https://wirtschaft-dornbirn-haus.pages.dev`.

Der Befehl zum Umstellen:

```bash
npm run umstellen -- --dienst https://wirtschaft-reservierung.<konto>.workers.dev \
  --probe https://wirtschaft-reservierung-probe.<konto>.workers.dev \
  --wirt-mail veranstaltungen@wirtschaft-dornbirn.at --anfrage-mail uri@eugen.family
# sieht gut aus? dann dasselbe mit --schreiben, danach npm run ci
```

**Der Bestand kommt ein zweites Mal, und nur das zählt.** Bis die Gäste den
neuen Dienst benutzen, buchen sie im alten. Was zum Üben eingespielt wurde,
ist dann veraltet. Deshalb unmittelbar vor diesem Moment, am besten nach dem
Mittag. Der Moment ist Etappe 6 Teil C – oder, falls die Domain schon
umgezogen ist, das Veröffentlichen der umgestellten Adressen.

- [ ] Neue Sicherung vom alten Dienst ziehen, einspielen, Zeilenzahlen vergleichen, sofort umstellen. Das Einspielen ersetzt alles, was im neuen Dienst steht, auch Testeinträge.
- [ ] Wirt-Ansicht mit neuem Schlüssel auf allen Geräten im Haus. Nicht früher: Bis dahin stehen neue Reservierungen nur in der alten.
- [ ] Danach einmal am Tag in die alte Wirt-Ansicht schauen und Absagen in der neuen nachtragen, bis die letzte dort gebuchte Reservierung vorbei ist. Links in schon verschickten Mails führen weiter zum alten Dienst (Betriebshandbuch, Abschnitt 6).
- [ ] In derselben Zeit einmal in der Woche die Abmeldungen aus dem alten Dienst nachtragen, das erste Mal vor dem ersten Montag um 07:15: Da geht die Mittagskarte hinaus, auch an jemanden, der sich über eine alte Mail gerade abgemeldet hat. Der Befehl steht im Betriebshandbuch, Abschnitt 6. Den Bestand dafür **nicht** noch einmal einspielen: Das löschte alles, was inzwischen im neuen Dienst gebucht wurde.

**Rückweg:** Solange Etappe 6 nicht erfolgt ist, nutzen Gäste den alten
Dienst. Die neue Umgebung kann man jederzeit verwerfen und neu aufsetzen.

### Etappe 4 · Mails richtig absenden (Programmierer + Sarah, ½ Stunde, dann warten)

Heute kommen die Mails von der privaten Adresse von Jonas. Deren Anbieter
verlangt, fremd verschickte Mails abzuweisen: Bei Gästen mit Gmail, GMX oder
Outlook kommt die Bestätigung deshalb oft gar nicht an. Danach kommen die Mails
vom Haus und werden als echt erkannt.

- [x] In Brevo: *Senders, Domains & Dedicated IPs → Domains → Add a domain* → `wirtschaft-dornbirn.at` **und** `eugen.family` (Sarah, Anfang November, ein Konto für beide – das des Hauses)
- [x] Die **vier Einträge, die Brevo anzeigt**, bei Hetzner eintragen (zwei
  `brevo…._domainkey`-CNAME, ein `brevo-code`-TXT, ein `_dmarc`-TXT) – für
  beide Domains gesetzt (Sarah mit Markus, Anfang November), von außen
  nachgeprüft am 10.11.2026. Kontoeigen ist nur der `brevo-code`: Gültig ist
  der aus dem Brevo-Konto der „wirtschaft“, der alte in `mail-absender.md`
  nicht mehr. DKIM, DMARC und SPF dort stimmen mit der Zone überein.
- [x] Den SPF-Eintrag **ändern, nicht verdoppeln**: `v=spf1 a mx include:spf.brevo.com ~all` – gesetzt, bei beiden Domains genau ein SPF-Eintrag
- [ ] **Bei `eugen.family` fehlen zwei Gegenstücke auf der Seite von Brevo** (`b1.eugen-family.dkim.brevo.com` und `b2.eugen-family.dkim.brevo.com`, zuletzt nachgesehen am 27.12.2026). Die Einträge bei Hetzner stimmen, Markus kann hier nichts tun. Erster Versuch, zehn Minuten: Sarah löscht in Brevo nur `eugen.family` und legt sie gleich neu an. Nach unseren Messungen entstehen diese Gegenstücke beim Anlegen; von Brevo bestätigt ist das nicht. Eine Stunde später nachsehen. Fehlen sie weiter, geht der fertige Text an den Brevo-Support. Beides steht Klick für Klick in `was-noch-zu-tun-ist.md`.
- [ ] **Das hält das Umstellen nicht mehr auf.** Seit 28.12.2026 verlangt die Wirt-Ansicht nur noch `wirtschaft-dornbirn.at` (sobald der Dienst mit diesem Stand ausgerollt ist). Fehlt `eugen.family`, kommen drei statt fünf Testmails. Was von `tickets@` und `uri@eugen.family` kommen soll, kommt vorerst von `willkommen@`; Antworten gehen trotzdem an die richtige Adresse. Der Dienst sieht jede Nacht nach und stellt den Rest von selbst um, sobald Brevo so weit ist. Sofort geht es mit dem Knopf **Jetzt nachsehen**.
- [ ] **Falls Brevo eine Marken-Subdomain verlangt** (Hinweis von Markus): nicht `mail` – das ist der Hetzner-Mailserver (A-Eintrag, Ziel des MX), und ein CNAME dort nimmt dem Haus die Post. Stattdessen `post` (`post.wirtschaft-dornbirn.at`, `post.eugen.family`). Für die Beglaubigung ist der Schritt nicht nötig: Beim Anlegen einer Domain bleibt das Feld *Branded subdomain* leer.
- [ ] **Zuerst die IP-Sperre ausschalten**, noch vor dem ersten Schlüssel: Brevo → Einstellungen → Sicherheit → Autorisierte IPs, bei *API keys*. Der Dienst läuft bei Cloudflare mit wechselnden Adressen, und neue Konten sperren solche Zugriffe oft von Anfang an. Nach 30 Tagen noch einmal nachsehen, sie kann sich von selbst einschalten.
- [ ] Im Brevo-Konto des Hauses einen **API-Schlüssel** erzeugen (Zugriff eingeschränkt: *Transactional email* All, *Account* Read/write) und ihn selbst in der Wirt-Ansicht einfügen: Reiter haus → **Mailversand** (Sarah, seit 15.11.2026 ohne Jonas; Anleitung `docs/mailversand-selbst-umstellen.md`). Nicht per Mail oder Chat. Grund: Der Dienst sendet heute über das Brevo-Konto von Jonas, und dort sind eure Domains nicht beglaubigt. Schlüssel statt Benutzerzugang, weil ein zweiter Benutzer laut Brevo 9 € im Monat kostet
- [ ] In der Wirt-Ansicht prüfen lassen: Der Dienst prüft den Schlüssel, beglaubigt beide Domains bei Brevo selbst (seit 15.11.2026 – der Klick auf „Authenticate“ in Brevo entfällt) und schickt von jeder der fünf Absenderadressen eine Testmail (von dreien, solange `eugen.family` fehlt). Sind alle angekommen und stimmt überall der Absender, **jetzt umstellen** – dann gelten auf einmal `willkommen@` als Hausabsender und die Absender je Zweck: `service@`, `veranstaltungen@`, `tickets@eugen.family`, `uri@eugen.family` (Hausentscheid, `docs/mailadressen-entscheidung.md`). Umgekehrt verschickte Brevo gar nichts mehr; deshalb lässt die Wirt-Ansicht nichts anderes zu
- [ ] `npx wrangler secret put WIRT_MAIL_KOPIE` im Ordner `server`, mit der Adresse von Jonas (Kopie von Tageszettel und Wochenbericht, Hausentscheid 03.11.2026). Vorbereitet, noch nicht gesetzt – bis dahin gibt es keine Kopie
- [ ] Probemail an eine eigene Gmail-Adresse: kommt im Posteingang an
- [ ] Jonas löscht `wirtschaft-dornbirn.at` **nicht** aus seinem eigenen Brevo-Konto. Beide Konten benutzen dieselben Gegenstücke bei Brevo; vielleicht verschwänden sie mit.

**Was das berührt:** nur neue Einträge und eine Ergänzung der SPF-Zeile.
Postfächer, WordPress und Webseite bleiben unverändert.

### Etappe 5 · Die neue Seite unter neu.wirtschaft-dornbirn.at (Programmierer, ½ Stunde; Hannah und Wolfgang schauen)

Die neue Seite läuft unter einer echten Adresse eurer Domain – die alte
Seite unter `wirtschaft-dornbirn.at` bleibt dabei genau so, wie sie ist.
Das ist keine Probe: Unter `neu.` läuft der echte Dienst, wer dort bucht,
hat gebucht. Ausprobieren ohne Folgen geht auf der Testseite (Abschnitt 6).
Bei Google taucht `neu.` nicht auf: diese Adresse ist dort gesperrt.

**Die Reihenfolge für Januar 2027:** zuerst Etappe 6, Teil A und B, dann diese
Etappe, dann Teil C. So muss bei Hetzner nur ein einziges Mal jemand etwas
ändern, und angeschaut wird genau das Projekt, das später die Domain bekommt.

- [ ] Im Cloudflare-Konto des Hauses das Projekt der Webseite anlegen und füllen (nur, wenn es das aus Etappe 2 noch nicht gibt). Es heißt anders als das bisherige, `wirtschaft-dornbirn-haus`: Ein Befehl im falschen Konto bricht dann ab, statt die falsche Seite zu überschreiben. Das bisherige Projekt `wirtschaft-dornbirn.pages.dev` bleibt bestehen. Die gedruckten QR-Codes und die Wirt-Ansicht auf den Geräten des Hauses zeigen dorthin.

```bash
npx wrangler@4 whoami   # zeigt beide Konten mit ihrer Nummer; fehlt das neue: npx wrangler@4 login
# einmal: das Projekt anlegen (führt eine KI den Befehl aus, gehört --force ans Ende,
# sonst legt Cloudflare statt eines Pages-Projekts einen Worker an)
CLOUDFLARE_ACCOUNT_ID=<Nummer des Hauses> npx wrangler@4 pages project create wirtschaft-dornbirn-haus --production-branch=main
# bei jeder Änderung: beide Projekte füllen
CLOUDFLARE_ACCOUNT_ID=<Nummer von Jonas> npm run deploy:seite
CLOUDFLARE_ACCOUNT_ID=<Nummer des Hauses> SEITENPROJEKT=wirtschaft-dornbirn-haus npm run deploy:seite
```

- [ ] Das neue Projekt gleich unter seiner eigenen Adresse prüfen: `SEITE=https://wirtschaft-dornbirn-haus.pages.dev npm run check:umzug` → grün. So ist es ganz geprüft, bevor die Domain bei Cloudflare liegt. Auch dort ist alles echt: Wer bucht, hat gebucht.
- [ ] **Ab jetzt steht vor jedem Veröffentlichen und Ausrollen die Nummer des Kontos.** Wrangler merkt sich sonst das zuletzt benutzte. Bis Etappe 7 geht jede Änderung an der Seite in beide Projekte. Der Dienst bleibt bis Etappe 3 im Konto von Jonas.
- [ ] Erst wenn die Domain bei Cloudflare auf *Active* steht und ihr Zertifikat ausgestellt ist (Etappe 6, Teil B): Cloudflare Pages → Projekt des Hauses → *Custom domains* → `neu.wirtschaft-dornbirn.at` hinzufügen.
- [ ] **Dabei das Umschalten und den Rückweg üben.** Der Eintrag `neu` steht seit Teil B als A `78.47.8.180` da, *DNS only*, genau wie die Hauptadresse. Hin: *Workers & Pages* → `wirtschaft-dornbirn-haus` → *Custom domains* → *Set up a custom domain* → `neu.wirtschaft-dornbirn.at` → *Continue* → *Activate domain*. Zwei Erfahrungsberichte aus dem Herbst 2026 sagen, dass Cloudflare den alten Eintrag dabei zeigt und nach der Bestätigung ersetzt. In der Anleitung steht das nicht, deshalb die Übung: aufschreiben, was wirklich erscheint. Dann der Rückweg wie in Teil C beschrieben, und noch einmal hin. Am Umzugstag sind es dieselben Handgriffe mit der Hauptadresse.
- [ ] `SEITE=https://neu.wirtschaft-dornbirn.at npm run check:umzug` → grün
- [ ] Hannah und Wolfgang klicken alles durch, am Handy und am Laptop:
  Startseite, Termine, eine Reservierung, eine Takeaway-Bestellung, eine
  Anfrage, Wirt-Ansicht. Testeinträge danach entfernen: Reservierungen in der
  Profi-Ansicht (`/tischplan/profi.html`, „Entfernen“ in der Liste), Anfragen
  in der Wirt-Ansicht. Eine Testbestellung als abgeholt abhaken; einen Knopf
  zum Löschen gibt es dafür noch nicht, sie fällt nach 30 Tagen von selbst weg.
- [ ] Freigabe durch Wolfgang

**Rückweg:** den Eintrag `neu` löschen, danach im Projekt *Remove domain*. Sonst ändert sich nichts.

### Etappe 6 · Umzug der Domain (Programmierer, mit Vorlauf)

Das ist der Schritt, vor dem ihr Respekt habt – deshalb in drei Teilen,
von denen nur der letzte sichtbar ist.

**Teil A – die Unterdomains absichern**

Heute zeigen alle Unterdomains (Gutscheine, Lieferservice, Tischreservierung
…) über einen **Platzhalter-Eintrag** auf `www`. Würde `www` umziehen, zögen
sie unbemerkt mit und wären kaputt. Deshalb zeigt in der neuen Liste bei
Cloudflare jeder dieser Namen selbst auf den alten Server `78.47.8.180`, auch der
Platzhalter. Das erledigt der Befehl `npm run zone:datei` in Teil B. Bei Hetzner
bleibt so ein einziger Schritt.

- [ ] Bei Hetzner eine **Sicherung der WordPress-Seite** anlegen (Backup in der Hetzner-Verwaltung)

**Teil B – die DNS-Verwaltung zu Cloudflare (unsichtbar, dann 1–2 Tage warten)**

Die Hauptadresse ohne `www` kann nur auf die neue Seite zeigen, wenn
Cloudflare die DNS-Verwaltung übernimmt (Vorgabe von Cloudflare). Der
Vorteil: das spätere Umschalten und Zurückschalten ist dann ein Klick.

Domain und Webseite müssen dafür **im selben Cloudflare-Konto** liegen, auch das
ist eine Vorgabe von Cloudflare. Deshalb geschieht dieser Teil im Konto des
Hauses, nicht in dem von Jonas.

- [ ] **Bei Hetzner alle Einträge der Domain sichern** (Sarah oder Markus): console.hetzner.com → Projekt → *DNS* → `wirtschaft-dornbirn.at` → *Actions* → *Edit zone file*. Den ganzen Text kopieren, in eine Datei legen und dem Programmierer schicken. Nichts ändern, nichts speichern. Von außen sieht man nicht alle Einträge, in diesem Text stehen sie. Die Datei bleibt bis zum Schluss aufgehoben, sie ist auch der Rückweg.
- [ ] Daraus die Datei für Cloudflare machen:

```bash
npm run zone:datei -- <Datei mit dem Text von Hetzner>
```

Der Befehl vergleicht den Text mit dem, was heute wirklich gilt, und bricht ab,
wenn etwas Bekanntes fehlt oder eine Zeile zerrissen ist. Sonst schreibt er jeden Eintrag so, wie
Cloudflare ihn einliest: Name ausgeschrieben, graue Wolke, fünf Minuten Merkdauer.
Am Schluss nennt er, wie viele Einträge es sind. Die Zahl aufschreiben.
Dabei hängt er die Unterdomains vom `www` ab (Teil A), legt `neu` für die Übung an
und lässt den toten Eintrag `news` weg. Was anders ist als bei Hetzner, zählt er auf.

- [ ] Im Konto des Hauses: *Domains* → *Onboard a domain* → `wirtschaft-dornbirn.at` ohne `www` → **Upload a DNS zone file** → *Continue* → Tarif *Free* → die Datei hochladen → *Continue to activation*. Nicht *Quick scan* nehmen, der Suchlauf findet nicht alles. Höchstens drei Wochen vor dem Nameserver-Wechsel: Wird die Domain 28 Tage lang nicht umgestellt, löscht Cloudflare sie dort wieder, und beim nächsten Anlegen gibt es zwei andere Namen.
  - Fehlt das Hochladen: *Manually enter DNS records* wählen und die Datei danach unter *DNS → Records → Import and Export* einlesen, den Haken bei *Proxy imported DNS records* **weg**. Nur in eine leere Liste einlesen. Was schon dasteht, ersetzt Cloudflare nicht, es stünde doppelt da.
- [ ] **Zählen: Bei Cloudflare stehen genau so viele Einträge, wie der Befehl genannt hat.** Einer mehr ist auch falsch, zum Beispiel aus einem versehentlichen *Quick scan*. Was nicht in der Datei steht, dort löschen.
- [ ] **Die Liste mit den Augen durchgehen: Bei jedem Eintrag steht „DNS only“** (graue Wolke), auch bei der Hauptadresse und `www`. Bei `mail` hieße die orange Wolke: Das Haus bekommt keine Post mehr. Der Vergleich im nächsten Punkt kann das noch nicht sehen: Solange die Domain wartet, antwortet Cloudflare auch bei oranger Wolke mit der richtigen Adresse.
- [ ] **Beide Seiten vergleichen, bevor irgendjemand umstellt.** Cloudflare beantwortet Fragen nach der Domain schon jetzt, sobald der Tarif *Free* gewählt ist und *Pending Nameserver Update* dasteht. Der Befehl fragt Hetzner und Cloudflare dasselbe und nennt jede Abweichung:

```bash
npm run check:zone -- <erster>.ns.cloudflare.com <zweiter>.ns.cloudflare.com --datei <Datei mit dem Text von Hetzner>
```

- [ ] Erst wenn dort „Alles gleich“ steht, bekommt Sarah die zwei Namen für den nächsten Schritt.
- [ ] Bei Hetzner die **Nameserver** auf die zwei von Cloudflare ändern (Sarah oder Markus): konsoleh.hetzner.com → *Produktübersicht* → Domain → *DNS* → *Nameserver ändern*. Alle drei alten müssen heraus, mischen geht nicht. Vorher aufschreiben, was unter „Zuständige DNS-Server“ steht: Das ist der Rückweg. Sonst dort nichts anklicken: Im selben Bereich liegen *Zone zurücksetzen* und *Zone löschen*, und beide löschen die Einträge, also den Rückweg. Der Handgriff dauert fünf Minuten. Bis es überall ankommt, können laut Hetzner und Cloudflare 24 Stunden vergehen. Am besten an einem Werktag am Vormittag: Bei manchen Endungen trägt der Support den Wechsel von Hand ein. Am 1. und 6. Jänner 2027 ist das Telefon von Hetzner nicht besetzt. Die Einträge bei Hetzner danach nicht löschen, sie sind der Rückweg.
- [ ] Sobald bei Cloudflare *Active* steht: denselben Vergleich noch einmal laufen lassen. Erst jetzt zeigt er auch eine orange Wolke.
- [ ] Nicht erschrecken: Hetzner schickt danach Mails wie „Deine DNS-Zone … hat eine falsche Delegierung und wird bald gelöscht“. Das ist nach dem Wechsel richtig so. Die Nameserver deswegen nicht zurückstellen. Nach 28 Tagen löscht Hetzner seine Liste. Wer später doch zurück will, legt sie dort mit dem aufgehobenen Text neu an (*Zone hinzufügen → Zonendatei importieren*).
- [ ] Wer die Nameserver geändert hat, bleibt zwei Tage erreichbar, oder eine Vertretung mit demselben Zugang. Nur dort geht es zurück.
- [ ] Markus Bescheid sagen: Einträge für `wirtschaft-dornbirn.at` gehören ab jetzt zu Cloudflare, bei Hetzner wirken sie nicht mehr. Soll er weiter welche setzen, lädt Sarah ihn dort mit der Rolle *DNS* ein. `eugen.family` bleibt bei Hetzner.
- [ ] 1–2 Tage beobachten: Mails kommen an und gehen hinaus; alte Seite, Gutscheine, Lieferservice und alte Tischreservierung gehen. Für Gäste ist nichts zu sehen. Weiter geht es erst, wenn unter *SSL/TLS → Edge Certificates* das Zertifikat auf *Active* steht, laut Cloudflare nach 15 Minuten bis 24 Stunden.
- [ ] In dieser Zeit **einschalten**: *SSL/TLS → Edge Certificates → Always Use HTTPS*. Er schickt jeden, der `http://` aufruft, auf die verschlüsselte Seite. Der alte Server macht das heute selbst. Ohne den Schalter sieht die neue Seite unter `http://` richtig aus, aber Programm, Reservierung und Bestellung gehen dort nicht: Der Dienst nimmt nur verschlüsselte Adressen an.
- [ ] In derselben Zeit **ausschalten**, was Cloudflare neuen Domains mitgibt. Es greift erst mit der neuen Seite, gehört aber vorher weg:
  - **Web Analytics** (im Konto: *Analytics → Web Analytics → Manage site*, auch im Projekt der Webseite unter *Metrics*): *Disable*. Bei neuen kostenlosen Domains ist es an und setzt ein Messskript in die Seite. Die Datenschutzseite verspricht das Gegenteil. **Diesen Schalter immer in Cloudflare selbst nachsehen:** Es gibt eine Einstellung, die Besucher aus der EU ausnimmt. Dann fehlt das Skript in Dornbirn, anderswo läuft es.
  - **Email Address Obfuscation** (*Security → Settings*): aus. Sonst ersetzt Cloudflare die Mailadressen auf der Seite durch einen Platzhalter. Impressum und Datenschutz sind davor zusätzlich im Quelltext geschützt.
  - **Bot Fight Mode** (*Security → Settings*): aus. Er setzt ein eigenes Skript in die Seite und kann die tägliche Programmprüfung mit einer Rückfrage aufhalten.
  - **Bot Preference Sync** (*Security → Settings*, bei den Regeln für KI-Programme): aus. Sonst setzt Cloudflare eigene Zeilen vor die `robots.txt`.
  - **Browser Cache TTL** (*Caching → Configuration*): auf *Respect Existing Headers*. Voreingestellt sind vier Stunden. So lange sähen Gäste ein ausgetauschtes Bild noch in der alten Fassung.

**Rückweg:** in konsoleH die drei Hetzner-Nameserver zurücktragen (Namen im Anhang).
Das kann bis zu einen Tag nachwirken. Für die Webseite allein braucht es das nie,
da genügt der schnelle Rückweg in Teil C.

**Teil C – Umschalten (an einem ruhigen Vormittag, nicht vor einem Event)**

**Am Tag selbst ist ein einziger Handgriff nötig:** Im Projekt des Hauses kommt die
Domain dazu. An der Seite und am Dienst wird dafür nichts umgestellt. Die Seite
entscheidet nach ihrem eigenen Namen, mit welchem Dienst sie spricht, und der
Dienst nimmt die neue Adresse schon heute an. Nur die Links in seinen Mails zeigen
noch eine Weile auf die bisherige Adresse, und die geht weiter. So bleibt auch der
Rückweg ein einziger Handgriff. Am 27.12.2026 ist genau das am eigenen Rechner im
Browser nachgespielt worden (`generalprobe-januar-2027-pruefprotokoll.md`).

*Spätestens am Vortag*

- [ ] In **beiden** Projekten liegt derselbe, freigegebene Stand, veröffentlicht mit den zwei Befehlen aus Etappe 5. Von da an bis nach dem Umschalten wird nichts mehr veröffentlicht.
  - Der Befehl baut die Seite so, dass Google sie unter `wirtschaft-dornbirn.at` zeigen darf. Unter den `pages.dev`-Adressen und `neu.` bleibt sie für Google gesperrt, damit sie dort nicht ein zweites Mal auftaucht.
  - Auch danach jede Änderung nur mit diesem Befehl veröffentlichen. Wer `npm run ci` laufen lässt und `dist/` von Hand hochlädt, lädt den Testbau hoch: die Seite sieht gleich aus, verschwindet aber nach und nach aus Google.
- [ ] **In keinem Mailprogramm des Hauses steht als Server die nackte Domain.** Steht dort `wirtschaft-dornbirn.at` oder `www.wirtschaft-dornbirn.at` statt `mail.…`, reißt die Verbindung mit dem Umschalten ab, denn dieser Name zeigt dann auf die neue Seite. Sarah oder Markus sehen auf jedem Gerät nach, auch bei Scanner und Kasse. Richtig ist `dedi2634.your-server.de` (derselbe Server, von außen gemessen am 29.12.2026): Nur dazu passt das Zertifikat der Postfächer. `mail.wirtschaft-dornbirn.at` geht nach dem Umzug weiter wie heute. Dasselbe gilt für FTP-Programme.
- [ ] Das Programm ein letztes Mal mit den alten Eventseiten vergleichen: `npm run check:live` → grün
- [ ] Danach den Pull Request für später vorbereiten: `npm run umstellen -- --seite https://wirtschaft-dornbirn.at --schreiben`, dazu in `server/src/ticketist.mjs` den Eintrag `https://wirtschaft-dornbirn.at/event/` aus `QUELLSEITEN` nehmen, `npm run ci`. **Freigegeben wird er erst nach dem Umschalten.** Verschiebt sich der Termin, bleibt er einfach liegen.
  - Schließt der **alte Lieferservice** am selben Tag (Wolfgangs Antwort auf Frage 3 im Blatt „Was noch zu tun ist“), gehören in denselben Pull Request die zwei Zeilen `/lieferservice` in `site/_redirects`: als Ziel `/takeaway` statt der alten Adresse, am Ende weiter `302`. Sonst schickt die neue Seite selbst Gäste dorthin, wo niemand mehr nachsieht. Eine `301` würde sich der Browser der Gäste merken, das stört beim Rückweg.
  - Der Befehl stellt zwei Dinge um: wohin die Links in den Mails zeigen (`GAESTE_SEITE`) und wohin die QR-Codes zeigen. Die neue Adresse nimmt er in die Liste der Adressen auf, die den Dienst ansprechen dürfen (`ALLOWED_ORIGINS`) – **was dort schon steht, bleibt stehen.** Deshalb gehen nach dem Umzug weiter: die Wirt-Ansicht unter `wirtschaft-dornbirn.pages.dev`, die das Haus heute benutzt, die gedruckten QR-Codes, die dorthin zeigen, und die Testseite.
  - Bis 22.12.2026 ersetzte der Befehl die ganze Liste. Das hätte die Wirt-Ansicht vom Dienst abgeschnitten, und `npm run ci` wäre danach rot gewesen. Gefunden und behoben im Trockenlauf der Generalprobe (`docs/generalprobe-januar-2027.md`); `npm run ci` lässt den Befehl seither jedes Mal auf einer Kopie laufen.

*Umschalten (Jonas oder Programmierer, 15 Minuten)*

- [ ] Nur wenn der Dienst schon im Konto des Hauses läuft: jetzt den Bestand ein zweites Mal übernehmen (Etappe 3)
- [ ] **Der Handgriff:** *Workers & Pages* → `wirtschaft-dornbirn-haus` → *Custom domains* → *Set up a custom domain* → `wirtschaft-dornbirn.at` → *Continue* → nachsehen, dass als neuer Eintrag ein CNAME auf `wirtschaft-dornbirn-haus.pages.dev` angezeigt wird → *Activate domain*. Dann dasselbe mit `www.wirtschaft-dornbirn.at`. Alles so, wie in Etappe 5 geübt. Steht dort nach 15 Minuten noch *Verifying*, stimmt etwas nicht: dann den Rückweg gehen und in Ruhe suchen.
- [ ] Eine Minute warten, dann `SEITE=https://wirtschaft-dornbirn.at npm run check:umzug` → grün. Der Befehl prüft auch, ob die sechs Schalter aus Teil B richtig stehen, und sagt sonst, welcher fehlt. Nur *Web Analytics* gehört zusätzlich in Cloudflare angesehen. Ist etwas rot, noch einmal laufen lassen, bevor jemand sucht.
- [ ] Startseite, eine echte Reservierung mit eigener Mailadresse, eine Bestellung, die Wirt-Ansicht. Kommt die Bestätigung an? Geht die Absage der Reservierung über den Link darin? Für die Bestellung gibt es keinen: der Küche Bescheid sagen und sie in der Wirt-Ansicht auf **Abgeholt** setzen.
- [ ] Gutscheine öffnen: gehen wie vorher. Der alte Lieferservice auch, solange er offen bleibt.

*Danach, am selben Tag*

- [ ] Das alte Reservierungsformular schließen, noch am Vormittag. Es bleibt sonst unter `tischreservierung.wirtschaft-dornbirn.at` offen, und dort sieht ab jetzt niemand mehr nach. Am einfachsten im alten System selbst. Hat niemand den Zugang: bei Cloudflare den Eintrag `tischreservierung` auf die orange Wolke stellen und eine *Redirect Rule* anlegen, nur für die Startadresse (`/`), Ziel `https://wirtschaft-dornbirn.at/tischreservierung`. Offene Buchungen ab diesem Tag trägt Hannah am selben Vormittag in der Wirt-Ansicht nach (**+ reservierung eintragen**, dabei geht keine Mail an den Gast). Der neue Dienst kennt sie nicht und nimmt ohne Obergrenze an: Bis alle drinstehen, beide Listen zusammenzählen und rechtzeitig **Tag voll melden**.
- [ ] Schließt auch der alte Lieferservice: genauso, zuerst im alten System selbst, sonst bei Cloudflare mit dem Eintrag `lieferservice` und dem Ziel `https://wirtschaft-dornbirn.at/takeaway`.
- [ ] Google-Unternehmensprofil der Wirtschaft, noch am Vormittag: zuerst die heutigen Links fotografieren, sie gehören zum Rückweg. Dann Webseite, Speisekarte und vor allem den Link zum Reservieren auf die neuen Adressen stellen (Hannah, Liste in `adressen-schritt-fuer-schritt.md`). Das alte Buchungssystem bleibt erreichbar. Zeigt das Profil weiter dorthin, landen Reservierungen dort, wo niemand mehr nachsieht.
- [ ] Den vorbereiteten Pull Request freigeben und wie immer **zuerst den Dienst ausrollen**, mit der Nummer des Kontos, in dem er liegt. In der Ausgabe stehen fünf Zeilen `schedule:`. Danach im selben Ordner `npx wrangler@4 secret list`: `HAUS_TOKEN`, `BREVO_KEY`, `BREVO_ABSENDER` und `VAPID_PRIVAT` müssen dastehen. Dann die Seite in **beide** Projekte veröffentlichen.
- [ ] Jedes Gerät des Hauses einmal unter `https://wirtschaft-dornbirn.at/tischplan/wirt.html` anmelden, zuerst das, auf dem der Service die Bestellmails liest. Der Link in diesen Mails führt ab jetzt dorthin, und der Hausschlüssel ist je Adresse gespeichert. Lesezeichen und App-Symbole der Testseite dabei löschen: Sie sieht genauso aus.
- [ ] `npm run check:live` und `npm run check:uebergabe` → erledigt sind die Seite unter der eigenen Domain, die QR-Codes, die Quelle neuer Abende und die Mailadressen. Offen bleiben darf nur, was bewusst später kommt: die alten Adressen in `ALLOWED_ORIGINS` (Etappe 7) – und der Dienst im Konto des Hauses, falls Etappe 3 erst nach dem Umzug der Domain stattfindet.
- [ ] QR-Codes neu erzeugt (passiert beim `npm run ci`) – **erst jetzt** neue Faltkarten drucken. Die alten Karten gehen weiter, solange es das Pages-Projekt gibt und seine Adresse erlaubt bleibt.

**Wann zurück?** Gehen Reservierung oder Bestellung 30 Minuten nach dem
Umschalten nicht, geht es ohne Diskussion zurück. Gesucht wird danach in Ruhe.

**Rückweg (5 Minuten):** in Cloudflare unter *DNS → Records* zuerst die Einträge
`@` und `www` ändern: *Edit*, *Type* auf A, `78.47.8.180`, *DNS only*, *Save*. Lässt
sich die Art nicht ändern, den Eintrag löschen und sofort als A neu anlegen. Erst
danach im Projekt bei beiden Adressen *Remove domain*. Umgekehrt sähen Gäste eine
Fehlermeldung. Die alte WordPress-Seite ist nach etwa fünf Minuten wieder da, denn
sie wurde nie angefasst. Die Wirt-Ansicht merkt davon nichts: sie läuft
unter `wirtschaft-dornbirn.pages.dev` weiter. Das Zertifikat der alten Seite, ihr
Ausweis für die verschlüsselte Verbindung, gilt bis **3. März 2027**. Nach dem
Umschalten kann Hetzner es nicht mehr verlängern: Ein Rückweg nach diesem Tag
braucht zuerst ein neues.

**Hat das Haus schon umgestellt,** gehört auch das zurück, am selben Tag. Die alte Seite
kennt `/tischreservierung`, `/takeaway`, `/mittagskarte`, `/events` und
`/tischplan/wirt.html` nicht, sie antwortet dort „nicht gefunden“ (nachgesehen am
29.12.2026). Jonas schreibt in die Gruppe: „Wir sind zurück auf der alten Seite.“
Danach:

- Hannah stellt die alten Links bei Google, Instagram und Facebook wieder ein, wie auf den Fotos.
- Das alte Reservierungsformular und der alte Lieferservice gehen wieder auf. Wurden sie mit einer *Redirect Rule* geschlossen, wird die Regel gelöscht.
- Das Haus öffnet die Wirt-Ansicht wieder unter `https://wirtschaft-dornbirn.pages.dev/tischplan/wirt.html`. Dort steht alles, was Gäste inzwischen gebucht haben, und es gilt.

Ist der Dienst schon ausgerollt, gehört ein zweiter Schritt dazu, ohne Eile: den Pull Request des Umstellens zurücknehmen (`git
revert`), `npm run ci`, Dienst neu ausrollen. Sonst zeigen die Links in den
Mails (Bestellbestätigung mit Abholstand, Warteliste, Wochenkarte) weiter auf
`wirtschaft-dornbirn.at` – und dort liegt nach dem Rückweg wieder die alte
Seite, die diese Adressen nicht kennt. Dasselbe gilt für Mails, die zwischen
Umschalten und Rückweg hinausgegangen sind.

### Etappe 7 · Abschluss (zwei bis vier Wochen später)

- [ ] Parallelphase ohne Störung: eine Wochenkarte, Tageszettel, Wochenbericht, echte Reservierungen, eine Anfrage, ein Wartelistenfall
- [ ] Wirt-Ansicht mit Anmeldung per Mail-Code absichern (Cloudflare Access, jetzt möglich, weil die DNS bei Cloudflare liegt)
- [ ] Jedes Gerät des Hauses öffnet die Wirt-Ansicht einmal unter der neuen Adresse (`https://wirtschaft-dornbirn.at/tischplan/wirt.html`): Hausschlüssel dort neu eingeben, Mitteilungen neu erlauben – beides gilt je Adresse.
- [ ] Erst danach, und wenn keine Faltkarte mit altem QR-Code mehr ausliegt: in `server/wrangler.jsonc` aus der **ersten** Liste `ALLOWED_ORIGINS` (echter Dienst) die Adressen `https://wirtschaft-dornbirn.pages.dev`, `https://wirtschaft-dornbirn-haus.pages.dev` und `…github.io` von Hand entfernen, `npm run ci`, Dienst ausrollen. `npm run check:uebergabe` zeigt den Punkt dann als erledigt. Der Umstell-Befehl nimmt bewusst keine Adresse heraus.
- [ ] Erst wenn die letzte im alten Dienst gebuchte Reservierung vorbei ist: seine Abmeldungen ein letztes Mal nachtragen (Betriebshandbuch, Abschnitt 6). Sonst bekäme weiter Post, wer sich dort abgemeldet hat.
- [ ] Jonas' Zugänge entfernt; danach alter Dienst und alte Seite in Jonas' Konto gelöscht; seine Sicherungsdateien gelöscht. Die alte Seite erst, wenn keine Faltkarte mit altem QR-Code mehr ausliegt.
- [ ] `www` auf die Hauptadresse umleiten, wie es die alte Seite macht: Cloudflare → *Rules → Overview → Create rule → Redirect Rule*, Vorlage *Redirect from WWW to root*, 301, *Preserve query string* an. Das geht schon am Umzugstag, sobald alles grün ist (zwei Minuten, danach `check:umzug` noch einmal). Für Gäste eilt es nicht: Bis dahin zeigt `www` dieselbe neue Seite. In der Wirt-Ansicht gilt die Anmeldung aber je Adresse. Wer sie einmal mit und einmal ohne `www` öffnet, steht scheinbar wieder vor der Anmeldung.
- [ ] Das zweimalige Veröffentlichen beenden: Sobald alle Geräte unter der neuen Adresse angemeldet sind, bekommt das bisherige Projekt nur noch eine Datei `_redirects` mit der Zeile `/* https://wirtschaft-dornbirn.at/:splat 301`. Die alten QR-Codes gehen damit weiter, und gepflegt wird nur noch das Projekt des Hauses.
- [ ] Die Testseite genauso weiterleiten, sobald niemand mehr darauf übt. Sie trägt keine Beschriftung: Wer den alten Link noch hat, hielte sie für die echte und reservierte dort ins Leere. Probieren geht danach auf der echten Seite mit `?probe=1`.
- [ ] Google Search Console mit dem Google-Konto des Hauses: die Domain bestätigen (ein TXT-Eintrag bei Cloudflare) und `https://wirtschaft-dornbirn.at/sitemap.xml` einreichen. Dort sieht man, ob Google die neuen Seiten findet.
- [ ] Den Eintrag `neu` entfernen (erst DNS, dann Cloudflare Pages → *Custom domains*). Er war nur zum Anschauen da.
- [ ] Im März, April und Mai einmal nachsehen, ob sich die Zertifikate der alten Unterdomains von selbst verlängert haben: Lieferservice (läuft bis 31.03.2027), Tischreservierung (29.04.2027), Gutscheine (28.05.2027). Hetzner macht das nur, solange ihre Einträge direkt auf den alten Server zeigen (graue Wolke); von Hand geht es seit August 2026 nicht mehr. Steht Mitte März beim Lieferservice noch das alte Datum, den Hetzner-Support fragen. Das Zertifikat der Postfächer gehört Hetzner und hängt nicht an der Domain.
- [ ] Unterschriften im Übergabeprotokoll (`uebergabe.md`)

---

## 5. Was mit der alten Seite passiert

- **WordPress bleibt auf dem Server bei Hetzner**, unverändert, nur nicht
  mehr unter `wirtschaft-dornbirn.at`. Auch die Anmeldung zum Bearbeiten der
  alten Seite ist nach dem Umschalten nicht mehr über die Domain erreichbar:
  Texte und Bilder, die das Haus noch braucht, bitte vorher holen. Wer sie irgendwann nicht mehr
  braucht, wechselt höchstens auf ein kleineres Paket – nicht vorher. Ganz
  weg fällt das Hetzner-Paket nicht: Die Postfächer bleiben dort, und
  Gutscheine und Lieferservice laufen dort weiter.
- **Gutscheine** (`gutscheine.wirtschaft-dornbirn.at`) und **Lieferservice**
  (`lieferservice.wirtschaft-dornbirn.at`) laufen weiter auf dem alten
  Server. Der neue Dienst gibt **keine** Bestellungen dorthin weiter: Was über
  die neue Seite bestellt wird, steht nur in der Wirt-Ansicht und in der Mail
  an `service@`. Bleibt der alte Lieferservice offen, müsst ihr also beide
  Listen ansehen.
- **Alte Links** auf Plakaten, Google oder gedruckten Karten führen auf die
  passende neue Seite. Alle 54 Adressen der alten Seite sind geprüft
  (`npm run check:umzug`). Die Adresse eines einzelnen Abends führt direkt
  zu diesem Abend.
- **Eine Entscheidung braucht es: woher kommen neue Abende?** Heute findet
  der Dienst neue Abende auf euren WordPress-Eventseiten. Nach dem Umzug
  gibt es diese Seiten unter der Domain nicht mehr. Drei Wege:
  1. **Link einfügen** (sofort möglich, 10 Sekunden je Abend): Wirt-Ansicht
     → warteliste → „Neuen Abend aufnehmen“ → Ticketist-Link einfügen.
  2. **Ticketist fragen**, ob es eine Liste aller Abende des Veranstalters
     als Schnittstelle gibt – dann wieder ganz automatisch. Empfohlen.
  3. Die WordPress-Eventseiten unter einer Unterdomain weiterpflegen – nur,
     wenn ihr WordPress ohnehin weiter nutzt.
  Der Programmierer stellt die Quelle in `server/src/ticketist.mjs`
  (`QUELLSEITEN`) entsprechend um; `npm run check:uebergabe` erinnert daran.

---

## 6. Die Testumgebung

| Was | Adresse | Wofür |
|---|---|---|
| **Testseite** | `https://probe-wirtschaft-dornbirn.pages.dev` | der Link zum Herzeigen und Ausprobieren: immer Testbetrieb, auch in einem neuen Tab – eigener Testdienst, eigene Daten, kein Push. Kein Gast bekommt von dort eine Mail. Jede liegt in der Wirt-Ansicht unter haus → Mailversand zum Ansehen. Sie sieht aus wie das Original, zu erkennen ist sie nur an der Adresse |
| **Probemodus** | jede Seite mit `?probe=1`, z. B. `…/?probe=1` | Reservieren, Bestellen, Anfragen ausprobieren, ohne dass etwas Echtes passiert: eigener Testdienst, keine Mail an Gäste |
| **Wirt-Ansicht im Probemodus** | `…/tischplan/wirt.html?probe=1` | sehen, was die Tests ausgelöst haben |
| **Umzugsprüfung** | `npm run check:umzug` | prüft jede alte Adresse, alle Hauptseiten, QR-Codes und den Dienst |

Auf der echten Seite (heute `https://wirtschaft-dornbirn.pages.dev`) ist ein
neuer Browser-Tab immer Echtbetrieb: Der Probemodus gilt nur in dem Tab, in
dem `?probe=1` geöffnet wurde. Die Testseite dagegen ist immer Testbetrieb.

Nicht zur Testumgebung gehören `neu.wirtschaft-dornbirn.at` – ab Etappe 5
die echte neue Seite, keine Probe – und die Kopie der Seite auf GitHub Pages:
Sie spricht mit dem echten Dienst und ist kein Testlink mehr.

---

## 7. Änderungen an der Webseite – ohne KI

Es gibt drei Wege, von leicht nach schwer. Für die ersten beiden braucht
ihr keinen Programmierer und keine KI.

### Weg 1 · Wirt-Ansicht – täglich, für alle im Haus

Hinweis ganz oben auf der Startseite („Am 24. Dezember geschlossen“),
Wochenkarte, Kein Mittag (Urlaub oder ein einzelner Tag), Tag voll, eigene
Termine. Alles wirkt sofort. Ausführlich im **Handbuch fürs Haus** (`handbuch-haus.md`).
Welche Mailadresse wo hinterlegt ist und wo alles laufen soll:
`mail-domain-hosting-plan.md`.

### Weg 2 · Einen Text auf der Seite ändern – im Browser, für Hannah

Für kleine Textänderungen, die nicht in der Wirt-Ansicht gehen (ein Satz
auf der Startseite, eine Überschrift bei Locations). Voraussetzung:
Etappe 2 ist erledigt.

1. github.com → Organisation → Repository → Ordner `site`.
2. Die Seite öffnen: `index.html` (Startseite), `events.html` (Termine),
   `tischreservierung.html`, `takeaway.html`, `feste-catering.html`
   (Locations), `agentur.html`, `impressum.html`.
3. Oben rechts den **Stift** („Edit this file“). Mit `Strg+F` / `Cmd+F` den
   alten Satz suchen. **Nur den Text zwischen den spitzen Klammern ändern**
   – nichts mit `<`, `>`, `class=` oder `"` anfassen.
4. „Commit changes …“ → **„Create a new branch and start a pull request“**
   wählen (nie direkt in `main`) → kurz beschreiben, was geändert wurde →
   „Propose changes“ → „Create pull request“.
5. Warten, bis unten **„All checks have passed“** (grün) steht. Das ist die
   automatische Prüfung: sie findet kaputte Seiten, bevor Gäste sie sehen.
6. „Merge pull request“ → „Confirm“. Nach zwei bis drei Minuten steht die
   Änderung auf der Seite.
7. **Rückgängig machen:** im zusammengeführten Pull Request auf „Revert“.

Wird die Prüfung rot: nicht zusammenführen, den Programmierer fragen.

### Weg 3 · Programmierer – alles andere

Neue Seiten, Bilder, Aufbau, Fehler. Jeder
Webentwickler kann das übernehmen; er braucht keine besonderen Werkzeuge
und keine KI. Alles, was er wissen muss, steht im Repository:

- `docs/betriebshandbuch.md` – wie alles zusammenhängt, wie man ausrollt
- `docs/uebergabe.md` – Übergabeprotokoll mit Abnahme und allen Fallen
- `npm run ci` vor jeder Änderung; Pull Request; grün; zusammenführen

Am besten beauftragt ihr ihn per Mail: Seite, Stelle (Screenshot), was
stattdessen dort stehen soll – ein Wunsch je Punkt.

**Preise und Ticketkategorien** der Abende brauchen keinen Programmierer:
Die pflegt ihr in Ticketist, und die Seite übernimmt sie von selbst,
spätestens nach zwölf Stunden.

---

## 8. Die Prüfwerkzeuge (für den Programmierer)

| Befehl | Was er prüft | Wann |
|---|---|---|
| `npm run ci` | baut alles und führt rund dreißig Prüfungen aus | vor jeder Änderung; läuft auch bei jedem Pull Request auf GitHub |
| `npm run check:umzug` (`SEITE=…`) | Hauptseiten, alle alten Adressen, QR-Ziele, Dienst nimmt die Seite an, die Schalter bei Cloudflare | Etappe 3, 5, 6 und nach jeder Domainänderung |
| `npm run zone:datei` | macht aus dem Text von Hetzner die Datei, die Cloudflare einliest | Etappe 6, Teil B |
| `npm run check:zone` | steht bei Cloudflare alles, was bei Hetzner steht? Vergleicht beide, bevor die Nameserver wechseln, und danach noch einmal | Etappe 6, Teil B |
| `npm run check:live` | stehen alle Abende der Eventseiten auf der Webseite? | läuft jeden Morgen auf GitHub, gegen 06:30, in der Sommerzeit 07:30; Mail bei Fehler |
| `npm run check:uebergabe` | was hängt noch an Jonas oder an Testadressen? | vor und nach jeder Etappe |
| `npm run umstellen` | stellt alle Adressen in einem Zug um (Vorschau ohne `--schreiben`) | Etappe 3 und 6 |

---

## 9. Notfallkarte – zum Ausdrucken

| Was passiert | Was tun |
|---|---|
| **Die Seite ist nach dem Umschalten weg oder falsch** | Rückweg Etappe 6 Teil C: in Cloudflare zuerst `@` und `www` auf A `78.47.8.180`, *DNS only*, dann die Custom Domains entfernen. Alte Seite ist in Minuten zurück. Sind Google, die alten Formulare und die Geräte schon umgestellt, auch das zurückstellen (steht dort) |
| **Gutscheine, Lieferservice oder alte Tischreservierung gehen nicht** | Der Platzhalter `*` oder die Unterdomain zeigt nicht mehr auf `78.47.8.180` – zurückstellen |
| **Mails ans Haus kommen nicht an** | MX-Eintrag und `mail.wirtschaft-dornbirn.at` müssen auf den alten Server zeigen und *DNS only* sein |
| **Gäste bekommen keine Bestätigung** | Spam-Ordner; Brevo-Domain beglaubigt? Die Reservierung gilt trotzdem und steht in der Wirt-Ansicht |
| **Online-Reservierung geht nicht** | Gäste telefonisch annehmen, in der Wirt-Ansicht „+ reservierung eintragen“; Programmierer: `curl <dienst>/api/gesundheit` |
| **Wirt-Ansicht fragt nach dem Schlüssel** | den Hausschlüssel eintippen und auf „Anmelden“ tippen; er gilt je Gerät und je Adresse |
| **Jemand hat den Link mit Schlüssel weitergegeben** | Programmierer erzeugt einen neuen Schlüssel |

---

## 10. Kleine Erklärung der Begriffe

| Begriff | Bedeutung |
|---|---|
| **Domain** | der Name `wirtschaft-dornbirn.at` |
| **DNS** | das Telefonbuch des Internets: sagt, welcher Server hinter einem Namen steht |
| **A-Eintrag** | „dieser Name zeigt auf diese Server-Nummer“ (z. B. `78.47.8.180`) |
| **CNAME** | „dieser Name zeigt auf einen anderen Namen“ |
| **Platzhalter `*`** | gilt für jede Unterdomain, die nicht eigens eingetragen ist |
| **TTL** | wie lange sich Geräte eine Antwort merken; bei Cloudflare ist das Umschalten in Minuten sichtbar |
| **Nameserver** | wer die DNS-Verwaltung macht (heute Hetzner, künftig Cloudflare) |
| **Repository** | der Ordner mit dem ganzen Code und seinem Verlauf, auf GitHub |
| **Pull Request** | ein Änderungsvorschlag, der erst nach der automatischen Prüfung übernommen wird |
| **Dienst** | das Programm hinter der Seite, das Reservierungen annimmt und Mails schickt |
| **Brevo** | der Mailversender für Bestätigungen und Newsletter |

---

## Anhang · Die DNS-Einträge heute (von außen gelesen, zuletzt am 28.12.2026)

Bei Hetzner (Nameserver `hydrogen.ns.hetzner.com`, `oxygen.ns.hetzner.com`,
`helium.ns.hetzner.de`), TTL meist 86400 Sekunden (ein Tag):

| Name | Typ | Wert | nach Etappe 6 |
|---|---|---|---|
| `wirtschaft-dornbirn.at` | A | `78.47.8.180` (WordPress) | Cloudflare Pages (setzt Cloudflare selbst) |
| `www` | A | `78.47.8.180` | Cloudflare Pages (setzt Cloudflare selbst) |
| `mail` | A | `78.47.8.180` | **unverändert**, DNS only |
| `*` (Platzhalter) | CNAME | `www` | **A `78.47.8.180`** (Teil A), DNS only |
| `gutscheine`, `lieferservice`, `tischreservierung` und jeder andere Name (`webmail`, `shop` …; dort läuft heute nichts) | CNAME (über den Platzhalter) | `www` | **A `78.47.8.180`**, DNS only |
| `@` | MX | `10 mail.wirtschaft-dornbirn.at` | **unverändert** |
| `@` | TXT | `v=spf1 a mx include:spf.brevo.com ~all` (seit Anfang November, vorher `v=spf1 a mx ~all`) | **unverändert** |
| `_dmarc` | TXT | `v=DMARC1; p=none; rua=mailto:rua@dmarc.brevo.com` | **unverändert** |
| `brevo1._domainkey`, `brevo2._domainkey` | CNAME | `b1.wirtschaft-dornbirn-at.dkim.brevo.com`, `b2.wirtschaft-dornbirn-at.dkim.brevo.com` | **unverändert**, DNS only |
| `@` | TXT | `brevo-code:…` (Brevo-Konto der „wirtschaft“) | **unverändert** |
| `default2203._domainkey` | TXT | ein langer Schlüssel (`v=DKIM1; …`): die Unterschrift der Postfächer bei Hetzner. Fehlt sie, landen die Mails, die das Haus selbst schreibt, eher im Spam. Bis 28.12.2026 stand sie in keiner Unterlage | **unverändert** |
| `news` | NS | Nameserver eines früheren Newsletter-Anbieters, falsch geschrieben: Der Eintrag wirkt schon heute nicht | fällt weg |
| `neu` | – | gibt es bei Hetzner nicht eigens | A `78.47.8.180` ab Teil B, ab Etappe 5 Cloudflare Pages |

Vor Etappe 6 diese Tabelle mit dem Text aus der Hetzner Console vergleichen
(Teil B) – dort kann es Einträge geben, die von außen nicht sichtbar sind.
