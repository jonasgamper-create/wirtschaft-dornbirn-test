# Handbuch fürs Haus · Was ihr selbst an der Webseite ändert

Stand 27. Dezember 2026. Für Wolfgang, Hannah und alle im Haus. Ohne Technik:
alles hier geht in der **Wirt-Ansicht** am Handy, Tablet oder Laptop. Für
alles, was hier nicht steht (Texte, Bilder, Aufbau der Seite), gibt es den
Programmierer – wie ihr ihn beauftragt, steht in Abschnitt 6.

---

## 1. Die Wirt-Ansicht öffnen

- Adresse: `…/tischplan/wirt.html` (heute `https://wirtschaft-dornbirn.pages.dev/tischplan/wirt.html`,
  nach dem Umzug `https://wirtschaft-dornbirn.at/tischplan/wirt.html`).
- Beim **ersten Mal** braucht jedes Gerät den Link mit dem Hausschlüssel
  (`…/wirt.html#k=…`). Den bekommt ihr vom Programmierer. Danach merkt sich
  das Gerät den Schlüssel; ab dann reicht die Adresse ohne Anhang.
- Den Link mit Schlüssel **nicht weiterleiten** – wer ihn hat, ist drin.
- Am Handy: im Browser „Zum Home-Bildschirm“ – dann ist die Wirt-Ansicht
  eine App mit eigenem Symbol.
- **Zum Üben** gibt es dieselbe Ansicht unter
  `https://probe-wirtschaft-dornbirn.pages.dev/tischplan/wirt.html`. Sie sieht
  genauso aus, aber nichts darin ist echt. Den Unterschied seht ihr nur an der
  Adresse: Sie beginnt mit `probe-`. Übt darum am besten im Browser und legt nur
  die echte Ansicht als App auf den Home-Bildschirm.

Unten sind vier Reiter: **heute · karte · warteliste · haus**.

---

## 2. Was ihr selbst ändert – und wo

| Was | Wo | Wirkt |
|---|---|---|
| **Hinweis ganz oben auf der Startseite** („Am 24. Dezember geschlossen“) | haus → Hinweis auf der Startseite | sofort; mit „bis“-Datum verschwindet er danach von selbst |
| **Wochenkarte** (Mittagsgerichte, Vital, à la carte, Preise) | karte → Menüplan der Woche | sofort auf Takeaway, Reservierung und Mittagskarte zum Drucken |
| **Kein Mittag** (Urlaub, Betriebsausflug, ein einzelner Tag) | karte → Kein Mittag; einen einzelnen Tag auch direkt im Menüplan mit „kein mittag“ | sofort: keine neuen Reservierungen und Bestellungen, auf der Karte steht „mittags geschlossen“ |
| **Gästen absagen,** die an so einem Tag schon gebucht haben | karte → Kein Mittag → „Absagen“ neben dem Tag | Gäste mit Mailadresse bekommen eine Absage. Wen keine Mail erreicht, der steht danach mit Nummer oder Adresse da, bis ihr ihn verständigt habt |
| **Wann online reserviert werden kann** | haus → Öffnungszeiten | sofort, aber nur für die Annahme. Die Uhrzeiten im Text der Webseite ändert der Programmierer, ebenso Reservierungen nach 13:30 Uhr |
| **Tag voll melden / Zeiten sperren** | heute → unten „Online-Reservierungen“ | Gäste sehen „belegt“ und die Warteliste |
| **Eigene Termine** (z. B. Tag der offenen Tür) | haus → Eigene Termine | auf Startseite und Kalender |
| **Klingeln bei neuer Bestellung** | haus → Klingeln | dieses Gerät meldet sich bei Bestellung, Reservierung, Anfrage, neuem Abend |
| **Tische und Stühle** | haus → Tische & Stühle, Tische sperren | für die Auslastung |
| **Mailversand auf euer Brevo-Konto umstellen** (einmalig, seit 15.11.2026) | haus → Mailversand | erst nach einer Prüfung mit Testmails; ein Knopf führt zurück. Anleitung „Mailversand selbst umstellen“ |

**So sperrt ihr einen Urlaub zu:** Reiter **karte** → **Kein Mittag** antippen →
„Von“ und „Bis einschließlich“ wählen → der Knopf sagt, wie viele Mittage es sind
→ antippen. Wochenenden und Feiertage sind von selbst zu, die müsst ihr nicht
eintragen. Haben für diese Zeit schon Gäste gebucht, steht das in Rot darunter,
und ihr sagt ihnen mit „Absagen“ ab. Mit „Öffnen“ nehmt ihr einen Tag oder einen
Urlaub wieder zurück, die Ansicht fragt vorher nach. Wem ihr schon abgesagt habt,
für den bleibt es dabei: Ruft an, wenn der Tisch doch wieder frei ist.

**Einzelne Tage gehen direkt im Menüplan:** neben dem Wochentag „kein mittag“
antippen, mehrere Tage gern gleich hintereinander. Noch einmal antippen, und der
Tag ist wieder offen.

Das gilt auf der echten Seite, sobald der neue Stand dort veröffentlicht ist. Bis
dahin liegt es noch unter haus → Zusperren, jeden Tag einzeln.

**Was ihr nicht mehr tun müsst:** neue Abende eintragen. Seit 30.09. holt
der Dienst jeden Abend, den ihr auf euren Eventseiten (wirtschaft-dornbirn.at/event,
eugen.family/event) auf Ticketist verlinkt, um 06:00 und 12:00 von selbst auf
die Webseite. Wer nicht warten will: warteliste → „Jetzt nachsehen“.

**Das ändert sich mit dem Umzug der Domain.** Dann gibt es die alten
Eventseiten unter wirtschaft-dornbirn.at nicht mehr. Ab diesem Tag tragt ihr
einen neuen Abend selbst ein, das dauert zehn Sekunden: warteliste → „Neuen
Abend aufnehmen“ → den Link von Ticketist einfügen. Abende auf
eugen.family/event kommen weiter von selbst.

Genauso die **Ticketkategorien und Preise** der Abende: Seit 11.11.2026 liest
die Seite sie selbst bei Ticketist, eine Änderung steht spätestens nach zwölf
Stunden auf der Webseite. Ihr ändert sie nur in Ticketist – schicken müsst
ihr niemandem etwas. Antwortet Ticketist einmal nicht, nimmt die Seite eine
hinterlegte Liste als Rückfall.

---

## 3. Der Alltag

**Mittags (Reiter heute)**
- Oben die Tage. Darunter **reservierungen** und **takeaway** des Tages.
- Bei jeder Reservierung „da“ tippen, wenn die Gäste kommen; später „fertig“.
  Zeile nach rechts wischen geht auch.
- Bei Takeaway: „abgeholt“, wenn die Bestellung weg ist.
- „+ reservierung eintragen“ für telefonische Reservierungen. Das geht nur an
  Tagen, an denen ihr mittags kocht.

**Wartelisten (Reiter warteliste)**
- **Abende:** wer auf einen ausverkauften Abend wartet. Kommen Karten zurück,
  klingelt es und die Gruppe wird gold. „alle verständigen“ schickt die Mail.
  Ganz oben steht der **Abgleich**: grün = alle Abende eurer Eventseiten sind
  auf der Webseite; rot = einer fehlt, mit Name.
- **Mittagstisch:** wer auf einen Tisch wartet. Sagt jemand ab, verständigt der
  Dienst von selbst den Ersten, für den der Platz passt.

**Anfragen (Reiter haus → Anfragen)**
- Was Gäste über **Locations** (Feste, Catering) und **Agentur** schicken.
- Jede Anfrage kommt zusätzlich per Mail an **uri@eugen.family** (so
  entschieden am 3.11., eingestellt seit 10.11.2026).
  **Auf diese Mail einfach antworten** – die Antwort geht direkt an den Gast.
- Der Gast hat schon eine automatische Bestätigung bekommen. Antwortet er
  darauf, landet das ebenfalls bei uri@eugen.family.
- Ist der Dienst einmal nicht erreichbar, öffnet das Formular beim Gast
  stattdessen eine Mail an uri@eugen.family.
- willkommen@wirtschaft-dornbirn.at bleibt die Kontaktadresse auf der Seite.
- „erledigt“ tippen, wenn beantwortet. Nach 90 Tagen löscht der Dienst sie.

---

## 4. Was automatisch passiert (ohne dass jemand etwas tut)

| Wann | Was | An wen |
|---|---|---|
| sofort | **Bestätigung** einer Reservierung, mit Absage-Link und Kalendereintrag | Gast |
| sofort | **Bestätigung** einer Takeaway-Bestellung, später „fertig“ | Gast |
| sofort | **Bestätigung** einer Anfrage (Locations, Agentur) mit seinen Angaben | Gast |
| sofort | **Bestätigung** des Wartelisten-Eintrags (Abende) | Gast |
| sofort | **Frage** „Willst du den Newsletter wirklich?“ (Double-Opt-in) | Gast |
| wenn ein Tisch frei wird | Mail an den Ersten auf der Mittags-Warteliste | Gast |
| sofort | Push aufs Handy: neue Bestellung, Reservierung, Anfrage, „wieder Karten“, neuer Abend | Haus |
| werktags 08:00 | **Tageszettel** (wie viele kommen, wie viel bestellt ist) | Haus (`WIRT_MAIL`) |
| Freitag 15:00 | **Wochenbericht** | Haus |
| Freitag 20:00 | Entwurf der nächsten Wochenkarte | Haus (in der Wirt-Ansicht) |
| Montag 07:15 | **Wochenkarte** an die Abonnenten | Gäste mit Newsletter |
| 06:00 und 12:00 | neue Abende von den Eventseiten holen, Abgleich, Wartelisten prüfen | – |
| täglich gegen 06:30, in der Sommerzeit 07:30 | Abgleich von außen (GitHub); bei einem Fehler Mail an den Programmierer | Programmierer |

**Mails, die Gäste direkt an willkommen@ schreiben,** gehen nicht durch die
Webseite und bekommen keine automatische Antwort – so habt ihr es
entschieden (keine automatische Antwort im Postfach). Sie kommen ganz normal
im Postfach an, und ihr beantwortet sie wie bisher selbst.

---

## 5. Jede Woche – fünf Minuten

1. **Bis Sonntag die Wochenkarte** der kommenden Woche eintragen (karte →
   Menüplan). Freitagabend liegt ein Entwurf bereit, der die alte Woche
   fortschreibt – Gerichte ändern, „veröffentlichen“, fertig. Veröffentlicht ihr
   sie, solange in der alten Woche noch gekocht wird, fragt die Wirt-Ansicht nach:
   Auf der Webseite steht dann sofort die neue, und für die restlichen Tage der
   alten gibt es dort keine Tagesgerichte mehr. Wollt ihr schon vor Freitagabend
   anfangen, holt „Woche vorrücken“ den Entwurf gleich. Im echten Betrieb geht
   dieser Knopf erst, wenn der neue Stand dort ausgerollt ist.
   Arbeitet ihr zu zweit: Was ein Gerät veröffentlicht, erscheint auf den anderen
   von selbst. Hat jemand den Plan geändert, während ihr daran schreibt, fragt die
   Ansicht vor dem Veröffentlichen, ob euer Stand gelten soll.
2. Anfragen durchsehen (haus → Anfragen), Offenes beantworten.
3. Den Hinweis auf der Startseite prüfen – steht dort noch etwas Altes?

---

## 6. Was der Programmierer macht – und wie ihr ihn beauftragt

Alles, was nicht in Abschnitt 2 steht, ändert der Programmierer im Code:
Texte auf den Seiten, Bilder, Aufbau, neue Seiten, Weiterleitungen, Fehler.
Preise und Kategorien der Abende gehören nicht mehr dazu – die kommen von
selbst aus Ticketist (Abschnitt 2).

So beauftragt ihr ihn am saubersten:

- Eine Mail mit **Seite**, **Stelle** (Screenshot), **was stattdessen** dort
  stehen soll. Ein Wunsch je Punkt. So wurde auch das Änderungsblatt vom
  22.09. umgesetzt – das hat gut funktioniert.
- Der Programmierer macht daraus einen Pull Request im Repository, prüft ihn
  (`npm run ci`), schaltet ihn frei und spielt ihn aus. Die Änderung ist
  danach auf der Seite.
- Dringend (Seite kaputt, Reservierungen gehen nicht): anrufen.

---

## 7. Häufige Fragen

**Ein neuer Abend ist auf Ticketist, aber nicht auf der Seite?** Ist er auf
eurer Eventseite verlinkt? Dann warteliste → „Jetzt nachsehen“. Die
Abgleich-Zeile sagt, ob alles da ist. Das Pressefoto kommt mit dem nächsten
Abgleich durch den Programmierer, bis dahin steht ein Ersatzbild.

**Ein Gast sagt, er habe keine Bestätigung bekommen.** Spam-Ordner. Solange
die Mails noch vom alten Absender kommen (siehe Übergabe, Brevo), landen sie
bei Gmail und Outlook oft dort oder gar nicht. Unter haus → Mailversand steht,
wann zuletzt erfolgreich verschickt wurde und woran es zuletzt scheiterte. Die Reservierung gilt trotzdem
– sie steht in der Wirt-Ansicht.

**Wir sind voll, die Seite nimmt aber weiter an.** Reiter heute →
„Tag voll melden“. Online wird jede Reservierung angenommen, bis ihr den Tag
voll meldet (bewusste Entscheidung; die automatische Tischbremse kann der
Programmierer einschalten).

**Das Handy klingelt nicht.** haus → Klingeln → „auf diesem Gerät klingeln“
erneut tippen und Mitteilungen erlauben. Am iPhone geht das nur, wenn die
Wirt-Ansicht als App auf dem Home-Bildschirm liegt.

**Jemand hat den Link mit Schlüssel weitergegeben.** Programmierer anrufen:
er erzeugt einen neuen Schlüssel, alle Geräte bekommen einen neuen Link.

**Testeinträge mit „TEST“ im Namen?** Das sind Probeeinträge vom Testen. Der
Dienst löscht sie wie jeden anderen Eintrag, sobald ihre Frist abgelaufen ist.
Früher geht es so: Bei Wartelisten und Anfragen drückt ihr selbst auf „entfernen“.
Reservierungen und Bestellungen entfernt der Programmierer.
