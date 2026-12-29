# Die Adresse der Seite

Stand 17. September 2026; die Tabelle ist nachgetragen am 11. November 2026.
Die Seite hat seit dem 17. September eine eigene Adresse, die nichts kostet.

## Wo die Seite steht

| Adresse | Was sie ist | Kosten |
|---|---|---|
| **wirtschaft-dornbirn.pages.dev** | die neue Seite am echten Dienst – was dort gebucht wird, ist echt; nicht zum Ausprobieren | keine |
| **probe-wirtschaft-dornbirn.pages.dev** | die Testseite zum Herzeigen und Ausprobieren, immer Testbetrieb ([testumgebung.md](testumgebung.md)) | keine |
| jonasgamper-create.github.io/wirtschaft-dornbirn-test/ | dieselbe Seite wie die neue, alter Weg – spricht mit dem echten Dienst, kein Testlink | keine |
| wirtschaft-dornbirn.at | die echte Domain, noch die alte Seite | läuft bereits |

Die neue Seite und die GitHub-Kopie zeigen denselben Stand. Die alte bleibt vorerst erreichbar,
damit geteilte Links nicht ins Leere laufen – auch die QR-Codes auf den
gedruckten Karten zeigen noch dorthin.

## Warum Cloudflare Pages

Es war der einzige Weg zu einer ordentlichen Adresse, der **heute** und **ohne
fremde Mitwirkung** ging. Ein `test.wirtschaft-dornbirn.at` wäre schöner,
braucht aber einen DNS-Eintrag bei der bestehenden Domain – und die gehört dem
Kunden. Cloudflare Pages liegt im selben Konto wie der Reservierungsdienst,
kostet auf der Gratisstufe nichts und liefert HTTPS von selbst.

Nebeneffekt: die Seite liegt jetzt im Wurzelverzeichnis. Aus
`…github.io/wirtschaft-dornbirn-test/events.html` wird
`wirtschaft-dornbirn.pages.dev/events`.

## Veröffentlichen

GitHub Pages baut bei jedem Zusammenführen auf `main` von selbst. Die neue
Adresse **nicht** – sie braucht einen Befehl:

```bash
npm run deploy:seite
```

Das baut `dist/` neu und lädt es hoch. Wer das vergisst, hat zwei Stände: das
ist die einzige Falle an dieser Lösung.

Dauerhaft lösen lässt sich das auf zwei Arten, beide einmalig:

1. **Ein neues Projekt anlegen, das von Anfang an mit dem Repository
   verbunden ist.** Danach baut Cloudflare bei jedem Zusammenführen selbst.
   Das bestehende Projekt lässt sich nicht nachträglich verbinden, weil es von
   Hand befüllt wird (Vorgabe von Cloudflare). Braucht eine Anmeldung bei
   GitHub im Cloudflare-Dashboard, geht nicht von hier aus.
   Dabei die Umgebungsvariable `PUBLIC_ENV` auf `production` setzen – sonst
   baut Cloudflare den Testbau, und die Seite ist für Google unsichtbar.
2. **Einen API-Schlüssel hinterlegen** (`CLOUDFLARE_API_TOKEN` als Secret im
   Repository) und den Veröffentlichungsschritt in die bestehende
   GitHub-Action aufnehmen.

## Was beim Umzug auf die echte Domain zu tun ist

Maßgeblich ist heute [uebergabe-wirtschaft.md](uebergabe-wirtschaft.md),
Etappen 5 bis 7. Hier steht nur noch die Kurzfassung vom September. Zwei Dinge
sind darin überholt: Die Domain und das Projekt der Webseite müssen im selben
Cloudflare-Konto liegen, und die alten Adressen kommen erst Wochen nach dem
Umzug aus der Liste des Dienstes, nicht am Umzugstag.

1. DNS: `wirtschaft-dornbirn.at` und `www` auf Cloudflare Pages zeigen lassen
   (oder auf GitHub Pages – dann entfällt Cloudflare Pages wieder).
2. `ALLOWED_ORIGINS` im Dienst auf die neue Adresse setzen und die alten
   Testadressen entfernen (`server/wrangler.jsonc`); in der Probe bleibt
   `https://probe-wirtschaft-dornbirn.pages.dev` erlaubt, sonst steht die
   Testseite still.
3. `GAESTE_SEITE` ebenfalls – daraus entstehen die Links in den Mails. In der Probe
   bleibt dort die Testseite.
4. QR-Codes neu erzeugen: `site/data/qr-ziele.json` und die beiden SVG unter
   `site/assets/qr/` tragen die alte Adresse.
5. Weiterleitungen für die alten `/event/…`-Adressen, siehe
   [abschaltung-alte-seiten.md](abschaltung-alte-seiten.md).
6. Strukturierte Daten auf der Startseite prüfen: sie nennen
   `wirtschaft-dornbirn.at` samt einem Bild, das dort erst nach dem Umzug
   liegt.
