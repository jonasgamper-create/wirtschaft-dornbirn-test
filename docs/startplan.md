# Startplan für Jonas

Stand 29. Dezember 2026. Von oben nach unten abarbeiten. Bei jedem Schritt steht, was
du anklickst, was du dann siehst und welchen Satz du in den Chat schreibst, damit es
weitergeht.

**Das Ziel:** Am **Donnerstag, 14. Jänner 2027**, zwischen 8 und 9 Uhr erscheint unter
wirtschaft-dornbirn.at die neue Webseite. Bis dahin bleibt die alte online, und an
ihr wird nichts geändert. Den Tag bestätigt noch Wolfgang.

**Der Weg dorthin:** Zuerst läuft alles auf der Testseite. Erst wenn es dort passt,
kommt dasselbe in den echten Betrieb. Am 14. Jänner bleibt dann ein einziger
Handgriff.

| Wann | Schritt | Wer |
|---|---|---|
| heute, 25 Minuten | **1** selbst durchspielen · **2** zwei Freigaben · **3** Konto für die Domain · **4** drei Blätter weiterleiten | du allein |
| ab Montag, 4. Jänner | **5** neue Seite freigeben · **6** Mails umstellen · **7** Liste der Domain einlesen | du, mit Wolfgang und Sarah |
| Dienstag, 5. Jänner, 9 Uhr | **8** zwei Namen tauschen | Sarah oder Markus, du am Telefon |
| ab Donnerstag, 7. Jänner | **9** den Umzug üben, die Seite ansehen lassen | du, dann Hannah und Wolfgang |
| Donnerstag, 14. Jänner, 8 Uhr | **10** der eine Handgriff | du |

## Diese Mailadressen brauchst du

Fünf Adressen, alle gibt es schon. **Neu anlegen musst du keine.** Sie sind im
Programm bereits eingetragen. Es fehlt nur ein Postfach zum Testen.

| Adresse | Verschickt | Bekommt | Noch zu tun |
|---|---|---|---|
| service@wirtschaft-dornbirn.at | Bestätigung für Tisch und Bestellung, Absage, „ein Tisch ist frei“ am Mittag | jede Bestellung zum Mitnehmen | Hannah prüft: Kommt Post an? |
| veranstaltungen@wirtschaft-dornbirn.at | Warteliste für Abende in der Wirtschaft | Tageszettel, Wochenbericht, Anmeldecodes | nichts, Post kommt an |
| willkommen@wirtschaft-dornbirn.at | Tageszettel, Wochenkarte, Antwort auf Anfragen | Fragen über das Impressum | Hannah prüft: Kommt Post an? |
| uri@eugen.family | die Rückfrage, wenn sich jemand für neue Termine anmeldet | jede Anfrage für Feste, Catering, Künstler | Hannah prüft; Sarah legt eugen.family bei Brevo neu an |
| tickets@eugen.family | Warteliste für Abende im Kulturhaus | Antworten darauf | Hannah prüft; Sarah legt eugen.family bei Brevo neu an |
| **ein Gmail-Postfach, in das Sarah hineinschauen kann** | nichts | die Testmails | **fehlt noch,** Hannah klärt, welches |

Heute gehen alle Mails noch über dein eigenes Konto bei Brevo, mit deiner privaten
Adresse als Absender. Das ändert Schritt 6.

## Heute, ohne jemanden im Haus

### Schritt 1 · Einmal selbst durchspielen (15 Minuten)

Alles auf der Testseite. Nichts davon ist echt, kein Gast bekommt Post.

1. [ ] [Tisch reservieren](https://probe-wirtschaft-dornbirn.pages.dev/tischreservierung)
   für einen Tag ab 11. Jänner, mit irgendeiner Mailadresse.
2. [ ] Die [Wirt-Ansicht der Testseite](https://probe-wirtschaft-dornbirn.pages.dev/tischplan/wirt.html)
   öffnen → **haus** → **Mailversand** → „Alle Mails zum Ansehen“. Fragt sie nach
   einem Schlüssel, ist es das Passwort der Testseite, nicht das heutige Hauspasswort.
   Oben liegt deine Bestätigung, genau so, wie der Gast sie bekommt. Öffnen und lesen.
   Was darunter steht, sind Beispiele aus der Generalprobe.
3. [ ] In dieser Mail auf den Link zum Absagen klicken und absagen. In der Liste
   liegt jetzt auch die Absage.
4. [ ] [Zum Mitnehmen bestellen](https://probe-wirtschaft-dornbirn.pages.dev/takeaway)
   und eine [Anfrage](https://probe-wirtschaft-dornbirn.pages.dev/feste-catering)
   schicken, beides mit einer Mailadresse. Jedes Mal liegen zwei Mails da: eine an den
   Gast, eine ans Haus.
5. [ ] In derselben Liste einmal auf **Tageszettel**, **Wochenbericht** und
   **Wochenkarte** drücken und ansehen, was das Haus und die Abonnenten bekommen.
   Kommt bei „Wochenkarte“ statt einer Mail eine rote Zeile, ist nichts kaputt: Der
   Grund steht da, zum Beispiel, dass diese Woche nicht gekocht wird.

**Dein Satz:** „Passt“ oder „Bei der Mail … stört mich …“.

### Schritt 2 · Zwei Freigaben (2 Minuten)

Der echte Betrieb hat die Verbesserungen noch nicht. Er zeigt Gästen auch noch
Urlaubstage als frei an, und jemand könnte sich einen Tisch für einen geschlossenen
Tag nehmen. Beides ändert sich erst mit deinem Ja. Die Webseite unter
wirtschaft-dornbirn.at ist davon nicht betroffen.

**Deine Sätze:**

- „Ja, übernimm #297 ohne zweite Durchsicht und bring den echten Dienst auf den neuen
  Stand.“
- „Ja, sperr im echten Betrieb alle Mittage bis 8. Jänner und sag mir, ob für diese
  Tage schon jemand reserviert oder bestellt hat.“

Das Sperren stoppt nur neue Buchungen. Wer schon gebucht hat, erfährt davon nichts:
Kommt ein Name zurück, muss ihn jemand anrufen. Vorher wird der heutige Stand
gesichert. Zurück geht es jederzeit.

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

Die drei Dateien liegen im Ordner `docs/pdf`:

- `Was-noch-zu-tun-ist-wirtschaft.pdf`
- `Adressen-Schritt-fuer-Schritt-wirtschaft.pdf`
- `Mailversand-selbst-umstellen-wirtschaft.pdf`

Vorne muss „Stand 29. Dezember 2026“ stehen. Dazu dieser Text:

> Hallo zusammen, bis Montag, 4. Jänner, brauche ich von jedem ein paar Kleinigkeiten,
> damit die neue Webseite am 14. Jänner starten kann. Im Blatt „Was noch zu tun ist“
> steht für jeden genau, was und wo. Wolfgang: fünf kurze Antworten. Sarah: rund 45
> Minuten am Laptop. Hannah: vier Postfächer prüfen und klären, mit welchem
> Gmail-Postfach wir testen. Für Gäste ändert sich bis dahin nichts. Danke euch!

## Was dann zu dir kommt

| Von | Bis | Was | Dein Satz |
|---|---|---|---|
| Wolfgang | 4.1. | fünf Antworten | „Wolfgang sagt: 1 ja, 2 ja, 3 …“ |
| Hannah | 4.1. | welche Postfächer funktionieren, ein Gmail-Postfach zum Testen | „Postfächer: … Ein Gmail-Postfach gibt es.“ |
| Sarah | 4.1. | die Liste der Domain von Hetzner, ein langer Text | Als Datei speichern: „Die Liste liegt unter …“ |
| Sarah | 4.1. | ob der Zugang bei Hetzner bis „Nameserver ändern“ reicht | „Zugang bei Hetzner reicht“ oder „reicht nicht“ |
| Sarah | 4.1. | ein Foto aus Brevo zu eugen.family | Foto in den Chat: „Vergleich das bitte.“ |
| Sarah | 4.1. | „Cloudflare ist angelegt“ | nichts schreiben, einladen wie unten |
| Hannah | 8.1. | Speisekarte eingetragen, Testanfrage angekommen, Küche bis 13:00 oder 13:30 Uhr, wer Zugang zu Google, altem Reservierungssystem und altem Lieferservice hat | „Die Küche ist bis … offen. Zugänge: …“ |
| Wolfgang | 12.1. | „passt“ zur neuen Seite (Schritt 9) | „Wolfgang sagt passt.“ |
| Sarah oder Markus | 13.1. | ob in allen Mailprogrammen der richtige Server steht | „Mailprogramme sind geprüft.“ |

**Sarah einladen, am selben Tag:** Konto „Wirtschaft Dornbirn“ öffnen → **Manage
Account** → **Members** → **Invite members** → `veranstaltungen@wirtschaft-dornbirn.at`
eintragen → als Umfang das ganze Konto, als Rolle **Super Administrator - All
Privileges** → **Create policy** → **Invite members**.

**Hannah anrufen, bis 8. Jänner:** das Passwort der Testseite sagen, damit das Üben
ab 11. Jänner klappt. Nicht schreiben.

## Ab 4. Jänner

Zuerst Schritt 5. Danach hängen 6 und 7 nicht aneinander: Fehlt für einen noch eine
Antwort, nimm den anderen.

### Schritt 5 · Die neue Seite freigeben (1 Minute)

Voraussetzung: Wolfgang hat zu Frage 4 Ja gesagt, also zur neuen Seite samt
Datenschutz und Bestellknopf.

**Dein Satz:** „Wolfgang hat die neue Seite freigegeben. Veröffentliche sie in beiden
Projekten.“ Danach zeigt wirtschaft-dornbirn.pages.dev den neuen Stand, und im Konto
des Hauses liegt dieselbe Seite bereit. Unter wirtschaft-dornbirn.at ändert sich nichts.

### Schritt 6 · Die Mails umstellen, mit Sarah am Telefon (30 Minuten)

Am besten gleich am 4. Jänner, spätestens am 8.: Muss Brevo das Konto erst
freischalten, dauert das ein bis zwei Werktage. Sarah arbeitet nach dem Blatt
„Mailversand selbst umstellen“, du schaust mit.

1. [ ] **Zuerst auf der Testseite.** Sarah meldet sich in der
   [Wirt-Ansicht der Testseite](https://probe-wirtschaft-dornbirn.pages.dev/tischplan/wirt.html)
   an, das Passwort dafür sagst du am Telefon. Schlüssel einfügen, bei **Testmails
   an** das Gmail-Postfach eintragen, prüfen, Testmails ansehen, umstellen.
2. [ ] Dann reservierst du auf der Testseite einen Tisch. Die Bestätigung kommt jetzt
   wirklich an, aber nur in diesem einen Postfach. **Gut ist es,** wenn sie im
   Posteingang liegt und von service@wirtschaft-dornbirn.at kommt.
3. [ ] Auf der Testseite **Zurück zum bisherigen Versand** drücken. Sonst landet jede
   Übung vom 11. bis 13. Jänner in diesem Postfach.
4. [ ] **Dann in echt.** Dasselbe in der
   [echten Wirt-Ansicht](https://wirtschaft-dornbirn.pages.dev/tischplan/wirt.html), mit
   demselben Schlüssel und dem heutigen Hauspasswort. Voraussetzung sind Schritt 2 und
   Schritt 5. Das Fenster von Brevo bleibt so lange offen, denn der Schlüssel wird nur
   einmal gezeigt.

**Dein Satz:** „Die Mails sind umgestellt, prüf das.“ **Zurück geht es** mit einem
Knopf: „Zurück zum bisherigen Versand“. Sagt Brevo „noch nicht freigeschaltet“, steht
im Blatt der fertige Text an Brevo.

### Schritt 7 · Die Liste der Domain einlesen (10 Minuten)

Für Gäste ändert sich dabei nichts. Voraussetzung ist das schriftliche Ja von Wolfgang
zu Frage 5.

1. [ ] „Mach aus der Liste die Datei für Cloudflare.“ Du bekommst eine Datei zurück
   und eine Zahl: So viele Einträge sind darin.
2. [ ] Bei Cloudflare oben links prüfen, dass „Wirtschaft Dornbirn“ offen ist. Dann
   **Domains** → **Onboard a domain** → `wirtschaft-dornbirn.at` → **Upload a DNS zone
   file** → **Continue** → Tarif **Free** → die Datei auswählen → **Continue to
   activation**.
3. [ ] Es erscheinen zwei Namen, die auf `.ns.cloudflare.com` enden. Kopieren.
4. [ ] Unter **DNS** → **Records** nachsehen: Stehen dort genau so viele Einträge wie
   die Zahl aus Punkt 1, und bei jedem **DNS only** mit grauer Wolke? Ist eine Wolke
   orange, vor allem bei `mail`, käme nach dem Tausch keine Post mehr an.

**Dein Satz:** „Die zwei Namen sind … und …. Es sind … Einträge, alle mit grauer Wolke.
Vergleich beide Seiten.“ Erst wenn die Antwort „Alles gleich“ lautet, geht es zu
Schritt 8. Steht bei Cloudflare etwas anders als hier: ein Foto in den Chat, nichts
raten.

### Schritt 8 · Zwei Namen tauschen (5. Jänner, 9 Uhr)

1. [ ] Schreib die zwei Namen in eure Gruppe. Dann rufst du Sarah oder Markus an und
   liest sie vor. Nur wenn beides gleich ist, werden sie eingetragen.
2. [ ] Sarah oder Markus trägt sie bei Hetzner ein.
3. [ ] Du schaust bei Cloudflare auf die Domain → **Overview**, bis dort **Active**
   steht. Meist dauert es ein paar Stunden, höchstens zwei Tage.
4. [ ] Dann stellst du dort sechs Schalter. Cloudflare gibt neuen Domains
   Voreinstellungen mit, die nicht zu eurer Seite passen. Sieht etwas anders aus als
   hier: ein Foto in den Chat, nichts raten.

| Wo bei Cloudflare | Schalter | Stellung |
|---|---|---|
| Domain → SSL/TLS → Edge Certificates | Always Use HTTPS | **an** |
| Domain → Security → Settings, Filter „Client-side abuse“ | Email Address Obfuscation | **aus** |
| Domain → Security → Settings, Filter „Bot traffic“ | Bot Fight Mode | **aus** |
| ebendort, bei den Regeln für KI-Programme | Bot Preference Sync | **aus** |
| Domain → Caching → Configuration | Browser Cache TTL | **Respect Existing Headers** |
| Konto → Analytics → Web Analytics → Manage site | automatisches Einrichten | **Disable** |

Auf der ersten dieser Seiten steht auch das Zertifikat. Erst wenn dort **Active** steht,
geht es zu Schritt 9. Das kann bis zum nächsten Tag dauern.

**Dein Satz:** „Die Domain ist aktiv, die sechs Schalter sind gestellt. Prüf alles.“ Dann
werden alte Webseite, Gutscheine, Lieferservice und Post geprüft. Ob die Schalter
richtig stehen, zeigt sich in Schritt 9. **Zurück geht es** nur bei Hetzner: die drei
alten Namen wieder eintragen.

### Schritt 9 · Den Umzug einmal üben (15 Minuten, ab 7. Jänner)

Mit der Adresse `neu.wirtschaft-dornbirn.at`, die kein Gast kennt. Voraussetzung:
Schritt 5 ist erledigt, und die Domain ist aktiv.

1. [ ] Oben links prüfen, dass „Wirtschaft Dornbirn“ offen ist. In deinem eigenen Konto
   liegt ein Projekt, das fast gleich heißt. Dann **Workers & Pages** →
   `wirtschaft-dornbirn-haus` → **Custom domains** → **Set up a custom domain** →
   `neu.wirtschaft-dornbirn.at` → **Continue** → **Activate domain**. Nach ein paar
   Minuten zeigt diese Adresse die neue Webseite.
2. [ ] **Dein Satz:** „neu. ist da, prüf alles.“ Danach gehst du einmal zurück, so wie
   unten bei „Zurück in fünf Minuten“, nur mit `neu`, und noch einmal hin. So sitzt am
   14. Jänner jeder Griff.
3. [ ] Den Link https://neu.wirtschaft-dornbirn.at an Hannah und Wolfgang schicken. Dort
   ist schon alles echt: Wer bucht, hat gebucht. **Erst wenn Wolfgang „passt“ schreibt,**
   geht es zu Schritt 10, am besten bis Dienstag, 12. Jänner.

## Der Umzug, Donnerstag, 14. Jänner, 8 Uhr

### Schritt 10 · Der eine Handgriff

1. [ ] Am Vortag: „Ist alles bereit für morgen?“ Erst mit einem Ja geht es weiter.
2. [ ] Oben links muss „Wirtschaft Dornbirn“ stehen. **Workers & Pages** →
   `wirtschaft-dornbirn-haus` → **Custom domains** → **Set up a custom domain** →
   `wirtschaft-dornbirn.at` → **Continue** → **Activate domain**.
3. [ ] Dasselbe mit `www.wirtschaft-dornbirn.at`.
4. [ ] **Dein Satz:** „Umgestellt, prüf alles.“
5. [ ] Einmal wirklich reservieren und über den Link in der Mail wieder absagen.
6. [ ] Einmal wirklich bestellen. Dafür gibt es keinen Link zum Absagen: Sag der Küche
   Bescheid und drück in der Wirt-Ansicht bei dieser Bestellung auf **Abgeholt**.
7. [ ] In die Gruppe schreiben: „Umgestellt.“ Darauf wartet Hannah. Dann kommen Google,
   Instagram, das alte Formular und die Geräte im Haus dran.
8. [ ] **Nach dem Mittag, wenn alles gelaufen ist.** Dein Satz: „Alles läuft. Übernimm den
   vorbereiteten Pull Request, erst der Dienst, dann die Seite in beide Projekte.“ Erst
   danach führen auch die Links in den Mails zu wirtschaft-dornbirn.at. Bleibt das
   liegen, bekommst du ab dem nächsten Morgen Fehlermails von GitHub.

**Zurück in fünf Minuten:** **Domains** → wirtschaft-dornbirn.at → **DNS** →
**Records**: bei der Hauptadresse und bei `www` auf **Edit** → **Type** A →
`78.47.8.180` → **DNS only** → **Save**. Danach im Projekt bei beiden **Remove domain**.
Geht Reservieren oder Bestellen eine halbe Stunde nach dem Umstellen nicht, geht es
ohne Diskussion zurück.

- **Nach Punkt 7** gehört mehr dazu, denn die alte Seite kennt die neuen Adressen nicht.
  Schreib in die Gruppe: „Wir sind zurück auf der alten Seite.“ Hannah stellt dann die
  alten Links bei Google und Instagram wieder ein, und das alte Formular und der alte
  Lieferservice gehen wieder auf. Die Wirt-Ansicht öffnet das Haus wieder unter
  [wirtschaft-dornbirn.pages.dev](https://wirtschaft-dornbirn.pages.dev/tischplan/wirt.html).
  Was Gäste inzwischen gebucht haben, steht dort und gilt.
- **Nach Punkt 8** kommt ein Satz im Chat dazu: „Wir sind zurück auf der alten Seite.
  Nimm auch den letzten Pull Request zurück.“

## Diese Anmeldungen brauchst du

| Wo | Womit | Stand |
|---|---|---|
| [Wirt-Ansicht der Testseite](https://probe-wirtschaft-dornbirn.pages.dev/tischplan/wirt.html) | Passwort der Testseite | hast du |
| [echte Wirt-Ansicht](https://wirtschaft-dornbirn.pages.dev/tischplan/wirt.html) | heutiges Hauspasswort | hast du |
| [Cloudflare](https://dash.cloudflare.com) | deine Anmeldung | hast du, Schritt 3 legt das zweite Konto an |
| [GitHub](https://github.com) | jonasgamper-create | hast du |
| dein eigenes Konto bei Brevo | deine Anmeldung | hast du. Es verschickt heute die Mails und ist der Rückweg: dort nichts löschen |
| Hetzner | Sarah, Markus | brauchst du nicht selbst |
| Brevo des Hauses | Sarah | brauchst du nicht selbst |
| Google-Eintrag, altes Reservierungssystem, alter Lieferservice | unbekannt | Hannah fragt nach |

Den Schlüssel von Brevo und Passwörter schickt dir niemand, und du schreibst sie auch
nicht in den Chat.
