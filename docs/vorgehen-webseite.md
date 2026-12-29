# Die neue Webseite in Betrieb nehmen

Eine Anleitung für Hannah, Wolfgang und den Programmierer.
Stand 11. November 2026, ergänzt am 29. Dezember 2026.

> **Für den Umzug im Januar 2027 gilt ein neuerer Ablauf:** Schritt für Schritt in
> `startplan.md`, mit allen Einzelheiten in `uebergabe-wirtschaft.md`, Etappen 5 und 6.
> Die Schritte 6, 6b, 8 und 9 weiter unten beschreiben den früheren Plan. **Den Eintrag
> aus Schritt 6b bitte nicht setzen:** Er hängt `neu` an das bisherige Projekt. Gebraucht
> wird der Name im Januar im Konto des Hauses.

---

## Worum es geht

Die neue Webseite ist fertig. Sie läuft, sie ist geprüft, und sie wartet nur
noch darauf, unter `wirtschaft-dornbirn.at` zu stehen.

Dieser letzte Schritt ist der unangenehme. Er ist technisch klein, aber er
springt auf einmal um: die Seite, die Mails, die Links in den gedruckten
Karten, die Treffer bei Google. Wer das in einem Zug macht und etwas übersieht,
erfährt davon durch einen Gast.

Darum machen wir es anders. Wir bauen die gesamte neue Welt **daneben** auf,
unter einer eigenen Adresse, und probieren dort in Ruhe alles durch. An der
Domain wird dabei nichts geändert. Gar nichts. Die Seite, die heute läuft,
läuft weiter, als wäre nichts.

Erst wenn jeder einmal darauf geklickt hat und zufrieden ist, hängen wir die
Domain um. Das dauert dann eine halbe Stunde, und wir wissen vorher, dass es
funktioniert.

**Die Testseite gibt es schon.** Sie ist am 29. Oktober entstanden und liegt hier:

## https://probe-wirtschaft-dornbirn.pages.dev

Dieser Link darf an jeden weitergegeben werden, der mitschauen soll.

---

## Drei Adressen, drei Rollen

Damit keine Verwirrung entsteht, gleich zu Beginn die Landkarte. Es gibt am
Ende drei Adressen, und jede hat eine klare Aufgabe.

**Die Sandkiste** – `probe-wirtschaft-dornbirn.pages.dev`, gibt es schon.
Dort ist nichts echt. Eigene Datenbank, keine Mail an Gäste. Zum
Ausprobieren und Kaputtmachen. Kostet nichts, berührt eure Domain nicht.

**Die neue Seite unter eurem Namen** – `neu.wirtschaft-dornbirn.at`, kommt
später dazu. Das ist **keine Probe mehr**, sondern die echte Seite: echte
Reservierungen, echte Bestellungen, echte Mails. Sie steht nur noch nicht
unter der Hauptadresse. Wer dort bucht, hat gebucht, und ihr seht es in der
Wirt-Ansicht.

Dafür braucht es **einen einzigen zusätzlichen Eintrag** in eurer Domain.
Das ist wichtig zu verstehen: Einen Namen hinzuzufügen ist etwas völlig
anderes, als `www` umzustellen. Die laufende Seite bleibt davon unberührt,
Wort für Wort. Wer `neu.` nicht kennt, merkt nichts.

**Die Hauptadresse** – `wirtschaft-dornbirn.at`, ganz zum Schluss. Wenn die
Seite unter `neu.` ein paar Wochen im echten Betrieb gelaufen ist, ist der
letzte Schritt nur noch eine Umbenennung.

Das ist der eigentliche Trick an diesem Vorgehen: Am Tag des Umzugs wird
nichts Neues ausprobiert. Es wird nur noch umbenannt, was längst läuft.

---

## Was die Sandkiste ist – und was nicht

Es ist **dieselbe Seite**. Datei für Datei dasselbe, was später unter eurem
Namen stehen wird. Es gibt keine zweite Fassung, die irgendwann anders aussieht
als das Original. Das ist Absicht: Sonst testet man am Ende etwas, das man gar
nicht in Betrieb nimmt.

Anders ist nur, womit sie spricht. Alles, was dort eingetragen wird, landet in
einer eigenen Datenbank. Kein Gast bekommt eine Mail. Es entsteht kein echter
Tisch, keine echte Bestellung, kein Eintrag in eurer Wirt-Ansicht.

Zu sehen ist der Unterschied nicht: Die Sandkiste trägt keine Beschriftung und
sieht aus wie das spätere Original. Erkennen könnt ihr sie nur an der Adresse, sie
beginnt mit `probe-`.

Die Seite erkennt das **an ihrer eigenen Adresse**. Niemand muss daran denken,
einen Schalter umzulegen, und niemand kann ihn versehentlich umlegen. Als
zweite Absicherung weist der echte Dienst eine Anfrage von der Testadresse
rundheraus ab. Beides wird bei jeder Änderung an der Seite automatisch
nachgeprüft.

Nachgewiesen wurde das am 29. Oktober so: Auf der Testseite wurde eine Reservierung für
den 5. November angelegt. Sie steht in der Testdatenbank. In der echten
Datenbank steht sie nicht.

**Die Mails könnt ihr dort trotzdem ansehen:** in der Wirt-Ansicht der Sandkiste
unter haus → Mailversand liegt jede Mail genau so, wie der Gast sie bekäme. Was
die Sandkiste nicht beweist: ob eure Mails bei Gästen im Posteingang landen. Das
hängt am Absender, und es ist das dringendere Thema. Dazu gleich mehr.

### Was ihr dort tun sollt

Nehmt euch eine Woche. Jeder, der später damit arbeitet, soll die Seite einmal
selbst in der Hand gehabt haben, am eigenen Handy, nicht über die Schulter von
jemand anderem.

- Reserviert einen Mittagstisch. Für morgen, für nächste Woche, für einen
  Samstag (das muss abgelehnt werden).
- Bestellt Takeaway mit zwei, drei Gerichten. Stimmt die Summe? Stimmt die
  Abholzeit? Kommt eine Nummer?
- Tragt euch bei einem ausverkauften Abend auf die Warteliste ein.
- Schickt eine Anfrage über „Locations · Feste & Catering".
- Öffnet die Wirt-Ansicht und schaut, ob alles von oben dort auftaucht. Setzt
  jemanden auf „angekommen", eine Bestellung auf „abgeholt".
- Lest die Termine durch. Stimmen die Abende? Sind die Kulturhaus-Abende
  richtig gekennzeichnet?
- Lest Impressum und Datenschutz. Stimmt alles, was dort über das Haus steht?

Schreibt auf, was euch auffällt, auch Kleinigkeiten. Jetzt ist der Moment, in
dem Änderungen billig sind. Nach dem Umhängen sind sie es nicht mehr.

---

## Wo die Sache heute wirklich steht

Drei Dinge laufen gut, zwei sind offen. Ehrlich der Reihe nach.

**Gut:** Die Seite ist fertig und seit Wochen im echten Betrieb erprobt –
Reservierungen, Bestellungen, Wartelisten, Anfragen, die Wirt-Ansicht am Handy.
Die laufenden Kosten der neuen Seite sind null. Nicht gestundet, nicht im
ersten Jahr gratis, sondern null in den Gratisstufen von Cloudflare, Brevo und
GitHub, von deren Grenzen wir weit entfernt sind – heute und nach dem Umzug.
Hetzner und Ticketist kosten wie bisher. Und seit dem 27. Oktober steht fest,
welche Mailadresse wofür zuständig ist, weil Hannah das Entscheidungsblatt
ausgefüllt hat.

**Offen, und das ist das Dringende:** Die Bestätigungen an eure Gäste gehen
noch von einer fremden Adresse los, nämlich der privaten Adresse von Jonas.
Deren Anbieter sagt allen Mailprogrammen der Welt ausdrücklich:
*„Mails, die in meinem Namen von woanders kommen, bitte abweisen."* Gmail, GMX
und Outlook halten sich daran. Darum landen Bestätigungen heute oft im
Spam-Ordner oder kommen gar nicht an.

Das ist ärgerlich, aber es lässt sich beheben, ganz unabhängig vom Rest. Die
Einträge in euren Domains, die nur die Mails betreffen, sind gesetzt: Sarah
hat sie Anfang November mit Markus eingetragen, am 10. November wurden sie von
außen nachgeprüft. Es fehlt nur noch ein Handgriff im Brevo-Konto des
Hauses: einen Schlüssel für den Dienst erzeugen (Schritt 4) – das
*Authenticate* erledigt der Dienst seit 15. November selbst. Erst danach wird
der Absender umgestellt. Die laufende Webseite
merkt davon nichts.

**Offen, aber ungefährlich:** `wirtschaft-dornbirn.at` zeigt noch auf die alte
Seite. Das bleibt so, bis ihr sagt, dass es umgestellt werden soll.

---

## Was ihr ab heute tun könnt, ohne die Domain anzufassen

Diese fünf Dinge gehen ohne die Domain, einige davon sind schon erledigt.
Keines davon berührt die laufende Seite.

**1. Auf der Testseite klicken.** Der Link steht oben. Kostet nichts, ändert
nichts, braucht niemanden.

**2. Klären, wer den Zugang bei Hetzner hat.** Erledigt, er ist vorhanden.

**3. Die drei Konten anlegen.** GitHub, Cloudflare und Brevo, alle drei auf
`veranstaltungen@wirtschaft-dornbirn.at`, alle drei kostenlos. Brevo und
GitHub hat Sarah Anfang November angelegt, offen ist noch **Cloudflare**. Bei
GitHub und Cloudflare eine zweite Person eintragen, bei Brevo nicht: Dort
kostet ein zweiter Benutzer laut Brevo-Preisliste 9 € im Monat, die
Zugangsdaten gehören wie alle in den Passwortmanager des Hauses, und der
Dienst bekommt einen Schlüssel. Bei allen dreien die Wiederherstellungscodes
ausdrucken. Warum: Heute laufen Seite, Dienst und Mailversand noch über die
Konten von Jonas. Solange das so ist, gehört dem Haus die Webseite nicht
wirklich.

**4. Bei Brevo die Domains beglaubigen lassen.** Brevo ist der Dienst, der die
Mails verschickt. `wirtschaft-dornbirn.at` und `eugen.family` sind dort
eingetragen, die Einträge bei Hetzner sind für beide gesetzt – erledigt. Den
Klick auf *Authenticate* erledigt seit 15. November der Dienst; offen ist nur
der Schlüssel für den Dienst (Schritt 4). Bis dahin ändert sich am Versand
nichts.

**5. `eugen.family` – auf eurer Seite erledigt, ohne Uri.** Zwei der
Mailadressen aus eurem Entscheidungsblatt gehören zu `eugen.family`, nicht zu
eurer Domain. Die Einträge dafür sind ebenfalls gesetzt. Seit 18. November
fehlen aber zwei Gegenstücke auf der Seite von Brevo. Das kann nur der
Brevo-Support beheben; der fertige Text steht in `was-noch-zu-tun-ist.md`. Mit
Uri ist nichts mehr zu klären.

---

## Alle Mailadressen, einmal vollständig

So sieht es heute aus. Alles nachgeprüft, nichts angenommen.

### Eure Postfächer

Sie liegen alle bei Hetzner, zusammen mit der Domain.

| Adresse | Wofür | Wer liest |
| --- | --- | --- |
| `willkommen@` | Gästekontakt und Allgemeines (die Formular-Anfragen gehen seit 10.11. an `uri@eugen.family`) | Wolfgang, Hannah |
| `veranstaltungen@` | Marketing, Veranstaltungen, Warteliste | Hannah |
| `service@` | Tischreservierungen, Take Away | Service |
| `gewinnspiel@` | Gewinnspiele | Hannah |
| `sarah.preuss@` | Marketing | Sarah |
| `kueche@` | wird nicht benutzt | – |
| `uri@eugen.family` | Kulturhaus, Allgemeines; seit 10.11. alle Anfragen aus Locations und Agentur | Wolfgang, Hannah |
| `tickets@eugen.family` | Kulturhaus, Warteliste | Hannah |

### Was die Webseite damit macht

Es gibt zwei Richtungen, und die werden gerne verwechselt. **Empfänger** heißt:
Dorthin schickt die Webseite euch eine Nachricht. **Absender** heißt: Das sieht
der Gast, und dorthin geht seine Antwort, wenn er auf „Antworten" drückt.

Die Empfänger sind eingestellt und laufen – seit dem 27. Oktober, die Anfragen
an `uri@eugen.family` seit dem 10. November:

| Wenn das passiert | geht eine Mail an |
| --- | --- |
| Jemand bestellt Takeaway | `service@` |
| Jemand schickt eine Anfrage für Feste, Catering oder Agentur | `uri@eugen.family` |
| Werktags um 8 Uhr: der Tageszettel | `veranstaltungen@` |
| Freitag um 15 Uhr: der Wochenbericht | `veranstaltungen@` |

Bei der Anfrage ist eine Kleinigkeit eingebaut, die im Alltag viel wert ist:
Ihr könnt in eurem Postfach einfach auf „Antworten" drücken, und die Antwort
geht direkt an den Gast, nicht an die Webseite.

**Anfragen gehen an `uri@eugen.family`**, nicht mehr an `willkommen@` –
entschieden am 3. November, eingestellt seit dem 10. November. Antwortet ein
Gast auf seine Bestätigung, landet das ebenfalls dort. Auch der Notweg zeigt
seit dem 11. November dorthin: Ist der Dienst einmal nicht erreichbar, öffnet
das Formular ersatzweise eine Mail an dieselbe Adresse. `willkommen@` bleibt
die Kontaktadresse auf der Seite. Seit der Umstellung kam noch keine echte
Anfrage – bitte schickt einmal über die neue Seite unter
`https://wirtschaft-dornbirn.pages.dev` eine Testanfrage (von der Testseite
geht nichts an euer Postfach) und schaut nach, ob sie bei `uri@eugen.family`
ankommt.

**Die Kopie von Tageszettel und Wochenbericht** an Jonas ist vorbereitet, aber
noch nicht aktiv: Sie kommt erst, wenn Jonas seine Adresse im Dienst
hinterlegt hat. Bis dahin gehen beide nur an `veranstaltungen@`.

Die Absender sind **noch nicht** umgestellt. So soll es werden:

| Welche Mail an den Gast | soll kommen von |
| --- | --- |
| Reservierung bestätigt, abgesagt | `service@` |
| Takeaway bestellt | `service@` |
| Warteliste für einen Abend in der „wirtschaft" | `veranstaltungen@` |
| Warteliste für einen Abend im Kulturhaus | `tickets@eugen.family` |
| „Bleibt auf dem Laufenden", Terminliste | `uri@eugen.family` |
| alles Übrige | `willkommen@` |

Heute steht bei allen sechs noch die private Adresse von Jonas. Das ist der Punkt,
den wir als Erstes angehen.

### Was sonst noch wo steht

Auf der Webseite selbst steht `willkommen@` fünfzehnmal als Kontakt, und
`uri@eugen.family` sechsmal im Fuß der Termineseite – so, wie es bleiben soll
(Frage 11 im Entscheidungsblatt). Im Impressum steht zusätzlich die
Beschwerdestelle für Datenschutz und die Adresse des Kulturhauses. Das sind
keine Adressen der Webseite, sondern Pflichtangaben.

Nicht verwendet werden `gewinnspiel@`, `sarah.preuss@` und `kueche@`. Die
Webseite kennt sie nicht.

---

## Welche Server im Spiel sind

Vier Stellen, mehr nicht. Es hilft zu wissen, welche davon wem gehört.

**Hetzner** – gehört euch. Dort liegt eure Domain, dort liegen eure Postfächer,
und dort liegt die alte Webseite auf einem Webspace mit der Adresse
78.47.8.180. Die Domain ist bis **August 2027** bezahlt und läuft auf
„wirtschaft" cafe restaurant bar · Wolfgang Preuß e.U. Das ist sauber, und es
war die größte offene Frage.

**Cloudflare** – gehört heute Jonas, soll dem Haus gehören. Dort läuft die neue
Seite und der kleine Dienst dahinter, der Reservierungen und Bestellungen
verwaltet. Kostenlos in dem Umfang, den wir brauchen.

**Brevo** – verschickt die Mails. Das Konto des Hauses hat Sarah Anfang
November angelegt; der Dienst verschickt aber noch über das Konto von Jonas,
bis der Schlüssel aus dem Konto des Hauses hinterlegt ist (Schritt 4).
Kostenlos bis 300 Mails am Tag; ein voller Tag braucht 40 bis 80.

**Ticketist** – gehört euch, bleibt unberührt. Die Webseite liest dort
automatisch die Abende und ihre Verfügbarkeit, seit dem 11. November auch die
Ticketkategorien mit Preisen und freien Plätzen. Ticketist gibt das alles
öffentlich heraus; einen Zugang dort braucht es nicht.

Dazu kommen die drei Adressen, die heute auf dem alten Hetzner-Webspace liegen
und mit der neuen Seite nichts zu tun haben: `gutscheine.`, `lieferservice.`
und `tischreservierung.`. Die sind der Grund für den nächsten Abschnitt.

---

## Ein Fund, der beinahe teuer geworden wäre

Beim Vorbereiten dieser Anleitung ist etwas aufgefallen, das vorher niemand auf
dem Schirm hatte.

In eurer Domain steht ein sogenannter **Platzhalter**. Das ist ein einziger
Eintrag, der sinngemäß sagt: *„Alles, wonach jemand fragt, schick zum alten
Webserver."* Nachweisen kann man das, indem man einen Namen ausprobiert, den es
gar nicht gibt. `kaffeekanne.wirtschaft-dornbirn.at` zum Beispiel. Auch der
landet beim alten Server.

Das ist im Alltag bequem und heute kein Problem. Beim Umzug ist es eine Falle.
Denn `gutscheine.`, `lieferservice.` und `tischreservierung.` sind **keine
eigenen Einträge**. Sie funktionieren nur, weil der Platzhalter sie auffängt.

Würde man nun `www` auf die neue Seite stellen, ohne das vorher zu regeln,
folgt der Platzhalter mit – und alles, was heute über ihn läuft, ist auf einen
Schlag weg: der Gutscheinverkauf, der Lieferdienst, das alte
Reservierungssystem. Ohne dass sie jemand angefasst hätte. Die neue Seite
verlinkt den Lieferdienst sogar selbst, der Ausfall fiele also sofort Gästen
auf.

**Die Lösung ist einfach**, sie muss nur vorher passieren: Für jede Adresse,
die weiter gebraucht wird, legt man einen **eigenen** Eintrag an. Ein eigener
Eintrag sticht den Platzhalter.

| Typ | Name | Wert |
| --- | --- | --- |
| A | `gutscheine` | `78.47.8.180` |
| A | `lieferservice` | `78.47.8.180` |
| A | `tischreservierung` | `78.47.8.180` |

Dieser Schritt ändert für Gäste nichts, lässt sich jederzeit zurücknehmen und
gehört an einen eigenen Tag, lange vor dem Umzug. Danach prüft der
Programmierer mit einem Befehl, ob es gewirkt hat.

Den Platzhalter `*` selbst stellt man beim Umzug ebenfalls auf
`A 78.47.8.180` (`uebergabe-wirtschaft.md`, Etappe 6). Er fängt jeden Namen
auf, an den gerade niemand denkt.

**Eine Frage dazu an euch:** Werden diese drei Adressen überhaupt noch
gebraucht? Der Lieferdienst wird von der neuen Seite verlinkt, also vermutlich
ja. Bei den Gutscheinen und beim alten Reservierungssystem wissen wir es nicht.
Fällt eine davon weg, wird es einfacher.

---

## Der Ablauf, Schritt für Schritt

Von hier an der Reihe nach. Schritt 1 bis 5 können sofort losgehen und berühren
die laufende Seite nicht. Schritt 6 bis 8 sind die Vorbereitung. Erst Schritt 9
ändert etwas, das Gäste sehen.

### Schritt 1 · Die Testseite ausprobieren

*Wer: alle im Haus. Dauer: eine Woche nebenbei.*

Link ist oben. Was zu tun ist, steht oben. Aufschreiben, was auffällt.

### Schritt 2 · Die drei Konten anlegen

*Wer: Sarah. Dauer: eine halbe Stunde. Brevo und GitHub hat sie Anfang
November angelegt, offen ist noch Cloudflare.*

GitHub, Cloudflare, Brevo – alle auf `veranstaltungen@`, alle mit
ausgedruckten Wiederherstellungscodes; GitHub und Cloudflare mit einer
zweiten Person (bei Brevo nicht, ein zweiter Benutzer kostet dort 9 € im
Monat). Die genauen
Klickwege stehen im Übergabedokument.

Warum zuerst: Alles Weitere wird in diesen Konten eingerichtet. Solange sie
Jonas gehören, hängt das Haus an einer Person.

### Schritt 3 · Die Mails in Ordnung bringen – erledigt

*Wer: Sarah mit Markus, Anfang November. Von außen nachgeprüft am
10.11.2026.*

Das ist der Schritt, der echten Schaden behebt. Vier Einträge, die nur die
Mails betreffen – gesetzt für `wirtschaft-dornbirn.at` und `eugen.family`,
beide im Brevo-Konto der „wirtschaft“. Falls Brevo zusätzlich eine
Marken-Subdomain verlangt: `post`, nie `mail` (dort läuft der
Hetzner-Mailserver, Ziel des MX). Für die Beglaubigung genügen die gesetzten
Einträge.

| Typ | Name | Wert |
| --- | --- | --- |
| CNAME | `brevo1._domainkey` | `b1.wirtschaft-dornbirn-at.dkim.brevo.com` |
| CNAME | `brevo2._domainkey` | `b2.wirtschaft-dornbirn-at.dkim.brevo.com` |
| TXT | `@` | `brevo-code:…` (aus dem Brevo-Konto der „wirtschaft“) |
| TXT | `_dmarc` | `v=DMARC1; p=none; rua=mailto:rua@dmarc.brevo.com` |

Die Werte gelten für `wirtschaft-dornbirn.at`, bei `eugen.family` stehen die
entsprechenden. Dazu wurde der bestehende Eintrag, der vorher
`v=spf1 a mx ~all` lautete, **geändert**, nicht ergänzt. Bei beiden Domains
steht jetzt genau einer:

```
v=spf1 a mx include:spf.brevo.com ~all
```

Zwei solche Einträge nebeneinander wären ungültig. Dann käme gar nichts mehr
an – schlimmer als vorher.

**Vorsicht an einer Stelle:** In derselben Liste stehen die Einträge für eure
Postfächer (`MX` und `mail.`). Die bleiben, wie sie sind. Wer sie aus Versehen
löscht, nimmt dem Haus die Post. Deshalb vorher die ganze Liste exportieren und
die Datei an zwei Orten ablegen.

### Schritt 4 · Beglaubigen lassen und den Schlüssel hinterlegen

*Wer: Sarah, allein – im Brevo-Konto des Hauses und in der Wirt-Ansicht.
Dauer: eine Viertelstunde, dazu vielleicht Wartezeit bei Brevo.*

Die Einträge sind von außen sichtbar. Im Brevo-Konto des Hauses einen
API-Schlüssel erzeugen (Zugriff eingeschränkt: *Transactional email* auf
*All*, *Account* auf *Read/write*) und ihn selbst in der Wirt-Ansicht
einfügen (haus → Mailversand, seit 15. November) – nicht per Mail oder Chat,
auch nicht an Jonas. Beim Prüfen beglaubigt der Dienst beide Domains bei
Brevo selbst; der Klick auf *Authenticate* in Brevo entfällt, und klappt es
nicht, nennt die Wirt-Ansicht den fehlenden Eintrag. Warum ein neuer Schlüssel: Heute
verschickt der Dienst noch über das Brevo-Konto von Jonas, und dort sind eure
Domains nicht beglaubigt. Ein Schlüssel statt eines zweiten Benutzers, weil
ein zweiter Benutzer laut Brevo-Preisliste 9 € im Monat kostet. Schritt für
Schritt steht es in der Anleitung „Mailversand selbst umstellen“.

Warum das nicht übersprungen werden darf: Brevo verschickt nur von Adressen,
deren Domain es beglaubigt hat.

### Schritt 5 · Den Absender umstellen

*Wer: Sarah, in derselben Wirt-Ansicht. Dauer: fünf Minuten.*

Der Dienst stellt erst um, wenn `wirtschaft-dornbirn.at` grün ist und er von jeder
Absenderadresse eine Testmail verschicken konnte. Fehlt `eugen.family` bei Brevo
noch, hält das nicht auf: Der Rest stellt sich später von selbst um. Sind alle Testmails
angekommen, drückt Sarah auf „jetzt umstellen“: Dann gelten der Schlüssel des
Hauses, die Hauptadresse `willkommen@` und die Absender je Zweck aus der
Tabelle weiter oben auf einmal. Umgekehrt verschickte Brevo gar nichts mehr –
deshalb lässt die Wirt-Ansicht nichts anderes zu. Ein Knopf führt zurück.

Danach eine echte Probe: eine Reservierung auf der laufenden Seite anlegen, mit
einer privaten Gmail-Adresse. Die Bestätigung muss im **Posteingang** liegen,
nicht im Spam. Damit ist das Mailproblem erledigt, und zwar lange bevor die
Domain umgehängt wird.

Für `tickets@eugen.family` und `uri@eugen.family` gilt dasselbe, sobald
`eugen.family` im Brevo-Konto des Hauses grün ist. Mit Uri ist dafür nichts
mehr zu klären.

### Schritt 6 · Die drei Adressen absichern

*Wer: der Programmierer. Dauer: eine halbe Stunde. Eigener Tag.*

Die drei eigenen Einträge aus dem Abschnitt über den Platzhalter anlegen, dann
prüfen, ob alle drei weiter antworten. Erst wenn das sauber ist, geht es
weiter.

### Schritt 6b · Die Seite unter eurem Namen aufsperren (überholt)

**Nicht mehr so machen.** Im Januar 2027 kommt `neu` mit der ganzen Liste zu Cloudflare
und wird dort mit dem Projekt des Hauses verbunden (`startplan.md`, Schritte 7 bis 9).
Der Rest dieses Schritts zeigt nur, wie es früher geplant war.

*Wer: Sarah (sie hat den Zugang zu Hetzner) öffnet die Domainverwaltung, der
Programmierer macht den Rest. Dauer: eine halbe Stunde, plus Wartezeit aufs
Zertifikat.*

Jetzt kommt der Schritt, der aus der Probe Ernst macht – und er ist
ungefährlich. Ein einziger neuer Eintrag:

| Typ | Name | Wert |
| --- | --- | --- |
| CNAME | `neu` | `wirtschaft-dornbirn.pages.dev` |

Vorher im Cloudflare-Dashboard unter *Pages → wirtschaft-dornbirn → Custom
domains* `neu.wirtschaft-dornbirn.at` hinzufügen. Das Zertifikat stellt
Cloudflare selbst aus, das dauert Minuten.

Ab diesem Moment läuft die neue Seite unter eurem eigenen Namen, mit eurer
echten Datenbank und euren echten Mails. Sie steht nur nicht unter der
Hauptadresse, und Google bekommt sie noch nicht zu sehen.

**An der laufenden Seite ändert sich nichts.** Ihr fügt einen Namen hinzu,
ihr stellt keinen um. Wer `wirtschaft-dornbirn.at` eintippt, sieht weiter
die alte Seite. Rückgängig machen heißt: den Eintrag löschen.

Von hier an dürft ihr `neu.` benutzen wie die richtige Seite. Gäste
anrufen und bitten, dort zu reservieren. Den Link in eine Instagram-Story
stellen. Was dort passiert, ist echt.

### Schritt 7 · Die Abnahme

*Wer: alle. Dauer: ein gemeinsamer Vormittag.*

Die Liste aus Schritt 1 durchgehen und abhaken. Der Programmierer lässt
zusätzlich eine Prüfung laufen, die jede alte Adresse der WordPress-Seite
durchgeht und nachsieht, ob sie auf der neuen Seite an einer sinnvollen Stelle
landet.

Was hier gefunden wird, wird jetzt geändert. Es gibt keinen Termindruck: Die
alte Seite läuft.

### Schritt 8 · Entscheiden, wohin die Domain zeigt

*Wer: das Haus, beraten vom Programmierer.*

Hier ist eine Entscheidung fällig, und sie lässt sich nicht umgehen.

Damit `wirtschaft-dornbirn.at` **ohne** „www" auf die neue Seite zeigen kann,
muss die Verwaltung der Domain bei Cloudflare liegen. Das ist keine Schikane
und auch kein Verkaufstrick, sondern eine alte technische Grenze: Ganz vorne
an einer Domain ist ein Verweis auf einen fremden Namen nicht vorgesehen.
Manche Anbieter haben einen Trick dafür, Hetzner hat ihn nicht.

**Weg A, empfohlen: die Verwaltung zu Cloudflare umziehen.** Die Domain bleibt,
wo sie ist, und gehört weiter euch. Es ändern sich nur die zwei Rechner, die
die Liste der Einträge ausliefern. Cloudflare liest die bestehende Liste vorher
ein, die Postfächer laufen unverändert weiter. Danach ist der Rest ein Klick,
und die Wirt-Ansicht lässt sich später mit einer richtigen Anmeldung sichern
statt mit einem Link, den man weitergeben kann.

**Weg B: bei Hetzner bleiben.** Dann ist die Seite nur unter
`www.wirtschaft-dornbirn.at` erreichbar, und wer den Namen ohne „www" eintippt,
muss umgeleitet werden. Das geht, bleibt aber eine Dauerbaustelle und schließt
die richtige Anmeldung für die Wirt-Ansicht aus.

Wir empfehlen Weg A, und zwar deutlich.

### Schritt 9 · Umhängen

*Wer: der Programmierer, mit jemandem vom Haus erreichbar. Dauer: ein halber
Vormittag. Kein Freitag, kein Veranstaltungstag.*

Das ist der Schritt, der etwas ändert. Vorher noch einmal die ganze Liste der
Einträge exportieren – das ist der Rückweg.

Dann die Domain bei Cloudflare anlegen, die eingelesenen Einträge Zeile für
Zeile mit dem Export vergleichen, die Nameserver umstellen, die Seite anhängen,
den Dienst auf die neue Adresse einstellen und beide Umgebungen neu ausrollen.
Danach die Weiterleitungen für die alten Adressen aus den gedruckten Karten
prüfen.

Zum Schluss eine echte Reservierung mit einer privaten Adresse. Kommt die
Bestätigung im Posteingang an, ist es geschafft.

**Der eine Handgriff, den man zu leicht vergisst:** Solange die Seite nicht
unter der Hauptadresse liegt, ist sie für Google **gesperrt**. Das ist
richtig so – ein zweiter Abzug derselben Seite soll nicht neben dem Original
im Suchergebnis stehen. Diese Sperre muss am Umzugstag aufgehoben werden,
und sie hebt sich nicht von selbst auf.

Passiert das nicht, geht die Seite live und ist für Google unsichtbar.
Niemand merkt es, bis die Gäste ausbleiben. Seit dem 29. Oktober schlägt die
Prüfung `check:umzug` genau dann Alarm, wenn die echte Domain noch gesperrt
ist.

**Eine zweite Kleinigkeit, die der Programmierer wissen muss:** Nach jedem
Ausrollen die Zeitpläne zählen. Es müssen fünf sein. Sind es weniger, ist der Abgleich an
einer Kontogrenze gescheitert, und Tageszettel und Wochenbericht bleiben still
aus. Das ist genau so schon einmal passiert.

### Schritt 10 · Zwei Wochen nichts tun

Die alte Seite bleibt stehen. Solange sie steht, ist der Rückweg kurz: Man
stellt den Verweis zurück, und die alte Seite ist wieder da.

Erst nach zwei ruhigen Wochen wird sie abgeschaltet. Das Hetzner-Paket fällt
damit nicht ganz weg: Die Postfächer bleiben dort, `gutscheine.` und
`lieferservice.` laufen dort weiter. Höchstens reicht danach ein kleineres
Paket.

---

## Was wir von euch brauchen

Ohne diese Dinge geht es nicht weiter.

1. **Zugang zur Domainverwaltung bei Hetzner.** Für die Schritte 6, 6b und 9;
   Schritt 3 ist erledigt. Wer sich dort anmelden kann, steht in eurem
   Entscheidungsblatt.
2. **Das Cloudflare-Konto**, angelegt auf `veranstaltungen@`, mit einer
   zweiten Person. Brevo und GitHub stehen schon. Schritt 2.
3. **Den API-Schlüssel** aus dem Brevo-Konto des Hauses, von Sarah selbst in
   der Wirt-Ansicht eingefügt; *Authenticate* erledigt der Dienst. Schritt 4.
4. **Auskunft zu den drei alten Adressen**: Werden `gutscheine.`,
   `lieferservice.` und `tischreservierung.` noch gebraucht?
5. **Ein Termin für Schritt 9.** Kein Freitag, kein Veranstaltungstag.
6. **Rückmeldung von der Testseite.** Was fehlt, was stört, was ist falsch.

## Was ihr entscheiden müsst

| | Frage | Unsere Empfehlung |
| --- | --- | --- |
| 1 | Weg A oder Weg B? | **Weg A.** Weg B bleibt eine Dauerbaustelle. |
| 2 | Wann wird umgehängt? | Nach einer ruhigen Woche auf der Testseite. |
| 3 | Wirt-Ansicht später mit richtiger Anmeldung sichern? | Ja, sobald Weg A steht. Heute schützt nur ein Link. |
| 4 | Bleibt die Tischeinteilung von Hand? | Die ersten zwei Wochen ja, dann neu entscheiden. |
| 5 | Wann wird die alte Seite abgeschaltet? | Zwei ruhige Wochen nach Schritt 9. |

Die vier kleineren Fragen, die beim Durchgehen des Entscheidungsblatts offen
geblieben waren, hat Hannah am 3. November beantwortet:

- **Anfragen ans Kulturhaus:** kein eigenes Formular. Im Formular
  „Locations · Feste & Catering" ist das Kulturhaus als Ort wählbar, und die
  Anfragen aus beiden Formularen gehen an `uri@eugen.family`.
- **Kopie des Tageszettels:** ja, an Jonas als technische Betreuung.
  Vorbereitet, aber noch nicht aktiv – Jonas hinterlegt seine Adresse selbst
  im Dienst.
- **Ticketkategorien:** Hannah hatte recht – Ticketist gibt Kategorien, Preise
  und freie Plätze öffentlich heraus. Seit dem 11. November liest die Seite sie
  selbst mit den Eventdaten, alle kommenden Abende haben ihre Preise, auch die
  20 ab Januar 2027. Niemand muss etwas schicken.
- **`kueche@`:** bleibt.

Auch die Zeile „Lieber direkt?" über den beiden Anfrageformularen ist geklärt:
Dort steht seit 17. November `uri@eugen.family`. Emma & Eugen ist keine eigene
Firma, sondern gehört zur Wolfgang Preuß e.U.; so steht es auf der
Datenschutzseite.

---

## Zum Nachschlagen: Begriffe

**Domain** – der Name der Seite, `wirtschaft-dornbirn.at`. Wem er gehört, dem
gehört die Adresse der Webseite und aller Postfächer. Er gehört euch.

**Die Liste der Einträge (DNS)** – eine Art Telefonbuch der Domain. Dort steht,
wo die Webseite liegt, wo die Post hingeht und wer in eurem Namen Mails
verschicken darf.

**Nameserver** – die zwei Rechner, die dieses Telefonbuch ausliefern. Sie zu
wechseln heißt nicht, die Domain abzugeben.

**Platzhalter** – ein Eintrag, der alles auffängt, wonach sonst niemand fragt.
Siehe den eigenen Abschnitt weiter oben.

**Beglaubigung** – der Nachweis, dass Brevo wirklich für eure Domain Mails
verschicken darf. Ohne ihn landen Mails im Spam.

**Absender und Empfänger** – Absender sieht der Gast, dorthin geht seine
Antwort. Empfänger seid ihr, dorthin schickt die Webseite ihre Meldungen.

**Testseite** – die neue Seite unter eigener Adresse, mit eigener Datenbank und
ohne Mails an Gäste. Dort kann nichts kaputtgehen.

**Wirt-Ansicht** – eure Oberfläche am Handy für Reservierungen, Bestellungen
und Anfragen. Heute durch einen geheimen Teil im Link geschützt.

---

## Anhang für den Programmierer

Alles Folgende setzt voraus, dass das Verzeichnis ausgecheckt und
`npm install` gelaufen ist. Jeder Befehl wird aus dem Hauptverzeichnis
aufgerufen, außer es steht anders dabei.

### Die Testseite neu veröffentlichen

```bash
npm run deploy:probeseite
```

Baut die Seite, lässt alle Prüfungen laufen und veröffentlicht sie unter
`probe-wirtschaft-dornbirn.pages.dev`. Der Befehl nennt am Ende die feste
Adresse. Die Adresse mit der Kennung davor, die `wrangler` ausgibt, gehört nur
zu dieser einen Veröffentlichung und wird nicht weitergegeben – der Dienst
nimmt sie als Herkunft nicht an.

Die echte Seite veröffentlicht `npm run deploy:seite`. Die beiden Befehle
unterscheiden sich im Ziel und in einem Punkt, den man nicht sieht: Nur die
echte Seite wird so gebaut, dass Google sie unter der Domain zeigen darf.

### Prüfen, ob die Testseite wirklich die Testseite ist

```bash
npm run check:testseite
```

Schickt zwölf Adressen durch `site/probe.js` – echte Namen, Vorschauadressen
von Cloudflare, Testnamen und `?probe=1` – und sieht nach, was dabei
herauskommt. Läuft bei jedem `npm run ci` mit.

Die Erkennung sitzt in `site/probe.js`: Jeder Namensteil wird gegen
`test|probe|staging` geprüft – `neu` gehört nicht dazu, denn
`neu.wirtschaft-dornbirn.at` wird die echte Seite. Die zweite Schranke steht in
`server/wrangler.jsonc`: Testnamen stehen nur in `ALLOWED_ORIGINS` der Probe,
nicht in der Produktion.

### Den Platzhalter und die drei Adressen prüfen

```bash
npm run check:unterdomains
```

Sagt, ob der Platzhalter noch alles auffängt und ob `gutscheine.`,
`lieferservice.` und `tischreservierung.` schon eigene Einträge haben. Vor
Schritt 6 ausführen, danach noch einmal.

### Die Mails prüfen

```bash
# Ist die Domain bei Brevo beglaubigt?
curl -s -H "x-haus-token: <Hausschlüssel>" \
  https://wirtschaft-reservierung.jonas-gamper.workers.dev/api/mail/domain

# Kommt eine Mail an einer echten Adresse an?
curl -s -H "x-haus-token: <Hausschlüssel>" \
  "https://wirtschaft-reservierung.jonas-gamper.workers.dev/api/mail/pruefung?email=<Adresse>"
```

Erwartet wird `"authenticated": true` beziehungsweise `delivered`. Beide
Abfragen lesen das Brevo-Konto, dessen Schlüssel im Dienst liegt: Bis der
Brevo-Schlüssel des Hauses hinterlegt ist, zeigen sie das Konto von Jonas,
nicht das des Hauses. Maßgeblich für *Authenticate* ist die Anzeige im
Brevo-Konto des Hauses; seit 15.11.2026 erledigt es der Dienst beim Prüfen in
der Wirt-Ansicht (`PUT /v3/senders/domains/{domain}/authenticate`).

### Den Absender umstellen – erst nach der Beglaubigung

Gewöhnlich stellt Sarah in der Wirt-Ansicht um (Schritte 4 und 5). Nur für
den Weg über Cloudflare: zuerst den API-Schlüssel aus dem Brevo-Konto des
Hauses als `BREVO_KEY` hinterlegen (am selben Bildschirm mit dem Haus, nie per
Mail oder Chat), erst danach den Absender:

```bash
cd server
npx wrangler@4 secret put BREVO_KEY
printf '%s' "willkommen@wirtschaft-dornbirn.at" | npx wrangler@4 secret put BREVO_ABSENDER
```

Danach die Absender je Zweck in `server/wrangler.jsonc` eintragen
(`ABSENDER_SERVICE`, `ABSENDER_WARTELISTE`, später `ABSENDER_KULTURHAUS` und
`EVENTS_ABSENDER`) und beide Umgebungen ausrollen. Welcher Wert wohin gehört,
steht in `docs/mailadressen-entscheidung.md`.

### Auf die Domain umstellen

```bash
node scripts/umstellen.mjs --seite https://wirtschaft-dornbirn.at --schreiben
npm run ci
cd server && npx wrangler@4 deploy && npx wrangler@4 deploy --env probe
```

**Nach jedem Ausrollen die `schedule:`-Zeilen zählen. Es müssen fünf sein.**
Sind es weniger, ist der Abgleich an der Grenze von fünf Zeitplänen je Konto
gescheitert; der Dienst läuft dann, aber Tageszettel und Wochenbericht bleiben
still aus. Das ist am 5. September genau so passiert und tagelang niemandem
aufgefallen.

### Abnahme von außen

```bash
# gegen die Testseite
SEITE=https://probe-wirtschaft-dornbirn.pages.dev npm run check:umzug

# nach dem Umhängen
SEITE=https://wirtschaft-dornbirn.at npm run check:umzug
npm run check:uebergabe
```

Die erste Prüfung geht jede alte Adresse der WordPress-Seite durch, dazu die
Hauptseiten und die QR-Ziele, und fragt den Dienst, ob er diese Herkunft
annimmt. Die zweite sagt, was noch an Jonas hängt.

### Wo was steht

| Datei | Inhalt |
| --- | --- |
| `server/wrangler.jsonc` | alle Einstellungen des Dienstes, beide Umgebungen |
| `site/probe.js` | entscheidet, ob eine Seite Testseite ist |
| `site/data/haus.json` | die zwei Dienstadressen |
| `site/data/ticketist-preise.json` | nur der Rückfall für Ticketkategorien und Preise, wenn Ticketist nicht antwortet; erzeugt von `npm run sync:termine`, nicht von Hand |
| `docs/mailadressen-entscheidung.md` | welche Adresse wofür, Hausentscheid |
| `docs/uebergabe-wirtschaft.md` | Konten, Übergabe, Etappen |
| `docs/betriebshandbuch.md` | Betrieb im Einzelnen, alle Einstellungen |

### Was nie passieren darf

- Den Absender umstellen, bevor Brevo die Domain im Konto des Hauses
  beglaubigt hat und der Brevo-Schlüssel dieses Kontos im Dienst liegt. Dann
  verschickt der Dienst gar nichts mehr.
- `www` umhängen, bevor die drei Adressen eigene Einträge haben. Dann sind
  Gutscheine, Lieferdienst und das alte Reservierungssystem weg.
- Einen zweiten SPF-Eintrag anlegen statt den bestehenden zu ändern. Zwei sind
  ungültig.
- Die alte Seite am Umhängetag abschalten. Damit ist der Rückweg weg.
- Takeaway im Echtbetrieb testen, ohne dem Haus Bescheid zu sagen: Daraus
  entsteht eine echte Bestellung in der Wirt-Ansicht und eine Mail an den
  Service.
- Den Testbau unter der Domain veröffentlichen. Ohne `PUBLIC_ENV=production`
  baut `build-public.mjs` die Seite mit `noindex` und einer robots.txt, die
  alles sperrt. Seit 23.12.2026 setzt `npm run deploy:seite` den Schalter
  selbst – am Umzugstag und bei jeder Änderung danach. Richtig:

  ```bash
  npm run deploy:seite
  SEITE=https://wirtschaft-dornbirn.at npm run check:umzug
  ```

  Die Prüfung sagt es, wenn doch der Testbau liegt. Unter
  `wirtschaft-dornbirn.pages.dev` und `neu.` hält eine Kopfzeile
  (`site/_headers`) die Seite aus Google heraus.
