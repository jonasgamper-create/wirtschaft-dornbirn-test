# Prüfprotokoll zur Generalprobe Januar 2027

Stand: 27. Dezember 2026. Ergänzt den Bericht
[generalprobe-januar-2027.md](generalprobe-januar-2027.md).

Dieses Blatt ist für die Person, die etwas nachprüfen oder weiterbauen will. Wer
nur wissen will, was herauskam und was zu entscheiden ist, liest den Bericht.

Hier steht: welcher Stand geprüft wurde, womit, was dabei gefunden wurde und wo es
im Code festgehalten ist, was technisch offen bleibt und welche früheren Aussagen
sich als falsch erwiesen haben.

## 1. Welcher Stand geprüft wurde

| Was | Stand | Wo er liegt |
| --- | --- | --- |
| Dienst | Commit `1a1d0c4`, Zweig `dienst-generalprobe`, Pull Request #295 | Testdienst, ausgerollt am 24.12.2026, Version `b44f5e56-e7a2-4a66-9eae-fd955c849b9b` |
| Seite, Prüfskripte, Dokumente | Commit `2908cc0`, Zweig `generalprobe-januar`, Pull Request #296 | Testseite, Veröffentlichung `406c2932` vom 27.12.2026, 343 von 343 Dateien gleich dem Bau aus diesem Commit |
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
| `npm run ci` | beide Zweige | 27.12. | grün |
| `npm run ci` mit vorgestellter Uhr: 28.12., 4.1., 12.1., 15.2., 15.6.2027 und 10.1.2028 | Zweig der Seite, Stand `1f1a7fa` | 23.12. | sechsmal grün |
| `npm run check:umzug` | Testseite | 27.12. | 76 von 76: 54 alte Adressen, 34 davon einzelne Abende |
| `npm run check:umzug`, als läge die Seite schon unter der Domain | Bau für den Tag des Wechsels, lokal ausgeliefert | 27.12. | 77 von 77, mit und ohne Umleitung von `www`. Fünf falsche Zustände werden erkannt: `http://` ohne Umleitung, `www` noch auf dem alten Server, versteckte Mailadressen, Messskript von Cloudflare, Testbau statt Bau für die Domain |
| `npm run check:zone` | nachgestellter Nameserver, zehn Zustände | 27.12. | der richtige ist grün; die neun falschen schlagen an: Post auf orange, MX, Signatur oder DMARC fehlt, zwei SPF-Einträge, Platzhalter falsch oder weg, Merkdauer 24 Stunden, Nameserver antwortet nicht |
| `npm run check:zone` | die heutigen Einträge bei Hetzner | 27.12. | schlägt an, so soll es sein: Platzhalter und Merkdauer sind noch die alten |
| Reihenfolge der Pull Requests, nachgestellt mit `git merge-tree` | #295, dann #296 | 27.12. | als Merge-Commits ohne Konflikt, Ergebnis gleich dem geprüften Stand. Wird #295 zusammengefasst („Squash“): Konflikte in vier Dateien |
| `npm run check:live` | Testdienst und Testseite | 27.12. | 7 von 7 |
| `npm run check:live` | echter Dienst und echte neue Seite, nur lesend | 27.12. | 7 von 7 |
| `npm run generalprobe -- --mit-wiederherstellung` | Testdienst | 27.12. | 66 von 66: Reservierung 16, Absage 8, voller Tag 4, Bestellung 15, Anfrage 8, Rückweg 13, Aufräumen 2 |
| `npm run check:unterdomains` | Domain, nur lesend | 27.12. | 0 von 3 haben einen eigenen Eintrag |
| Zertifikate des alten Servers | Hauptadresse und drei Unterdomains, nur lesend | 27.12. | je ein eigenes: Hauptadresse bis 3.3.2027, Lieferservice bis 31.3., Reservierung bis 29.4., Gutscheine bis 28.5.2027 |
| Browser ohne Fenster, 14 Seiten, Telefon und Rechner | Testseite | 27.12. | keine Fehlermeldung auf den Seiten für Gäste, kein waagrechtes Schieben |
| Browser: Dienst gesperrt, hinterlegte Liste gesperrt, beides gesperrt | Events-Seite der Testseite | 23.12. | Programm steht da, Programm steht da, Hinweis mit Telefonnummer |
| Trockenlauf des Wechsels: umstellen, Programmquelle entfernen, Uhr auf 7.1.2027, Bau für die Domain | Kopie des Repositorys | 23.12. | `npm run ci` grün. `npm run check:uebergabe`: 3 von 8 offen, wie vorgesehen |

## 3. Was gefunden wurde und wo es festgehalten ist

„Beispiel“ nennt den Abschnitt in `scripts/check-generalprobe.mjs`. Dort steht ein
durchgespielter Fall, der auf dem Stand davor rot ist. Er läuft bei jedem
`npm run ci` mit.

### 3.1 Im Dienst

| Was | Commit | Beispiel |
| --- | --- | --- |
| Die Antwort auf eine doppelte Buchung nannte gespeicherte Angaben | `a6d3df3` | 3a |
| Nach einer Absage ließ sich dieselbe Zeit nicht wieder buchen | `a6d3df3` | 3b |
| Doppelte Vorbestellung; zweite, andere Bestellung verschluckt; zweiter Klick auf eine volle Viertelstunde | `a6d3df3`, `267f741`, `30033cf` | 3c, 3i |
| In der Sicherung fehlten Tabellen | `a6d3df3` | 3d |
| Ein öffentlicher Weg gab Gästeprofile heraus, eine Buchung konnte eines anlegen oder ändern | `267f741`, `30033cf` | 3e |
| Im offenen Testbetrieb war die Sicherung ohne Schlüssel abrufbar | `267f741` | 3f |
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
