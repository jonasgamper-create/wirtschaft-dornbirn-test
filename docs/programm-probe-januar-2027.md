# Programm und Vorbereitung für Januar 2027

Stand der Prüfung: 22. Dezember 2026. Was davon heute noch offen ist, steht in
[generalprobe-januar-2027.md](generalprobe-januar-2027.md), Abschnitte 10 und 12.

## Programm prüfen

- Als Referenz dienen die öffentlichen Programmseiten der Wirtschaft und von Emma & Eugen. Ticketist liefert pro Ticketweg Titel, Datum, Uhrzeit, Ort, Buchungslink, Kategorien, Preise und den gemeldeten Verkaufsstand.
- Der Import dauerte 48 Sekunden und las 90 Ticketwege für 57 Abende einschließlich vergangener Termine. Ab dem Prüftag enthält der Stand 27 Abende mit 45 Ticketwegen. Für diese Abende sind Bilder zugeordnet und für alle 45 Wege Kategorien vorhanden.
- Im ersten Abgleich fehlten der Probe SingSalong am 11. März und beide Ticketwege für Stefan Vögel am 31. März. Die aktualisierten Daten enthalten diese Wege. Das Datum des Imports steht in der öffentlichen Programmdatei der Probe.
- Die Probe sucht beim Abruf des Programms im Hintergrund nach neuen verlinkten Ticketwegen. Zwischen zwei Suchläufen liegen mindestens zehn Minuten. Bereits importierte kommende Wege werden beim Aufbau des Testdienstes berücksichtigt. Die Suche läuft beim Besuch der Probe. Preise und Verfügbarkeit folgen dem vorhandenen Zwischenspeicher von Ticketist.
- Mit `npm run sync:termine` wird der gespeicherte Programmstand inklusive Bilder neu erzeugt. `npm run ci` baut anschließend die Startseite, den Kalender und die Prüfschritte. `npm run check:live` vergleicht Quellseiten, Dienst und veröffentlichten Stand. Für die Probe die Variablen `DIENST` und `SEITE` auf die beiden Probe-Adressen setzen.

## Vor dem Wechsel klären

| Wer | Was fehlt | Wann gilt es als erledigt? |
| --- | --- | --- |
| Programmverantwortliche | Freigegebene Liste für Januar und danach, einschließlich unverlinkter Termine, Sonderveranstaltungen und Absagen. Außerdem klären, wer neue Ticketist-Links nach dem Wechsel einpflegt. | Die Liste stimmt nach Datum, Ort und Ticketweg mit der Probe überein. Für Inhalte ohne Ticketist-Link sind Text, Bild und Rechte geklärt. |
| Betrieb und Jonas | Festlegen, wo Buchungen, Bestellungen und Anfragen rund um den Wechsel verarbeitet werden. Aktive Buchungen und Stornos für die Übergabe erfassen. | Verantwortliche kennen das führende System. Sicherung, Wiederherstellung und Abgleich nach einem Rückwechsel sind geprobt. |
| Sarah | Cloudflare-Konto des Hauses, Zugänge sowie bestätigten Mailversand mit vorhandenen Firmenpostfächern klären. | Zugänge und fünf Testmails sind im jeweiligen Konto oder Postfach nachgewiesen. |
| Jonas und DNS-Verantwortlicher | Ausgangsstand der Domain dokumentieren. Wichtige alte Event-URLs, Buchungslinks, Mail-Einträge und Weiterleitungen zuordnen. | Der vorbereitete Zielstand und der Rückweg wurden geprüft. |
| Wolfgang und Jonas | Umschalttermin und Abnahme festlegen. | Datum, Zeitfenster und Freigabe sind dokumentiert. |

Der automatisierte Import braucht ungefähr eine Minute. Die Dauer für Inhaltsprüfung, Übergabe der Buchungen, Mailabnahme und Domainwechsel hängt vom Umfang und von den Zugängen ab. Der Engpass ist die Freigabe dieser Punkte. Den Testlink nur im vereinbarten Kreis verwenden. Die Testadresse ist bei Kenntnis der URL erreichbar, solange kein Zugangsschutz eingerichtet ist.
