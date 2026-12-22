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
dem alten Stand. Was davon wann live geht, steht in Abschnitt 6.

## 2. Ergebnis auf einen Blick

| Punkt | Ergebnis | Nachweis | Zuständig | Was noch entschieden werden muss |
| --- | --- | --- | --- | --- |
| 1 · Programm | 27 kommende Abende mit 45 Ticketwegen. Jeder Abend, den die alten Eventseiten verlinken, steht im Dienst und auf der Seite. Eine Falle für den Tag des Wechsels gefunden und behoben. | `npm run check:live` gegen Testdienst und Testseite und gegen den echten Dienst, 22.12. | Hannah für den Inhalt, Jonas für die Technik | Woher kommen neue Abende, wenn es die alten Eventseiten nicht mehr gibt? 32 der 45 Ticketwege findet der Dienst heute nur dort. |
| 2 · Alte Eventlinks | Alle 54 Adressen der alten Seite führen auf eine passende neue Seite. Die 34 Adressen einzelner Abende führen jetzt direkt zum Abend. | `npm run check:umzug` gegen die Testseite, 22.12. | Jonas | Keine. Am Tag des Wechsels wird die Liste noch einmal mit der alten Seite verglichen. |
| 3 · Reservierungen und Stornos | 28 von 28 Prüfpunkten bestanden. Zwei Fehler gefunden und behoben. | `npm run generalprobe`, Teile 1 bis 3 | Jonas für die Technik, Wolfgang für die Abnahme | Gehen die Korrekturen in den echten Dienst? Welches System führt ab dem Wechsel? Schließtage und Obergrenze. |
| 4 · Bestellungen | 15 von 15 Prüfpunkten bestanden. Ein Fehler gefunden und behoben. | `npm run generalprobe`, Teil 4 | Jonas für die Technik, Küche und Service für den Inhalt | Wer trägt jede Woche den Menüplan ein? |
| 5 · Anfragen | 8 von 8 Prüfpunkten bestanden. | `npm run generalprobe`, Teil 5 | Jonas für die Technik, Emma & Eugen als Empfänger | Mailversand über das Konto des Hauses ist für `eugen.family` noch blockiert. |
| 6 · Rückweg | Daten: Sicherung und Zurückspielen ergeben Zeile für Zeile denselben Bestand. Domain: der alte Server ist unverändert da. | `npm run generalprobe -- --mit-wiederherstellung`, Teil 6, und DNS-Abfrage vom 22.12. | Jonas für die Technik, Markus für die DNS-Einträge | Drei Unterdomains brauchen vorher eigene Einträge. Der Weg der Domain zu Cloudflare ist offen. |

Zusammen sind das 60 von 60 Prüfpunkten im Testdienst. Dazu kommen die beiden
Prüfungen für Programm und alte Adressen.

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
Morgen um 07:30 von selbst aus und schickt eine Mail, wenn ein Abend fehlt.
Nach dem Wechsel hätte sie immer „alles da“ gemeldet, auch wenn ein Abend
fehlt. Der Grund: Die alte Adresse `/event/` leitet dann auf die neue
Events-Seite weiter. Die neue Seite verlinkt nur Abende, die der Dienst ihr
geliefert hat. Die Prüfung hätte den Dienst also mit sich selbst verglichen.

Nachgestellt am 22.12., ohne die Domain anzufassen: Vor der Korrektur meldete
die Prüfung grün mit 26 Ticketwegen. Nach der Korrektur meldet sie rot und
sagt dazu, was zu tun ist. Eine Quelle zählt jetzt nur noch, solange die
Antwort wirklich von der alten Eventseite kommt. Die Korrektur liegt im
Prüfskript, am Dienst ändert sie nichts.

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
- 34 davon sind Adressen einzelner Abende. Alle 34 tragen ihren Abend in der
  Zieladresse.
- 22 dieser Abende stehen im heutigen Programm und landen bei ihrer Kachel.
- 12 sind vorbei. Dort zeigt die Seite das Programm von oben. Das ist richtig
  so.
- Zwei Abende heißen beim Ticketdienst anders als auf der alten Seite
  (Genussroute, Stefan Vögel). Sie sind einzeln eingetragen.

Im Browser nachgeprüft am Telefon und am Rechner: Die Kachel wird gefunden,
steht im sichtbaren Bereich und ist markiert.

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
| Absage und Storno | Der Link aus der Mail fragt erst nach und sagt dann ab. Ein zweiter Klick ändert nichts. Ein falscher Link wird abgewiesen. Dieselbe Zeit lässt sich danach wieder buchen. Das Haus entfernt eine Reservierung. Ohne Hausschlüssel geht nichts davon. | 8 von 8 |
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

**Nachweis.** `npm run generalprobe` am 22.12.2026: 60 von 60 Punkten, davon
28 in diesen drei Teilen. Die beiden Fehler sind zusätzlich als feste
Beispiele in `npm run check:generalprobe` hinterlegt. Diese Prüfung läuft bei
jeder Änderung mit. Sie schlägt an, wenn jemand die Korrektur zurücknimmt.

**Was die Probe nicht zeigen kann.** Der Testdienst verschickt keine Mails.
Ob die Bestätigung mit dem Absage-Link im Postfach des Gastes ankommt, zeigt
erst eine echte Reservierung im echten Dienst.

**Zuständig.** Jonas für die Technik. Wolfgang nimmt ab, Hannah klickt den Weg
einmal am Telefon durch.

**Was noch entschieden werden muss.**

1. *Gehen die Korrekturen in den echten Dienst?* Sie liegen als Pull Request
   #295 bereit. Empfehlung: ja, vor dem Wechsel. Der erste Fehler betrifft
   Gästedaten. Entscheiden muss Jonas.
2. *Welches System führt ab dem Wechsel?* Die alte Seite bucht bis zum Wechsel
   in ihr eigenes System. Reservierungen, die dort für Tage nach dem Wechsel
   stehen, kennt der neue Dienst nicht. Jemand muss sie am Tag des Wechsels
   übertragen oder beide Listen eine Zeit lang nebeneinander ansehen.
   Entscheiden müssen Wolfgang und Hannah.
3. *Schließtage im Januar.* Im echten Dienst ist kein einziger Schließtag
   eingetragen. Gesetzliche Feiertage kennt der Dienst von selbst,
   Betriebsurlaub nicht. Vor dem Wechsel in der Wirt-Ansicht eintragen.
   Zuständig ist das Haus.
4. *Obergrenze.* Der Dienst nimmt jede Onlinereservierung an, solange das Haus
   den Tag nicht voll meldet. Das war so gewollt. Es verlangt, dass jemand die
   Wirt-Ansicht im Blick hat. Die Alternative steht in
   [umzug-domain-plan.md](umzug-domain-plan.md), Abschnitt 6. Entscheiden muss
   Wolfgang.
5. *Testeinträge im echten Dienst.* Am 23.09. wurden auf Wunsch
   Beispieleinträge mit dem Namen „TEST“ in den echten Dienst gelegt. Ob sie
   noch da sind, wurde in dieser Probe nicht nachgesehen, weil dafür der echte
   Gästebestand gelesen werden müsste. Vor dem Wechsel in der Wirt-Ansicht
   nachsehen und entfernen.

### 3.4 Bestellungen zum Mitnehmen

**Was geprüft wurde.** Vorbestellung für einen kommenden Tag, Summe und
Bestellnummer, Doppelklick, sechs Fälle, die abgelehnt werden müssen (ohne
Telefonnummer, elf Portionen, Wochenende, falsche Abholzeit und weitere), die
Statusseite des Gastes, „Essen fertig“ und „abgeholt“ durch das Haus.

**Ein Fehler, den die Probe gefunden hat.** Ein Doppelklick auf „bestellen“
legte bei einer Vorbestellung zwei Bestellungen an. Der Dienst verglich mit
dem heutigen Tag statt mit dem Abholtag. Behoben, bisher nur im Testdienst.

**Nachweis.** `npm run generalprobe` am 22.12.2026, Teil 4: 15 von 15 Punkten.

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

Der Rückweg hat vier Teile. Jeder beantwortet eine andere Frage.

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
für Zeile derselbe, und der spätere Eintrag war weg.

*Ein Fehler, den die Probe gefunden hat:* Die Sicherung ließ bisher zwei
Tabellen aus, nämlich die Gästeprofile und die Widersprüche gegen
Terminhinweise. Bei einem Umzug des Dienstes in ein anderes Konto wären sie
verloren gegangen. Behoben, bisher nur im Testdienst. Ältere Sicherungen
lassen sich weiter einspielen.

*Wichtig:* Eine Sicherungsdatei enthält Gästedaten, seit dieser Korrektur
auch freiwillig angegebene Unverträglichkeiten. Sie gehört nie ins
Repository, nicht in eine Mail und nicht in einen Chat. Nur lokal ablegen und
nach Gebrauch löschen.

**d) Was ist mit Buchungen aus der Zwischenzeit?** Reservierungen und
Bestellungen, die auf der neuen Seite eingehen, stehen im neuen Dienst. Geht
die Domain zurück auf die alte Seite, bleiben sie dort stehen und gehen nicht
verloren. Die alte Seite kennt sie aber nicht. Das Haus sieht sie weiter in
der Wirt-Ansicht und im Tageszettel.

**Nachweis.** `npm run generalprobe -- --mit-wiederherstellung` am
22.12.2026, Teil 6: 8 von 8 Punkten. DNS-Abfrage und Aufruf der alten Seite
am 22.12. `npm run check:unterdomains` am 22.12.: 3 von 3 Unterdomains haben
noch keinen eigenen Eintrag.

**Zuständig.** Jonas für Sicherung und Umschalten. Markus für die Einträge
bei Hetzner. Sarah für das Cloudflare-Konto des Hauses.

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

## 4. Was die Probe an der Seite gefunden hat

Neben den vier Fehlern im Dienst hat die Probe die Seite selbst gemessen:
Wie schnell steht das Wichtige da, und springt etwas? Gemessen wurde mit
Lighthouse, dem Prüfwerkzeug von Google. Es stellt ein Mittelklasse-Telefon
mit langsamem Mobilfunk nach.

| Seite | Befund | Vorher | Nachher |
| --- | --- | --- | --- |
| Startseite | Überschrift und die zwei Hauptknöpfe blieben unsichtbar, bis ein Skript geladen war. Fiel das Skript aus, kamen sie gar nicht. | Überschrift nach 4,7 Sekunden, knapp eine Sekunde nach dem ersten Bild | Überschrift nach 3,5 Sekunden mit dem ersten Bild, auch ohne Skript |
| Events | Die Kacheln kamen nach drei Abrufen hintereinander. Bis dahin standen Hinweis und Anmeldung im Bild und sprangen dann weg. | Layoutsprung 0,58 | Layoutsprung 0,03, die drei Abrufe laufen gleichzeitig |
| Events | Telefone luden die schwere Bildfassung. | 2,9 MB für das ganze Programm | 1,0 MB |
| Mittagskarte | Das Blatt stand am Telefon zuerst groß da und sprang dann zusammen. | Layoutsprung 0,48 | 0 |
| Mittagskarte | Drei Programmteile luden nacheinander statt gleichzeitig. Erst danach kamen die Speisen. | Speisen nach 4,7 Sekunden | Speisen nach 3,1 Sekunden |
| Mittagskarte | Auf der Testseite fragte die Karte den echten Dienst und wurde abgewiesen. | Fehler in der Konsole, hinterlegte Karte | Karte kommt vom Testdienst |

Ein Layoutsprung misst, wie stark sich der Inhalt beim Laden verschiebt. Unter
0,1 gilt als gut.

**Die Messwerte.** Lighthouse vergibt für das Tempo eine Punktzahl von 0 bis
100. Ab 90 gilt eine Seite als schnell. Gemessen am 22.12.2026 auf der
Testseite, mit wirklich gebremster Leitung und gebremstem Prozessor. Vorher je
ein Lauf, nachher der mittlere von drei Läufen.

| Seite | Punktzahl vorher | Punktzahl nachher | Was dahintersteht |
| --- | --- | --- | --- |
| Startseite | 71 | 83 | Überschrift 4,7 → 3,5 Sekunden |
| Events | 57 | 95 | Layoutsprung 0,58 → 0,03 |
| Mittagskarte | 92 | 94 | Speisen 4,7 → 3,1 Sekunden |
| Tischreservierung | 96 | unverändert | nichts gefunden |
| Takeaway | 96 | unverändert | nichts gefunden |

Drei Hinweise zum Lesen:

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

## 5. Was die Probe nicht abdeckt

Eine Probe im Testdienst kann nicht alles zeigen. Diese Dinge bleiben für den
Tag des Wechsels oder für einen eigenen Test:

- **Mails, SMS und Push-Meldungen.** Der Testdienst verschickt nichts. Geprüft
  ist nur, dass er wirklich nichts verschickt.
- **Der Ticketkauf selbst.** Er findet bei Ticketist statt. Geprüft sind die
  Links dorthin, nicht der Kauf.
- **Das Umschalten der Domain.** Es lässt sich nicht proben, ohne die Domain
  anzufassen. Geprüft ist alles davor und alles danach.
- **Der echte Bestand.** Die Probe hat keine echten Gästedaten gelesen.
- **Echte Geräte.** Gemessen wurde im Browser ohne Fenster. Das Drucken der
  Mittagskarte vom iPhone und die Wirt-Ansicht am Tablet des Hauses sind
  davon nicht erfasst.

## 6. Was jetzt wo liegt

| Änderung | Testdienst und Testseite | Echter Dienst und echte Seite |
| --- | --- | --- |
| Vier Korrekturen im Dienst (Pull Request #295) | ausgerollt und geprüft | noch der alte Stand |
| Korrekturen an Startseite, Events, Mittagskarte und alten Eventlinks (Branch `generalprobe-januar`) | ausgerollt und geprüft | noch der alte Stand |
| Korrektur der täglichen Programmprüfung (Branch `generalprobe-januar`) | mit der Welt nach dem Wechsel nachgestellt | greift, sobald der Branch in `main` liegt. GitHub führt die Prüfung von dort aus. |
| Originaldomain `wirtschaft-dornbirn.at` | nicht betroffen | unverändert die alte WordPress-Seite |

Live geht nichts von selbst. Jeder Schritt in den echten Dienst und auf die
echte Seite braucht ein ausdrückliches Ja von Jonas.

## 7. Vor dem Wechsel: die Ja-oder-Nein-Liste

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
| 11 | Ist die Generalprobe am Vortag noch einmal grün? | Jonas | die drei Befehle aus Abschnitt 9 |

## 8. Am Tag des Wechsels

Die Reihenfolge steht in [uebergabe-wirtschaft.md](uebergabe-wirtschaft.md),
Etappe 6, Teil C. Aus der Probe kommen diese Punkte dazu:

1. **Ganz am Anfang, vor jeder Änderung, das Programm ein letztes Mal
   vergleichen:** `npm run check:live`. Solange die alte Seite noch unter der
   Domain liegt, ist das der letzte Vergleich mit ihren Eventseiten. Er muss
   grün sein.
2. **Die Programmquelle mit umstellen.** Teil C beginnt mit
   `npm run umstellen`. In denselben Pull Request gehört eine Zeile mehr: in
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
5. **Eine echte Reservierung** mit einer eigenen Mailadresse anlegen. Die
   Bestätigung muss ankommen. Über den Link in der Mail absagen.
6. **Eine echte Bestellung** zum Mitnehmen und **eine echte Anfrage**
   abschicken. Beide Mails müssen beim Haus ankommen. Danach in der
   Wirt-Ansicht entfernen.
7. **Unterdomains ansehen:** Gutscheine, Lieferservice und Webmail öffnen.

**Zurück, wenn etwas nicht stimmt.** In Cloudflare die beiden Adressen der
Domain vom Projekt lösen und die Einträge für die Hauptadresse und `www`
wieder auf `78.47.8.180` stellen. Die alte Seite ist dann wieder da. Die
Entscheidung dafür trifft Jonas. Faustregel: Wenn Reservierung oder Bestellung
nach einer halben Stunde nicht funktionieren, geht es zurück.

## 9. Die Generalprobe wiederholen

Drei Befehle, alle gegen die Testseite und den Testdienst. Der dritte braucht
den Hausschlüssel des Testdienstes. Der Hausschlüssel ist das Passwort der
Wirt-Ansicht. Er steht nie in einer Datei des Repositorys.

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

Der dritte Befehl läuft nur gegen einen Testdienst. Gegen den echten Dienst
bricht er ab, bevor er etwas abschickt. Diese Schranke ist selbst geprüft
(`npm run check:generalprobe`).
