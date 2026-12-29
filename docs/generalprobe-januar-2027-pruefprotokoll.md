# Prüfprotokoll zur Generalprobe Januar 2027

Stand: 29. Dezember 2026. Ergänzt den Bericht
[generalprobe-januar-2027.md](generalprobe-januar-2027.md).

Dieses Blatt ist für die Person, die etwas nachprüfen oder weiterbauen will. Wer
nur wissen will, was herauskam und was zu entscheiden ist, liest den Bericht.

Hier steht: welcher Stand geprüft wurde, womit, was dabei gefunden wurde und wo es
im Code festgehalten ist, was technisch offen bleibt und welche früheren Aussagen
sich als falsch erwiesen haben.

## 1. Welcher Stand geprüft wurde

| Was | Stand | Wo er liegt |
| --- | --- | --- |
| Dienst | Commit `e8a7b2d`, Zweig `kein-mittag-und-testseite`, Pull Request #297. Der Ordner `server` ist seit `c474e22` unverändert. Enthält #295 | Testdienst, ausgerollt am 29.12.2026, Version `ecdb067e-185f-4984-a90d-bf5d505f2270` |
| Seite, Prüfskripte | derselbe Commit. Enthält #296 | Testseite, Veröffentlichung `c642debb` vom 29.12.2026, 343 von 343 Dateien gleich dem Bau aus diesem Commit |
| Echter Dienst, zum Vergleich | Commit `417c02b`, gleich dem Hauptzweig | unverändert |

Aus dem echten Dienst wurden nur Dinge gelesen, die jeder Besucher der Seite sieht:
Programm, Menüplan, Schließtage, freie Zeiten. Dazu mit Hausschlüssel der Stand des
Mailversands und wie viele Mails bei den fünf Hausadressen ankamen, ohne Betreff und
Inhalt. Reservierungen, Profile und Sicherungen des echten Dienstes hat niemand
geöffnet.

## 2. Die Nachweise

„Zuletzt“ nennt den Tag, an dem die Prüfung zum letzten Mal lief.

| Prüfung | Ziel | Zuletzt | Ergebnis |
| --- | --- | --- | --- |
| `npm run ci` | `e8a7b2d` | 29.12. | grün |
| `npm run ci` mit vorgestellter Uhr: 28.12., 4.1., 12.1., 15.2., 15.6.2027 und 10.1.2028 | Zweig der Seite, Stand `1f1a7fa` | 23.12. | sechsmal grün |
| `npm run check:umzug` | Testseite | 29.12. | 79 von 79: 54 alte Adressen, 34 davon einzelne Abende, fünf Schalter bei Cloudflare |
| `npm run check:umzug`, als läge die Seite schon unter der Domain | Bau für den Tag des Wechsels, lokal ausgeliefert | 27.12. | 77 von 77, mit und ohne Umleitung von `www`. Fünf falsche Zustände werden erkannt: `http://` ohne Umleitung, `www` noch auf dem alten Server, versteckte Mailadressen, Messskript von Cloudflare, Testbau statt Bau für die Domain |
| `npm run check:zone` | nachgestellter Nameserver, zehn Zustände | 27.12. | der richtige ist grün; die neun falschen schlagen an: Post auf orange (bei der echten Domain erst nach dem Wechsel der Nameserver zu sehen), MX, Signatur oder DMARC fehlt, zwei SPF-Einträge, Platzhalter falsch oder weg, Merkdauer 24 Stunden, Nameserver antwortet nicht |
| `npm run check:zone` | die heutigen Einträge bei Hetzner | 27.12. | schlägt an, so soll es sein: Platzhalter und Merkdauer sind noch die alten |
| Übernahme in den Hauptzweig, nachgestellt mit `git merge-tree` | #297 | 27.12. | als Merge-Commit ohne Konflikt. Die letzten Commits von #290, #291, #292, #293, #295 und #296 sind darin enthalten |
| Der Umzugstag im Browser, am eigenen Rechner nachgestellt: Bau für die Domain, echte Einstellungen des Dienstes, Uhr auf Donnerstag, 14.1.2027, 8:40, Mails abgefangen | Domain mit und ohne `www`, `neu.`, bisherige Adresse, Testseite | 27.12. | 83 von 83, je Adresse: Startseite, richtiger Dienst, Tisch, Bestellung, Anfrage, alter Eventlink, Wirt-Ansicht, „Kein Mittag“, Mails, Absage über den Link in der Mail |
| Der Umzugstag noch einmal, mit dem Stand vom 29.12.: dazu die eigene Adresse des Haus-Projekts, Mails über ein eigenes Konto (Brevo nachgebaut), einmal vor und einmal nach `npm run umstellen` | sechs Adressen, eigener Rechner | 29.12. | je 58 von 58 |
| Der Dienst von heute, dann der neue, dann wieder der alte, auf denselben Daten | im Arbeitsspeicher | 29.12. | 28 von 28. Einmal umgestellt, muss der Mailversand vor einem Rückweg auf das alte Programm zurückgestellt werden (Übergabe) |
| Wirt-Ansicht im Browser, 35 Abläufe gegen den neuen Dienst im Arbeitsspeicher: Urlaub, Absagen, Tageswechsel, zwei Geräte, abgerissene Verbindung, fünf Breiten | `3d11c7e` | 27.12. | 226 von 226 |
| „Kein Mittag“ im Browser mit echter Verbindung: Telefon und Tablet im Haus, dazu ein Gast. Zusperren, Absagen, Anrufliste, Öffnen, ein einzelner Tag im Plan | Testseite und Testdienst | 27.12. | 33 von 33. Das zweite Gerät zeigt jede Änderung ohne Neuladen |
| Reservierung, Bestellung und Karte im Browser, 23 Abläufe: schnelles Umwählen, Aussetzer im Netz, Seiten vom Vortag | `3d11c7e` | 27.12. | 80 von 80 |
| dasselbe, 22 weitere Abläufe ohne feste Erwartung, Zeile für Zeile mit dem Lauf davor verglichen | `3d11c7e` | 27.12. | nur gewollte Unterschiede |
| Bisherige Seite mit dem neuen Dienst, 14 Abläufe | Dienst `5714c6b` | 27.12. | Reservieren, Absagen und Bestellen gehen. Danach änderte sich am Dienst nur der Entwurf des Menüplans |
| WebKit, die Technik hinter Safari, in Telefongröße: 14 Seiten in fünf Breiten, dazu Reservieren, Bestellen, „Kein Mittag“, Menüplan, geschlossene Tage, Seite vom Vortag | `3d11c7e` | 27.12. | Wege 33 von 33. Seiten 65 von 65; die Mittagskarte ließ sich in allen fünf Breiten schieben, sie war dort noch ein A4-Blatt |
| `npm run check:live` | Testdienst und Testseite | 29.12. | 7 von 7 |
| `npm run check:live` | echter Dienst und echte neue Seite, nur lesend | 29.12. | 7 von 7 |
| `npm run generalprobe -- --mit-wiederherstellung` | Testdienst | 29.12. | 71 von 71: Reservierung 16, Absage 8, voller Tag 4, Bestellung 15, Anfrage 6, Mails 7, Rückweg 13, Aufräumen 2 |
| Ein Tag im Haus im Browser, Telefon und Tablet gleichzeitig: Urlaub eintragen, Absagen, Anrufliste, wieder öffnen, von Hand eintragen, dazu die Seiten für Gäste | Testseite und Testdienst | 29.12. | 42 von 42 |
| Die Wege der Gäste in WebKit: neun Seiten in drei Breiten, Reservieren, Bestellen, Anfragen, Absagen über den Link in der Mail, „Kein Mittag“ | Testseite und Testdienst | 29.12. | 27 von 27 |
| Jede Mailart einmal ausgelöst, geöffnet und jeder Link darin angeklickt | Testdienst | 29.12. | 19 Mails, 48 Links, alle führen ans Ziel |
| Anmelden und Abmelden bei beiden Mail-Listen | Testdienst | 29.12. | Nach dem Abmelden liegt keine Mail an diese Adresse mehr da. Das Brevo-Konto des Hauses gibt der Testdienst nicht preis |
| Kasten „Mailversand“ im Browser: 360, 390 und 820 Pixel, eine absichtlich lange Adresse | Testseite | 29.12. | Eine neue Mail erscheint ohne Neuladen, nichts läuft über den Rand, keine Fehlermeldung |
| Tageskästchen der Bestellseite im Browser, vier Breiten | lokal | 29.12. | beide Tagesgerichte zu sehen, nichts läuft über |
| Mittagskarte im Browser, 35 Fälle: zehn Breiten bis 1000 Pixel, fünf darüber, Drehen, späte Schrift, Gast und Haus, geschlossene Woche, zu lange Karte, Ausfall des Dienstes | lokal | 29.12. | 35 von 35 |
| Mittagskarte im iPhone-Simulator von Apple, iOS 26.3 | Testseite | 29.12. | eine Spalte, nichts läuft ineinander |
| Ausdruck der Mittagskarte vor und nach der Änderung, drei Fensterbreiten, mit und ohne `?blatt=1` | lokal, Chrome | 29.12. | zwei A4-Seiten, Bildpunkt für Bildpunkt gleich |
| Ausdruck der Mittagskarte vom iPhone (Simulator, iOS 26.3): alte und neue Fassung, mit und ohne `?blatt=1`, Quer- und Hochformat, drei Ränder | echte neue Seite und Testseite | 29.12. | 18 von 18 mit genau zwei Seiten |
| `npm run zone:datei` und `npm run check:zone --datei` | nachgestellte Nameserver, Texte vollständig, halb, leer und zerrissen, 143 eingebaute Schäden | 29.12. | Nur der vollständige Text ergibt die Datei und „Alles gleich“. Kein Schaden, der dem Haus etwas nimmt, bleibt grün |
| `npm run check:unterdomains` | Domain, nur lesend | 27.12. | 0 von 3 haben einen eigenen Eintrag |
| Zertifikate des alten Servers | Hauptadresse und drei Unterdomains, nur lesend | 27.12. | je ein eigenes: Hauptadresse bis 3.3.2027, Lieferservice bis 31.3., Reservierung bis 29.4., Gutscheine bis 28.5.2027 |
| Browser ohne Fenster, 14 Seiten, Telefon und Rechner | Testseite | 27.12. | keine Fehlermeldung auf den Seiten für Gäste. Waagrecht schieben ließ sich nur die Mittagskarte am Telefon, seit 29.12. steht sie dort in einer Spalte |
| Browser: Dienst gesperrt, hinterlegte Liste gesperrt, beides gesperrt | Events-Seite der Testseite | 23.12. | Programm steht da, Programm steht da, Hinweis mit Telefonnummer |
| Trockenlauf des Wechsels: umstellen, Programmquelle entfernen, Uhr auf 7.1.2027, Bau für die Domain | Kopie des Repositorys | 23.12. | `npm run ci` grün. `npm run check:uebergabe`: 3 von 8 offen, wie vorgesehen |

## 3. Was gefunden wurde und wo es festgehalten ist

„Beispiel“ nennt den Abschnitt in `scripts/check-generalprobe.mjs`. Dort steht ein
durchgespielter Fall, der auf dem Stand davor rot ist. Er läuft bei jedem
`npm run ci` mit.

### 3.1 Im Dienst

| Was | Commit | Beispiel |
| --- | --- | --- |
| Die Antwort auf eine doppelte Buchung nennt nur noch das Nötige | `a6d3df3` | 3a |
| Nach einer Absage ließ sich dieselbe Zeit nicht wieder buchen | `a6d3df3` | 3b |
| Doppelte Vorbestellung; zweite, andere Bestellung verschluckt; zweiter Klick auf eine volle Viertelstunde | `a6d3df3`, `267f741`, `30033cf` | 3c, 3i |
| In der Sicherung fehlten Tabellen | `a6d3df3` | 3d |
| Der alte, nicht mehr gebrauchte Weg zu Gästeprofilen ist geschlossen, eine Buchung legt keines mehr an | `267f741`, `30033cf` | 3e |
| Die Sicherung verlangt jetzt in jeder Betriebsart den Schlüssel | `267f741` | 3f |
| Eine unlesbare Datei konnte den Bestand ersetzen und den Dienst lahmlegen | `267f741`, `30033cf`, `4304bc3` | 3g |
| Zwei Buchungen im selben Augenblick | `267f741` | 3h |
| Alte Daten wurden nicht gelöscht: Jede Buchung stellte den einzigen Wecker auf „in 24 Stunden“ | `65f640a`, `057723a` | 3j |
| Eine Kopie des Gästeprofils konnte in der Reservierung landen | `4304bc3` | 3k |
| Nach einer Mail, SMS oder Abfrage schrieb der Dienst den Stand von vorher zurück (sechs Stellen und das Programm) | `65f640a`, `057723a` | 3l |
| Küche und Eingangsbildschirm bekamen mehr, als sie zeigen | `65f640a` | 3m |
| Links aus den Wartelisten-Mails wirkten beim bloßen Öffnen | `65f640a`, `057723a` | 3n |
| Stand etwas in Spalte und Inhalt verschieden da, konnte eine Zeile eine andere überschreiben | `057723a` | 3o |
| Die Anmeldung zur zweiten Newsletter-Liste nahm die erste weg | `057723a` | 3p |
| Jeder Tipp auf „Da“ schrieb alle Reservierungen neu, häufige Abfragen lasen den ganzen Bestand | `057723a` | 3q |
| Ein aus dem Programm genommener Abend kam von den eigenen Eventseiten zurück | `057723a` | `check:event-warteliste` |
| Nach einer Verständigung hörte ein Gast nie wieder etwas; eine gescheiterte Mail galt als verschickt | `057723a` | `check:warteliste` |
| Eine vertippte Adresse an erster Stelle hielt die Mittagswarteliste auf | `1a1d0c4` | 3n |
| Zwei Geräte konnten denselben Wartenden zweimal verständigen | `1a1d0c4` | 3l |
| Ein Durchgang, der nicht alles zu lesen bekam, verdrängte frisch gelesene Angaben zu einem Abend | `1a1d0c4` | 3l |
| Newsletter-Adressen mit einem zerschnittenen Zeichen ließen sich nicht löschen und sperrten die eigene Sicherung; jede Nacht kam eine Zeile dazu | `1a1d0c4` | 3g, 3p |
| Eine unlesbare Newsletter-Zeile sperrte die Links aller anderen | `1a1d0c4` | 3p |
| Nach einem Umzug des Dienstes wären Abmeldungen aus alten Mails verlorengegangen | `1a1d0c4` | 3r |
| Sagte das Haus einen ganzen Mittag ab, bekamen auch Gäste eine Absage, die schon da waren | `6bdd835` | 3b |
| In der Bestätigung an Gäste führten die nächsten Abende nirgendwohin, in der Textfassung stand „undefined“ | `37e6aaa` | 3l |
| Für einen zugesperrten Tag ging die Mail „ein Tisch ist frei“ hinaus | `0fbb2a9`, `ae5d8b1` | 3t |
| Bestellt war nicht immer, was auf der Seite stand: Ein Gericht, das es am Abholtag nicht gibt oder das anders heißt oder kostet, wurde still weggelassen oder ausgetauscht | `d24c5b3` | 3s, `check:takeaway` |
| „So bald wie möglich“ zwischen 13:31 und 13:45 wurde angeboten und dann abgelehnt; nach langem Urlaub scheiterte der vorgeschlagene Tag | `d24c5b3` | 3s, `check:takeaway` |
| Vergangene Uhrzeiten von heute und Zeiten außerhalb der eingetragenen Öffnungszeiten ließen sich reservieren | `d24c5b3` | 3s |
| Die Montagsmail mit den Gerichten ging auch in einer geschlossenen Woche hinaus oder zu früh | `d24c5b3`, `ae5d8b1` | 3s, 3t |
| Ein vergangener Tag ließ sich zusperren, mit grüner Meldung | `ae5d8b1` | 3t |
| Ganzer Mittag abgesagt: Ging die Mail nicht hinaus, stand der Gast nirgends | `ae5d8b1` | 3t |
| Zettel für die Küche: zählte Abgesagte, zeigte Gerichte der ganzen Woche, verlor Bestelltes nach einem Tausch | `ae5d8b1` | 3s |
| Monatszahlen verdoppelten sich beim ersten Öffnen in einem neuen Dienst; ein Mailanbieter, der nicht antwortet, hielt das Haus unbegrenzt auf | `ae5d8b1` | 3t |
| „Woche vorrücken“ kam seit dem 4. September in keinem Browser an: Der Browser fragt vorher nach, und der Dienst erlaubte diese Art von Anfrage nicht | `c4d6bd8` | 3u |
| Nach einer Pause von mehr als 60 Tagen war der vorgeschlagene Kochtag ein Samstag | `5714c6b` | `check:takeaway` |
| Wurde nach „Woche vorrücken“ noch ein Preis der laufenden Woche berichtigt, kam am Montag der alte zurück | `c2849e1` | 3t |
| Was der Testdienst verschickt hätte, war nirgends zu sehen. Jetzt liegt jede Mail zum Ansehen da und geht höchstens an ein einziges, eigenes Postfach | `494c223`, `23a6c13`, `d9171cb`, `800640b` | `check:postausgang` |
| Der Mailversand ließ sich nur umstellen, wenn bei Brevo beide Domains bereit sind | `494c223`, `23a6c13` | `check:mailversand`, `check:mailversand-ansicht` |
| In Tageszettel und Wochenbericht stand „1 Reservierungen“, in der Textfassung standen Beträge mit Punkt | `30ca5c3` | `check:mail` |
| Der Dienst wies die eigene Adresse des Haus-Projekts ab, es hätte sich vor dem Umzug nicht prüfen lassen | `f61bea0` | `check:testseite` |

### 3.2 An der Seite

| Was | Commit | Festgehalten in |
| --- | --- | --- |
| Startseite: Überschrift und Knöpfe erst nach dem Skript sichtbar | `73c9387` | – (gemessen) |
| Events: Layoutsprung 0,58, schwere Bilder am Telefon | `73c9387` | – (gemessen) |
| Mittagskarte: Layoutsprung 0,48, Teile luden nacheinander | `73c9387`, `1dd6dce` | – (gemessen) |
| Bilder des Instagram-Streifens luden sofort | `1c70cc7` | – (gemessen) |
| Alte Eventlinks landeten am Anfang des Programms statt beim Abend | `73c9387` | `check:umzug` |
| Ein kaputter Eintrag verdrängte das Programm, hängende Dateien hielten die Seite an, „kein Termin“ statt „nicht erreichbar“ | `6e497a4`, `7d89233`, `7fe5177` | `check:eventseite` |
| Datenschutzseite stimmte an vier Stellen nicht, die Küche holte beim Öffnen den ganzen Stand | `44ed786`, `09424ce` | `check:generalprobe` 3m |
| Für Google: Sitemap mit vier von neun Seiten, zweite Adresse sichtbar, Schalter von Hand | `501c160` | `check:public`, `check:umzug` |
| Im Testdienst war ein entfernter Abend sofort wieder da, über die hinterlegte Liste | `1f1a7fa` | `check:testseite` |
| Bestellknopf ohne eindeutigen Hinweis auf die Zahlungspflicht; interne Sätze und falsche Angaben auf den Rechtsseiten; Cloudflare hätte dort die Mailadressen versteckt | `2dca431`, `cb56bc0` | `check:umzug` für die Mailadressen, sonst – (Text) |
| Nach einem Wechsel des Hausschlüssels blieben Wirt-Ansicht und Küche bei „verbinde neu“ hängen | `16282b5`, `292b806` | – (im Browser geprüft) |
| Am Telefon hieß der Weg zurück zur Startseite nur „← zur“ | `2908cc0` | – (gemessen in fünf Breiten) |
| An geschlossenen Tagen und Feiertagen stand „heute geöffnet“, die Wochenkarte zeigte Gerichte für Tage, an denen niemand kocht | `cf7e4fe` | `check:feiertage` |
| Abgesagte Reservierungen standen in der Wirt-Ansicht weiter als „erwartet“ und zählten als Gäste mit; „Veröffentlichen“ beim Menüplan blieb stehen | `21e7c05` | `check:menueplan`, sonst – (im Browser geprüft) |
| Die Testseite war als solche beschriftet. Jetzt entscheidet allein die Adresse, und kein Testwort kommt in die veröffentlichten Dateien zurück | `532367f` | `check:testseite` |
| Auf der Testseite öffnete das Takeaway beim Ausfall des Dienstes eine Bestellmail an das echte Haus | `3939f0c` | `check:testseite` |
| Führte ein Link auf einen Tag, der inzwischen zu ist, sprang das Datum ohne ein Wort weiter | `8dfa898` | – (im Browser geprüft) |
| Bestellseite: Tag, Gericht und Preis stimmten nach einem Wechsel nicht mehr mit der Anzeige überein; Tage außerhalb des Vorlaufs waren wählbar | `2ca466e` | – (im Browser geprüft) |
| Mittagskarte: Beispielwoche statt Meldung beim Ausfall des Dienstes; Druckknopf für Gäste sichtbar | `2ca466e` | – (im Browser geprüft) |
| Seiten vom Vortag zeigten am nächsten Tag noch „heute“ von gestern | `2ca466e`, `b534524` | – (im Browser geprüft) |
| Wirt-Ansicht: über Nacht offen am falschen Tag; zweiter Tipp sperrte den nächsten Tag mit; Anrufliste verschwand beim Öffnen; leeres Formular ohne Verbindung; Umbrüche am Telefon | `b534524` | `check:menueplan`, sonst – (im Browser geprüft) |
| Wirt-Ansicht: „Von“ und „Bis“ ließen sich nicht mit der Tastatur ausfüllen; in der Liste traf ein zweiter Tipp den nächsten Eintrag | `52d3944` | – (im Browser geprüft) |
| Bestellseite: Nach einem Aussetzer im Netz oder schnellem Tippen war ein Tag markiert und ein anderer bestellt; eine volle Abholzeit wurde still durch eine andere ersetzt | `ea13dfc` | – (im Browser geprüft) |
| Reservierung: Ein getipptes Datum sprang mitten im Tippen weiter, der Grund für den Sprung verschwand gleich wieder | `ea13dfc` | – (im Browser geprüft) |
| Offene Seiten luden am nächsten Tag auch ohne Netz neu und verwarfen, was schon eingetippt war | `ea13dfc` | – (im Browser geprüft) |
| Wirt-Ansicht: Von mehreren schnell angetippten Wochentagen zählte nur der erste; zwei Geräte überschrieben sich gegenseitig den Menüplan | `977f55e` | – (im Browser geprüft) |
| Wirt-Ansicht: Ein Doppeltipp auf einen Wochentag sperrte ihn und öffnete ihn gleich wieder; „Woche vorrücken“ sprang ohne Meldung in den Reiter heute; eine gewählte Woche sprang unter dem Finger zurück | `ba7d41e`, `0285ead` | – (im Browser geprüft) |
| Bestellseite: Wechselte der Tag, während eine Bestellung wartete, ging sie ohne neuen Druck hinaus | `02961ea` | – (im Browser geprüft) |
| Reservierung und Bestellseite: Am nächsten Morgen stand noch der Tag von gestern da; nach dem Wochenende oder wenn das Haus eben zugesperrt hatte, war in der offenen Bestellseite kein Tag mehr wählbar | `02961ea`, `92f536e` | – (im Browser geprüft) |
| Reservierung: Wer noch einmal für mehr Personen reservierte, bekam „schon reserviert“, und die neue Zahl war verloren | `02961ea` | – (im Browser geprüft) |
| Wirt-Ansicht: Nach einer Berichtigung der laufenden Woche sprang das Formular auf den Entwurf der nächsten; „kein mittag“ traf dann den falschen Freitag | `8872fe0` | – (im Browser geprüft) |
| Auf Handys mit 320 bis 360 Pixeln Breite ließen sich Agentur, Catering, Impressum und Datenschutz seitlich verschieben | `3d11c7e` | – (gemessen in acht Breiten) |
| Bestellseite: Im Tageskästchen stand nur das erste Gericht, auch wenn es zwei gab | `30ca5c3` | `check:menueplan` |
| Mittagskarte am Telefon: ein A4-Blatt auf 45 Prozent, Beilagen 5 Pixel hoch, die rechte Hälfte außerhalb des Bildschirms, auf dem iPhone die Fußnote in den Gerichten | `c474e22`, `aefee72` | `check:menueplan`, sonst – (gemessen) |
| Auf Telefonen des Hauses fehlten zwei Warnungen vor dem Drucken: Karte zu lang, noch kein Menüplan | `aefee72` | – (gemessen) |
| Kasten „Mailversand“: lange Adressen liefen unter den Knopf, Knöpfe berührten sich | `d9171cb`, `c474e22` | – (gemessen) |

### 3.3 An den Werkzeugen für den Wechsel

| Was | Commit | Festgehalten in |
| --- | --- | --- |
| Die tägliche Programmprüfung hätte nach dem Wechsel den Dienst mit sich selbst verglichen | `1dd6dce`, `6e497a4` | im Skript selbst |
| Der Umstell-Befehl ersetzte die Liste der erlaubten Adressen, statt sie zu ergänzen | `7d89233`, `8ef5f0e` | `check:testseite` |
| `check:umzug` verlangte vom Testdienst das Gegenteil dessen, was der Umstell-Befehl einträgt | `7fe5177` | `check:testseite` |
| `check:uebergabe` konnte einen Punkt nie als erledigt melden | `4d577df` | im Skript selbst |
| In der Anleitung für den Tag des Wechsels fehlte der Schritt „Seite veröffentlichen“ | `501c160` | – |
| Ein entfernter Abend hätte die tägliche Programmprüfung dauerhaft rot gemacht | `1a1d0c4`, `1f1a7fa` | `check:generalprobe` 3l |
| In der Übergabe fehlte der Schalter für Google, wenn Cloudflare selbst baut | `1f1a7fa` | – |
| Der Plan legte Domain und Webseite in verschiedene Cloudflare-Konten. Das geht nicht | `0e2f3b4` | – (Übergabe, Etappen 1, 5 und 6) |
| Die Umzugsprüfung sah nicht, ob `www`, `http://` und die Schalter bei Cloudflare stimmen | `2dca431` | im Skript selbst |
| Vor dem Wechsel der Nameserver verglich niemand die Einträge | `cb56bc0` | `check:zone` |
| Die Liste der Domain hätte jemand abtippen müssen. Dabei wäre die Unterschrift der eigenen Postfächer (`default2203._domainkey`) verlorengegangen, sie stand in keiner Unterlage | `bc3b25b` | `check:zone`, `check:zonentext` |
| Ein halb kopierter, zerrissener oder leerer Text von Hetzner ergab trotzdem eine Datei oder „Alles gleich“ | `31be48d`, `f5518ef`, `5bf04b3`, `491e6c8` | `check:zonentext`, dazu 143 eingebaute Schäden von Hand |
| Steht in einem Mailprogramm des Hauses die nackte Domain als Server, käme nach dem Umzug keine Post mehr an. Kein Blatt sagte das | `d80408c` | – (Punkt für Sarah oder Markus) |
| Die Generalprobe nahm einen Tag als Probetag, an dem schon jemand auf der Mittags-Warteliste stand | `39d8ded`, `d9171cb` | `check:generalprobe` |
| Die Umzugsprüfung sah drei von sechs Schaltern bei Cloudflare, und dessen eigene Zeilen in der `robots.txt` hätte sie für unseren Testbau gehalten | `e8a7b2d` | `check:testseite` |
| Der tägliche Abgleich hätte auch nach einem Umzug des Dienstes weiter den alten gefragt | `e8a7b2d` | – (ausprobiert) |
| GitHub führte #292, #293 und #296 als zusammenhängenden Stapel. Sobald #295 übernommen ist, hätte es verlangt, ihn umzuschreiben, und #293 ist ein Entwurf. Die Verbindung ist seit 27.12. gelöst, #296 zielt direkt auf `main` | – | – (bei GitHub nachgesehen) |

## 4. Die Gegenprüfungen

Fünf Durchgänge waren von Anfang an als Obergrenze festgelegt. Seite, Skripte und
Dokumente wurden dreimal gelesen, der Dienst fünfmal. Geprüft haben Programme zweier
Hersteller. Kein Prüfer bekam Schlüssel oder Gästedaten.

| Durchgang | Funde | Was daraus wurde |
| --- | --- | --- |
| 1 | 20 | 17 behoben, 3 bewusst gelassen (Abschnitt 5.3) |
| 2 | 13 | alle bearbeitet. Acht Korrekturen aus Durchgang 1 hatten noch eine Lücke. |
| 3 | 13 | alle bearbeitet. Hier wechselte die Methode: Prüfsumme statt immer tieferer Formprüfung. |
| 4 | 9 | alle bearbeitet |
| 5 | 18 und 28 | bearbeitet bis auf die Reste in 5.2. Viele Punkte nannten beide Prüfer. |
| 5, zweiter Teil: vier Prüfer lasen nur die Korrekturen aus Durchgang 5 | 22, davon rund 18 verschiedene | alle bearbeitet. Alle 28 Funde des zweiten Prüfers aus Durchgang 5 bestätigten sich dabei. Drei der neuen Funde waren Rückschritte aus den Korrekturen selbst: die blockierte Mittagswarteliste, die rote Programmprüfung nach einem entfernten Abend und das unvollständige Programm. Sie standen nur im Testdienst. Beim Schreiben der Beispiele kam ein weiterer kleiner Fehler dazu (Newsletter-Zeile, die jede Nacht doppelt wurde). |

**Ob die Beispiele wirklich anschlagen.** Dafür liefen sie gegen ältere Stände des
Dienstes und gegen absichtlich eingebaute Fehler.

| Womit | Ergebnis |
| --- | --- |
| 237 eingebaute Fehler im Dienst | alle rot |
| 11 eingebaute Fehler an der Events-Seite | alle rot |
| 17 eingebaute Fehler an Sitemap, Hauptadressen, Kopfzeilen und Bau | alle rot |
| Beispiele von heute gegen den Dienst von Durchgang 5 (`057723a`) | 27 rot |
| Beispiele von heute gegen den Dienst von Durchgang 4 (`65f640a`) | 102 rot, dann Abbruch |
| Beispiele von heute gegen den Dienst von Durchgang 3 (`4304bc3`) | 100 rot, dann Abbruch |
| Beispiele nach Durchgang 1 gegen den Stand davor | 36 rot |
| Beispiele nach Durchgang 2 gegen den Stand davor | 28 rot |

**Ob sie auch später noch stimmen.** Die Generalprobe ohne Netz lief mit gestellter
Uhr an 259 Zeitpunkten zwischen Dezember 2026 und Jänner 2028: jede Stunde rund um
Mitternacht, Wochenenden, Feiertage, beide Zeitumstellungen. Jedes Mal grün.

**Die Neuerungen vom 27. Dezember** bekamen eine eigene Prüfung mit höchstens drei
Runden. Geprüft haben Programme eines Herstellers, ohne Schlüssel und ohne Gästedaten.
Zu jedem Prüfer gab es eine Gegenkontrolle, die seine Funde widerlegen sollte.

| Runde | Was gelesen wurde | Funde | Was daraus wurde |
| --- | --- | --- | --- |
| 1 | `cffa1ad..37e6aaa` und alles, was daran hängt: Gästeseiten 13, Wirt-Ansicht 19, Dienst 7, Bedienung 10 | 49 | 48 bestätigt und behoben, einer widerlegt: Der Kasten „Mailversand“ im Testdienst soll so sein. Die Gegenkontrollen fanden rund zehn weitere, ebenfalls behoben |
| 2 | nur die Korrekturen daraus und der Übergang beim Ausrollen | rund 28 | alle behoben. Ein Neustart des Rechners unterbrach die Runde nach rund 18 Funden, zwei Prüfer haben sie danach abgeschlossen. Von den letzten zehn waren sieben erst durch Korrekturen aus Runde 1 entstanden. Die Gegenkontrollen bestätigten sie und fanden drei weitere, ebenfalls behoben |

Die letzten drei Korrekturen (`92f536e`, `8872fe0`, `3d11c7e`) kamen nach der zweiten
Runde. Sie sind im Browser durchgespielt, aber von keinem zweiten Prüfer gelesen.

**Die Neuerungen vom 28. und 29. Dezember** bekamen ebenfalls eine eigene Prüfung. Weil
Post an Gäste und die Domain daran hängen, waren es höchstens fünf Runden. Zwei sind
abgeschlossen, die dritte nicht.

| Runde | Was gelesen wurde | Funde | Was daraus wurde |
| --- | --- | --- | --- |
| 1 | alles seit `c418894`: Liste der Domain 10, Wirt-Ansicht 11, Mailversand 6, Postausgang 6 | 33 | 32 bestätigt und behoben, einer widerlegt. Die Gegenkontrollen fanden neun weitere, ebenfalls behoben |
| 2 | nur die Korrekturen daraus und der Startplan: Startplan 17, Liste der Domain 6, Testpostfach 3, Mailversand 3 | 29 | alle bestätigt und behoben. Die Gegenkontrollen fanden zwölf weitere, ebenfalls behoben |
| 3 | der Stand `491e6c8`: Quellcode, Startplan, Übergabe | nicht beendet | Die drei Prüfer erreichten ihre Nutzungsgrenze, bevor sie ein Ergebnis abgaben. Ihre Notizen wurden von Hand nachgeprüft: 18 Punkte bestätigt und behoben, 5 im Quellcode (`aefee72`, `e8a7b2d`) und 13 in den Unterlagen. Diese Korrekturen hat kein zweiter Prüfer gelesen |

Von 52 dabei eingebauten Fehlern schlugen die Prüfungen bei allen an.

Von 12 eingebauten Fehlern rund um „Kein Mittag“ schlugen die Prüfungen bei allen an.
Vier Anzeigefehler bemerken sie nicht von selbst, die sind nur im Browser geprüft: „Öffnen“
sperrt statt zu öffnen, die Übersicht zählt Abgesagte mit, und der Tagesstreifen der
Bestellung oder die Reservierungsseite beachten geschlossene Tage nicht.

## 5. Was technisch offen bleibt

### 5.1 Verhält sich anders, als man erwarten könnte

- *Wartende, wenn ein Abend verschoben wird:* Sie fallen am Tag nach dem alten Datum
  von der Liste.
- *Ein aus dem Programm genommener Abend kostet drei Abfragen je Durchlauf,* solange
  noch jemand auf ihn wartet.
- *Die Wochenkarte merkt sich erst nach der letzten Mail, dass sie draußen ist.*
  Bricht der Versand mittendrin ab, kann beim nächsten Anlauf jemand eine zweite
  bekommen.
- *Der erste Aufruf der Monatszahlen* zählt Reservierungen, die schon gespeichert
  waren, ein zweites Mal dazu.
- *Die Wirt-Ansicht bekommt bei jeder Änderung die letzten 30 Tage mit.* Gemessen 369
  Kilobyte an einem gewöhnlichen, 771 an einem sehr vollen Tag.
- *Die Events-Seite wartet im schlechtesten Fall rund zwölf Sekunden,* bis sie sagt,
  dass nichts erreichbar ist: sechs für den Dienst, sechs für die eigene Datei.
- *Eine Seite der alten Eventliste, die genau beim Nachsehen nicht antwortet,* gilt
  als gelesen. Die tägliche Programmprüfung meldet den fehlenden Abend.

### 5.2 Kleine Reste aus Durchgang 5

- Eine Zeile mit unlesbarem Tag wird nie gelöscht. Sie kann über die Seite nicht
  entstehen.
- Meldet sich ein Gerät für Push-Meldungen mit derselben Adresse neu an, während die
  Absage der alten eintrifft, kann die neue Anmeldung verlorengehen.
- Eine Anfrage wird je nach Uhrzeit nach 89 oder 90 Tagen gelöscht.
- Der Bestätigungslink einer Newsletter-Anmeldung gilt bis zu einen Tag länger als
  angegeben.
- Nach dem Zurückspielen meldet der Dienst „Geräte verständigt“, auch wenn ein
  einzelnes Gerät nicht zu erreichen war.
- Die Generalprobe schickt ihre absichtlich widersprüchliche Datei auch an einen
  älteren Testdienst, der sie noch annimmt.
- Eine Anfrage, die genau um Mitternacht läuft, rechnet mit dem Tag davor.

### 5.3 Bewusst so gelassen

1. *Gleicher Name und gleiche Telefonnummer gelten als derselbe Gast,* auch bei
   anderer Mailadresse. Strenger hieße: Ein Doppelklick mit leicht anderer Eingabe
   legt zwei Reservierungen an.
2. *Warteliste und Newsletter sagen „schon eingetragen“.* Wer eine fremde Mailadresse
   eingibt, erfährt so, ob sie auf der Liste steht. Immer „danke“ zu sagen wäre die
   Alternative, dann weiß es auch der Gast nicht mehr.
3. *Schriften bleiben ein Jahr im Browser gespeichert.* Wird eine je ausgetauscht,
   braucht die Datei einen neuen Namen.

### 5.4 Datenschutz: was das Haus wissen sollte

- *Fingerabdrücke* von Mailadresse und Telefonnummer dienen dazu, einen Widerspruch
  wiederzuerkennen. Wer eine Adresse kennt, kann ihren Fingerabdruck nachrechnen. Eine
  Frist nennt die Datenschutzseite dafür nicht.
- *Die Profi-Ansicht* merkt sich Namen im Browser des Geräts. Auf einem geteilten
  Gerät bleiben sie dort, bis jemand die Browserdaten löscht.
- *Die Adresse für Push-Meldungen* eines Gastes bleibt bis zum Löschen der Bestellung
  gespeichert.
- *Cloudflare führt einen eigenen Verlauf* der Datenbank über 30 Tage. Was der Dienst
  löscht, ist dort so lange noch vorhanden.

## 6. Gemessen

**Zeilen in der Datenbank an einem Tag.** Gemessen auf derselben Laufzeit, die
Cloudflare verwendet, je Aufruf. Hochgerechnet mit einem angenommenen Tagesablauf:
Seitenbesuche, Buchungen, Tipps des Hauses, offene Bildschirme.

| Tag | Gelesen | Anteil an 5 Millionen | Geschrieben | Anteil an 100.000 |
| --- | --- | --- | --- | --- |
| 30 Reservierungen, 20 Bestellungen, vorher | 2.020.000 | 40 % | 174.655 | 175 % |
| dasselbe, jetzt | 492.073 | 10 % | 1.735 | 2 % |
| 60 Reservierungen, 50 Bestellungen, vorher | 11.090.000 | 222 % | 667.120 | 667 % |
| dasselbe, jetzt | 2.224.603 | 44 % | 4.480 | 4 % |

**Zurückspielen großer Sicherungen,** auf der echten Plattform mit erfundenen Daten.

| Größe der Datei | Rechenzeit | Ergebnis |
| --- | --- | --- |
| 0,36 MB | 18 Millisekunden | angenommen |
| 1,48 MB | 37 Millisekunden | angenommen |
| 10,81 MB | 255 Millisekunden | angenommen |

**Tempo der Seite,** Lighthouse mit wirklich gebremster Leitung und gebremstem
Prozessor. Vorher je ein Lauf am 22.12., nachher der mittlere von drei am 24.12.

| Seite | Vorher | Nachher | Was dahintersteht |
| --- | --- | --- | --- |
| Startseite | 71 | 83 | Überschrift nach 4,7 → 3,5 Sekunden |
| Events | 57 | 94 | Layoutsprung 0,58 → 0,03; Bilder 2,9 → 1,0 MB |
| Mittagskarte | 92 | 92 | Speisen nach 4,7 → 3,4 Sekunden |
| Tischreservierung, Takeaway | 96 | 96 | – |

Zur Mittagskarte: Die 92 Punkte von vorher stammen von der Testseite, die 4,7
Sekunden von der echten neuen Seite mit demselben alten Stand. Auf der Testseite
scheiterte damals der Aufruf des Dienstes, die Speisen kamen dort erst nach 6,1
Sekunden.

Auf die eingebaute Hochrechnung von Lighthouse allein ist kein Verlass. Den Sprung
auf der Events-Seite übersah sie ganz und gab ihr 98 Punkte. Den Sprung der
Mittagskarte zeigte dagegen nur sie: 0,48 und 79 Punkte in zwei von drei Läufen.
Nach der Korrektur waren es 0,00 und 97 Punkte.

## 7. Was sich nicht prüfen ließ

- Ob das Cloudflare-Konto wirklich auf der Gratisstufe läuft, und wie viele Besucher
  an einem Tag kommen.
- Ob im echten Dienst widersprüchliche oder unlesbare Zeilen liegen und wie viele
  überfällig sind. Dafür müssten echte Gästedaten gelesen werden.
- Wie lange Cloudflare Protokolle des Dienstes aufhebt, und welche Kopien bei Brevo
  und in den Postfächern des Hauses liegen.
- Die Zustellung von Mails, SMS und Push-Meldungen.
- Was Cloudflare tut, wenn ein Wecker mehrmals scheitert. Der Dienst stellt ihn beim
  nächsten Start neu, das ist am Nachbau geprüft.

## 8. Berichtigte Aussagen

Diese Sätze standen in früheren Fassungen, in Beschreibungen von Commits oder im Pull
Request, und sie stimmen nicht:

- *„19 von 20 eingebauten Fehlern werden rot, der zwanzigste ist gleichwertig“*
  (Commit `4304bc3`). Er war nicht gleichwertig: Eine fest hinterlegte Prüfsumme
  unterscheidet die Fassungen. Seit `65f640a` steht sie im Beispiel.
- *„Tag ist zu kann an keinem Inhalt scheitern“* (derselbe Commit). Doch: an einer
  Einstellung mit falschem Inhalt. Seit `65f640a` liest der Dienst sie beim
  Einspielen mit.
- *„`check:sicherung` hält die beiden Listen der Einstellungen vollständig“* (Pull
  Request #295). Der Abgleich steht in `check:generalprobe`.
- *„Eine Datei, deren Prüfsumme stimmt, besteht immer alle drei Schritte“*
  (Betriebshandbuch). Trägt schon der Bestand einen Widerspruch, bescheinigt die
  Prüfsumme auch den.
- *22 kommende Abende mit alter Adresse.* Es sind 20.
- *Drei Läufe für 95 Punkte auf der Events-Seite.* Die zweite Messreihe ergab 94, 95
  und 94.
- *„Erst #292, dann #293, dann #296“* (frühere Fassung des Berichts). In dieser
  Reihenfolge entsteht ein Konflikt in `scripts/check-termine-live.mjs`. #296 enthält
  die anderen jetzt selbst. Bitte die Pull Requests bei GitHub nicht wieder zu einem
  Stapel verbinden ([Regeln von
  GitHub](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/merging-stacked-pull-requests)).
- *„Webmail läuft unter `webmail.wirtschaft-dornbirn.at`“* (frühere Fassungen der
  Übergabe). Dort läuft heute nichts, verschlüsselt antwortet die Adresse gar nicht.
