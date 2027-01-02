# Die Testumgebung: dieselbe Seite, anderer Dienst

Eingerichtet am 17. September 2026; Stand 29. Dezember 2026. Zweck: der
Kunde soll alles durchklicken dürfen – reservieren, bestellen, absagen – ohne
dass ein echter Tisch belegt wird oder jemand Post bekommt.

## Der Link zum Herzeigen

```
https://probe-wirtschaft-dornbirn.pages.dev
```

Diese Adresse ist **immer** Testbetrieb, auch in einem neuen Tab: die Seite
erkennt sich an ihrem eigenen Namen (`site/probe.js`) und spricht nur den
Testdienst an – eigene Daten, keine Mail an Gäste, kein Push. Veröffentlicht wird sie
mit `npm run deploy:probeseite`; der Befehl nennt am Ende die feste Adresse.

**Anzusehen ist es ihr nicht** (Jonas, 27.12.2026): kein Band, kein Zusatz, kein
anderer Text. Sie sieht aus und verhält sich wie das spätere Original. Wer wissen
will, wo er ist, liest die Adresse. Das hat eine Folge, an die jemand denken
muss: Bucht ein Gast versehentlich auf der Testseite, sieht er eine Bestätigung,
aber niemand kocht für ihn. Der Link geht deshalb nur an Leute, die testen, und
nach dem Umzug wird die Testseite auf die echte Adresse weitergeleitet
(Übergabe, Etappe 7).

Die Kopie auf GitHub Pages (`jonasgamper-create.github.io/wirtschaft-dornbirn-test/`)
ist **kein** Testlink mehr: sie spricht mit dem echten Dienst.

**Probemodus auf der echten Seite.** Dort schaltet `?probe=1` nur den einen
Tab auf den Testdienst. Das `?probe=1` genügt einmal. Danach bleibt der Probemodus in
diesem Tab erhalten, auch beim Weiterklicken auf Reservierung, Takeaway oder
Events. Zu sehen ist auch das nicht; ob ein Tab im Probemodus ist, sagt
`window.WIRTSCHAFT_PROBE` in der Konsole.

Ein **neuer Tab** fängt wieder im Echtbetrieb an. Das ist Absicht: der Merker
liegt in `sessionStorage`, nicht in `localStorage`. Ein Probemodus, der Monate
später noch im Browser des Wirts steckt und echte Bestellungen verschwinden
lässt, wäre schlimmer als gar keiner.

Auch die **Wirt-Ansicht** gibt es auf der Testseite:

```
https://probe-wirtschaft-dornbirn.pages.dev/tischplan/wirt.html
```

Damit lässt sich der ganze Weg vorführen: der Gast bestellt im Probemodus, der
Wirt sieht die Bestellung – beides im Testdienst, während im Haus nebenan der
echte Betrieb unberührt weiterläuft. Geprüft am 17.09.: eine Reservierung aus
dem Probemodus stand in der Probe-Wirt-Ansicht, im echten Dienst nicht.

Ein Sonderfall steckt in dieser Datei: sie liegt allein unter `/tischplan/` und
trägt ihre Dienstadresse im Dokument, weil sie `haus.json` nicht nachladen kann.
Beim Bauen wandern deshalb **beide** Adressen hinein, und `probe.js` wird in die
Einzeldatei hineingeschrieben statt daneben gelegt.

## Was anders ist

| | Echtbetrieb | Probe |
|---|---|---|
| Dienst | `wirtschaft-reservierung` | `wirtschaft-reservierung-probe` |
| Datenbank | die echte | eine eigene |
| Mailversand | Brevo, an den Gast | **Postausgang** in der Wirt-Ansicht; mit Schlüssel dazu an ein einziges Postfach |
| Zeitpläne | fünf (Wochenkarte, Erinnerungen, Berichte) | **keine** |
| Altes System | liest die Karte des alten Lieferservices, falls kein Menüplan eingetragen ist | keins |

Die Seite selbst ist dieselbe Datei – es gibt keine zweite Fassung, die
auseinanderlaufen könnte. Unterschiedlich ist nur, welche Adresse aus
`site/data/haus.json` gelesen wird: `probe` statt `api`.

## Warum keine Zeitpläne

Die Cloudflare-Gratisstufe erlaubt **fünf Cron-Trigger je Konto**, und die fünf
des echten Dienstes sind vergeben. Deshalb steht in der Probe-Umgebung
ausdrücklich `"triggers": { "crons": [] }`. Ohne diese Zeile erbt sie die fünf
von oben, und der Befehl endet mit „only partially updated" – der Dienst steht
dann zwar, aber der Abgleich ist fehlgeschlagen. Genau das ist beim ersten
Versuch passiert; der echte Dienst blieb dabei unberührt.

Fürs Vorführen fehlt dadurch nichts: Wochenkarten-Versand, Tischerinnerungen
und Wochenbericht sind nichts, was man herzeigt.

## Was mit den Mails passiert

Der Testdienst baut jede Mail genau so wie der echte: mit denselben Texten, Links,
Kalenderdateien und Absendern des Hauses. An die eingetragene Adresse geht sie nie.
Sie liegt in der Wirt-Ansicht unter haus → Mailversand → „Alle Mails zum Ansehen“
und lässt sich dort öffnen, samt Links und Kalenderdatei. Tageszettel, Wochenbericht
und Wochenkarte kommen dort auf Knopfdruck. Die letzten 40 Mails bleiben liegen,
höchstens 14 Tage.

**Mails wirklich zustellen lassen.** Fügt das Haus in der Wirt-Ansicht der Testseite
seinen Brevo-Schlüssel ein, geht jede Mail zusätzlich an genau das eine Postfach,
das dort bei „Testmails an“ steht, höchstens 40 am Tag. So sieht man, ob Post im
Posteingang oder im Spam landet, ohne dass je ein Gast etwas bekommt. Einen Weg, an
eine andere Adresse zu schicken, gibt es im Testdienst nicht
(`server/src/postausgang.mjs`, Schalter `MAILVERSAND_EINRICHTEN = "probe"`).

## Instagram auf der Startseite

[Freigabe, Einrichtung und Abnahme](instagram.md) beschreiben die beiden Konten, den eigenen Hintergrundlauf und die tägliche Kontrolle.

## Den Dienst neu veröffentlichen

```bash
cd server && npx wrangler@4 deploy --env probe
```

Der Testdienst hat seit November einen eigenen Hausschlüssel, nicht den des
echten Dienstes. So setzt man ihn (die Datei liegt nur auf dem eigenen Rechner):

```bash
cd server && printf '%s' "$(cat <Datei mit dem Schlüssel des Testdienstes>)" | npx wrangler@4 secret put HAUS_TOKEN --env probe
```

## Den Stand der Probe auffüllen

Frisch aufgesetzt ist die Probe leer. Damit sie beim Vorführen nicht nackt
aussieht, wurden am 17.09. aus dem Echtbetrieb übernommen:

- der **Tischplan** des Hauses (`POST /api/plan`), sonst stünde dort der
  Beispielgrundriss,
- der **Menüplan** der Woche (`POST /api/menueplan`), sonst hätte das Takeaway
  keine Gerichte.

Die **Termine** holt sich der Dienst selbst beim Ticketdienst. Er tut das
schonend – höchstens sechs je Anfrage im Hintergrund –, deshalb füllt sich die
Liste über die ersten Aufrufe hinweg und steht erst nach ein paar Minuten
vollständig da.

## Was das kostet

Nichts. Zweiter Worker auf derselben Gratisstufe; die Testseite ist ein
zweites Pages-Projekt bei Cloudflare, ebenfalls in der Gratisstufe.

## Was es nicht ist

Kein Zugangsschutz. Wer den Link hat, kommt hinein – in die Probe wie in die
Testseite selbst. Dagegen hilft erst Cloudflare Access, und das setzt voraus,
dass die Domain bei Cloudflare liegt (siehe
[abschaltung-alte-seiten.md](abschaltung-alte-seiten.md)).
