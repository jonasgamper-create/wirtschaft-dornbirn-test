# Instagram auf der Testseite

[Streifen auf der Startseite](https://probe-wirtschaft-dornbirn.pages.dev/#instagram) · [Status des Testdienstes](https://wirtschaft-reservierung-probe.jonas-gamper.workers.dev/api/instagram)

## 1. Mit dem Haus klären

Wer verwaltet **@wirtschaft_dornbirn** und darf die Anzeige der öffentlichen Beiträge auf der Website freigeben? Soll **@emmaundeugen** mit seinen eigenen Beiträgen dazukommen? Die Wirtschaft kann allein starten. Beide Profillinks auf der Startseite bleiben unabhängig davon erhalten.

Der Text zum Weitergeben lautet

> Könnt ihr bitte klären, wer für die Wirtschaft den Lesezugriff auf die eigenen Instagram-Beiträge für unsere Testseite einrichten kann? Dafür brauchen wir ein Business- oder Creator-Konto und die Freigabe, die Vorschaubilder und Beitragslinks auf unserer Website anzuzeigen. Soll Emma & Eugen ebenfalls dabei sein? Bitte nennt mir nur die zuständige Person und die gewünschten Konten. Passwörter und Zugangsschlüssel bitte weder per Mail noch im Chat schicken.

## 2. Den Lesezugriff einrichten

Die Person mit Zugriff auf das Konto und die technische Betreuung richten das gemeinsam ein. Keine Zugangsdaten in Projektdateien, Tickets, Bildschirmfotos oder Chat eintragen.

1. Im [Meta-App-Dashboard](https://developers.facebook.com/apps/) die App des Hauses öffnen. Falls sie fehlt, zuerst eine App für das Haus mit dem Anwendungsfall Instagram einrichten. Für den gewählten Weg braucht das Konto den Typ Business oder Creator. Die [Instagram API mit Instagram Login](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login) kommt ohne verknüpfte Facebook-Seite aus.
2. Unter **Instagram → API setup with Instagram business login** das eigene Konto hinzufügen. Die zuständige Person bestätigt die Zuordnung und gegebenenfalls die Tester-Einladung. Für das Lesen genügt `instagram_business_basic`. Die Website schreibt keine Beiträge, Kommentare oder Nachrichten. Eventuell von Meta verlangte Rollen und Freigaben müssen im jeweiligen App-Dashboard geklärt sein.
3. Beim richtigen Konto **Generate token** wählen und die Freigabe bestätigen. Den langlebigen Instagram-Nutzerzugang direkt im nächsten Schritt einsetzen. Ein kurzlebiger Code aus einem anderen Anmeldeverfahren reicht nicht. [Anleitung von Meta](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/get-started)
4. In Cloudflare unter **Workers & Pages → wirtschaft-reservierung-probe → Settings → Variables and Secrets** ein **Secret** anlegen und für den Testdienst bereitstellen. Auf den Namenszusatz **-probe** achten. Als Alternative im Ordner `server` genau den passenden Befehl ausführen und den Wert erst bei der verdeckten Eingabe einsetzen. [Cloudflare-Anleitung](https://developers.cloudflare.com/workers/configuration/secrets/)

| Konto | Name des Secrets | Alternative im Terminal |
|---|---|---|
| @wirtschaft_dornbirn | `INSTAGRAM_TOKEN_WIRTSCHAFT` | `npx wrangler@4 secret put INSTAGRAM_TOKEN_WIRTSCHAFT --env probe` |
| @emmaundeugen, optional | `INSTAGRAM_TOKEN_EMMA` | `npx wrangler@4 secret put INSTAGRAM_TOKEN_EMMA --env probe` |

## 3. Abnehmen

1. Den Statuslink oben einmal öffnen. Bei einem neu hinzugefügten Konto startet der erste Abruf im Hintergrund. Nach etwa einer Minute neu laden. Unter `konten` müssen genau die vereinbarten Konten stehen. Jedes braucht den Status `ok` und einen aktuellen Zeitstempel. `naechsterLauf` ist der nächste Versuch in UTC. Ein geplanter Versuch belegt keinen erfolgreichen Abruf.
2. Im Projektordner `npm run check:instagram:live` ausführen. Die Prüfung erwartet mindestens die Wirtschaft, kontrolliert den letzten erfolgreichen Abruf, die Linkform und die Bilddaten. Ein Archiv allein reicht für die Abnahme nicht. Für die spätere Prüfung des Echtbetriebs die Variablen `DIENST` und `SEITE` auf dessen Adressen setzen.
3. Die Startseite und die Originalprofile nebeneinander öffnen. Die neuesten sechs unterschiedlichen Beiträge nach Veröffentlichungszeit abgleichen. Am Telefon sind die ersten drei sichtbar. Jedes Bild anklicken und das Ziel kontrollieren, auch ein Reel. Instagram kann eine Anmeldung verlangen. Ein technisch gültiger Link beweist noch keine öffentliche Sichtbarkeit.
4. Nach dem nächsten regulären Lauf ohne Besuch erneut den Zeitstempel kontrollieren. Nach dem nächsten normalen Beitrag auch dessen Bild und Ziel prüfen. Es ist kein eigener Testpost nötig.

## Betrieb und Fehler

- Der Testdienst verwendet einen eigenen Wecker mit eigenem Speicher. Nach dem ersten Statusaufruf läuft er täglich um 00, 04, 08, 12, 16 und 20 Uhr UTC. Der Browser fragt beim Laden und in einem sichtbaren Tab höchstens alle 15 Minuten den eigenen Dienst ab. Alte Bilder bleiben als Archiv mit Datum erkennbar. Instagram bekommt erst beim Klick eine Anfrage aus dem Browser.
- Beim täglichen Programmabgleich um 05.30 Uhr UTC läuft ein eigener Prüfschritt, sobald die Änderung im Hauptzweig angekommen ist. Nur vor dem ersten erfolgreichen Abruf und ohne konfiguriertes Konto erlaubt `--mit-archiv` die Prüfung der sechs statischen Bild-Link-Paare mit Warnung. Geht ein bereits genutzter Zugang verloren, schlägt die Kontrolle fehl.
- Bei `fehler` bleiben die letzten vollständigen Bilder und Links des betroffenen Kontos zusammen. Der Dienst versucht es spätestens nach einer Stunde erneut. Konto, Rechte und Vorschaubilder prüfen. Private Konten, fehlende Medien, leere Antworten, fremde Bildquellen und Bilder über 1,5 MiB ersetzen keinen guten Stand.
- Bei `verlaengerung` funktioniert der Abruf noch, die automatische Verlängerung braucht Aufmerksamkeit. Der Dienst versucht sie erstmals nach 24 Stunden, danach spätestens alle 28 Tage. Erneuerte Zugänge liegen verschlüsselt im eigenen Speicher des Testdienstes. Bei Widerruf oder Ablauf den Zugriff über Meta neu freigeben und das entsprechende Secret ersetzen. [Laufzeit und Erneuerung bei Meta](https://developers.facebook.com/documentation/instagram-platform/reference/refresh_access_token)
- Soll ein Konto aus dem automatischen Abruf herausgenommen werden, entfernt die zuständige Person sein Secret. Beim nächsten Lauf werden dessen gespeicherte Bilder und erneuerter Zugang entfernt. Die gesondert gepflegten Archivbilder und Profilverweise bei einem Widerruf ebenfalls prüfen. Für den echten Dienst gilt eine eigene Freigabe.
