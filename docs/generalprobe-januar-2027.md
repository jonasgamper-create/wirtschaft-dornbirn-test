# Generalprobe für den Wechsel im Januar 2027

Stand: 22. Dezember 2026. Für Jonas, Hannah, Wolfgang und Sarah.

Dieses Blatt hält fest, was vor dem Wechsel der Webseite geprobt wurde, was
dabei herauskam und was noch jemand entscheiden muss. Es erklärt sich selbst:
Jeder Fachbegriff steht beim ersten Mal erklärt da. Den Ablauf des Wechsels
selbst beschreibt [uebergabe-wirtschaft.md](uebergabe-wirtschaft.md),
Etappe 6. Hier steht, was die Probe dazu beiträgt.

## 1. Worum es geht

Anfang Januar 2027 soll die neue Webseite die bisherige unter
`wirtschaft-dornbirn.at` ablösen. Eine Generalprobe heißt: alle Wege, die ein
Gast geht, werden vorher einmal vollständig durchgespielt, und zwar dort, wo
nichts kaputtgehen kann.

**Geprobt wurde nur auf der Testseite.** Die Testseite ist eine zweite Ausgabe
der neuen Seite unter einer eigenen Adresse:
`https://probe-wirtschaft-dornbirn.pages.dev`. Sie spricht mit einem eigenen
Testdienst. Der Dienst ist das Programm im Hintergrund, das Reservierungen,
Bestellungen und Anfragen annimmt und speichert. Der Testdienst hat eine eigene
Datenbank und verschickt keine Mails. Was dort gebucht wird, ist nicht echt.

**Die Originaldomain blieb unberührt.** `wirtschaft-dornbirn.at` zeigt weiter
auf die bisherige WordPress-Seite bei Hetzner. Nachgeprüft am 22.12.2026: Die
Adresse zeigt auf den alten Server `78.47.8.180`, die Seite antwortet, an der
Domain wurde kein Eintrag geändert.

**Was sich durch die Probe geändert hat,** liegt bisher nur auf der Testseite
und im Testdienst. Der echte Dienst und die echte neue Seite laufen noch mit
dem alten Stand. Was davon wann live geht, steht in Abschnitt 7.

**Zweimal gegengeprüft.** Nach der Probe hat ein zweites, unabhängiges
Prüfprogramm alles gelesen, was die Probe geändert hat. Es fand 20 Punkte.
Eine zweite Runde las nur die Korrekturen und fand weitere 13. Was davon
behoben ist und was bewusst so bleibt, steht in Abschnitt 5.

## 2. Ergebnis auf einen Blick

| Punkt | Ergebnis | Nachweis | Zuständig | Was noch entschieden werden muss |
| --- | --- | --- | --- | --- |
| 1 · Programm | 27 kommende Abende mit 45 Ticketwegen. Jeder Abend, den die alten Eventseiten verlinken, steht im Dienst und auf der Seite. Eine Falle für den Tag des Wechsels gefunden und behoben. | `npm run check:live` gegen Testdienst und Testseite und gegen den echten Dienst, 22.12. | Hannah für den Inhalt, Jonas für die Technik | Woher kommen neue Abende, wenn es die alten Eventseiten nicht mehr gibt? 32 der 45 Ticketwege findet der Dienst heute nur dort. |
| 2 · Alte Eventlinks | Alle 54 Adressen der alten Seite führen auf eine passende neue Seite. Die 34 Adressen einzelner Abende leiten jede auf genau ihren Abend. Bei den 20 kommenden springt die Seite zur Kachel. | `npm run check:umzug` gegen die Testseite, 22.12. | Jonas | Keine. Am Tag des Wechsels wird die Liste noch einmal mit der alten Seite verglichen. |
| 3 · Reservierungen und Stornos | 28 von 28 Prüfpunkten bestanden. Zwei Fehler in der Probe gefunden, vier weitere in den beiden Gegenprüfungen. Alle sechs behoben. | `npm run generalprobe`, Teile 1 bis 3 | Jonas für die Technik, Wolfgang für die Abnahme | Gehen die Korrekturen in den echten Dienst? Welches System führt ab dem Wechsel? Schließtage und Obergrenze. |
| 4 · Bestellungen | 15 von 15 Prüfpunkten bestanden. Ein Fehler in der Probe gefunden, vier weitere in den beiden Gegenprüfungen. Alle fünf behoben. | `npm run generalprobe`, Teil 4 | Jonas für die Technik, Küche und Service für den Inhalt | Wer trägt jede Woche den Menüplan ein? |
| 5 · Anfragen | 8 von 8 Prüfpunkten bestanden. | `npm run generalprobe`, Teil 5 | Jonas für die Technik, Emma & Eugen als Empfänger | Mailversand über das Konto des Hauses ist für `eugen.family` noch blockiert. |
| 6 · Rückweg | Daten: Sicherung und Zurückspielen ergeben denselben Bestand. Ein Fehler in der Probe gefunden, vier weitere in den beiden Gegenprüfungen, alle behoben. Domain: der alte Server ist unverändert da. Der Befehl, der am Tag des Wechsels die Adressen umstellt, hätte die Wirt-Ansicht vom Dienst getrennt. Behoben und trocken geprobt. | `npm run generalprobe -- --mit-wiederherstellung`, Teil 6, und DNS-Abfrage vom 22.12. | Jonas für die Technik, Markus für die DNS-Einträge, Hannah für die Geräte des Hauses | Drei Unterdomains brauchen vorher eigene Einträge. Der Weg der Domain zu Cloudflare ist offen. Wann die Geräte des Hauses auf die neue Adresse der Wirt-Ansicht wechseln. |

Zusammen sind das 61 von 61 Prüfpunkten im Testdienst: 28, 15, 8 und 8 in
den Teilen oben und 2 für das Aufräumen am Ende. Dazu kommen die beiden
Prüfungen für Programm und alte Adressen. Alle drei liefen zuletzt am 22.12.,
nachdem die Korrekturen aus beiden Gegenprüfungen im Testdienst und auf der
Testseite ausgerollt waren.

## 3. Die sechs Punkte im Einzelnen

### 3.1 Programm

**Was geprüft wurde.** Drei Stellen wurden miteinander verglichen: die
Eventseiten der alten Webseite, der Dienst und die veröffentlichte neue Seite.
Die Fragen dabei: Steht jeder kommende Abend, den die alten Eventseiten beim
Ticketdienst Ticketist verlinken, im Dienst? Kennt der Dienst jeden Abend, den
die neue Seite zeigt? Zeigt jeder Ticketlink auf den richtigen Abend?

**Nachweis.** `npm run check:live` am 22.12.2026, einmal gegen Testdienst und
Testseite und einmal gegen den echten Dienst. Beide Male dasselbe Ergebnis:

- Die alten Eventseiten verlinken 33 Ticketwege. Jeder kommende davon steht im
  Dienst.
- Der Dienst liefert 31 Abende mit 53 Ticketwegen. Davon kommen 27 Abende mit
  45 Ticketwegen noch, 4 Abende sind gerade vorbei.
- Jeden der 45 kommenden Ticketwege der Testseite kennt der Dienst.
- Jeder Ticketlink zeigt auf seinen eigenen Abend.

Ein Ticketweg ist eine Art, denselben Abend zu buchen, zum Beispiel „dinner &
konzert“ und „konzert only“.

**Eine Falle, die die Probe gefunden hat.** GitHub führt diese Prüfung jeden
Morgen von selbst aus (im Winter um 06:30, im Sommer um 07:30) und schickt
eine Mail, wenn ein Abend fehlt.
Nach dem Wechsel hätte sie immer „alles da“ gemeldet, auch wenn ein Abend
fehlt. Der Grund: Die alte Adresse `/event/` leitet dann auf die neue
Events-Seite weiter. Die neue Seite verlinkt nur Abende, die der Dienst ihr
geliefert hat. Die Prüfung hätte den Dienst also mit sich selbst verglichen.

Nachgestellt am 22.12., ohne die Domain anzufassen: Vor der Korrektur meldete
die Prüfung grün mit 26 Ticketwegen. Nach der Korrektur meldet sie rot und
sagt dazu, was zu tun ist. Eine Quelle zählt jetzt nur noch, solange die
Antwort wirklich von der alten Eventseite kommt: vom selben Haus und aus
demselben Ordner. Die Korrektur liegt im Prüfskript, am Dienst ändert sie
nichts.

Seit der Gegenprüfung sagt die Prüfung außerdem dazu, wenn sie eine einzelne
Unterseite nicht lesen konnte. Deren Ticketlinks fehlen dann im Vergleich.
Das ist ein Hinweis, kein Fehlschlag: Eine einzelne langsame Seite soll nicht
jeden Morgen eine Mail auslösen.

Seit der zweiten Runde gilt eine Quelle erst als gelesen, wenn ihr Inhalt
ganz angekommen ist. Vorher reichte der Anfang der Antwort. Brach der Rest
ab, meldete die Prüfung trotzdem grün, sobald die andere Quelle antwortete.
Nachgestellt am 22.12.: Die alte Fassung meldete in diesem Fall grün ohne
jeden Hinweis. Die neue meldet rot und nennt die Quelle.

**Eine Schwäche im Dienst, die bleibt.** Der Dienst merkt sich jede
Unterseite der Eventseiten, die er einmal aufgerufen hat, und ruft sie nicht
wieder auf. Das gilt auch dann, wenn der Aufruf fehlschlug. Antwortet die
Unterseite eines neuen Abends genau in diesem Augenblick nicht, kommt der
Abend nie von selbst ins Programm. Das wurde bewusst nicht umgebaut. Die
wichtigste Quelle fällt mit dem Wechsel weg, und der Dienst liest je
Durchgang nur zwei neue Unterseiten: Eine Seite, die dauernd ausfällt, würde
bei einfachem Wiederholen alle anderen aufhalten. Die Absicherung ist die
tägliche Prüfung. Sie liest die Eventseiten selbst und meldet per Mail jeden
Abend, der dem Dienst fehlt. Der Abend wird dann von Hand eingetragen
(Punkt 1 unten).

Dieselbe Selbstbestätigung zeigt nach dem Wechsel die Zeile über den Abenden
in der Wirt-Ansicht. Sie sagt dann nichts mehr aus, bis die Quelle umgestellt
ist (Punkt 2 unten).

**Zuständig.** Hannah gibt die Liste der Abende frei. Jonas hält den Abgleich
am Laufen.

**Was noch entschieden werden muss.**

1. *Woher kommen neue Abende nach dem Wechsel?* Heute findet der Dienst neue
   Abende, indem er zweimal am Tag die Eventseiten der alten WordPress-Seite
   liest. Von den 45 kommenden Ticketwegen stehen 32 nur dort und einer nur
   auf `eugen.family`. 12 stehen heute auf keiner der beiden Seiten: Vier
   sind fest im Dienst hinterlegt, acht kamen früher herein. Nach dem Wechsel
   gibt es die alten Eventseiten unter der Domain nicht mehr. Was im Programm
   steht, bleibt stehen. Neue Abende kommen aber nicht mehr von selbst dazu.
   Die drei Wege stehen in
   [uebergabe-wirtschaft.md](uebergabe-wirtschaft.md), Abschnitt 5.
   Empfehlung: Bis Ticketist eine Liste aller Abende liefert, trägt das Haus
   jeden neuen Abend selbst ein (Wirt-Ansicht → warteliste → „Neuen Abend
   aufnehmen“ → Link von Ticketist einfügen). Das dauert zehn Sekunden je
   Abend. Entscheiden muss Hannah, wer das im Haus macht.
2. *Die Quelle am Tag des Wechsels umstellen.* In `server/src/ticketist.mjs`
   die alte Adresse aus der Liste `QUELLSEITEN` nehmen und den Dienst
   ausrollen. Am einfachsten geht das im selben Pull Request, der am Tag des
   Wechsels ohnehin alle Adressen umstellt. Wird es vergessen, meldet die
   tägliche Prüfung rot. Das ist gewollt, sie erinnert daran. Zuständig ist
   Jonas.
3. *Die Startseite braucht am Tag des Wechsels einen frischen Stand.* Die
   Startseite trägt eine feste Liste der nächsten Abende im Quelltext, damit
   sie auch ohne Dienst etwas zeigt. Diese Liste wird beim Veröffentlichen
   erzeugt. Am Tag des Wechsels also neu veröffentlichen, nicht einen alten
   Stand übernehmen.

### 3.2 Alte Eventlinks

**Was geprüft wurde.** Jede Adresse, die es auf der alten Seite gibt, wurde
auf der Testseite aufgerufen. Sie muss auf einer sinnvollen neuen Seite landen.
Das betrifft Links in Suchmaschinen, in alten Mails, in sozialen Netzwerken
und auf Drucksachen.

**Was neu ist.** Bisher landete jede alte Adresse eines einzelnen Abends, zum
Beispiel `/event/tobiasgnacke-2027/`, am Anfang des ganzen Programms. Der Gast
musste seinen Abend unter 27 Kacheln suchen. Jetzt landet er bei der Kachel
dieses Abends. Die Kachel steht in der Mitte des Bildschirms und trägt eine
goldene Linie.

**Nachweis.** `SEITE=<Testseite> npm run check:umzug` am 22.12.2026:

- 54 alte Adressen, alle landen auf einer vorhandenen Seite.
- 34 davon sind Adressen einzelner Abende. Alle 34 leiten dauerhaft auf
  genau ihren Abend.
- 20 davon sind kommende Abende. Dort springt die Seite zur Kachel.
- 2 sind gerade vorbei. Sie stehen noch eine Woche unten unter „schon
  gelaufen“. Dorthin springt die Seite nicht, sie zeigt das Programm von oben.
- 12 sind länger vorbei. Auch dort zeigt die Seite das Programm von oben. Das
  ist richtig so.
- Zwei Abende heißen beim Ticketdienst anders als auf der alten Seite
  (Genussroute, Stefan Vögel). Sie sind einzeln eingetragen.

Im Browser nachgeprüft am Telefon und am Rechner: Die Kachel wird gefunden,
steht im sichtbaren Bereich und ist markiert.

Seit der Gegenprüfung verlangt die Prüfung je Adresse genau ihren Abend.
Vorher genügte ihr, dass irgendein Abend in der Zieladresse stand. Eine
Weiterleitung auf den falschen Abend wäre durchgegangen. Gegengeprobt mit
fünf absichtlich verfälschten Weiterleitungen: Alle fünf meldet sie jetzt.
Seit der zweiten Runde zählt sie eine falsche Weiterleitung auch nicht mehr
als kommenden Abend mit. Liefert der Dienst kein Programm, sagt sie das,
statt alle 34 Abende als „nicht mehr im Programm“ zu melden.

**Zuständig.** Jonas.

**Was noch entschieden werden muss.** Nichts Grundsätzliches. Zwei Dinge
gehören auf die Liste für den Tag des Wechsels:

1. Die Liste der alten Adressen stammt aus der Sitemap der alten Seite. Seit
   Oktober kamen zwei neue Abende dazu, sie sind ergänzt. Kurz vor dem Wechsel
   noch einmal vergleichen. Neue Abende werden auch ohne Eintrag richtig
   weitergeleitet, solange sie beim Ticketdienst gleich heißen.
2. Die zwei QR-Codes auf der gedruckten Faltkarte zeigen auf
   `wirtschaft-dornbirn.pages.dev`. Diese Adresse muss nach dem Wechsel
   weiterlaufen. Das Projekt bei Cloudflare darf also nicht gelöscht werden,
   solange Karten mit diesen Codes im Umlauf sind.

### 3.3 Reservierungen und Stornos

**Was geprüft wurde.** Ein Skript hat im Testdienst alles durchgespielt, was
ein Gast und das Haus mit einer Mittagsreservierung tun können. Jeder Eintrag
hieß „TEST Generalprobe“ und wurde am Ende wieder entfernt.

| Teil | Was durchgespielt wurde | Ergebnis |
| --- | --- | --- |
| Reservierung | Freie Zeiten, Buchung, Doppelklick, ein Fremder mit demselben Namen, neun Fälle, die abgelehnt werden müssen (Wochenende, Abend, Feiertag, zu viele Personen, zu weit voraus und weitere) | 16 von 16 |
| Absage und Storno | Der Link aus der Mail fragt erst nach und sagt dann ab. Dafür braucht der Gast nur seinen eigenen Link. Ein zweiter Klick ändert nichts. Ein falscher Link wird abgewiesen. Dieselbe Zeit lässt sich danach wieder buchen. Das Haus entfernt eine Reservierung, und das geht nur mit Hausschlüssel. | 8 von 8 |
| Voller Tag und gesperrte Zeit | Das Haus meldet einen Tag voll, online kommt nichts mehr an. Eine gesperrte halbe Stunde wird abgelehnt, die Zeit danach geht. | 4 von 4 |

**Zwei Fehler, die die Probe gefunden hat.** Beide sind behoben, bisher nur im
Testdienst.

1. *Fremde konnten Daten eines Gastes abrufen.* Wer Name, Tag und Uhrzeit
   einer bestehenden Reservierung kannte und dieselben Angaben noch einmal
   abschickte, bekam die gespeicherte Reservierung zurück. Darin standen
   Mailadresse, Telefonnummer, Wunsch des Gastes und der Schlüssel für die
   Absage. Jetzt gilt eine Buchung nur dann als doppelt, wenn auch der Kontakt
   derselbe ist. Die Antwort nennt nur noch Name, Tag, Zeit und Personenzahl.
   Folge: Zwei Gäste mit demselben Namen zur selben Zeit bekommen beide ihre
   Reservierung.
2. *Nach einer Absage ließ sich dieselbe Zeit nicht mehr buchen.* Der Gast
   bekam „haben wir schon“, obwohl nur die abgesagte Reservierung da war.
   Jetzt zählen abgesagte Reservierungen nicht mehr als doppelt.

**Zwei weitere Fehler aus der Gegenprüfung.** Auch sie sind behoben, bisher
nur im Testdienst.

3. *Ein vergessener öffentlicher Weg gab Gästeprofile heraus.* Im August gab
   es kurz die Möglichkeit, sich als Gast merken zu lassen, auf Wunsch mit
   einer Unverträglichkeit. Seit 23.08. fragt die Seite das nicht mehr ab. Im
   Dienst blieb aber ein Weg offen: Wer dort die Mailadresse oder
   Telefonnummer eines Gastes nannte, bekam dessen Besuchszahl und die
   gespeicherte Unverträglichkeit zurück. Das ist ein Gesundheitsdatum. Ein
   Passwort brauchte es nicht. Jetzt dient der Weg nur noch dem Widerruf, und
   die Antwort ist immer dieselbe, ob es ein Profil gibt oder nicht.
   **Im echten Dienst ist der Weg noch offen, bis Pull Request #295
   eingespielt ist.** Ob dort Profile liegen, hat die Probe nicht nachgesehen,
   weil dafür Gästedaten gelesen werden müssten.
4. *Zwei Buchungen im selben Augenblick konnten einander übersehen.* Das
   betraf nur Buchungen mit Profilwunsch, also einen Weg, den die Seite seit
   August nicht mehr anbietet. In der Prüfung bekamen beide denselben Tisch.
   Ob das im laufenden Dienst wirklich so eintreten kann, ist nicht belegt.
   Der Dienst hängt jetzt nicht mehr davon ab. Die zweite Runde fand eine
   Lücke in der ersten Korrektur: Meldete das Haus den Tag genau in diesem
   Augenblick voll, ging die Buchung noch durch. Jetzt liegt zwischen Prüfen
   und Speichern keine Wartezeit mehr.

**Zwei weitere Fehler aus der zweiten Runde.** Auch sie sind behoben, bisher
nur im Testdienst.

5. *Eine Buchung konnte ohne Nachweis ein Gästeprofil anlegen oder ändern.*
   Die Seite schickt den Profilwunsch seit August nicht mehr mit. Der Dienst
   nahm ihn aber weiter an, wenn jemand ihn von Hand mitschickte. Wer die
   Mailadresse oder Telefonnummer eines Gastes kannte, konnte mit einer
   Buchung unter diesem Kontakt dessen gespeicherte Unverträglichkeit
   überschreiben. Jetzt legt eine Buchung kein Profil mehr an und ändert
   keines. Außerdem enthielt die Antwort auf eine solche Buchung einen
   Schlüssel, den der Dienst aus dem Kontakt des Gastes errechnet. Er
   verlässt den Dienst jetzt nicht mehr.
6. *Im offenen Testbetrieb wären Profile ohne Hausschlüssel sichtbar
   gewesen.* Der Dienst kennt einen Schalter für Testphasen, der die
   Wirt-Ansicht ohne Hausschlüssel öffnet. Er steht im echten Dienst und im
   Testdienst auf „aus“. Stünde er auf „an“, hätte jeder zu einer
   Reservierung auch die gespeicherte Unverträglichkeit gesehen. Jetzt zeigt
   der Dienst in diesem Betrieb keine Profile.

**Nachweis.** `npm run generalprobe` am 22.12.2026: 61 von 61 Punkten, davon
28 in diesen drei Teilen. Der letzte Lauf fand statt, nachdem alle
Korrekturen im Testdienst ausgerollt waren. Alle sechs Fehler sind zusätzlich
als feste Beispiele in `npm run check:generalprobe` hinterlegt. Diese Prüfung
läuft bei jeder Änderung mit. Sie schlägt an, wenn jemand eine Korrektur
zurücknimmt. Gegengeprobt nach der ersten Runde: Gegen den Stand davor
schlugen die neuen Beispiele an 36 Stellen an, 28 davon im Dienst und 8 in
der Probe selbst. Gegengeprobt nach der zweiten Runde: Gegen den Dienst
davor schlagen die neu dazugekommenen Beispiele an 28 Stellen an.

**Was die Probe nicht zeigen kann.** Der Testdienst verschickt keine Mails.
Ob die Bestätigung mit dem Absage-Link im Postfach des Gastes ankommt, zeigt
erst eine echte Reservierung im echten Dienst.

**Zuständig.** Jonas für die Technik. Wolfgang nimmt ab, Hannah klickt den Weg
einmal am Telefon durch.

**Was noch entschieden werden muss.**

1. *Gehen die Korrekturen in den echten Dienst?* Sie liegen als Pull Request
   #295 bereit. Empfehlung: ja, und zwar bald und nicht erst zum Wechsel. Die
   Fehler 1, 3 und 5 betreffen Gästedaten und sind im echten Dienst noch
   offen. Dieses Blatt und der Pull Request beschreiben sie, und das
   Repository ist öffentlich lesbar. Entscheiden muss Jonas.
2. *Welches System führt ab dem Wechsel?* Die alte Seite bucht bis zum Wechsel
   in ihr eigenes System. Reservierungen, die dort für Tage nach dem Wechsel
   stehen, kennt der neue Dienst nicht. Jemand muss sie am Tag des Wechsels
   übertragen oder beide Listen eine Zeit lang nebeneinander ansehen.
   Entscheiden müssen Wolfgang und Hannah.
3. *Schließtage im Januar.* Im echten Dienst ist kein einziger Schließtag
   eingetragen. Gesetzliche Feiertage kennt der Dienst von selbst,
   Betriebsurlaub nicht. Vor dem Wechsel in der Wirt-Ansicht eintragen.
   Zuständig ist das Haus.
4. *Obergrenze.* Die Tischautomatik ist ausgeschaltet, im echten Dienst wie
   im Testdienst. Solange das so ist, nimmt der Dienst jede
   Onlinereservierung an, bis das Haus den Tag voll meldet. Das war so
   gewollt. Es verlangt, dass jemand die Wirt-Ansicht im Blick hat. Mit
   eingeschalteter Automatik lehnt der Dienst ab, sobald kein Tisch mehr frei
   ist. Die Alternative steht in
   [umzug-domain-plan.md](umzug-domain-plan.md), Abschnitt 6. Entscheiden muss
   Wolfgang.
5. *Testeinträge im echten Dienst.* Am 23.09. wurden auf Wunsch
   Beispieleinträge mit dem Namen „TEST“ in den echten Dienst gelegt. Ob sie
   noch da sind, wurde in dieser Probe nicht nachgesehen, weil dafür der echte
   Gästebestand gelesen werden müsste. Vor dem Wechsel in der Wirt-Ansicht
   nachsehen und entfernen.
6. *Bleibt der Baustein für Gästeprofile im Dienst?* Die Seite nutzt ihn seit
   August nicht mehr. Mit den Korrekturen nimmt der Dienst keine neuen
   Profile an und ändert keine bestehenden. Zwei Dinge bleiben. Erstens
   bleiben Profile liegen, die schon gespeichert sind. Sie fallen zwei Jahre
   nach dem letzten gezählten Besuch von selbst weg. Ob im echten Dienst
   welche liegen, hat die Probe nicht nachgesehen. Zweitens kann jeder mit
   einer Mailadresse oder Telefonnummer das zugehörige Profil löschen lassen,
   ohne Nachweis. Das ist als einfacher Widerruf gedacht und verrät nichts,
   weil die Antwort immer dieselbe ist. Es heißt aber auch: Ein Fremder kann
   das Profil eines Gastes löschen. Ob das so genügt, ist eine Frage des
   Datenschutzes und keine der Technik. Wer den Baustein nicht mehr will,
   lässt ihn samt den gespeicherten Profilen entfernen. Entscheiden muss
   Hannah als Verantwortliche.

### 3.4 Bestellungen zum Mitnehmen

**Was geprüft wurde.** Vorbestellung für einen kommenden Tag, Summe und
Bestellnummer, Doppelklick, sechs Fälle, die abgelehnt werden müssen (ohne
Telefonnummer, elf Portionen, Wochenende, falsche Abholzeit und weitere), die
Statusseite des Gastes, „Essen fertig“ und „abgeholt“ durch das Haus.

**Ein Fehler, den die Probe gefunden hat.** Ein Doppelklick auf „bestellen“
legte bei einer Vorbestellung zwei Bestellungen an. Der Dienst verglich mit
dem heutigen Tag statt mit dem Abholtag. Behoben, bisher nur im Testdienst.

**Zwei weitere Fehler aus der Gegenprüfung.** Beide betreffen dieselbe
Stelle, die erkennt, ob jemand zweimal gedrückt hat. Behoben, bisher nur im
Testdienst.

1. *Eine zweite, echte Bestellung wurde verschluckt.* Der Dienst verglich
   Name, Telefonnummer und Summe. Zwei Gerichte kosten oft gleich viel. Wer
   nach dem ersten ein anderes zum selben Preis bestellte, las „haben wir
   schon“ und bekam es nie. Jetzt vergleicht der Dienst die Gerichte selbst.
   Hat der Gast eine Abholzeit genannt, gehört auch sie dazu.
2. *Der zweite Klick auf eine volle Viertelstunde.* Füllte die erste
   Bestellung die Viertelstunde, bekam der Gast beim zweiten Klick „die Küche
   ist ausgelastet, wähl eine andere Zeit“. Wer dem folgte, bestellte ein
   zweites Mal. Jetzt erkennt der Dienst zuerst den Doppelklick.

**Zwei Rückschritte, die die zweite Runde fand.** Beide entstanden durch die
Korrektur oben. Behoben, bisher nur im Testdienst.

3. *Die Küche verschiebt, der Gast drückt noch einmal.* Verschob die Küche
   eine Bestellung von 12:30 auf 12:45 und schickte der Gast dieselbe
   Bestellung für 12:30 noch einmal ab, legte der Dienst eine zweite an.
   Jetzt vergleicht er mit der Zeit, die der Gast genannt hat.
4. *Dieselben Gerichte in anderer Reihenfolge.* Der Dienst hielt das für
   eine neue Bestellung. Die Seite schickt die Gerichte immer in derselben
   Reihenfolge, ein Doppelklick war also nicht betroffen. Jetzt spielt die
   Reihenfolge keine Rolle mehr.

Was bleibt: Wer am selben Tag ohne Wunschzeit dasselbe noch einmal bestellt,
solange die erste Bestellung offen ist, liest „haben wir schon“. Das ist die
Absicht hinter der Regel. Wer wirklich zweimal dasselbe will, nennt eine
Abholzeit oder ruft an.

**Nachweis.** `npm run generalprobe` am 22.12.2026, Teil 4: 15 von 15 Punkten.
Die fünf Fehler stehen als feste Beispiele in `npm run check:generalprobe`.

**Was die Probe nicht zeigen kann.** Die Meldung jeder Bestellung per Mail an
den Service und die SMS „Essen fertig“ gibt es im Testdienst nicht.

**Zuständig.** Jonas für die Technik. Küche und Service für Karte und Ablauf.

**Was noch entschieden werden muss.**

1. *Wer trägt jede Woche den Menüplan ein?* Der Menüplan ist die eine Quelle
   für das Mitnehmen, die Mittagskarte und die Faltkarte. Im echten Dienst
   wurde er zuletzt am 12.09.2026 gespeichert, für die Woche ab 07.09. Seither
   schreibt der Dienst ihn von selbst Woche für Woche fort. Die neue Seite
   zeigt also heute die Gerichte vom September als Karte dieser Woche. Geht
   die Seite so live, bestellen Gäste Gerichte, die niemand kocht. Vor dem
   Wechsel muss der Plan der ersten Woche stehen, und jemand muss ihn danach
   jede Woche pflegen. Entscheiden muss Wolfgang, wer das ist.
2. *Bestellungen laufen nur noch über den neuen Dienst?* Der alte
   Lieferservice unter `lieferservice.wirtschaft-dornbirn.at` läuft weiter.
   Wenn beide Wege offen bleiben, kommen Bestellungen an zwei Stellen an.
   Entscheiden müssen Wolfgang und Hannah.

### 3.5 Anfragen

**Was geprüft wurde.** Beide Formulare, „Feste & Catering“ und „Agentur“:
Die Anfrage wird gespeichert und steht in der Wirt-Ansicht. Ein Spam-Eintrag
wird still verworfen. Ohne Einwilligung und ohne gültige Mailadresse wird
nichts angenommen. Das Haus hakt eine Anfrage ab.

**Nachweis.** `npm run generalprobe` am 22.12.2026, Teil 5: 8 von 8 Punkten.

**Was die Probe nicht zeigen kann.** Im echten Dienst geht jede Anfrage als
Mail an Emma & Eugen, und der Gast bekommt eine Bestätigung. Der Testdienst
verschickt beides nicht.

**Zuständig.** Jonas für die Technik. Emma & Eugen empfangen die Anfragen
(Hausentscheid vom 03.11.2026). Sarah für das Mailkonto des Hauses.

**Was noch entschieden werden muss.**

1. *Mailversand über das Konto des Hauses.* Für `wirtschaft-dornbirn.at` sind
   die Einträge bei Brevo vollständig (geprüft am 22.12.). Für `eugen.family`
   fehlen bei Brevo selbst die beiden Gegenstücke zur Signatur. Die Einträge
   bei Hetzner stimmen. Das kann nur Brevo beheben. Sarah fragt beim Support
   von Brevo nach. Solange das offen ist, stellt der Dienst nicht um und
   verschickt weiter über das bisherige Konto. Das hält den Wechsel der
   Webseite nicht auf.
2. *Eine echte Probe-Anfrage am Tag des Wechsels.* Eine Anfrage über das
   Formular abschicken und nachsehen, ob beide Mails ankommen.

### 3.6 Rückweg

Der Rückweg hat fünf Teile. Jeder beantwortet eine andere Frage.

**a) Kommt die alte Seite zurück, wenn etwas schiefgeht?** Ja. Die alte
WordPress-Seite wird beim Wechsel nicht angefasst. Sie bleibt auf dem Server
bei Hetzner liegen. Der Wechsel ändert nur, wohin die Domain zeigt.
Nachgeprüft am 22.12.: Die Domain zeigt auf `78.47.8.180`, die DNS-Verwaltung
liegt bei Hetzner. DNS ist das Adressbuch des Internets: Es sagt, auf welchen
Server ein Name zeigt.

**b) Wie schnell ist der Rückweg?** Das hängt an einer Zahl. Die Einträge der
Domain tragen heute eine Haltbarkeit von 24 Stunden. So lange merken sich
fremde Rechner die alte Antwort. Wird der Eintrag direkt bei Hetzner
umgestellt, dauert der Wechsel und auch der Rückweg bis zu einem Tag. Liegt
die DNS-Verwaltung vorher bei Cloudflare, sind es Minuten. Das ist Teil B der
Etappe 6.

**c) Gehen Daten verloren?** Nein, wenn vorher gesichert wird. Die Sicherung
des Dienstes enthält jetzt alle neun Tabellen. Geprobt im Testdienst:
sichern, einen Eintrag dazulegen, zurückspielen. Danach war der Bestand Zeile
für Zeile derselbe, und der spätere Eintrag war weg. Eine Ausnahme ist ein
interner Zähler, der jede Änderung mitzählt. Er zählt auch das Zurückspielen
selbst und ist vom Vergleich ausgenommen.

*Das heißt auch:* Zurückspielen ersetzt alles. Was zwischen dem Sichern und
dem Zurückspielen eingeht, ist danach weg. Zurückgespielt wird deshalb nur in
einen leeren Dienst oder dann, wenn der Zwischenstand verworfen werden soll.

*Ein Fehler, den die Probe gefunden hat:* Die Sicherung ließ bisher zwei
Tabellen aus, nämlich die Gästeprofile und die Widersprüche gegen
Terminhinweise. Bei einem Umzug des Dienstes in ein anderes Konto wären sie
verloren gegangen. Behoben, bisher nur im Testdienst. Ältere Sicherungen
lassen sich weiter einspielen.

*Drei weitere Fehler aus der Gegenprüfung,* behoben, bisher nur im
Testdienst:

1. Eine Sicherungsdatei mit einer unlesbaren Zeile wurde eingespielt und
   festgeschrieben. Danach scheiterte jeder Aufruf, der diese Tabelle las,
   und der alte Bestand war weg. So eine Datei entsteht nicht von selbst,
   aber leicht, wenn jemand sie von Hand bearbeitet. Jetzt prüft der Dienst
   jede Zeile, bevor er etwas ersetzt.
2. Die Sicherung verlangt den Hausschlüssel jetzt immer. Bisher hätte ein
   Schalter für Testphasen, der die Wirt-Ansicht ohne Schlüssel öffnet, auch
   die Sicherung geöffnet. Der Schalter steht im echten Dienst und im
   Testdienst auf „aus“.
3. Nach dem Einspielen stellt der Dienst seinen Wecker für das tägliche
   Aufräumen neu. Ohne Wecker wären die Löschfristen in einem frisch
   umgezogenen Dienst erst wieder angelaufen, wenn jemand bucht.

*Ein vierter Fehler aus der zweiten Runde,* behoben, bisher nur im
Testdienst: Die erste Korrektur prüfte nur, ob jede Zeile lesbar ist. Eine
Datei, in der eine Einstellung die falsche Form hatte, wurde trotzdem
eingespielt und festgeschrieben. Ein Beispiel: Wo der Dienst eine Liste
erwartet, stand etwas anderes. Danach scheiterten die Wirt-Ansicht und jede
neue Buchung. Jetzt prüft der Dienst in zwei Schritten. Zuerst die Form:
Jede Einstellung muss von der Art sein, die der Dienst erwartet. Dann liest
er den eingespielten Bestand einmal zur Probe, so wie es Wirt-Ansicht,
Bildschirm und Küche tun. Scheitert das, nimmt er alles zurück, und der alte
Bestand bleibt. Die Ablehnung nennt den Grund, zum Beispiel
`einstellungen_3_wert_liste` oder `bestand_unlesbar`. Gegengeprobt mit der
echten Sicherung des Testdienstes: Sie besteht beide Schritte.

*Wichtig:* Eine Sicherungsdatei enthält Gästedaten, seit dieser Korrektur
auch freiwillig angegebene Unverträglichkeiten. Sie gehört nie ins
Repository, nicht in eine Mail und nicht in einen Chat. Nur lokal ablegen und
nach Gebrauch löschen.

**d) Was ist mit Buchungen aus der Zwischenzeit?** Reservierungen und
Bestellungen, die auf der neuen Seite eingehen, stehen im neuen Dienst. Geht
die Domain zurück auf die alte Seite, bleiben sie dort stehen und gehen nicht
verloren. Die alte Seite kennt sie aber nicht. Das Haus sieht sie weiter in
der Wirt-Ansicht und im Tageszettel.

**e) Was hängt außer der Domain noch am Wechsel?** Zwei Einstellungen im
Dienst. Am Tag des Wechsels setzt sie der Befehl `npm run umstellen`.

- *Wer den Dienst ansprechen darf.* Der Dienst antwortet nur Seiten, deren
  Adresse auf seiner Liste steht. Bisher ersetzte der Befehl diese Liste:
  Danach stand nur noch die Domain darauf. Die Wirt-Ansicht auf den Geräten
  des Hauses läuft aber unter `wirtschaft-dornbirn.pages.dev`, und dorthin
  zeigen auch die gedruckten QR-Codes. Wäre das so ausgerollt worden, hätten
  beide keine Antwort mehr vom Dienst bekommen. Die Prüfung `npm run ci`
  hätte den Fehler allerdings mit Rot gemeldet. Der Wechsel wäre dann mitten
  am Vormittag steckengeblieben. Gefunden am 22.12. in einem Trockenlauf:
  Der Befehl wurde in einer Kopie des Repositorys wirklich ausgeführt. Jetzt
  ergänzt er die Liste nur noch. Was darauf steht, bleibt. Alte Adressen
  nimmt später ein Mensch von Hand heraus (Etappe 7).
- *Wohin die Links in den Mails zeigen.* Bestellbestätigung, Warteliste und
  Wochenkarte verlinken auf die Seite. Nach dem Umstellen zeigen diese Links
  auf die Domain. Geht die Domain zurück auf die alte Seite, laufen sie ins
  Leere. Der Rückweg hat deshalb einen zweiten Schritt: die Umstellung im
  Repository zurücknehmen und den Dienst neu ausrollen. Das eilt nicht.
  Reservierung, Absage und Wirt-Ansicht hängen nicht daran.

**Nachweis.** `npm run generalprobe -- --mit-wiederherstellung` am
22.12.2026, Teil 6: 8 von 8 Punkten. DNS-Abfrage und Aufruf der alten Seite
am 22.12. `npm run check:unterdomains` am 22.12.: 3 von 3 Unterdomains haben
noch keinen eigenen Eintrag. Trockenlauf des Umstell-Befehls am 22.12. in
einer Kopie des Repositorys: Die Domain steht schon auf der Liste, der Befehl
ändert deshalb nur noch die Links in den Mails und die Ziele der QR-Codes.
`npm run ci` ist danach grün, ein zweiter Aufruf ändert nichts. Der
Trockenlauf steht als festes Beispiel in `npm run check:testseite`.

**Zuständig.** Jonas für Sicherung und Umschalten. Markus für die Einträge
bei Hetzner. Sarah für das Cloudflare-Konto des Hauses. Hannah für die
Geräte des Hauses.

**Was noch entschieden werden muss.**

1. *Drei Unterdomains absichern.* `gutscheine.`, `lieferservice.` und
   `tischreservierung.` haben keinen eigenen Eintrag. Sie hängen an einem
   Platzhalter, der jeden Namen auf `www` leitet. Zieht `www` um, ziehen sie
   unbemerkt mit und sind kaputt. Vorher braucht jede einen eigenen Eintrag
   auf den alten Server. Das ist Teil A der Etappe 6. Zuständig ist Markus.
   Erledigt ist es, wenn `npm run check:unterdomains` drei eigene Einträge
   meldet.
2. *Welchen Weg nimmt die Domain?* Die Hauptadresse ohne `www` kann nur dann
   auf die neue Seite zeigen, wenn Cloudflare die DNS-Verwaltung übernimmt.
   Dafür braucht es ein Cloudflare-Konto des Hauses und ein bis zwei Tage
   Vorlauf. Empfehlung: diesen Weg gehen, weil dann auch der Rückweg nur
   Minuten dauert. Entscheiden müssen Jonas und Sarah. Bleibt die Verwaltung
   bei Hetzner, muss die Haltbarkeit der Einträge mindestens einen Tag vor dem
   Wechsel von 24 Stunden auf fünf Minuten gesenkt werden.
3. *Bleibt der Dienst im Januar, wo er ist?* Empfehlung: ja. Im Januar
   wechselt nur die Webseite. Der Umzug des Dienstes in das Konto des Hauses
   ist ein eigener Schritt danach. Zwei Umzüge am selben Tag machen jeden
   Fehler schwerer zu finden. Dazu kommt: Die Absage-Links in schon
   verschickten Mails zeigen auf die heutige Adresse des Dienstes. Entscheiden
   muss Jonas.
4. *Wann wechseln die Geräte des Hauses auf die neue Adresse der
   Wirt-Ansicht?* Nach dem Wechsel gibt es die Wirt-Ansicht unter zwei
   Adressen: wie bisher unter `wirtschaft-dornbirn.pages.dev` und neu unter
   der Domain. Die bisherige läuft weiter, es eilt also nicht. Beim Wechsel
   gibt jedes Gerät den Hausschlüssel neu ein und erlaubt Mitteilungen neu,
   denn beides gilt je Adresse. Erst wenn alle Geräte gewechselt haben und
   keine Faltkarte mit altem QR-Code mehr ausliegt, kommt die bisherige
   Adresse von der Liste. Das ist Etappe 7. Entscheiden muss Hannah.

## 4. Was die Probe an der Seite gefunden hat

Neben den Fehlern im Dienst hat die Probe die Seite selbst gemessen:
Wie schnell steht das Wichtige da, und springt etwas? Gemessen wurde mit
Lighthouse, dem Prüfwerkzeug von Google. Es stellt ein Mittelklasse-Telefon
mit langsamem Mobilfunk nach.

| Seite | Befund | Vorher | Nachher |
| --- | --- | --- | --- |
| Startseite | Überschrift und die zwei Hauptknöpfe blieben unsichtbar, bis ein Skript geladen war. Fiel das Skript aus, kamen sie gar nicht. | Überschrift nach 4,7 Sekunden, knapp eine Sekunde nach dem ersten Bild | Überschrift nach 3,5 Sekunden mit dem ersten Bild, auch ohne Skript |
| Events | Die Kacheln kamen nach drei Abrufen hintereinander. Bis dahin standen Hinweis und Anmeldung im Bild und sprangen dann weg. | Layoutsprung 0,58 | Layoutsprung 0,03. Die hinterlegte Liste und die Adresse des Dienstes laden gleichzeitig, die Frage an den Dienst folgt direkt darauf. |
| Events | Telefone luden die schwere Bildfassung. | 2,9 MB für das ganze Programm | 1,0 MB |
| Mittagskarte | Das Blatt stand am Telefon zuerst groß da und sprang dann zusammen. | Layoutsprung 0,48 | 0 |
| Mittagskarte | Drei Programmteile luden nacheinander statt gleichzeitig. Erst danach kamen die Speisen. | Speisen nach 4,7 Sekunden | Speisen nach 3,1 Sekunden |
| Mittagskarte | Auf der Testseite fragte die Karte den echten Dienst und wurde abgewiesen. | Fehler in der Konsole, hinterlegte Karte | Karte kommt vom Testdienst |
| Alle Seiten mit Instagram-Streifen | Die sechs Bilder des Streifens luden sofort mit, obwohl er ganz unten steht. Am Telefon auch die drei, die dort gar nicht gezeigt werden. | 6 Abrufe, 140 KB, ohne Scrollen | 0 Abrufe ohne Scrollen. Beim Hinscrollen 3 am Telefon, 6 am Rechner. |
| Events | Für Abende unter „schon gelaufen“ gab es kein Ersatzbild, wenn das Eventbild fehlt. | leeres Bild | Ersatzbild wie bei den kommenden Abenden |
| Events | Antwortet der Dienst nicht, gilt nach sechs Sekunden die hinterlegte Liste. Auf älteren Telefonen (vor iOS 16) gab es diese Frist nicht. Für die Dateien der Seite selbst gab es gar keine. | Warten ohne Ende | sechs Sekunden auf jedem Gerät, für den Dienst und für jede Datei |
| Events | Lieferte der Dienst einen einzigen Abend in falscher Form, zum Beispiel mit unlesbarem Datum, zeigte die Seite statt des Programms nur „Die Termine konnten gerade nicht geladen werden“. | kein Programm | Die Seite prüft jeden Abend und baut das Programm einmal zur Probe. Geht das schief, zeigt sie die hinterlegte Liste. |

Ein Layoutsprung misst, wie stark sich der Inhalt beim Laden verschiebt. Unter
0,1 gilt als gut.

**Die Messwerte.** Lighthouse vergibt für das Tempo eine Punktzahl von 0 bis
100. Ab 90 gilt eine Seite als schnell. Gemessen am 22.12.2026 auf der
Testseite, mit wirklich gebremster Leitung und gebremstem Prozessor. Vorher je
ein Lauf, nachher der mittlere von drei Läufen.

| Seite | Punktzahl vorher | Punktzahl nachher | Was dahintersteht |
| --- | --- | --- | --- |
| Startseite | 71 | 83 | Überschrift 4,7 → 3,5 Sekunden |
| Events | 57 | 94 bis 95 | Layoutsprung 0,58 → 0,03 |
| Mittagskarte | 92 | 94 | Speisen 4,7 → 3,1 Sekunden |
| Tischreservierung | 96 | unverändert | nichts gefunden |
| Takeaway | 96 | unverändert | nichts gefunden |

Vier Hinweise zum Lesen:

- *Zwei Messreihen für die Events-Seite.* Am Vormittag des 22.12. ergaben
  drei Läufe 95, 95 und 95. Nach der letzten Korrektur am Nachmittag ergaben
  drei Läufe 94, 95 und 94. Die Rechenzeit der Seite war in beiden Reihen
  gleich. Was schwankte, war die Zeit bis zum ersten Bild: zwischen 2,1 und
  2,3 Sekunden. Ein Punkt Unterschied liegt also in der Streuung der Messung.
- *Zwei Messarten.* Lighthouse rechnet die langsame Leitung normalerweise nur
  hoch. Diese Rechnung übersah den Sprung auf der Events-Seite ganz (98 von
  100 Punkten) und überschätzte den Abstand auf der Startseite. Deshalb
  gelten hier die Läufe mit wirklich gebremster Leitung. Eine Ausnahme: Der
  Sprung der Mittagskarte (0,48) wurde ohne Bremse beobachtet, also wie im
  WLAN. Mit Bremse kam er nur, wenn das Skript nach dem ersten Bild eintraf.
- *Die Mittagskarte.* Die 4,7 Sekunden gelten für die echte neue Seite mit dem
  alten Stand. Auf der Testseite waren es vor der Korrektur 6,1 Sekunden, weil
  die Karte dort erst abgewiesen wurde.
- *Die Startseite bleibt unter 90.* Was ihr fehlt, ist die Zeit bis zum ersten
  Bild. Davor muss die Gestaltungsdatei der ganzen Seite geladen sein, und
  sie ist mit 59 Kilobyte groß. Sie zu teilen oder beim Veröffentlichen zu
  verkleinern wäre ein eigener Umbau und gehört nicht in die Woche vor dem
  Wechsel.

**Ausprobiert und wieder verworfen.** Das gleichzeitige Laden der
Programmteile wurde auch auf der Tischreservierung und beim Takeaway
ausprobiert. Dort brachte es nichts Messbares, also ist es wieder draußen.

**Bewusst nicht geändert, weil es Geschmack ist:**

1. *Der Auftritt der Überschrift am Rechner.* Am Rechner blendet der Text im
   Kopfbild weiter gestaffelt ein. Das dauert gut eine Sekunde. Am Telefon
   steht er sofort da. Wer es auch am Rechner sofort will: eine Zeile.
2. *Die scharfe Bildfassung am Rechner.* Am breiten Bildschirm mit doppelter
   Pixeldichte lädt die Events-Seite weiter die scharfe Fassung, wie am 24.09.
   gewünscht. Eine Kachel ist dort rund 300 Punkte breit. Die leichte Fassung
   hat dafür schon doppelt so viele Pixel wie nötig. Ein sichtbarer
   Unterschied ist nicht zu erwarten.
3. *Die Mittagskarte am Telefon.* Die Karte ist ein A4-Blatt zum Drucken. Am
   Telefon wird es auf 45 Prozent verkleinert. Die Schrift ist dann knapp 6
   Pixel hoch, üblich sind 16. Lesen kann man das nur mit Aufziehen. Eine
   eigene Ansicht für das Telefon wäre eine Gestaltungsaufgabe.
4. *Kleine Texte mit schwachem Kontrast.* Auf sechs Seiten sind einzelne
   kleine Texte heller, als die Regel für gute Lesbarkeit verlangt. Die Regel
   heißt: Schrift und Hintergrund sollen sich im Verhältnis 4,5 zu 1
   unterscheiden. Am wichtigsten sind die Allergen-Kürzel beim Takeaway mit
   3,5 zu 1. Dazu kommen das Datum auf den Event-Kacheln (3,6), die Hinweise
   unter Uhrzeit und Abholzeit (4,0), die Wochenzeile der Mittagskarte in
   Gold auf Weiß (2,6) sowie der Hinweis unter den Instagram-Bildern und die
   Zeile im Fuß (2,4 bis 4,1). Die Startseite ist ohne Befund. Dunkler machen
   ist schnell getan, ändert aber Farben der Gestaltung. Entscheiden muss
   Jonas.

## 5. Die Gegenprüfung

Nach der Probe hat ein zweites Prüfprogramm eines anderen Herstellers alles
gelesen, was die Probe geändert hat. Es bekam die Änderungen, aber nicht
meine Begründungen dazu, und weder Schlüssel noch Gästedaten. Jeder Punkt
wurde am Code nachgeprüft, bevor etwas geändert wurde.

Es gab zwei Runden und einen Trockenlauf.

- **Runde 1** las alles und fand 20 Punkte. 17 sind behoben, 3 bleiben
  bewusst, wie sie sind.
- **Runde 2** las nur die Korrekturen der ersten Runde. Sie bestätigte die
  17 Korrekturen am Code, zum Teil mit Einschränkung, und fand 13 neue
  Punkte. Acht Korrekturen ließen eine Lücke. Zwei hatten an anderer Stelle
  etwas verschlechtert. Drei Punkte betrafen neu geschriebene Zeilen. Alle
  13 sind bearbeitet.
- **Der Trockenlauf** für den Tag des Wechsels fand danach einen Fehler, den
  keine der beiden Runden sehen konnte. Er lag nicht in den geänderten
  Zeilen (Abschnitt 3.6 e).

### 5.1 Was behoben ist

| Wo | Was | Gefunden in | Steht in |
| --- | --- | --- | --- |
| Dienst | Öffentlicher Weg gab Gästeprofile heraus | Runde 1 | 3.3, Fehler 3 |
| Dienst | Zwei Buchungen im selben Augenblick | Runde 1, Lücke in Runde 2 | 3.3, Fehler 4 |
| Dienst | Eine Buchung konnte ein Gästeprofil anlegen oder ändern | Runde 2 | 3.3, Fehler 5 |
| Dienst | Profile im offenen Testbetrieb sichtbar | Runde 2 | 3.3, Fehler 6 |
| Dienst | Zweite Bestellung verschluckt, zweiter Klick auf volle Viertelstunde | Runde 1 | 3.4 |
| Dienst | Doppelte Bestellung nach „dauert länger“ und bei anderer Reihenfolge der Gerichte | Runde 2 | 3.4 |
| Dienst | Unlesbare Sicherungsdatei, Sicherung ohne Schlüssel, Wecker nach dem Einspielen | Runde 1 | 3.6 c |
| Dienst | Sicherungsdatei mit Einstellungen in falscher Form | Runde 2 | 3.6 c |
| Probe | Das Ziel der Probe ließ sich beim Aufruf frei wählen. Jede Adresse mit „probe“ oder „test“ im Namen hätte den Hausschlüssel bekommen. Jetzt steht das Ziel fest in der Einstellungsdatei. | Runde 1 | 10 |
| Probe | Das Aufräumen meldete „alles entfernt“, auch wenn der Testdienst gar nicht geantwortet hatte. Jetzt bricht es dann ab. Zusätzlich prüft es, dass kein Probetag voll gemeldet oder gesperrt bleibt. | Runde 1 | 10 |
| Probe | Eine Weiterleitung oder ein Bestand ohne Inhalt konnte als bestanden durchgehen. Jetzt bricht die Probe bei jeder Weiterleitung ab und verlangt einen vollständigen Bestand. | Runde 2 | 10 |
| Prüfung alte Adressen | Verlangt je Adresse genau ihren Abend | Runde 1 | 3.2 |
| Prüfung alte Adressen | Zählte eine falsche Weiterleitung als kommenden Abend mit und las ein fehlendes Programm als „nicht mehr im Programm“ | Runde 2 | 3.2 |
| Tägliche Programmprüfung | Prüft auch das Haus, von dem die Antwort kommt, und nennt unlesbare Unterseiten | Runde 1 | 3.1 |
| Tägliche Programmprüfung | Eine Quelle gilt erst als gelesen, wenn ihr Inhalt ganz da ist | Runde 2 | 3.1 |
| Seite | Ersatzbild für gelaufene Abende, Frist auf älteren Telefonen, Druckbild der Mittagskarte auf der Testseite | Runde 1 | 4 |
| Seite | Ein kaputter Abend vom Dienst verdrängt das Programm nicht mehr. Die Frist gilt auch für die Dateien der Seite. | Runde 2 | 4 |
| Umstell-Befehl | Ersetzte die Liste der Adressen, die den Dienst ansprechen dürfen | Trockenlauf | 3.6 e |
| Feste Beispiele | Drei Beispiele prüften nicht, was ihr Name versprach | Runde 2 | 5.2 |
| Dieses Blatt | Acht Aussagen waren zu grob und sind berichtigt, darunter die Zahl der Abende mit Kachel (20, nicht 22) und die Uhrzeit der täglichen Prüfung | Runde 1 | 3.1, 3.2, 3.3, 3.6, 4, 6, 10 |
| Dieses Blatt | Dieser Abschnitt trennte nicht zwischen Prüfungen, die immer mitlaufen, und einmaligen Nachweisen. Die Entscheidung zu den Gästeprofilen nannte nur das Löschen, nicht das Ändern. Es fehlte, was nach dem Aufräumen der Probe zurückbleibt. | Runde 2 | 3.3, 5.2, 10 |

### 5.2 Womit das belegt ist

Es gibt zwei Arten von Nachweis. Der Unterschied zählt.

**Läuft bei jeder Änderung von selbst mit.** Diese vier Prüfungen sind Teil
von `npm run ci`. Sie brauchen kein Netz und keine echten Daten. Jede
besteht aus festen Beispielen. Ein festes Beispiel ist ein durchgespielter
Fall mit bekanntem Ergebnis. Nimmt jemand eine Korrektur zurück, schlägt es
an.

| Prüfung | Was sie festhält |
| --- | --- |
| `npm run check:generalprobe` | Alle Korrekturen im Dienst aus 3.3, 3.4 und 3.6 c. Dazu die Schranken der Probe selbst. |
| `npm run check:sicherung` | Form und Vollständigkeit der Sicherung mit allen neun Tabellen. Ältere Sicherungen bleiben lesbar. |
| `npm run check:eventseite` | 77 Beispiele für die Events-Seite: Ausfall des Dienstes, kaputte Abende, Fristen |
| `npm run check:testseite` | Der Umstell-Befehl, ausgeführt an einer Kopie: Keine erlaubte Adresse geht verloren, ein zweiter Lauf ändert nichts. |

Gegengeprobt wurde, dass die Beispiele wirklich anschlagen. Dafür liefen sie
gegen den Stand vor der jeweiligen Korrektur.

| Die Beispiele liefen gegen | Anschläge |
| --- | --- |
| den Stand vor Runde 1, Dienst und Probe | 36 |
| den Dienst vor Runde 2 | 28 |
| die Probe vor Runde 2 | 4 |
| den Dienst ohne die Formprüfung der Sicherung | 17. Sieben von 13 Dateien mit falscher Form wären eingespielt worden. |
| den Umstell-Befehl vor der Korrektur | 7 |
| die Events-Seite vor Runde 2 | 1. Außerdem endet der Lauf nie: Die Seite wartete ohne Ende auf eine hängende Datei. |

**Einmal nachgewiesen, läuft nicht von selbst mit.** Diese Nachweise
brauchen das Netz, einen Browser oder den Testdienst. Sie stehen mit Datum
in diesem Blatt und lassen sich wiederholen. Bei einer Änderung am Code
laufen sie aber nicht von selbst.

- Die Generalprobe gegen den Testdienst: 61 von 61, zuletzt am 22.12. nach
  dem Ausrollen aller Korrekturen.
- Die Prüfung der alten Adressen und die Programmprüfung gegen die
  Testseite, zuletzt am 22.12. Die Programmprüfung läuft außerdem jeden
  Morgen bei GitHub.
- Die Gegenproben dieser beiden Prüfungen: fünf verfälschte Weiterleitungen
  (3.2), eine Quelle, deren Inhalt nie ankommt (3.1), und ein Dienst, der
  statt des Programms einen Fehler liefert.
- Alles, was im Browser nachgesehen wurde: die Kachel beim alten Eventlink,
  das Ersatzbild, das Druckbild der Mittagskarte, der Instagram-Streifen.
  Auf der Testseite nachgestellt am 22.12.: kaputte Abende vom Dienst, ein
  gesperrter Dienst und zwei hängende Dateien. Jedes Mal standen alle 31
  Kacheln da.
- Die Messwerte von Lighthouse (Abschnitt 4).
- Die Berichtigungen an diesem Blatt.

### 5.3 Bewusst nicht geändert

1. *Gleicher Name und gleiche Telefonnummer gelten als derselbe Gast,* auch
   wenn die Mailadresse eine andere ist. Die Antwort „haben wir schon“ nennt
   dann die gespeicherte Personenzahl. Wer Name, Tag, Uhrzeit und
   Telefonnummer eines Gastes kennt, erfährt also, für wie viele Personen
   reserviert ist. Mehr nicht. Die Regel strenger zu machen hieße, dass ein
   Doppelklick mit leicht anderer Eingabe zwei Reservierungen anlegt.
2. *Warteliste und Newsletter sagen „schon eingetragen“.* Wer eine fremde
   Mailadresse eingibt, erfährt so, ob sie auf der Liste steht. Beim
   Newsletter gilt das nur für eine bestätigte Anmeldung zu genau dieser
   Liste. Die Alternative wäre, immer „danke“ zu sagen. Dann wüsste aber
   auch ein Gast nicht mehr, ob er schon draufsteht. Entscheiden kann das
   Hannah.
3. *Schriften bleiben ein Jahr im Browser gespeichert.* Das spart bei jedem
   Besuch Ladezeit. Die Kehrseite: Wird eine Schriftdatei je ausgetauscht,
   braucht sie einen neuen Dateinamen, sonst sehen Stammgäste ein Jahr lang
   die alte.

### 5.4 Was offen bleibt

- *Der Widerruf eines Gästeprofils ohne Nachweis.* Das ist eine Entscheidung
  und kein Fehler (Abschnitt 3.3, Entscheidung 6).
- *Die Schwäche des Dienstes beim Merken von Unterseiten* (Abschnitt 3.1).
  Sie ist durch die tägliche Prüfung abgesichert.
- *Der laufende Betrieb bei Cloudflare.* Die festen Beispiele spielen den
  Dienst nach. Echte Gleichzeitigkeit, den Wecker für das tägliche Aufräumen
  und die Zustellung von Mails konnte keine der beiden Runden prüfen.

## 6. Was die Probe nicht abdeckt

Eine Probe im Testdienst kann nicht alles zeigen. Diese Dinge bleiben für den
Tag des Wechsels oder für einen eigenen Test:

- **Mails, SMS und Push-Meldungen.** Belegt ist: Der Testdienst sagt selbst,
  dass er keine Mails verschicken darf, und meldet bei jeder Anfrage „keine
  Mail verschickt“. Bei „Essen fertig“ ging keine SMS hinaus. Nicht geprüft
  sind Push-Meldungen. Ist an der Wirt-Ansicht der Testseite ein Gerät dafür
  angemeldet, bekommt es während der Probe Meldungen mit „TEST Generalprobe“.
- **Der Ticketkauf selbst.** Er findet bei Ticketist statt. Geprüft sind die
  Links dorthin, nicht der Kauf.
- **Das Umschalten der Domain.** Es lässt sich nicht proben, ohne die Domain
  anzufassen. Geprüft ist alles davor und alles danach.
- **Der echte Bestand.** Die Probe hat keine echten Gästedaten gelesen.
- **Echte Geräte.** Gemessen wurde im Browser ohne Fenster. Das Drucken der
  Mittagskarte vom iPhone und die Wirt-Ansicht am Tablet des Hauses sind
  davon nicht erfasst.
- **Der laufende Betrieb bei Cloudflare.** Zwei Buchungen im selben
  Augenblick und der Wecker für das tägliche Aufräumen sind mit einem Nachbau
  des Dienstes geprüft, nicht auf der Plattform selbst.

## 7. Was jetzt wo liegt

| Änderung | Testdienst und Testseite | Echter Dienst und echte Seite |
| --- | --- | --- |
| 17 Korrekturen im Dienst: vier aus der Probe, sieben aus der ersten und sechs aus der zweiten Runde der Gegenprüfung (Pull Request #295) | ausgerollt und geprüft, zuletzt am 22.12. | noch der alte Stand. **Der öffentliche Weg zu den Gästeprofilen ist dort noch offen.** |
| Korrekturen an Startseite, Events, Mittagskarte, Instagram-Streifen und alten Eventlinks (Pull Request #296, Branch `generalprobe-januar`) | ausgerollt und geprüft, zuletzt am 22.12. | noch der alte Stand |
| Korrektur der täglichen Programmprüfung (Branch `generalprobe-januar`) | mit der Welt nach dem Wechsel nachgestellt | greift, sobald der Branch in `main` liegt. GitHub führt die Prüfung von dort aus. |
| Umstell-Befehl für den Tag des Wechsels (Branch `generalprobe-januar`) | an einer Kopie des Repositorys trocken geprobt, `npm run ci` danach grün | greift, sobald der Branch in `main` liegt. Ausgeführt wird der Befehl erst am Tag des Wechsels. |
| Originaldomain `wirtschaft-dornbirn.at` | nicht betroffen | unverändert die alte WordPress-Seite |

Live geht nichts von selbst. Jeder Schritt in den echten Dienst und auf die
echte Seite braucht ein ausdrückliches Ja von Jonas.

## 8. Vor dem Wechsel: die Ja-oder-Nein-Liste

Der Wechsel findet nur statt, wenn jede Zeile ein Ja hat.

| Nr. | Frage | Wer sagt Ja | Womit geprüft |
| --- | --- | --- | --- |
| 1 | Sind die Korrekturen im echten Dienst? | Jonas | Pull Request #295 zusammengeführt, Dienst ausgerollt, fünf Zeitpläne in der Ausgabe |
| 2 | Liegen die Korrekturen an der Seite und an der Programmprüfung in `main`? | Jonas | Branch `generalprobe-januar` zusammengeführt, `npm run ci` grün |
| 3 | Haben die drei Unterdomains eigene Einträge? | Markus | `npm run check:unterdomains` meldet 3 von 3 |
| 4 | Liegt die DNS-Verwaltung bei Cloudflare, oder ist die Haltbarkeit gesenkt? | Jonas, Sarah | DNS-Abfrage |
| 5 | Steht der Menüplan der ersten Woche? | Wolfgang | Mittagskarte der neuen Seite zeigt die richtigen Gerichte |
| 6 | Sind die Schließtage eingetragen? | Hannah | Wirt-Ansicht |
| 7 | Sind die Testeinträge aus dem echten Dienst entfernt? | Hannah | Wirt-Ansicht |
| 8 | Ist klar, welches System ab dem Wechsel führt? | Wolfgang | Absprache, schriftlich |
| 9 | Ist klar, wer neue Abende einträgt? | Hannah | Absprache, schriftlich |
| 10 | Gibt es eine frische Sicherung des echten Dienstes? | Jonas | Datei lokal, nach dem Wechsel löschen |
| 11 | Ist die Generalprobe am Vortag noch einmal grün? | Jonas | die drei Befehle aus Abschnitt 10 und `npm run ci`. Darin läuft der Umstell-Befehl an einer Kopie mit. |

## 9. Am Tag des Wechsels

Die Reihenfolge steht in [uebergabe-wirtschaft.md](uebergabe-wirtschaft.md),
Etappe 6, Teil C. Aus der Probe kommen diese Punkte dazu:

1. **Ganz am Anfang, vor jeder Änderung, das Programm ein letztes Mal
   vergleichen:** `npm run check:live`. Solange die alte Seite noch unter der
   Domain liegt, ist das der letzte Vergleich mit ihren Eventseiten. Er muss
   grün sein.
2. **Die Programmquelle mit umstellen.** Teil C beginnt mit
   `npm run umstellen`. Der Befehl stellt um, wohin die Links in den Mails
   und die QR-Codes zeigen. Die Liste der Adressen, die den Dienst
   ansprechen dürfen, ergänzt er nur (Abschnitt 3.6 e). In denselben Pull
   Request gehört eine Zeile mehr: in
   `server/src/ticketist.mjs` den Eintrag `https://wirtschaft-dornbirn.at/event/`
   aus `QUELLSEITEN` nehmen. Die Änderung geht dann mit demselben Ausrollen
   des Dienstes mit. Ab jetzt trägt das Haus neue Abende selbst ein
   (Abschnitt 3.1).
3. **Die Seite mit dem richtigen Schalter veröffentlichen.** Die neue Seite
   trägt überall den Vermerk „nicht in Suchmaschinen aufnehmen“. Aufgehoben
   wird er nur so: `PUBLIC_ENV=production npm run deploy:seite`. Ohne diesen
   Schalter geht die Seite live und ist für Google unsichtbar.
4. **Nach dem Umschalten prüfen:**
   `SEITE=https://wirtschaft-dornbirn.at npm run check:umzug`. Die Prüfung
   meldet, ob alle alten Adressen landen, ob der Dienst die Domain annimmt
   und ob Google die Seite sehen darf. Danach
   `SEITE=https://wirtschaft-dornbirn.at npm run check:live`. Meldet sie rot
   mit dem Hinweis auf `QUELLSEITEN`, fehlt Schritt 2.
5. **Den Stand der Übergabe ansehen:** `npm run check:uebergabe`. Drei
   Punkte dürfen offen bleiben, weil sie bewusst später kommen: die zwei zum
   Konto des Dienstes und die bisherigen Adressen auf der Liste. Alles andere
   muss erledigt sein.
6. **Eine echte Reservierung** mit einer eigenen Mailadresse anlegen. Die
   Bestätigung muss ankommen. Über den Link in der Mail absagen.
7. **Eine echte Bestellung** zum Mitnehmen und **eine echte Anfrage**
   abschicken. Beide Mails müssen beim Haus ankommen. Danach in der
   Wirt-Ansicht entfernen.
8. **Die Wirt-Ansicht auf einem Gerät des Hauses öffnen,** so wie sie dort
   eingerichtet ist. Sie muss die Reservierung von eben zeigen.
9. **Unterdomains ansehen:** Gutscheine, Lieferservice und Webmail öffnen.

**Zurück, wenn etwas nicht stimmt.** In Cloudflare die beiden Adressen der
Domain vom Projekt lösen und die Einträge für die Hauptadresse und `www`
wieder auf `78.47.8.180` stellen. Die alte Seite ist dann wieder da. Die
Entscheidung dafür trifft Jonas. Faustregel: Wenn Reservierung oder Bestellung
nach einer halben Stunde nicht funktionieren, geht es zurück. Danach, ohne
Eile, die Umstellung im Repository zurücknehmen und den Dienst neu ausrollen.
Sonst zeigen die Links in den Mails weiter auf die Domain (Abschnitt 3.6 e).

## 10. Die Generalprobe wiederholen

Drei Befehle. Keiner schreibt in den echten Dienst oder auf die echte Seite.
Was sie außer Testseite und Testdienst noch anfassen, ist nur Lesen: Der
erste liest die öffentlichen Eventseiten der alten Webseite und fragt beim
Ticketdienst nach. Der zweite fragt den echten Dienst genau einmal, ob er die
Testseite abweist. Das soll er. Der dritte braucht den Hausschlüssel des
Testdienstes. Der Hausschlüssel ist das Passwort der Wirt-Ansicht. Er steht
nie in einer Datei des Repositorys.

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

Der dritte Befehl läuft nur gegen den Testdienst, der in
`site/data/haus.json` unter „probe“ eingetragen ist. Sein Ziel lässt sich
beim Aufruf nicht umstellen. Steht dort je die Adresse des echten Dienstes,
bricht er ab, bevor er etwas abschickt. Er bricht auch ab, wenn der
Testdienst mit einer Weiterleitung antwortet oder keinen vollständigen
Bestand liefert. Diese Schranken sind selbst geprüft
(`npm run check:generalprobe`).

**Was nach der Probe zurückbleibt.** Am Ende entfernt die Probe ihre
Einträge wieder: Reservierungen, Bestellungen und Anfragen mit dem Namen
„TEST Generalprobe“, dazu ihre Sperren und Voll-Meldungen. Zähler des
Testdienstes nimmt sie nicht zurück. Die Monatszahlen, die Stundenbremse
gegen zu viele Buchungen und die laufenden Bestellnummern haben die Probe
mitgezählt. Die Probe sagt das am Ende selbst dazu.
