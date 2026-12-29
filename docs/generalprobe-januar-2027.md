# Generalprobe für den Wechsel im Januar 2027

Stand: 29. Dezember 2026. Für Jonas, Hannah, Wolfgang und Sarah.

Dieses Blatt sagt, was vor dem Wechsel der Webseite geprobt wurde, was dabei
herauskam und was noch jemand entscheiden muss. Es erklärt sich selbst. Den
Ablauf des Wechsels beschreibt [uebergabe-wirtschaft.md](uebergabe-wirtschaft.md),
Etappe 6. Was jede Person jetzt konkret tut, steht kurz in
[was-noch-zu-tun-ist.md](was-noch-zu-tun-ist.md), was Jonas der Reihe nach tut, in
[startplan.md](startplan.md). Die technischen Belege stehen in
einem eigenen Blatt, dem [Prüfprotokoll](generalprobe-januar-2027-pruefprotokoll.md).
Das braucht nur, wer etwas nachprüfen will.

## 1. Das Wichtigste zuerst

**Worum es geht.** Im Januar 2027 soll die neue Webseite die bisherige unter
`wirtschaft-dornbirn.at` ablösen. Vorgeschlagen ist Donnerstag, der 14. Januar,
zwischen 8 und 9 Uhr. Warum dieser Tag, steht in Abschnitt 12. Eine Generalprobe
heißt: Alle Wege, die ein Gast geht, werden vorher einmal vollständig
durchgespielt, und zwar dort, wo nichts kaputtgehen kann.

**Was dabei herauskam.** Auf der Testseite funktioniert alles: 71 von 71
Prüfpunkten, dazu alle alten Adressen und das ganze Programm. Auf dem Weg
dorthin kamen viele Fehler ans Licht. Sie sind behoben, auf der Testseite und im
Testdienst. Für den echten Betrieb liegt derselbe Stand bereit, er **wartet auf das Ja
von Jonas**.

**Was den Wechsel noch aufhält,** sind vier Dinge: ein Handgriff bei Hetzner, das
schriftliche Ja von Wolfgang, der neue Stand im echten Dienst und die Übernahme
der neuen Seite. Den neuen Stand im Dienst kann Jonas allein und sofort freigeben, die
Seite braucht zuerst Wolfgangs Ja zu den Texten.

**Die Originaldomain blieb unberührt.** `wirtschaft-dornbirn.at` zeigt weiter
auf die bisherige WordPress-Seite bei Hetzner. Zuletzt nachgeprüft am
29.12.2026.

**Drei Dinge eilen, auch ohne den Wechsel:**

1. **Der Weihnachtsurlaub.** Auf der bisherigen Webseite steht: geschlossen von
   Samstag, 19. Dezember 2026, bis Sonntag, 10. Januar 2027. Im echten Dienst ist
   davon nichts eingetragen. Gesetzliche Feiertage kennt er von selbst, einen
   Urlaub nicht. Wer die neue Seite kennt, kann dort deshalb für acht Tage im
   Urlaub einen Tisch reservieren und Essen bestellen. Am 29. Dezember sind davon
   noch übrig: 29., 30. und 31. Dezember, 4., 5., 7. und 8. Januar. Bitte jetzt eintragen. In der echten
   Wirt-Ansicht geht das heute Tag für Tag unter haus → Zusperren. Mit dem neuen
   Stand ist es ein einziger Schritt: karte → Kein Mittag, von und bis. Machen kann es
   Hannah oder Jonas. Danach bietet das Takeaway als nächsten Tag Montag, den
   11. Januar, an. Deshalb gehört Punkt 3 gleich dazu.
2. **Der neue Stand für den echten Dienst.** Er bringt alles mit, was die Probe
   verbessert hat. Er liegt im Pull Request #297 bereit, braucht den Wechsel der
   Webseite nicht und sollte nicht auf ihn warten. Entscheiden muss Jonas.
3. **Der Menüplan.** Die neue Seite zeigt seit September dieselben Gerichte,
   weil niemand einen neuen Plan eingetragen hat. Ginge sie so live, würden
   Gäste Essen bestellen, das niemand kocht. Gebraucht wird zuerst der Plan für
   die Woche ab Montag, 11. Januar. Entscheiden muss Wolfgang, wer ihn jede Woche
   einträgt.

**Wörter, die hier oft vorkommen**

| Wort | Bedeutung |
| --- | --- |
| Testseite | Eine zweite Ausgabe der neuen Seite unter einer eigenen Adresse: `https://probe-wirtschaft-dornbirn.pages.dev`. Was dort gebucht wird, ist nicht echt. |
| Dienst | Das Programm im Hintergrund, das Reservierungen, Bestellungen und Anfragen annimmt und speichert. |
| echter Dienst, Testdienst | Zweimal dasselbe Programm mit getrennten Daten. Der Testdienst gehört zur Testseite. Seine Mails gehen an keinen Gast, sie liegen zum Ansehen in der Wirt-Ansicht unter haus → Mailversand. |
| Wirt-Ansicht | Die Seite, auf der das Haus Reservierungen, Karte und Wartelisten sieht und bearbeitet. |
| Hausschlüssel | Das Passwort der Wirt-Ansicht. |
| Ticketweg | Eine Art, denselben Abend zu buchen, zum Beispiel „dinner & konzert“ und „konzert only“. |
| Pull Request | Ein Änderungsvorschlag im Quellcode, der erst nach einem Ja übernommen wird. Hier geht es am Ende um einen einzigen: #297. Er enthält #295 für den Dienst, #296 für die Seite und die Änderungen vom 27. bis 29. Dezember. |
| Ausrollen | Einen neuen Stand auf den Server bringen. |
| Nameserver | Die Stelle, die sagt, wohin die Adressen und die Post einer Domain gehen. Heute ist das Hetzner, vor dem Wechsel wird es Cloudflare. |
| Unterdomain | Eine Adresse mit einem Wort vor der Domain, zum Beispiel `gutscheine.wirtschaft-dornbirn.at`. |

## 2. Ergebnis auf einen Blick

| Punkt | Ergebnis | Nachweis vom 29.12.2026 | Zuständig | Was noch entschieden werden muss |
| --- | --- | --- | --- | --- |
| 1 · Programm | 27 kommende Abende mit 45 Ticketwegen. Jeder Abend, den die alten Eventseiten verlinken, steht im Dienst und auf der Seite. | `npm run check:live`: 7 von 7 | Hannah für den Inhalt, Jonas für die Technik | Wer trägt nach dem Wechsel neue Abende ein? 32 der 45 Ticketwege findet der Dienst heute nur auf den alten Eventseiten. |
| 2 · Alte Eventlinks | Alle 54 Adressen der alten Seite führen auf eine passende neue Seite. Die 34 Adressen einzelner Abende führen jede auf genau ihren Abend. | `npm run check:umzug`: 79 von 79 | Jonas | Nichts. |
| 3 · Reservierungen und Stornos | 28 von 28 Prüfpunkten bestanden. | `npm run generalprobe`, Teile 1 bis 3 | Jonas für die Technik, Wolfgang für die Abnahme | Gehen die Korrekturen jetzt in den echten Dienst? An welchen Tagen ist zu? Welches System führt ab dem Wechsel? Braucht es eine Obergrenze? |
| 4 · Bestellungen | 15 von 15 Prüfpunkten bestanden. | `npm run generalprobe`, Teil 4 | Jonas für die Technik, Küche und Service für den Inhalt | Wer trägt jede Woche den Menüplan ein? Bleibt der alte Lieferservice daneben offen? Passt der neue Text auf dem Bestellknopf? |
| 5 · Anfragen und Mails | Anfragen: 6 von 6 Prüfpunkten bestanden. Mails: 7 von 7, jede Buchung, Absage, Bestellung und Anfrage löst die richtige aus. | `npm run generalprobe`, Teile 5 und 6 | Jonas für die Technik, Emma & Eugen als Empfänger, Sarah für das Mailkonto | Nichts. Dass `eugen.family` bei Brevo noch fehlt, hält das Umstellen nicht mehr auf (Abschnitt 3.8). |
| 6 · Rückweg | Daten: 13 von 13 Prüfpunkten bestanden, Sichern und Zurückspielen ergeben denselben Bestand. Domain: Der alte Server ist unverändert da. | `npm run generalprobe -- --mit-wiederherstellung`, Teil 7, und Abfrage der Domain | Jonas für die Technik, Sarah oder Markus für die Nameserver, Hannah für die Geräte des Hauses | Ist Wolfgang mit dem Weg für die Domain einverstanden? Wer zieht jede Woche eine Sicherung, und wie lange bleibt sie liegen? |

Zusammen sind das 71 von 71 Prüfpunkten im Testdienst: 28, 15, 6, 7 und 13 in den
Teilen oben und 2 für das Aufräumen am Ende.

## 3. Die sechs Punkte im Einzelnen

„Behoben“ heißt in diesem Abschnitt immer: behoben auf der Testseite und im
Testdienst. Was davon wann in den echten Betrieb kommt, steht in Abschnitt 9.

### 3.1 Programm

**Was geprüft wurde.** Drei Stellen wurden miteinander verglichen: die
Eventseiten der alten Webseite, der Dienst und die neue Seite. Steht jeder
kommende Abend überall? Zeigt jeder Ticketlink auf den richtigen Abend?

**Nachweis.** `npm run check:live` am 29.12.2026, gegen Testdienst und Testseite
und ein zweites Mal gegen den echten Dienst. Beide Male grün. Die alten
Eventseiten verlinken 33 Ticketwege, und jeder kommende davon steht im Dienst.
Jeder Ticketlink zeigt auf seinen eigenen Abend.

**Was gefunden und behoben wurde.**

- *Die tägliche Prüfung wäre nach dem Wechsel blind gewesen.* GitHub vergleicht
  das Programm jeden Morgen von selbst und schickt eine Mail, wenn ein Abend
  fehlt. Nach dem Wechsel führt die alte Adresse der Eventseite auf die neue
  Seite. Die zeigt aber nur, was der Dienst ihr geliefert hat. Die Prüfung hätte
  den Dienst also mit sich selbst verglichen und immer „alles da“ gemeldet.
  Jetzt meldet sie in diesem Fall einen Fehler und sagt, was zu tun ist.
- *Ein Abend, den das Haus aus dem Programm nahm, kam von selbst zurück,*
  solange ihn eine eigene Eventseite noch verlinkte. Jetzt bleibt er weg, bis
  jemand seinen Link wieder einfügt.
- *Ein einziger kaputter Eintrag konnte das ganze Programm verdrängen.* Jetzt
  zeigt die Seite in diesem Fall die Liste, die sie selbst mitbringt.
- *Kam gar nichts an, stand auf der Seite „kein Termin“.* Jetzt steht dort, dass
  die Termine gerade nicht geladen werden konnten, und die Telefonnummer.

**Was so bleibt.** Der Dienst liest jede Unterseite der alten Eventseiten nur
einmal. Antwortet sie genau in diesem Augenblick nicht, kommt der Abend nicht
von selbst ins Programm. Die tägliche Prüfung meldet das, und jemand trägt den
Abend von Hand ein. Umgebaut wurde das nicht, weil diese Quelle mit dem Wechsel
ohnehin wegfällt.

**Zuständig.** Hannah gibt die Liste der Abende frei. Jonas hält den Abgleich am
Laufen.

**Was noch entschieden werden muss.**

1. *Wer trägt neue Abende ein?* Heute findet der Dienst neue Abende, indem er
   zweimal am Tag die Eventseiten der alten Webseite liest. Nach dem Wechsel gibt
   es sie unter der Domain nicht mehr. Was im Programm steht, bleibt stehen. Neue
   Abende kommen aber nicht mehr von selbst dazu. Empfehlung: Das Haus trägt
   jeden neuen Abend selbst ein, bis Ticketist eine Liste aller Abende liefert.
   Das geht in der Wirt-Ansicht → warteliste → „Neuen Abend aufnehmen“, dauert
   zehn Sekunden und braucht nur den Link von Ticketist. Entscheiden muss Hannah,
   wer das macht.

### 3.2 Alte Eventlinks

**Was geprüft wurde.** Jede Adresse der alten Seite wurde auf der Testseite
aufgerufen. Sie muss auf einer passenden neuen Seite landen. Das betrifft Links
in Suchmaschinen, alten Mails, sozialen Netzwerken und auf Drucksachen.

**Nachweis.** `npm run check:umzug` am 29.12.2026: 54 alte Adressen, alle landen
richtig. 34 davon gehören zu einem einzelnen Abend. 20 dieser Abende kommen
noch: Dort springt die Seite zur Kachel des Abends und markiert sie. Bei den 14
vergangenen zeigt sie das Programm von oben. Am Telefon und am Rechner im
Browser nachgesehen.

**Was neu ist.** Bisher landete jede alte Eventadresse am Anfang des Programms.
Der Gast musste seinen Abend unter 27 Kacheln suchen.

**Zuständig.** Jonas.

**Was noch entschieden werden muss.** Nichts. Zwei Dinge gehören auf die Liste
für den Wechsel. Kurz vorher wird noch einmal nachgesehen, ob die alte Seite neue
Adressen bekommen hat. Und das Projekt `wirtschaft-dornbirn.pages.dev` darf nach
dem Wechsel nicht gelöscht werden, solange Faltkarten im Umlauf sind: Ihre
QR-Codes zeigen dorthin.

### 3.3 Reservierungen und Stornos

**Was geprüft wurde.** Ein Skript hat im Testdienst durchgespielt, was ein Gast
und das Haus mit einer Mittagsreservierung tun können. Jeder Eintrag hieß „TEST
Generalprobe“ und wurde am Ende wieder entfernt.

| Teil | Was durchgespielt wurde | Ergebnis |
| --- | --- | --- |
| Reservierung | Freie Zeiten, Buchung, Doppelklick, ein Fremder mit demselben Namen, neun Fälle, die abgelehnt werden müssen (Wochenende, Abend, Feiertag, zu viele Personen und weitere) | 16 von 16 |
| Absage und Storno | Der Link aus der Mail fragt erst nach und sagt dann ab. Ein zweiter Klick ändert nichts, ein falscher Link wird abgewiesen. Dieselbe Zeit lässt sich danach wieder buchen. Das Haus entfernt eine Reservierung, und das geht nur mit Hausschlüssel. | 8 von 8 |
| Voller Tag und gesperrte Zeit | Das Haus meldet einen Tag voll, online kommt nichts mehr an. Eine gesperrte halbe Stunde wird abgelehnt, die Zeit danach geht. | 4 von 4 |

**Was gefunden und behoben wurde.** Alles davon liegt im Pull Request #297.

- *Die Antworten des Dienstes nennen nur noch das Nötige:* Name, Tag, Zeit und
  Personenzahl. Vorher stand mehr darin.
- *Ein nicht mehr gebrauchter Weg zu Gästeprofilen ist geschlossen.* Im August konnte
  sich ein Gast kurz merken lassen, auf Wunsch mit einer Unverträglichkeit. Die Seite
  bietet das nicht mehr an. Die Antwort ist jetzt immer dieselbe, ob es ein Profil gibt
  oder nicht, und eine Buchung ändert keines mehr. Ob im echten Dienst überhaupt
  Profile liegen, hat die Probe nicht nachgesehen, weil dafür echte Gästedaten gelesen
  werden müssten.
- *Nach einer Absage ließ sich dieselbe Zeit nicht mehr buchen.* Der Gast las
  „haben wir schon“.
- *Absagen konnten wieder verschwinden.* Sagte jemand ab, während der Dienst
  gerade eine Mail verschickte, schrieb der Dienst danach den alten Stand zurück.
- *Auf der Warteliste für den Mittag blieb man hängen.* Wer schon einmal
  verständigt war und sich wieder eintrug, hörte nie mehr etwas. Und ging die Mail
  „ein Tisch ist frei“ gar nicht hinaus, galt der Gast trotzdem als verständigt.

**Nachweis.** `npm run generalprobe` am 29.12.2026, Teile 1 bis 3. Jede Korrektur
steht außerdem als festes Beispiel in den Prüfungen, die bei jeder Änderung von
selbst mitlaufen.

**Zuständig.** Jonas für die Technik. Wolfgang nimmt ab, Hannah klickt den Weg
einmal am Telefon durch.

**Was noch entschieden werden muss.**

1. *Gehen die Korrekturen in den echten Dienst?* Empfehlung: ja, und zwar bald und
   nicht erst zum Wechsel. Entscheiden muss Jonas.
2. *An welchen Tagen ist zu?* Der Weihnachtsurlaub bis 10. Januar fehlt im echten
   Dienst (Abschnitt 1), ebenso jeder spätere Schließtag. Eintragen kann das das
   Haus in der Wirt-Ansicht.
3. *Welches System führt ab dem Wechsel?* Die alte Seite bucht bis dahin in ihr
   eigenes System. Reservierungen, die dort für Tage nach dem Wechsel stehen,
   kennt der neue Dienst nicht. Empfehlung: Ab diesem Tag gilt nur das neue. Das
   alte Formular wird geschlossen, und Hannah trägt am selben Vormittag nach, was dort
   noch für später steht. Dabei geht keine Mail an den Gast. Entscheiden müssen Wolfgang
   und Hannah.
4. *Braucht es eine Obergrenze?* Die Tischautomatik ist ausgeschaltet. Solange das
   so ist, nimmt der Dienst jede Onlinereservierung an, bis das Haus den Tag voll
   meldet. Das war so gewollt, verlangt aber, dass jemand die Wirt-Ansicht im
   Blick hat. Mit eingeschalteter Automatik lehnt der Dienst ab, sobald kein Tisch
   mehr frei ist. Entscheiden muss Wolfgang.
5. *Sind die Testeinträge aus dem echten Dienst weg?* Am 23.09. wurden auf Wunsch
   Beispieleinträge mit dem Namen „TEST“ hineingelegt. Vor dem Wechsel in der
   Wirt-Ansicht nachsehen und entfernen. Zuständig ist Hannah.
6. *Bleibt der Baustein für Gästeprofile?* Die Seite nutzt ihn nicht mehr, und
   der Dienst legt keine neuen Profile an. Alte Profile bleiben bis zwei Jahre
   nach dem letzten Besuch liegen. Empfehlung: samt den Profilen entfernen lassen, denn
   was niemand braucht, muss auch niemand schützen. Entscheiden muss Hannah als
   Verantwortliche.

### 3.4 Bestellungen zum Mitnehmen

**Was geprüft wurde.** Vorbestellung für einen kommenden Tag, Summe und
Bestellnummer, Doppelklick, sechs Fälle, die abgelehnt werden müssen, die
Statusseite des Gastes, „Essen fertig“ und „abgeholt“ durch das Haus.

**Nachweis.** `npm run generalprobe` am 29.12.2026, Teil 4: 15 von 15.

**Was gefunden und behoben wurde.**

- *Ein Doppelklick auf „bestellen“ legte bei einer Vorbestellung zwei
  Bestellungen an.*
- *Eine zweite, echte Bestellung wurde verschluckt,* wenn sie gleich viel kostete
  wie die erste. Der Gast las „haben wir schon“ und bekam sie nie. Jetzt
  vergleicht der Dienst die Gerichte.
- *Der zweite Klick auf eine Abholzeit, die gerade voll wurde,* führte zu „wähl
  eine andere Zeit“. Wer dem folgte, bestellte ein zweites Mal.
- *Die Küche bekam mehr, als sie zeigt:* bei jeder Änderung auch Telefonnummern
  und Anfragen aller Gäste. Jetzt bekommt sie nur ihre Bestellungen.
- *Der letzte Knopf hieß „Bestellung aufgeben“.* Jetzt steht dort „Zahlungspflichtig
  bestellen“. Das Gesetz verlangt bei kostenpflichtigen Bestellungen im Internet
  einen so eindeutigen Text
  ([§ 8 Abs. 2 FAGG](https://www.jusline.at/gesetz/fagg/paragraf/8)). Sonst ist der
  Gast an seine Bestellung nicht gebunden. Dass das auch gilt, wenn erst beim
  Abholen bezahlt wird, ist unsere Lesart und keine Rechtsauskunft.

**Zuständig.** Jonas für die Technik. Küche und Service für Karte und Ablauf.

**Was noch entschieden werden muss.**

1. *Wer trägt jede Woche den Menüplan ein?* Er ist die eine Quelle für das
   Mitnehmen, die Mittagskarte und die Faltkarte. Im echten Dienst wurde er zuletzt
   am 12.09.2026 gespeichert. Seither schreibt der Dienst ihn Woche für Woche
   fort. Vor dem Wechsel muss der Plan der ersten Woche stehen. Entscheiden muss
   Wolfgang.
2. *Bleibt der alte Lieferservice offen?* Er läuft unter
   `lieferservice.wirtschaft-dornbirn.at` weiter. Bleiben beide Wege offen, kommen
   Bestellungen an zwei Stellen an. Entscheiden müssen Wolfgang und Hannah.
3. *Passt der Knopf „Zahlungspflichtig bestellen“?* Entscheiden muss Wolfgang.

### 3.5 Anfragen

**Was geprüft wurde.** Beide Formulare, „Feste & Catering“ und „Agentur“: Die
Anfrage wird gespeichert und steht in der Wirt-Ansicht. Ein Spam-Eintrag wird
still verworfen. Ohne Einwilligung und ohne gültige Mailadresse wird nichts
angenommen. Das Haus hakt eine Anfrage ab.

**Nachweis.** `npm run generalprobe` am 29.12.2026, Teil 5: 6 von 6, und Teil 6 für
die Mails: 7 von 7. Am Weg selbst fand die Probe keinen Fehler.

**Zuständig.** Jonas für die Technik. Emma & Eugen empfangen die Anfragen. Sarah
für das Mailkonto des Hauses.

**Was noch entschieden werden muss.**

1. *Mailversand über das Konto des Hauses.* Zu entscheiden ist hier nichts mehr, zu
   tun schon: Sarah stellt bis 8. Januar um. Heute kommen die Mails von einer privaten
   Adresse. Deren Anbieter verlangt, Mails abzuweisen, die ein fremder Dienst in ihrem
   Namen verschickt. Bei Gmail, GMX und Outlook kommen sie deshalb oft nicht an. Für
   `wirtschaft-dornbirn.at` ist bei Brevo, dem Anbieter für den Mailversand, alles
   vollständig. Für `eugen.family` fehlen bei Brevo selbst zwei Gegenstücke zur
   Signatur, am 29.12. noch immer. Die Einträge bei Hetzner stimmen. Wahrscheinlich hilft es,
   die Domain bei Brevo einmal zu löschen und neu anzulegen, sonst der Support. Auf
   `eugen.family` muss niemand warten: Umgestellt wird auch ohne (Abschnitt 3.8).
2. *Kommen Anfragen wirklich bei `uri@eugen.family` an?* Dafür gibt es noch keinen
   Nachweis. Hannah schickt eine mit „TEST“ über die neue Seite und sieht im Postfach
   nach.

### 3.6 Rückweg

**a) Kommt die alte Seite zurück, wenn etwas schiefgeht?** Ja. Sie wird beim
Wechsel nicht angefasst und bleibt auf dem Server bei Hetzner. Der Wechsel ändert
nur, wohin der Name `wirtschaft-dornbirn.at` zeigt.

**b) Wie schnell geht das?** Das hängt davon ab, wer die Einträge der Domain
verwaltet. Heute ist es Hetzner, und fremde Rechner merken sich die Antwort 24
Stunden lang. So lange kann der Rückweg dann dauern. Liegt die Verwaltung vorher
bei Cloudflare, sind es Minuten. Ein Datum gehört dazu: Das Zertifikat der alten
Seite, also ihr Ausweis für die verschlüsselte Verbindung, gilt bis 3. März 2027.
Nach dem Wechsel kann Hetzner es nicht mehr von selbst verlängern. Ein Rückweg nach
diesem Tag braucht zuerst ein neues.

**c) Gehen Daten verloren?** Nein, wenn vorher gesichert wird. Sichern, einen
Eintrag dazulegen, zurückspielen: Danach war der Bestand Zeile für Zeile derselbe,
und der spätere Eintrag war weg. Dazu vier Dinge, die man wissen muss:

- *Zurückspielen ersetzt alles.* Was zwischen dem Sichern und dem Zurückspielen
  eingeht, ist danach weg. Auch was ein Gast in dieser Zeit selbst abgesagt oder
  gelöscht hat, steht wieder da. Deshalb immer die jüngste Datei nehmen.
- *Eine Ausnahme:* Wer sich vom Newsletter abgemeldet hat, bleibt abgemeldet. Bis
  zur Probe holte eine ältere Datei solche Leute zurück auf die Liste.
- *Jede Sicherung trägt eine Prüfsumme.* Das ist eine Art Siegel über den Inhalt.
  Hat jemand die Datei verändert, spielt der Dienst sie nicht ein. Vorher konnte
  eine von Hand bearbeitete Datei den Dienst lahmlegen.
- *Eine Sicherung enthält Gästedaten.* Sie gehört nicht ins Repository, nicht in
  eine Mail und nicht in einen Chat, und nach Gebrauch wird sie gelöscht.

**d) Was ist mit Buchungen aus der Zwischenzeit?** Sie stehen im neuen Dienst und
gehen nicht verloren, auch wenn die Domain auf die alte Seite zurückgeht. Das Haus
sieht sie weiter in der Wirt-Ansicht. Die alte Seite kennt sie nicht.

**e) Was hängt außer der Domain am Wechsel?** Nichts, was eilt. Die neue Adresse
nimmt der Dienst schon heute an. Nur wohin die Links in den Mails zeigen, stellt ein
Befehl um, nach dem Wechsel und in Ruhe. Bis dahin zeigen sie auf die bisherige
Adresse, und die geht weiter. Nach einem Rückweg muss diese Einstellung
zurückgestellt werden, auch das eilt nicht. Der Befehl hatte einen Fehler: Er hätte
die Wirt-Ansicht auf den Geräten des Hauses vom Dienst getrennt und die gedruckten
QR-Codes gleich mit. Das fiel in einem Trockenlauf auf und ist behoben.

**Nachweis.** `npm run generalprobe -- --mit-wiederherstellung` am 29.12.2026,
Teil 7: 13 von 13. Domain und alte Seite am selben Tag abgefragt.

**Zuständig.** Jonas für Sicherung und Umschalten. Sarah oder Markus für den
Handgriff bei Hetzner. Hannah für die Geräte des Hauses.

**Was noch entschieden werden muss.**

1. *Drei Unterdomains absichern.* `gutscheine.`, `lieferservice.` und
   `tischreservierung.` haben keinen eigenen Eintrag. Sie folgen der Hauptadresse
   und wären nach dem Wechsel kaputt. Jede braucht vorher einen eigenen Eintrag auf
   den alten Server. Stand 29.12.: 0 von 3 erledigt. Das ist eine Aufgabe und keine
   Entscheidung: Ein Befehl macht aus der Liste von Hetzner die fertige Datei für
   Cloudflare und legt die Einträge darin gleich an (`npm run zone:datei`), bevor die
   Domain dorthin zeigt. Dann bleibt bei Hetzner ein einziger Schritt. Ein zweiter
   Befehl vergleicht vorher beide Seiten Eintrag für Eintrag, damit weder die
   Post noch eine der drei Adressen verlorengeht (`npm run check:zone`). Ihre
   Zertifikate verlängert Hetzner weiter, solange die Einträge auf den alten Server
   zeigen.
2. *Welchen Weg nimmt die Domain?* Empfehlung: Cloudflare übernimmt die
   Verwaltung der Einträge. Nur so kann auch die Adresse ohne `www` auf die neue
   Seite zeigen, und der Rückweg dauert Minuten. Cloudflare verlangt dafür, dass
   die Domain und das Projekt der Webseite **im selben Konto** liegen. Heute liegt
   das Projekt im Konto von Jonas. Deshalb braucht das Haus ein eigenes Konto, in dem
   die Domainverwaltung und ein zweites Projekt mit derselben Seite entstehen. Am
   schnellsten geht es so: Jonas legt dieses Konto in seiner Anmeldung kostenlos an
   und lädt das Haus sofort als gleichberechtigten Inhaber ein. Nach der Übergabe
   nimmt ihn das Haus wieder heraus. Bis dahin hängt die Domain auch an ihm. Deshalb muss Wolfgang vorher
   schriftlich Ja sagen. Das bisherige Projekt läuft weiter, weil die gedruckten
   QR-Codes dorthin zeigen.
3. *Bleibt der Dienst im Januar, wo er ist?* Empfehlung: ja. Im Januar wechselt nur
   die Webseite. Zwei Umzüge am selben Tag machen jeden Fehler schwerer zu finden.
   Entscheiden muss Jonas.
4. *Wer zieht jede Woche eine Sicherung, und wie lange bleibt sie liegen?* Eine
   Sicherung hält fest, was der Dienst danach löscht. Die Datenschutzseite sagt
   von solchen Kopien bisher nichts. Sie sagt auch nicht, dass der Anbieter
   Cloudflare selbst einen Verlauf von 30 Tagen führt. Empfehlung: einmal in der
   Woche sichern, nur die neueste Datei behalten und beides auf der
   Datenschutzseite nennen. Entscheiden müssen Hannah und Wolfgang.
5. *Wann wechseln die Geräte des Hauses auf die neue Adresse der Wirt-Ansicht?* Die
   bisherige Adresse läuft weiter, es eilt also nicht. Beim Wechsel gibt jedes
   Gerät den Hausschlüssel neu ein. Entscheiden muss Hannah.

### 3.7 Nachtrag vom 27. Dezember: Kein Mittag, Testseite, Umzugstag

**Was neu ist.**

- *Urlaub und einzelne freie Tage trägt das Haus jetzt selbst ein:* Wirt-Ansicht →
  karte → „Kein Mittag“, direkt über dem Menüplan. Von, bis, fertig. Ein einzelner
  Tag geht auch am Wochentag im Plan. Wer an so einem Tag schon reserviert hat, steht
  im selben Kasten, bis er verständigt ist.
- *Die Testseite trägt keine Beschriftung mehr.* Sie sieht aus wie das spätere
  Original. Welcher Dienst antwortet, entscheidet allein die Adresse. Deshalb ist am
  Umzugstag an der Seite nichts umzustellen.

**Was dabei gefunden und behoben wurde.** Das meiste davon ist älter als die
Neuerungen und steht im echten Betrieb noch so da. Die wichtigsten Funde:

An geschlossenen Tagen:

- *An geschlossenen Tagen und Feiertagen stand „heute geöffnet“,* und die Wochenkarte
  zeigte Gerichte für Tage, an denen niemand kocht. Jetzt steht überall „mittags
  geschlossen“ oder der nächste offene Tag.
- *Blieb die Wirt-Ansicht über Nacht offen, ließ sich der falsche Tag zusperren.* Sie
  meldete „zugesperrt“, gemeint war aber noch der Tag davor, und für heute konnten Gäste
  weiter buchen. Jetzt wandert sie mit dem Tag mit.
- *Sagte das Haus einen ganzen Mittag ab,* bekamen auch Gäste eine Absage, die schon
  am Tisch saßen. Und wen die Mail nicht erreichte, der stand danach nirgends. Jetzt
  bleibt er mit Nummer oder Adresse in der Liste, bis jemand „Erledigt“ tippt.
- *Zwei Mails gingen hinaus, obwohl niemand kochte:* „ein Tisch ist frei“ und die
  Montagsmail mit den Gerichten der Woche.

Beim Reservieren und Bestellen:

- *Eine Bestellung konnte still an einem anderen Tag landen,* oder mit dem Gericht
  eines anderen Tages: wenn die Seite seit gestern offen war, wenn beim Wechseln des
  Tages das Netz kurz weg war oder wenn jemand schnell weitertippte. Jetzt gilt, was
  auf der Seite steht: Tag, Gericht und Preis. Geht das nicht mehr, sagt sie es.
- *Um halb eins ließ sich noch ein Tisch für 11:30 Uhr reservieren.* Auch Zeiten
  außerhalb der Öffnungszeiten, die das Haus eingetragen hat, gingen durch.
- *Wer noch einmal für mehr Personen reservierte, las „Diese Reservierung haben wir
  schon“,* und die neue Zahl war verloren. Dann stehen vier Gäste vor einem Tisch für
  zwei. Jetzt sagt die Seite, für wie viele reserviert ist, und bittet um einen Anruf.
- *Antwortete der Dienst nicht, zeigte die Mittagskarte eine Beispielwoche vom Ende
  des Sommers.* Jetzt steht dort eine Meldung.

In der Wirt-Ansicht und in den Mails:

- *Wer abgesagt hatte, stand weiter als „erwartet“ da* und zählte bei den Gästen mit,
  auch auf dem Zettel für die Küche.
- *Der Knopf „Woche vorrücken“ am Menüplan hat noch nie funktioniert,* seit es ihn gibt
  (4. September). Der Browser hat ihn blockiert, und die Prüfungen liefen bis dahin
  ohne Browser. Von selbst rückt die Woche am Freitagabend vor, das ging immer. Wer
  danach noch einen Preis der laufenden Woche berichtigt, behält ihn jetzt auch in der
  nächsten.
- *Arbeiten zwei Geräte am Menüplan, konnte das eine die Änderungen des anderen
  überschreiben,* ohne dass es jemand merkt. Jetzt zeigen alle Geräte von selbst den
  neuesten Plan, und wer gerade daran schreibt, wird vor dem Veröffentlichen gefragt.
- *In der Bestätigung an Gäste führten die nächsten Abende nirgendwohin,* in der
  Textfassung stand „undefined“. Im echten Dienst ist das seit 13. September so.

**Nachweis.** Die Wirt-Ansicht wurde in 35 Abläufen durchgespielt: Urlaub, Absagen,
Tageswechsel, zwei Geräte, abgerissene Verbindung, fünf Bildschirmbreiten. Dazu kommen
45 Abläufe auf den Seiten für Gäste: schnelles Umwählen, Aussetzer im Netz, Seiten vom
Vortag. 14 davon liefen zusätzlich mit der bisherigen Seite und dem neuen Dienst, so wie
es beim Ausrollen kurz der Fall ist. Alle bestanden.

Der Umzugstag wurde am eigenen Rechner im Browser nachgespielt, mit dem
Bau für die Domain, den echten Einstellungen des Dienstes und einer auf 14. Januar
gestellten Uhr. Unter fünf Adressen: der Domain mit und ohne `www`, `neu.`, der
bisherigen Adresse und der Testseite. Jeweils Tisch, Bestellung, Anfrage, alter
Eventlink, Wirt-Ansicht, „Kein Mittag“, die Mails und die Absage über den Link darin.
83 von 83 Prüfpunkten bestanden. Die Testseite sprach nur mit dem Testdienst und
verschickte nichts, alle anderen nur mit dem echten. Nichts davon ging ins Netz, die
Mails wurden abgefangen.

**Zuständig.** Jonas für die Technik, Hannah für die Schließtage.

**Was noch entschieden werden muss.** *Genügt die Adresse als Erkennungszeichen?* Auch
die Wirt-Ansicht der Testseite sieht jetzt genauso aus wie die echte. Wer dort einen
Urlaub einträgt, sperrt nichts. Empfehlung: Als App auf den Home-Bildschirm kommt nur
die echte, und nach dem Wechsel wird die Testseite auf die Domain weitergeleitet.
Entscheiden muss Jonas.

### 3.8 Nachtrag vom 29. Dezember: Mails, Mailversand, Liste der Domain

**Was neu ist.**

- *Jede Mail lässt sich ansehen, ohne dass jemand eine bekommt.* Wer auf der Testseite
  reserviert, bestellt, absagt oder anfragt, findet die Mail danach in der Wirt-Ansicht
  unter haus → Mailversand, genau so, wie der Gast sie bekäme. Tageszettel, Wochenbericht
  und Wochenkarte gibt es dort auf Knopfdruck. Behalten werden die letzten 40, höchstens
  14 Tage lang.
- *Die Zustellung lässt sich üben.* Trägt Sarah dort den Schlüssel von Brevo und ein
  Testpostfach ein, gehen die Mails zusätzlich an dieses eine Postfach. So sieht man vor
  dem Ernstfall, ob sie im Posteingang landen. An Gäste geht von der Testseite nie etwas.
  Das Testpostfach ist eine eigene Adresse bei Gmail, nicht `service@`: Dort sähen
  Testbestellungen aus wie echte.
- *Der Mailversand lässt sich umstellen, auch wenn `eugen.family` bei Brevo noch fehlt.*
  Dann kommen drei statt fünf Testmails. Was von `tickets@` und `uri@eugen.family` kommen
  soll, kommt vorerst von `willkommen@`, Antworten gehen trotzdem an die richtige Adresse.
  Die Webseite sieht jede Nacht nach und stellt den Rest selbst um.
- *Die Liste der Domain wird nicht mehr abgetippt.* Aus dem Text von Hetzner macht ein
  Befehl die Datei, die Cloudflare einliest. Er bricht ab, wenn der Text unvollständig ist.
  Dabei fiel ein Eintrag auf, der in keiner Unterlage stand: die Unterschrift der eigenen
  Postfächer. Ohne ihn landeten Mails des Hauses nach dem Wechsel eher im Spam.

**Was dabei gefunden und behoben wurde.** Alles davon ist im echten Betrieb noch so, bis
der neue Stand ausgerollt ist.

- *Die Mittagskarte war am Telefon kaum zu lesen.* Sie stand dort als verkleinertes
  A4-Blatt: Beilagen in winziger Schrift, die rechte Hälfte außerhalb des Bildschirms, auf
  dem iPhone lief die Fußnote in die Gerichte. Jetzt steht sie auf Telefon und Tablet in
  einer Spalte. Gedruckt wird dasselbe Blatt wie bisher.
- *Auf der Bestellseite stand am Dienstag nur eines von zwei Tagesgerichten.*
- *In Tageszettel und Wochenbericht stand „1 Reservierungen“,* und in der Textfassung
  standen Beträge mit Punkt statt mit Komma.

**Was vor dem Wechsel dazukommt.** *In den Mailprogrammen des Hauses darf als Server nicht
die nackte Domain stehen.* Steht dort `wirtschaft-dornbirn.at`, sucht das Gerät die Post ab
dem Umzug bei der neuen Webseite und findet nichts. Sarah oder Markus sehen auf jedem Gerät
nach, auch bei Scanner und Kasse. Was richtig ist, steht in
[was-noch-zu-tun-ist.md](was-noch-zu-tun-ist.md).

**Nachweis.** Alle Mailarten auf der Testseite ausgelöst, jede geöffnet und jeder Link darin
angeklickt: 19 Mails, 48 Links. Ein ganzer Tag im Haus mit Telefon und Tablet gleichzeitig: 42
von 42. Die Wege der Gäste mit WebKit, der Technik hinter Safari: 27 von 27. Der Umzugstag wurde
mit dem neuen Stand noch einmal am eigenen Rechner nachgespielt, vor und nach dem
Umstell-Befehl, unter sechs Adressen und mit einem eigenen Konto für die Mails: je 58 von 58.
Umstellen, Nachziehen in der Nacht und Rückweg sind gegen ein nachgebautes Brevo durchgespielt,
die Liste der Domain gegen nachgebaute Nameserver. Das Zusammenspiel mit dem echten Konto des
Hauses zeigt erst Sarahs Schlüssel.

**Zuständig.** Jonas für die Technik, Sarah für Schlüssel und Liste, Hannah für das
Testpostfach.

**Was noch entschieden werden muss.** Nichts.

## 4. Was im Hintergrund aufgefallen ist

Diese Punkte sieht auf der Seite niemand. Für den Betrieb und den Datenschutz sind
sie die wichtigsten Funde. Alle sind behoben. In den echten Betrieb kommen sie mit dem
Ausrollen (Abschnitt 9).

### 4.1 Alte Daten wurden kaum gelöscht

Die Datenschutzseite verspricht: Reservierungen und Bestellungen sind spätestens
30 Tage nach dem Termin gelöscht. Der Dienst hat dafür einen Wecker, der einmal am
Tag zum Aufräumen klingelt. Jede Buchung stellte ihn aber neu auf „in 24
Stunden“. Solange an jedem Tag jemand bucht, klingelt er nie. In den Listen fällt
das nicht auf, weil sie Altes ausblenden. Gespeichert bleibt es.

Jetzt klingelt der Wecker jede Nacht um vier Uhr, im Sommer um fünf, egal wie viel
los ist. Nach dem Ausrollen löscht der erste Lauf auf einmal alles, was über der
Frist liegt. Vorher gehört deshalb eine Sicherung gezogen. Wie viel im echten
Dienst liegt, hat die Probe nicht nachgesehen, weil dafür echte Gästedaten gelesen
werden müssten.

### 4.2 Ein voller Mittag hätte die tägliche Gratisgrenze gesprengt

Der Dienst läuft bei Cloudflare in der kostenlosen Stufe. Dort ist an jedem Tag
nur eine feste Menge erlaubt: 100.000 geschriebene und 5 Millionen gelesene Zeilen
in der Datenbank. Ist sie verbraucht, können weitere Buchungen bis ein Uhr nachts
scheitern.

Bisher schrieb der Dienst bei jedem Tipp auf „Da“ oder „Fertig“ alle gespeicherten
Reservierungen neu. Jetzt schreibt er nur die eine.

| Ein Tag mit | Geschrieben, vorher | Geschrieben, jetzt | Gelesen, vorher | Gelesen, jetzt |
| --- | --- | --- | --- | --- |
| 30 Reservierungen, 20 Bestellungen | 174.655 (175 % der Grenze) | 1.735 (2 %) | 2,0 Millionen (40 %) | 0,5 Millionen (10 %) |
| 60 Reservierungen, 50 Bestellungen | 667.120 (667 %) | 4.480 (4 %) | 11,1 Millionen (222 %) | 2,2 Millionen (44 %) |

Gemessen ist, was jeder einzelne Aufruf kostet. Wie viele Gäste und Seitenbesuche
an einem Tag zusammenkommen, ist angenommen und nicht gezählt. Nach der ersten
vollen Woche lohnt ein Blick in die Übersicht bei Cloudflare. Wird es je knapp,
kostet die nächste Stufe mindestens 5 US-Dollar im Monat.

### 4.3 Wer sich abmeldet, bleibt abgemeldet

- Wer die Mittagskarte per Mail bekam und sich zusätzlich für die Termine eintrug,
  verlor die Mittagskarte. Jetzt gelten beide Anmeldungen nebeneinander.
- Meldete sich jemand ab, während gerade die Wochenkarte hinausging, konnte die
  Abmeldung verlorengehen. Jetzt sieht der Dienst vor jeder einzelnen Mail noch
  einmal nach.
- Links in den Wartelisten-Mails wirkten schon beim bloßen Öffnen. Viele
  Mailprogramme öffnen Links von selbst, um sie zu prüfen. So konnte ein Gast als
  „hat gebucht“ gelten, ohne etwas getan zu haben. Jetzt fragt jede dieser Seiten
  erst nach.

### 4.4 Bildschirme bekamen mehr, als sie zeigen

Der Bildschirm am Eingang zeigt Namen und Tische. Geschickt bekam er auch die
Wünsche der Gäste und die Reservierungen der letzten 30 Tage. Die Küche bekam
zusätzlich Telefonnummern und Anfragen. Zu sehen war das nicht, im Speicher des
Geräts lag es trotzdem. Jetzt bekommt jedes Gerät nur, was es zeigt.

### 4.5 Die Datenschutzseite stimmte an fünf Stellen nicht

Der Text ist auf der Testseite berichtigt. Es ist ein Rechtstext, deshalb **muss
ihn das Haus freigeben**, samt dem Datum darüber:

1. Bei der Bestellung zum Mitnehmen wird auch eine Mailadresse verlangt. Der Text
   sagte das Gegenteil.
2. Dorthin geht die Bestätigung, verschickt über Brevo. Das fehlte.
3. Die Frist von 30 Tagen zählt ab dem Termin, nicht ab der Buchung.
4. Die Rückmeldung aus der Wartelisten-Mail braucht jetzt zwei Klicks. Der Text
   sprach von einem.
5. Eine strenge Regel, welche Skripte laufen dürfen, versprach der Text für die ganze
   Seite. Es gibt sie auf den Seiten für Events, Anfragen und Recht. So steht es jetzt
   da. Die übrigen Seiten bekommen sie nach dem Wechsel.

Zwei Sätze auf den Rechtsseiten waren an das Haus gerichtet und nicht an Gäste. Sie
sind dort weg und stehen jetzt hier, weil sie weiter gelten: Das Haus muss die
**Verträge zur Auftragsverarbeitung** mit Cloudflare, Brevo und Hetzner ablegen. Und es
muss belegen können, dass es die **Fotos und Marken** auf der Seite verwenden darf.

Offen sind vier weitere Stellen, über die das Haus entscheidet:

- Die Seite nennt neben Cloudflare noch GitHub als Anbieter. Nach dem Wechsel ist zu
  klären, ob es die Kopie dort noch gibt.
- Sie sagt nichts über Sicherungen (Abschnitt 3.6, Entscheidung 4).
- Sie kündigt SMS an. Der Dienst verschickt keine, solange das niemand einschaltet.
  Bleibt es dabei, gehört der Absatz heraus.
- Die alten Seiten für Gutscheine, Lieferservice und Tischreservierung verlinken auf
  die Datenschutzseite der Hauptadresse. Nach dem Wechsel steht dort der neue Text,
  und der beschreibt diese drei nicht. Solange sie laufen, braucht er einen Absatz
  dazu.

## 5. Tempo, Bedienung und Google

Gemessen wurde mit Lighthouse, dem Prüfwerkzeug von Google. Es stellt ein
Mittelklasse-Telefon mit langsamem Mobilfunk nach und vergibt 0 bis 100 Punkte. Ab
90 gilt eine Seite als schnell.

| Seite | Punkte vorher | Punkte nachher | Was sich geändert hat |
| --- | --- | --- | --- |
| Startseite | 71 | 83 | Die Überschrift steht nach 3,5 statt 4,7 Sekunden da, auch wenn ein Skript ausfällt. |
| Events | 57 | 94 | Beim Laden springt nichts mehr weg. Telefone laden 1,0 statt 2,9 Megabyte Bilder. |
| Mittagskarte | 92 | 92 | Die Punktzahl ist gleich. Die Speisen stehen aber nach 3,4 statt 4,7 Sekunden da, und das Blatt springt beim Laden nicht mehr zusammen. |
| Tischreservierung | 96 | 96 | nichts gefunden |
| Takeaway | 96 | 96 | nichts gefunden |

Die Startseite bleibt unter 90, weil sie erst eine große Gestaltungsdatei laden
muss. Diese Datei aufzuteilen wäre ein eigener Umbau und gehört nicht in die Woche
vor dem Wechsel.

Alle Seiten für Gäste wurden am 27.12. auf der Testseite in Telefon- und
Rechnerbreite geöffnet: keine Fehlermeldung, nichts ragt über den Rand. Dabei fiel
auf, dass der Rückweg zur Startseite am Telefon nur „← zur“ hieß. Jetzt steht dort
„← start“. Am 29.12. kam die Mittagskarte dazu: Auf Telefon und Tablet steht sie jetzt in
einer Spalte (Abschnitt 3.8).

**Damit Google die neue Seite findet.** Bis zum Wechsel ist sie für Google
gesperrt, das soll so sein. Für den Tag danach fehlten drei Dinge, sie sind jetzt
vorbereitet:

- Die Liste der Seiten, die Google bekommt, nannte vier von neun. Es fehlten
  Events, Tischreservierung, Takeaway, Mittagskarte und Agentur.
- Dieselbe Seite wäre unter zwei Adressen aufgetaucht, unter der Domain und unter
  `wirtschaft-dornbirn.pages.dev`. Jetzt bleibt die zweite gesperrt.
- Die Sperre aufzuheben war ein eigener Handgriff, bei jeder Veröffentlichung neu.
  Wer ihn einmal vergisst, verschwindet nach und nach aus Google. Jetzt macht das
  der Befehl zum Veröffentlichen von selbst.

**Bewusst nicht geändert, weil es Geschmack ist.** Entscheiden muss Jonas.

1. *Der Auftritt der Überschrift am Rechner* blendet weiter gut eine Sekunde lang
   ein. Am Telefon steht sie sofort da.
2. *Die scharfe Bildfassung am Rechner* bleibt, wie am 24.09. gewünscht. Ein
   sichtbarer Unterschied ist an den kleinen Kacheln nicht zu erwarten.
3. *Einige kleine Texte haben wenig Kontrast.* Am wichtigsten sind die Kürzel für
   Allergene beim Takeaway. Dunkler machen ist schnell getan, ändert aber Farben.

## 6. Wie gründlich geprüft wurde

Nach der Probe haben unabhängige Prüfprogramme zweier Hersteller alles gelesen, was
sich geändert hat, zuletzt den ganzen Dienst. Sie bekamen weder Schlüssel noch
Gästedaten. Jeder Fund wurde am Code nachgeprüft, bevor sich etwas änderte.

| Durchgang | Was gelesen wurde | Funde |
| --- | --- | --- |
| Runde 1 | alles, was die Probe geändert hatte | 20 |
| Runde 2 | nur die Korrekturen aus Runde 1 | 13 |
| Trockenlauf | der Befehl für den Tag des Wechsels | 1 |
| Runde 3 | nur die Korrekturen aus Runde 2 | 13 |
| Runde 4 | nur der Dienst | 9 |
| Eigene Bestandsaufnahme | was der Dienst speichert, löscht und verschickt | die Punkte aus 4.1, 4.4 und 4.5 |
| Runde 5 | der ganze Dienst, zwei Prüfer unabhängig voneinander | 18 und 28 |
| Kontrolle von Runde 5 | nur die Korrekturen aus Runde 5, vier Prüfer | 22, davon rund 18 verschiedene |
| Neuerungen vom 27. Dezember, Runde 1 | „Kein Mittag“, geschlossene Tage, Testseite, und was daran hängt: vier Prüfer, jeder mit einer eigenen Gegenkontrolle | 49 |
| dasselbe, Runde 2 | nur die Korrekturen aus Runde 1 und der Übergang beim Ausrollen, wieder mit Gegenkontrolle | rund 28 |
| Neuerungen vom 28. und 29. Dezember, Runde 1 | Mails zum Ansehen, Mailversand, Liste der Domain, Wirt-Ansicht: vier Prüfer, dazu Gegenkontrollen | 33, dazu 9 aus den Gegenkontrollen |
| dasselbe, Runde 2 | nur die Korrekturen aus Runde 1, dazu der Startplan, wieder mit Gegenkontrolle | 29, dazu 12 aus den Gegenkontrollen |
| dasselbe, Runde 3 | der ganze Stand noch einmal: drei Prüfer. Sie kamen nicht bis zum Ergebnis, weil ihre Nutzungsgrenze erreicht war. Ihre Notizen sind von Hand nachgeprüft | 18 |

Alle Funde sind bearbeitet. Drei aus der Kontrolle von Runde 5 waren Rückschritte, die
erst durch die Korrekturen selbst entstanden waren. Sie standen nur im Testdienst,
nie im echten Betrieb.

**Was das bedeutet.** Fünf Runden waren von Anfang an die Obergrenze, danach ist
Schluss. Die Neuerungen vom 27. Dezember bekamen ihre eigenen zwei, die vom 28. und
29. Dezember zwei und eine angefangene dritte. Runde 5 fand mehr als die davor, weil
sie zum ersten Mal den ganzen Dienst las und nicht nur die Änderungen. Der Dienst ist deutlich zuverlässiger als vor der Probe. Fehlerfrei ist er
damit nicht. Was bekannt und nicht behoben ist, steht in Abschnitt 7.

**Damit nichts zurückkommt,** laufen bei jeder Änderung von selbst rund dreißig
Prüfungen mit. Die ganze Generalprobe ist jetzt eine davon, ohne Netz und ohne
echte Daten. Ob diese Prüfungen wirklich anschlagen, wurde ausprobiert: 237
absichtlich eingebaute Fehler im Dienst, alle gefunden. Weil am Tag des Wechsels
niemand über eine Prüfung stolpern soll, die nur im Dezember grün ist, lief alles
auch mit vorgestellter Uhr: die Generalprobe an 259 Zeitpunkten bis Januar 2028,
alle Prüfungen zusammen an sechs Tagen bis Januar 2028.

## 7. Was bekannt ist und offen bleibt

Nichts davon hält den Wechsel auf.

**Dafür fehlt in der Wirt-Ansicht noch ein Knopf:**

- eine einzelne Bestellung löschen. Bis dahin geht es nur mit einem Befehl, der im
  Betriebshandbuch steht.
- eine einzelne Newsletter-Anmeldung löschen. Bis dahin geht es nur über den
  Abmeldelink in jeder Mail.
- einen Widerspruch eintragen, den ein Gast am Telefon sagt.
- eine einzelne Reservierung löschen. Das geht, aber nur in der Profi-Ansicht.

**Das kann im Betrieb auffallen:**

- Verschiebt sich ein Abend auf ein späteres Datum, fallen die Wartenden trotzdem
  am Tag nach dem alten Datum von der Liste.
- Die Reservierungsseite bietet Zeiten von 11:30 bis 13:30 Uhr an. Kürzere
  Öffnungszeiten, die das Haus einträgt, übernimmt sie. Längere erscheinen dort nicht,
  das ändert der Programmierer.
- Kommt ein neuer Abend dazu, steht er sofort auf der Webseite. In den Mails an Gäste
  („nächste Abende im Haus“) steht er erst, wenn der Dienst das nächste Mal ausgerollt
  wird.
- Wer sich auf der Eventseite für neue Termine einträgt, steht auf einer Liste. Eine
  Mail bei jedem neuen Abend verschickt der Dienst nicht von selbst. Will das Haus das,
  ist es ein eigener Auftrag.
- Der Link, mit dem ein Gast Terminhinweisen widerspricht, wirkt nur, bis seine
  Reservierung gelöscht ist.
- Die Vorschau für die Küche und die Zahlen je Gericht rechnen nur noch mit 30
  Tagen, weil Älteres jetzt wirklich gelöscht wird. Die Monatszahlen bleiben.

**Das betrifft nur die Technik** und steht im Prüfprotokoll, Abschnitt 5.

## 8. Was die Probe nicht zeigen kann

- **Ob Mails im Posteingang landen.** Der Testdienst baut jede Mail und legt sie zum
  Ansehen ab, schickt aber nichts an Gäste. Ob Gmail und Outlook sie annehmen, zeigt
  sich erst, wenn Sarah den Schlüssel des Hauses einträgt: zuerst auf der Testseite an
  ein eigenes Postfach, danach mit einer echten Reservierung. SMS und Push-Meldungen
  verschickt der Testdienst nicht.
- **Das Umschalten der Domain.** Es lässt sich nicht proben, ohne sie anzufassen.
  Was danach geprüft wird, lief gegen eine Kopie auf dem eigenen Rechner, als läge
  die Seite schon unter der Domain: 77 von 77. Fünf absichtlich falsche Zustände hat
  die Prüfung dabei erkannt. Dazu kam der ganze Weg eines Gastes im Browser
  (Abschnitt 3.7). Den Handgriff selbst übt Jonas vorher mit der Adresse
  `neu.wirtschaft-dornbirn.at`.
- **Der Ticketkauf.** Er findet bei Ticketist statt. Geprüft sind die Links dorthin.
- **Der echte Bestand.** Die Probe hat keine echten Gästedaten gelesen.
- **Echte Geräte.** Geprüft wurde am Rechner, in Telefon- und Rechnergröße: mit
  Chrome und mit WebKit, der Technik hinter Safari, die Mittagskarte dazu im
  iPhone-Simulator von Apple. Ein echtes iPhone und das Tablet des Hauses waren nicht
  dabei.
- **Der erste nächtliche Lauf im echten Dienst.** Er lässt sich erst nach dem
  Ausrollen beobachten.

## 9. Was jetzt wo liegt

| Änderung | Testdienst und Testseite | Echter Dienst und echte neue Seite |
| --- | --- | --- |
| Korrekturen am Dienst (#295) samt denen vom 27. bis 29. Dezember | ausgerollt und geprüft am 29.12. | **noch der alte Stand** |
| Korrekturen an der Seite (#296): Startseite, Events, Mittagskarte, alte Eventlinks, Küche, Bestellknopf, Rechtsseiten | ausgerollt und geprüft am 29.12. | noch der alte Stand |
| „Kein Mittag“, geschlossene Tage überall gleich, keine Beschriftung (#297) | ausgerollt und geprüft am 29.12. | noch der alte Stand |
| Mails zum Ansehen, Mailversand umstellen ohne `eugen.family` (#297) | ausgerollt und geprüft am 29.12. | noch der alte Stand: Umstellen ginge dort nur mit beiden Domains |
| Werkzeuge für den Wechsel: tägliche Programmprüfung, Umstell-Befehl, Datei für Cloudflare, Vergleich der Domain-Einträge | an Kopien geprüft | gelten, sobald #297 übernommen ist |
| Originaldomain `wirtschaft-dornbirn.at` | nicht betroffen | unverändert die alte WordPress-Seite |

Dienst und neue Seite gehen nicht von selbst live. Jeder Schritt in den echten Betrieb
braucht ein ausdrückliches Ja von Jonas. Eine Ausnahme gibt es: Sobald er einen Pull
Request übernimmt, erneuert GitHub von selbst seine eigene Kopie der Seite
(`jonasgamper-create.github.io/…`). Sie ist für Google gesperrt.

**Es bleibt ein Klick auf GitHub:** #297 mit „Create a merge commit“ übernehmen. Er
enthält #295 und #296 und die älteren #290, #291, #292 und #293. GitHub führt danach
#290, #291, #292, #295 und #296 von selbst als übernommen, weil ihre Änderungen dann im
Hauptzweig stehen ([Quelle](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/about-pull-request-merges#indirect-merges)).
#293 schließt Jonas von Hand. Bisher wurde hier meist „Squash and merge“ gewählt. Das
darf es diesmal nicht sein: Dann bleiben die anderen offen stehen und melden Konflikte.

**Wenn der Dienst ausgerollt wird,** gehören fünf Handgriffe dazu:

1. Unmittelbar vorher eine Sicherung des echten Dienstes ziehen.
2. Ausrollen. In der Ausgabe müssen fünf Zeilen mit `schedule` stehen.
3. Nachsehen, dass die Geheimnisse noch da sind: `npx wrangler@4 secret list` zeigt
   `HAUS_TOKEN`, `BREVO_KEY`, `BREVO_ABSENDER` und `VAPID_PRIVAT`, nur die Namen.
4. Den Speicher einmal wecken: `https://<Dienst>/api/hinweis` aufrufen. Erst dann
   stellt der Dienst seinen Wecker.
5. Am nächsten Morgen eine neue Sicherung ziehen und die Zeilenzahlen vergleichen.
   Es sind weniger, weil der erste Lauf Altes löscht. Danach beide Dateien löschen.

**Hat das Haus Datenschutztext und Bestellknopf freigegeben,** wird die neue Seite mit
`npm run deploy:seite` veröffentlicht. Das geht schon vor dem Wechsel: Gäste der alten
Seite sehen davon nichts, und die Wirt-Ansicht des Hauses bekommt die Korrekturen und
„Kein Mittag“ gleich.

**Immer zuerst der Dienst, dann die Seite.** Die bisherige Seite kommt mit dem neuen
Dienst zurecht. Umgekehrt nicht ganz: Mit dem alten Dienst würde „Absagen“ in der neuen
Wirt-Ansicht auch Gästen absagen, die schon am Tisch sitzen.

## 10. Vor dem Wechsel: die Ja-oder-Nein-Liste

Durchgegangen wird sie am Vortag um 14 Uhr. Der Wechsel findet nur statt, wenn jede
Zeile ein Ja hat.

| Nr. | Frage | Wer sagt Ja | Womit geprüft |
| --- | --- | --- | --- |
| 1 | Sind die Korrekturen im echten Dienst? | Jonas | #297 übernommen, Dienst ausgerollt, fünf Zeitpläne in der Ausgabe |
| 2 | Liegt die neue Seite in beiden Projekten, im selben Stand? | Jonas | `npm run deploy:seite` für beide, danach nichts mehr veröffentlicht |
| 3 | Hat eine zweite Person den Pull Request angesehen? | Jonas | Der Name steht im Pull Request, oder Jonas hat ausdrücklich ohne sie freigegeben |
| 4 | Liegt das Ja vom Haus vor: Termin, Weg der Domain, führendes System, Datenschutztext, Bestellknopf, und „passt“ zur fertigen Seite unter `neu.`? | Wolfgang | eine schriftliche Nachricht |
| 5 | Liegt die Verwaltung der Domain bei Cloudflare, mit gültigem Zertifikat? | Jonas, Sarah | `npm run check:zone` war vor dem Wechsel der Nameserver grün, bei Cloudflare steht *Active* |
| 6 | Haben die drei Unterdomains eigene Einträge? | Jonas | `npm run check:unterdomains` sagt „Jede Adresse hat ihren eigenen Eintrag“ |
| 7 | Kommt die Post des Hauses weiter an, und geht sie hinaus? | Sarah | eine Mail in jede Richtung nach dem Wechsel der Nameserver |
| 8 | Stehen die Schalter bei Cloudflare richtig? | Jonas | [uebergabe-wirtschaft.md](uebergabe-wirtschaft.md), Etappe 6, Teil B |
| 9 | Sind Umschalten und Rückweg mit `neu.` einmal geübt? | Jonas | ebendort, Etappe 5 |
| 10 | Ist entschieden, von welcher Adresse die Bestätigungen kommen? | Sarah, Jonas | eine Testreservierung mit einem Postfach bei Gmail |
| 11 | Steht der Menüplan der Woche ab 11. Januar? | Hannah | Die Mittagskarte der neuen Seite zeigt die richtigen Gerichte |
| 12 | Sind die Schließtage eingetragen und die Testeinträge entfernt? | Hannah | Wirt-Ansicht → karte → Kein Mittag |
| 13 | Ist klar, wer mittags in die Wirt-Ansicht sieht, wer in der Küche steht und wer neue Abende einträgt? Sind die Geräte angemeldet? | Hannah | zwei Namen, jedes Gerät einmal geöffnet |
| 14 | Gibt es eine frische Sicherung des echten Dienstes? | Jonas | Datei nur lokal, nach dem Wechsel löschen |
| 15 | Ist die Generalprobe noch einmal grün? | Jonas | die Befehle aus Abschnitt 13 und `npm run ci` |
| 16 | Steht in keinem Mailprogramm des Hauses die nackte Domain als Server? | Sarah oder Markus | auf jedem Gerät nachgesehen, auch bei Scanner und Kasse |

## 11. Am Tag des Wechsels

Jeder Handgriff steht in [uebergabe-wirtschaft.md](uebergabe-wirtschaft.md), Etappe 6,
Teil C. **Am Tag selbst ist es ein einziger:** Die Domain kommt zum Projekt des Hauses
dazu. An der Seite und am Dienst wird dafür nichts umgestellt. So bleibt auch der
Rückweg ein einziger Handgriff.

**Am Vortag**

1. *Mit der alten Seite vergleichen.* Das Programm prüft `npm run check:live`, es muss
   grün sein. Ob neue Adressen dazugekommen sind, zeigt ihre eigene Liste unter
   `https://wirtschaft-dornbirn.at/sitemap_index.xml`. Am 27.12. war keine neue dabei.
2. *Nachsehen, dass die Seite in beiden Projekten im selben Stand liegt,*
   veröffentlicht mit `npm run deploy:seite`. Der Befehl hebt die Sperre für Google
   auf. Wer die Dateien von Hand hochlädt, lädt den Testbau hoch: Er sieht gleich aus,
   bleibt für Google aber gesperrt. Danach wird bis zum Umschalten nichts mehr
   veröffentlicht.
3. *Den Pull Request für danach vorbereiten:* `npm run umstellen`, und dazu in
   `server/src/ticketist.mjs` den Eintrag `https://wirtschaft-dornbirn.at/event/` aus
   `QUELLSEITEN` nehmen. Ab dem Wechsel trägt das Haus neue Abende selbst ein.
   Übernommen wird er erst nach dem Umschalten.

**Umschalten**

4. *Der Handgriff:* im Projekt des Hauses die Adresse mit und ohne `www` hinzufügen.
5. *Eine Minute warten, dann prüfen:*
   `SEITE=https://wirtschaft-dornbirn.at npm run check:umzug`.
6. *Eine echte Reservierung* mit einer eigenen Mailadresse anlegen. Die Bestätigung
   muss ankommen. Über den Link in der Mail absagen.
7. *Eine echte Bestellung* und *eine echte Anfrage* abschicken. Beide Mails müssen beim
   Haus ankommen, und die Wirt-Ansicht muss alles zeigen.
8. *Gutscheine öffnen.* Sie müssen gehen wie vorher, der alte Lieferservice auch, solange
   er offen bleibt.

**Danach, am selben Tag**

9. *Das alte Reservierungsformular schließen* und die Links im Google-Profil der
   Wirtschaft umstellen, noch am Vormittag. Vorher die alten Links fotografieren. Sonst landen Reservierungen dort, wo
   niemand mehr nachsieht. Welche Adresse wohin gehört, steht in
   [adressen-schritt-fuer-schritt.md](adressen-schritt-fuer-schritt.md).
10. *Den vorbereiteten Pull Request übernehmen,* den Dienst ausrollen, dann die Seite
    in beide Projekte veröffentlichen. Ab da führen auch die Links in den Mails zur
    Domain.
11. *Die Geräte des Hauses* unter der neuen Adresse anmelden und Lesezeichen der
    Testseite löschen.
12. *Alles noch einmal prüfen:* `SEITE=https://wirtschaft-dornbirn.at npm run check:live`
    und `npm run check:uebergabe`. Meldet der erste Befehl einen Fehler mit dem Hinweis
    auf `QUELLSEITEN`, fehlt Schritt 10. Beim zweiten dürfen drei Punkte offen bleiben,
    weil sie später kommen: die zwei zum Konto des Dienstes und die bisherigen Adressen
    auf der Liste.

**Zurück, wenn etwas nicht stimmt.** In Cloudflare zuerst die Einträge für die
Hauptadresse und `www` wieder auf `78.47.8.180` stellen, danach die beiden Adressen vom
Projekt lösen. Dann ist die alte Seite wieder da. Funktionieren Reservierung oder
Bestellung nach einer halben Stunde nicht, geht es ohne Diskussion zurück. Hat das Haus
schon Google, das alte Formular und die Geräte umgestellt, gehört auch das zurück, denn
die alte Seite kennt die neuen Adressen nicht. Was dann zu tun ist, steht für Hannah in
[adressen-schritt-fuer-schritt.md](adressen-schritt-fuer-schritt.md), Schritt 7. War der
Dienst schon ausgerollt, wird danach ohne Eile auch die Umstellung im Repository
zurückgenommen und der Dienst neu ausgerollt. Sonst zeigen die Links in den Mails
weiter auf die Domain.

## 12. Zugänge, Mailadressen und Zeitplan

### 12.1 Welche Zugänge es braucht

| Zugang | Wofür | Bei wem | Stand am 29.12. |
| --- | --- | --- | --- |
| Cloudflare, Konto von Jonas | Neue Seite und Dienst laufen heute dort | Jonas | vorhanden |
| Cloudflare, Konto des Hauses | Verwaltung der Domain und Projekt der Webseite. Beides muss im selben Konto liegen. | legt Jonas an, das Haus wird gleichberechtigter Inhaber | **fehlt noch,** fünf Minuten zum Anlegen ([startplan.md](startplan.md), Schritt 3) |
| GitHub, Konto von Jonas | den Pull Request übernehmen | Jonas | vorhanden |
| Hausschlüssel | Wirt-Ansicht: Schließtage, Menüplan, Reservierungen | Haus und Jonas | vorhanden |
| Hetzner Console | die Liste aller Einträge der Domain kopieren | Sarah, Markus | vorhanden |
| konsoleH bei Hetzner | die Nameserver umstellen, das geht nur dort | Sarah oder Markus | **noch nicht ausprobiert** |
| Brevo, Konto des Hauses | Mails vom Haus statt von einer privaten Adresse | Sarah | vorhanden. `eugen.family` fehlt dort noch, hält aber nicht auf |
| Brevo, Konto von Jonas | verschickt heute alle Mails und ist der Rückweg | Jonas | vorhanden, erst kündigen, wenn das Haus selbst verschickt |
| Altes Reservierungssystem | am Tag des Wechsels das Formular schließen, alte Buchungen lesen | **nicht bekannt,** Hannah fragt nach | offen |
| Alter Lieferservice | schließen oder weiter betreuen | nicht bekannt, Hannah fragt nach | offen |
| Google-Profil der Wirtschaft | den Link zum Reservieren umstellen | nicht bekannt, Hannah fragt nach | offen |

**Jonas braucht keinen eigenen Zugang** zu Hetzner, zum Brevo-Konto des Hauses und zu
den Postfächern. Diese Handgriffe macht das Haus selbst. Für den Wechsel auch nicht
nötig sind Zugänge zu Ticketist und zur alten WordPress-Seite. Passwörter gehören in
den Passwortmanager des Hauses, nie in eine Nachricht.

### 12.2 Welche Mailadressen eine Rolle spielen

| Adresse | Aufgabe | Kommt dort nachweislich Post an? |
| --- | --- | --- |
| `veranstaltungen@wirtschaft-dornbirn.at` | Konten des Hauses, Anmeldecodes, Tageszettel, Wochenbericht | ja |
| `service@wirtschaft-dornbirn.at` | jede Bestellung zum Mitnehmen, später auch Absender | noch nicht nachgewiesen |
| `willkommen@wirtschaft-dornbirn.at` | öffentliche Kontaktadresse, später Hauptabsender | noch nicht nachgewiesen |
| `uri@eugen.family` | alle Anfragen | noch nicht nachgewiesen, dafür ist die Testanfrage da |
| `tickets@eugen.family` | später Absender für Abende im Kulturhaus | noch nicht nachgewiesen |

Dazu kommt **ein Testpostfach bei Gmail,** das Hannah nennt. Es ist die einzige Adresse, die
noch fehlt. Nur dort sieht man, ob eine Bestätigung bei Gästen wirklich ankommt.

Welche Adresse an welcher Stelle eingetragen wird, auch bei Cloudflare, Hetzner und
Google, steht Schritt für Schritt in einem eigenen Blatt zum Weiterleiten:
[adressen-schritt-fuer-schritt.md](adressen-schritt-fuer-schritt.md).

### 12.3 Der Zeitplan

Das ist ein Vorschlag. Festlegen müssen ihn Wolfgang und Jonas.

| Bis wann | Was | Wer |
| --- | --- | --- |
| sofort | die restlichen Urlaubstage im echten Dienst sperren | Hannah in der Wirt-Ansicht, oder Jonas |
| sofort, spätestens Freitag, 8. Januar | #297 übernehmen und den Dienst ausrollen | Jonas |
| Montag, 4. Januar | fünf Antworten, darunter der Termin und das Ja zum Weg der Domain | Wolfgang |
| nach Wolfgangs Ja zu den Texten, spätestens Freitag, 8. Januar | die neue Seite veröffentlichen, noch ohne die Domain | Jonas |
| Montag, 4. Januar | Liste der Einträge schicken, konsoleH ausprobieren, Inhaberdaten der Domain ansehen, `eugen.family` bei Brevo neu anlegen, bei Cloudflare anmelden | Sarah |
| sofort, spätestens Montag, 4. Januar | Konto des Hauses anlegen und das Projekt darin | Jonas |
| Montag, 4. Januar, mit der Liste und Wolfgangs Ja | die Domain dort einlesen, beide Seiten vergleichen | Jonas |
| Montag, 4. Januar | vier Postfächer prüfen, ein Testpostfach bei Gmail nennen | Hannah |
| Dienstag, 5. Januar, 9 Uhr; spätestens Montag, 11. Januar, 9 Uhr | die Nameserver umstellen | Sarah oder Markus |
| Freitag, 8. Januar | Menüplan für 11. bis 15. Januar, Testanfrage, zwei Personen nennen | Hannah |
| Freitag, 8. Januar | den Mailversand umstellen, zuerst auf der Testseite, dann in echt | Sarah mit Jonas |
| nach den Nameservern | neue Seite unter `neu.` ansehen, Umschalten und Rückweg üben | Jonas, dann Hannah und Wolfgang |
| 11. bis 13. Januar | auf der Testseite üben: reservieren, bestellen, absagen | Service und Küche |
| Mittwoch, 13. Januar | in allen Mailprogrammen den Servernamen ansehen | Sarah oder Markus |
| Mittwoch, 13. Januar, 14 Uhr | die Liste aus Abschnitt 10 durchgehen | Wolfgang, Jonas |
| **Donnerstag, 14. Januar, 8 bis 9 Uhr** | **der Wechsel** | Jonas |
| Dienstag, 19. Januar | Ausweichtag | Jonas |

**Warum der 14. Januar.** Bis 10. Januar hat das Haus Urlaub. Am 12. und 13. Januar
sind Abende, danach ist bis 2. Februar keiner. Service und Küche haben vorher drei
Arbeitstage zum Üben. Der 7. Januar ginge nur, wenn schon am 30. Dezember alle Zugänge
ausprobiert wären und Wolfgangs Ja da wäre.

### 12.4 Was nach dem Wechsel dran ist

Nichts davon hält den Wechsel auf, aber jemand muss es im Blick behalten:

- Nach der ersten vollen Woche die Zahlen bei Cloudflare ansehen (Abschnitt 4.2).
- Die Links in den Mails an Gäste, zum Beispiel zum Absagen, zeigen weiter auf die
  technische Adresse des Dienstes. Das geht, sieht aber fremd aus.
- Fällt der Dienst aus, meldet das heute nur die tägliche Programmprüfung. GitHub
  schaltet sie ab, wenn 60 Tage lang nichts am Quellcode geändert wird
  ([Quelle](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows)).
  Eine Überwachung von außen, die alle paar Minuten nachsieht, wäre schnell
  eingerichtet.
- Der Streifen „zuletzt bei uns“ auf der Startseite zeigt Bilder von Ende August.
- Die alte Seite hatte eine Sponsorenseite und eine Stellenanzeige. Auf der neuen gibt
  es beide nicht, ihre Adressen führen zur Startseite. Hannah entscheidet, ob sie
  fehlen.
- Für Bestellungen und Buchungen im Internet gelten Pflichten zur Barrierefreiheit.
  Ausgenommen sind Betriebe mit weniger als zehn Beschäftigten und höchstens 2
  Millionen Euro Umsatz oder Bilanzsumme
  ([WKO](https://www.wko.at/internetrecht/barrierefreiheitsgesetz-e-commerce)). Ob
  das Haus darunterfällt, muss Wolfgang sagen.
- Der Dienst selbst zieht später in ein Konto des Hauses um
  ([uebergabe-wirtschaft.md](uebergabe-wirtschaft.md), Etappe 3).

## 13. Die Generalprobe wiederholen

Drei Befehle. Keiner schreibt in den echten Dienst oder auf die echte Seite. Der
dritte braucht den Hausschlüssel des Testdienstes. Er steht nie in einer Datei des
Repositorys.

```bash
# 1 · Programm: Ticketdienst, Dienst und Seite stimmen überein
DIENST=https://wirtschaft-reservierung-probe.jonas-gamper.workers.dev \
SEITE=https://probe-wirtschaft-dornbirn.pages.dev npm run check:live

# 2 · Alte Adressen, alte Eventlinks, Dienst und Sichtbarkeit
SEITE=https://probe-wirtschaft-dornbirn.pages.dev npm run check:umzug

# 3 · Reservierung, Storno, Bestellung, Anfrage, Sicherung
HAUS_TOKEN_DATEI=<Datei mit dem Hausschlüssel des Testdienstes> \
npm run generalprobe -- --mit-wiederherstellung
```

Der dritte Befehl läuft nur gegen den Testdienst. Sein Ziel lässt sich beim Aufruf
nicht umstellen, und er bricht ab, wenn dort je die Adresse des echten Dienstes
stehen sollte. Am Ende entfernt er seine Einträge wieder. Zähler nimmt er nicht
zurück: Monatszahlen, laufende Bestellnummern und die Bremse gegen zu viele
Buchungen haben die Probe mitgezählt.
