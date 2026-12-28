# Startplan für Jonas

Stand 29. Dezember 2026. Von oben nach unten abarbeiten, ein Schritt nach dem
anderen. Bei jedem steht, was du anklickst, was du dann siehst und welchen Satz du
in den Chat schreibst, damit es weitergeht.

**Das Ziel:** Am **Donnerstag, 14. Jänner 2027**, zwischen 8 und 9 Uhr erscheint unter
wirtschaft-dornbirn.at die neue Webseite. Bis dahin bleibt die alte online, und an
ihr wird nichts geändert. Den Tag bestätigt noch Wolfgang.

**Der Weg dorthin:** Zuerst läuft alles auf der Testseite. Erst wenn es dort passt,
kommt dasselbe in den echten Betrieb. Am 14. Jänner bleibt dann ein einziger
Handgriff.

## Diese Mailadressen brauchst du

Fünf Adressen, alle gibt es schon. **Neu anlegen musst du keine.** Sie sind im
Programm bereits eingetragen. Es fehlt nur ein Postfach zum Testen.

| Adresse | Verschickt | Bekommt | Noch zu tun |
|---|---|---|---|
| service@wirtschaft-dornbirn.at | Bestätigung und Absage für Tisch und Bestellung | jede Bestellung zum Mitnehmen | Hannah prüft: Kommt Post an? |
| veranstaltungen@wirtschaft-dornbirn.at | Warteliste für Abende in der Wirtschaft | Tageszettel, Wochenbericht, Anmeldecodes | nichts, Post kommt an |
| willkommen@wirtschaft-dornbirn.at | Tageszettel, Wochenkarte, Antwort auf Anfragen | Fragen über das Impressum | Hannah prüft: Kommt Post an? |
| uri@eugen.family | Hinweise auf neue Abende | jede Anfrage für Feste, Catering, Künstler | Hannah prüft; Sarah legt eugen.family bei Brevo neu an |
| tickets@eugen.family | Warteliste für Abende im Kulturhaus | Antworten darauf | Hannah prüft; Sarah legt eugen.family bei Brevo neu an |
| **eine Gmail-Adresse aus dem Haus** | nichts | die Testmails | **fehlt noch,** Hannah nennt sie dir |

Heute gehen alle Mails noch über dein eigenes Konto bei Brevo, mit deiner privaten
Adresse als Absender. Das ändert Schritt 8.

## Heute, ohne jemanden im Haus

### Schritt 1 · Einmal selbst durchspielen (15 Minuten)

Alles auf der Testseite. Nichts davon ist echt, kein Gast bekommt Post.

1. [ ] [Tisch reservieren](https://probe-wirtschaft-dornbirn.pages.dev/tischreservierung)
   für einen Tag ab 11. Jänner, mit irgendeiner Mailadresse.
2. [ ] Die [Wirt-Ansicht der Testseite](https://probe-wirtschaft-dornbirn.pages.dev/tischplan/wirt.html)
   öffnen → **haus** → **Mailversand** → „Alle Mails zum Ansehen“. Oben liegt deine
   Bestätigung, genau so, wie der Gast sie bekommt. Öffnen und lesen.
3. [ ] In dieser Mail auf den Link zum Absagen klicken und absagen. In der Liste
   liegt jetzt auch die Absage.
4. [ ] [Zum Mitnehmen bestellen](https://probe-wirtschaft-dornbirn.pages.dev/takeaway)
   und eine [Anfrage](https://probe-wirtschaft-dornbirn.pages.dev/feste-catering)
   schicken, beides mit einer Mailadresse. Jedes Mal liegen zwei Mails da: eine an den
   Gast, eine ans Haus.
5. [ ] In derselben Liste einmal auf **Tageszettel**, **Wochenbericht** und
   **Wochenkarte** drücken und ansehen, was das Haus und die Abonnenten bekommen.

**Dein Satz:** „Passt“ oder „Bei der Mail … stört mich …“.

### Schritt 2 · Zwei Freigaben (2 Minuten)

Der echte Betrieb hat die Verbesserungen noch nicht. Er zeigt Gästen auch noch
Urlaubstage als frei an, und jemand könnte sich einen Tisch für einen geschlossenen
Tag nehmen. Beides ändert sich erst mit deinem Ja. Die Webseite unter
wirtschaft-dornbirn.at ist davon nicht betroffen.

**Deine Sätze:**

- „Ja, übernimm #297 ohne zweite Durchsicht und bring den echten Dienst auf den neuen
  Stand.“
- „Ja, sperr im echten Betrieb alle Mittage bis 8. Jänner.“

Vorher wird der heutige Stand gesichert. Zurück geht es jederzeit.

### Schritt 3 · Das Konto für die Domain (5 Minuten)

Die Domain und die neue Webseite müssen bei Cloudflare im selben Konto liegen, und
das soll dem Haus gehören, nicht dir. Es kostet nichts. Am besten gleich heute: Neue
Konten sind am Anfang eingeschränkt.

1. [ ] [dash.cloudflare.com](https://dash.cloudflare.com) mit deiner Anmeldung öffnen.
2. [ ] Oben links auf den Kontonamen → **Create Account** → als Namen
   `Wirtschaft Dornbirn` eintragen → **Create Account**.
3. [ ] Oben links steht jetzt „Wirtschaft Dornbirn“. Sonst noch nichts anlegen, vor
   allem nicht die Domain.

**Dein Satz:** „Das Konto Wirtschaft Dornbirn steht. Leg darin das Seiten-Projekt an,
auch mit --force.“ Fragt danach der Browser nach einer Freigabe, wählst du **beide**
Konten aus und drückst **Authorize**.

### Schritt 4 · Drei Blätter weiterleiten (2 Minuten)

„Was noch zu tun ist“, „Adressen für den Umzug“ und „Mailversand selbst umstellen“, mit
diesem Text:

> Hallo zusammen, bis Montag, 4. Jänner, brauche ich von jedem ein paar Kleinigkeiten,
> damit die neue Webseite am 14. Jänner starten kann. Im Blatt „Was noch zu tun ist“
> steht für jeden genau, was und wo. Wolfgang: fünf kurze Antworten. Sarah: rund 45
> Minuten am Laptop. Hannah: vier Postfächer prüfen und mir eine Gmail-Adresse
> nennen. Für Gäste ändert sich bis dahin nichts. Danke euch!

## Was dann zu dir kommt

| Von | Bis | Was | Dein Satz |
|---|---|---|---|
| Wolfgang | 4.1. | fünf Antworten | „Wolfgang sagt: 1 ja, 2 ja, 3 …“ |
| Hannah | 4.1. | Welche Postfächer funktionieren, eine Gmail-Adresse | „Postfächer: … Testadresse: …“ |
| Sarah | 4.1. | die Liste der Domain von Hetzner, ein langer Text | Als Datei speichern: „Die Liste liegt unter …“ |
| Sarah | 4.1. | ob sie bei Hetzner bis „Nameserver ändern“ kommt | „Sarah kommt hin“ oder „kommt nicht hin“ |
| Sarah | 4.1. | ein Foto aus Brevo zu eugen.family | Foto in den Chat: „Vergleich das bitte.“ |
| Sarah | 4.1. | „Cloudflare ist angelegt“ | nichts schreiben, einladen wie unten |
| Sarah oder Markus | 13.1. | ob in allen Mailprogrammen der richtige Server steht | „Mailprogramme sind geprüft.“ |

**Sarah einladen, am selben Tag:** Konto „Wirtschaft Dornbirn“ öffnen → **Manage
Account** → **Members** → **Invite members** → `veranstaltungen@wirtschaft-dornbirn.at`
eintragen → als Umfang das ganze Konto, als Rolle **Super Administrator - All
Privileges** → **Create policy** → **Invite members**.

## Die Domain vorbereiten, 4. bis 8. Jänner

Für Gäste ändert sich in diesem Teil nichts. Voraussetzung ist das schriftliche Ja von
Wolfgang zu Frage 5.

### Schritt 5 · Die Liste einlesen (10 Minuten, 4. Jänner)

1. [ ] „Mach aus der Liste die Datei für Cloudflare.“ Du bekommst eine Datei zurück.
2. [ ] Bei Cloudflare oben links prüfen, dass „Wirtschaft Dornbirn“ offen ist. Dann
   **Domains** → **Onboard a domain** → `wirtschaft-dornbirn.at` → **Upload a DNS zone
   file** → **Continue** → Tarif **Free** → die Datei auswählen → **Continue to
   activation**.
3. [ ] Es erscheinen zwei Namen, die auf `.ns.cloudflare.com` enden. Kopieren.

**Dein Satz:** „Die zwei Namen sind … und … Vergleich beide Seiten.“ Erst wenn die
Antwort „Alles gleich“ lautet, bekommt Sarah die zwei Namen und das „los“. Steht bei
Cloudflare etwas anders als hier: ein Foto in den Chat, nichts raten.

### Schritt 6 · Sarah tauscht zwei Namen (5. Jänner, 9 Uhr)

1. [ ] Sarah oder Markus trägt sie bei Hetzner ein.
2. [ ] Du schaust bei Cloudflare auf die Domain → **Overview**, bis dort **Active**
   steht. Meist dauert es ein paar Stunden, höchstens zwei Tage.

**Dein Satz:** „Die Domain ist aktiv.“ Dann werden alte Webseite, Gutscheine,
Lieferservice und Post geprüft und einige Schalter bei Cloudflare gesetzt. **Zurück
geht es** nur bei Hetzner: Sarah trägt die drei alten Namen wieder ein.

### Schritt 7 · Den Umzug einmal üben (15 Minuten, ab 7. Jänner)

Mit der Adresse `neu.wirtschaft-dornbirn.at`, die kein Gast kennt. Voraussetzung:
Wolfgang hat die Texte freigegeben (Frage 4), und die Seite liegt im neuen Konto.

1. [ ] **Workers & Pages** → `wirtschaft-dornbirn-haus` → **Custom domains** → **Set
   up a custom domain** → `neu.wirtschaft-dornbirn.at` → **Continue** → **Activate
   domain**.
2. [ ] Nach ein paar Minuten zeigt diese Adresse die neue Webseite. Hier ist alles
   echt: Wer dort bucht, hat gebucht.

**Dein Satz:** „neu. ist da, prüf alles.“ Danach übt ihr gemeinsam auch den Weg zurück.

## Die Mails umstellen, bis 8. Jänner

### Schritt 8 · Mit Sarah am Telefon (25 Minuten)

Sarah arbeitet nach dem Blatt „Mailversand selbst umstellen“, du schaust mit.

1. [ ] **Zuerst auf der Testseite.** Sarah meldet sich in der
   [Wirt-Ansicht der Testseite](https://probe-wirtschaft-dornbirn.pages.dev/tischplan/wirt.html)
   an, das Passwort dafür bekommt sie von dir. Schlüssel einfügen, bei **Testmails
   an** die Gmail-Adresse aus dem Haus, prüfen, umstellen.
2. [ ] Dann reservierst du auf der Testseite einen Tisch. Die Bestätigung kommt jetzt
   wirklich an, aber nur in diesem einen Postfach. **Gut ist es,** wenn sie im
   Posteingang liegt und von service@wirtschaft-dornbirn.at kommt.
3. [ ] **Dann in echt.** Dasselbe in der
   [echten Wirt-Ansicht](https://wirtschaft-dornbirn.pages.dev/tischplan/wirt.html), mit
   demselben Schlüssel. Voraussetzung ist Schritt 2 von heute. Das Fenster von Brevo
   bleibt so lange offen, denn der Schlüssel wird nur einmal gezeigt.

**Zurück geht es** mit einem Knopf: „Zurück zum bisherigen Versand“. Sagt Brevo „noch
nicht freigeschaltet“, steht im Blatt der fertige Text an Brevo; das dauert ein bis zwei
Werktage. Deshalb nicht erst am 8. Jänner anfangen.

## Der Umzug, Donnerstag, 14. Jänner, 8 Uhr

### Schritt 9 · Der eine Handgriff

1. [ ] Am Vortag: „Ist alles bereit für morgen?“ Erst mit einem Ja geht es weiter.
2. [ ] **Workers & Pages** → `wirtschaft-dornbirn-haus` → **Custom domains** → **Set up
   a custom domain** → `wirtschaft-dornbirn.at` → **Continue** → **Activate domain**.
3. [ ] Dasselbe mit `www.wirtschaft-dornbirn.at`.

**Dein Satz:** „Umgestellt, prüf alles.“ Danach einmal wirklich reservieren, einmal
wirklich bestellen und über den Link in der Mail absagen. Hannah stellt den Eintrag bei
Google um und schließt das alte Formular.

**Zurück in fünf Minuten:** **Domains** → wirtschaft-dornbirn.at → **DNS** →
**Records**: bei der Hauptadresse und bei `www` auf **Edit** → **Type** A →
`78.47.8.180` → **DNS only** → **Save**. Danach im Projekt bei beiden **Remove domain**.
Geht Reservieren oder Bestellen eine halbe Stunde nach dem Umstellen nicht, geht es
ohne Diskussion zurück.

## Diese Anmeldungen brauchst du

| Wo | Womit | Stand |
|---|---|---|
| [Wirt-Ansicht der Testseite](https://probe-wirtschaft-dornbirn.pages.dev/tischplan/wirt.html) | früheres Hauspasswort | hast du |
| [echte Wirt-Ansicht](https://wirtschaft-dornbirn.pages.dev/tischplan/wirt.html) | heutiges Hauspasswort | hast du |
| [Cloudflare](https://dash.cloudflare.com) | deine Anmeldung | hast du, Schritt 3 legt das zweite Konto an |
| [GitHub](https://github.com) | jonasgamper-create | hast du |
| dein eigenes Konto bei Brevo | deine Anmeldung | hast du. Es verschickt heute die Mails und ist der Rückweg: dort nichts löschen |
| Hetzner | Sarah, Markus | brauchst du nicht selbst |
| Brevo des Hauses | Sarah | brauchst du nicht selbst |
| Google-Eintrag, altes Reservierungssystem, alter Lieferservice | unbekannt | Hannah fragt nach |

Den Schlüssel von Brevo und Passwörter schickt dir niemand, und du schreibst sie auch
nicht in den Chat.
