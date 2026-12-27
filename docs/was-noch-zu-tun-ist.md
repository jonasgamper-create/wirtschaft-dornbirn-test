# Was noch zu tun ist

Stand 27. Dezember 2026. Für Wolfgang, Sarah, Hannah und Markus. Dieses Blatt
ersetzt alle früheren. Erledigt? Abhaken und kurz in die Gruppe schreiben. Welche
Adresse wo eingetragen wird, steht Schritt für Schritt im Blatt „Adressen für den
Umzug“.

**Das Ziel:** Am **Donnerstag, 14. Jänner 2027**, zwischen 8 und 9 Uhr
erscheint unter wirtschaft-dornbirn.at die neue Webseite. Bis dahin sehen
Gäste die alte. Die alte wird nicht gelöscht: Geht etwas schief, ist sie in
fünf Minuten wieder da. Ausweichtag ist Dienstag, 19. Jänner.

**Warum dieser Tag:** Bis 10. Jänner habt ihr Urlaub, am 12. und 13. Jänner
sind Veranstaltungen. Danach ist bis 2. Februar Ruhe, und Service und Küche
konnten vorher drei Tage üben.

| Wer | Was | Bis |
|---|---|---|
| **Wolfgang** | fünf kurze Antworten | Montag, 4. Jänner |
| **Sarah** | bei Hetzner nachsehen, eine Liste schicken, Brevo schreiben | Montag, 4. Jänner |
| **Sarah oder Markus** | bei Hetzner zwei Namen eintragen | Dienstag, 5. Jänner, 9 Uhr; spätestens Montag, 11. Jänner, 9 Uhr |
| **Hannah** | vier Postfächer prüfen, Speisekarte, Testanfrage, zwei Personen nennen, üben | Postfächer Montag, 4. Jänner; Rest Freitag, 8. Jänner; üben ab 11. Jänner |
| **Jonas** | alles andere, siehe unten | laufend |

## Wolfgang: fünf kurze Antworten (15 Minuten)

Am besten schriftlich in die Gruppe.

1. **Termin:** Umstellen am Donnerstag, 14. Jänner, in der Früh. Passt das?
2. **Reservierungen:** Ab diesem Tag zählt nur noch die neue Reservierung, das
   alte Formular wird geschlossen. Was dort schon gebucht ist, lest ihr weiter
   aus der alten Liste, bis die letzte Reservierung vorbei ist. Einverstanden?
3. **Alter Lieferservice:** Am selben Tag schließen? Bleibt er offen, kommen
   Bestellungen an zwei Stellen an, und ihr müsst beide ansehen.
4. **Texte:** Passt die
   [Datenschutzseite](https://probe-wirtschaft-dornbirn.pages.dev/datenschutz-sicherheit)
   so? Und darf der Knopf beim Takeaway „Zahlungspflichtig bestellen“ heißen?
   Das Gesetz verlangt bei Bestellungen im Internet einen so eindeutigen Text.
5. **Konto für eure Domain:** Jonas legt es vorerst in seiner eigenen Anmeldung
   bei Cloudflare an und lädt euch gleich als Mitinhaber ein. Das kostet nichts,
   und nach der Übergabe tritt er aus. Einverstanden? Cloudflare ist die Firma,
   auf deren Rechnern die neue Seite läuft. Eure Domain, also der Name
   wirtschaft-dornbirn.at, bleibt bei Hetzner gemietet.

## Sarah (rund 40 Minuten)

- [ ] **Bei Hetzner die Liste eurer Domain kopieren:**
  [console.hetzner.com](https://console.hetzner.com) → euer Projekt → **DNS** →
  wirtschaft-dornbirn.at → **Actions** → **Edit zone file**. Den ganzen Text
  kopieren, abbrechen und Jonas schicken. Bitte nichts ändern. Diese Liste
  sagt, wohin Webseite und Post eurer Domain gehen.
- [ ] **Bei Hetzner die zweite Stelle öffnen:**
  [konsoleh.hetzner.com](https://konsoleh.hetzner.com) → die Domain auswählen →
  **DNS** → **Nameserver ändern**. Vor dem Speichern abbrechen. Schreib Jonas,
  ob du bis dahin gekommen bist.
- [ ] **Beim selben Besuch die Inhaberdaten der Domain ansehen:** Stimmen
  Firma, Anschrift, Telefon und Mailadresse? Liegt im Postfach Post von Hetzner
  oder nic.at, die niemand beantwortet hat? Seit Oktober verlangt nic.at, die
  Stelle für alle .at-Adressen, eine Telefonnummer. Wer eine Aufforderung drei
  Wochen lang liegen lässt, dem schaltet sie die Domain ab.
- [ ] **Brevo schreiben.** Brevo verschickt die Bestätigungen an eure Gäste.
  Heute kommen sie noch von der privaten Adresse von Jonas, und viele
  Postfächer weisen sie ab. Damit sie von euch kommen, fehlt etwas auf der Seite
  von Brevo. In Brevo oben rechts auf das Fragezeichen → **Support and Tickets**
  → **Contact your support team**, den Text unten hineinkopieren.
- [ ] **Die Einladung von Cloudflare annehmen,** sobald sie an
  `veranstaltungen@wirtschaft-dornbirn.at` kommt: Passwort vergeben,
  Zwei-Faktor-Anmeldung einschalten, die Wiederherstellungscodes ausdrucken und
  im Büro ablegen.
- [ ] **Die alte Webseite sichern:** in der Verwaltung von Hetzner ein Backup
  anlegen. Braucht ihr alte Texte, Bilder oder die Newsletter-Liste, holt sie
  vor dem 14. Jänner heraus.

## Sarah oder Markus: zwei Namen eintragen (5 Minuten)

- [ ] Jonas schickt zwei Namen, die auf `.ns.cloudflare.com` enden. In
  konsoleh.hetzner.com unter **DNS** → **Nameserver ändern** die drei alten
  herausnehmen, die zwei neuen eintragen, speichern. Sonst dort nichts
  anklicken: „Zone zurücksetzen“ und „Zone löschen“ löschen die ganze Liste.

Für Gäste ändert sich dabei nichts, die alte Seite bleibt. Wer es gemacht hat,
ist bitte zwei Tage erreichbar: Nur an dieser Stelle geht es zurück.
**Markus:** Danach wirken Einträge für wirtschaft-dornbirn.at bei Hetzner nicht
mehr, sie gehören dann zu Cloudflare. eugen.family bleibt bei Hetzner.

## Hannah (rund eine Stunde)

- [ ] **Vier Postfächer prüfen:** Schick je eine kurze Mail an `willkommen@` und
  `service@wirtschaft-dornbirn.at`, an `uri@` und `tickets@eugen.family`. Kommt sie an,
  und wer liest sie? Nenn Jonas dazu eine Gmail-Adresse von jemandem aus dem Haus:
  Damit prüft er, ob eure Bestätigungen bei Gästen ankommen.
- [ ] **Speisekarte für 11. bis 15. Jänner eintragen:** Wirt-Ansicht → karte →
  „Menüplan der Woche“. Dort stehen noch die Gerichte vom September, und Gäste
  können sie bestellen.
- [ ] **Eine Testanfrage schicken:** auf
  [wirtschaft-dornbirn.pages.dev/feste-catering](https://wirtschaft-dornbirn.pages.dev/feste-catering)
  mit „TEST“ in der Nachricht. Kommt sie bei `uri@eugen.family` an?
- [ ] **Zwei Personen nennen:** Wer sieht mittags in die Wirt-Ansicht, wer steht
  in der Küche? Und wer trägt jede Woche die Speisekarte ein, wer neue
  Veranstaltungen?
- [ ] **Drei Fragen beantworten:** Ist die Küche bis 13:00 oder bis 13:30 Uhr
  offen? Beides steht auf der Seite. Wer hat den Zugang zum alten
  Reservierungssystem? Wer verwaltet euren Eintrag bei Google? Dort führt der
  Knopf zum Reservieren vermutlich noch ins alte System.
- [ ] **Einträge mit dem Namen „TEST“ entfernen,** falls in der Wirt-Ansicht noch
  welche stehen, auch bei den Wartelisten.
- [ ] **Bestätigen, dass das Passwort bei Hetzner seit November geändert ist.**
- [ ] **Von 11. bis 13. Jänner üben,** am Handy und am Tablet: reservieren,
  bestellen, absagen, in der Wirt-Ansicht nachsehen. Das geht ohne Folgen auf
  der Testseite
  [probe-wirtschaft-dornbirn.pages.dev](https://probe-wirtschaft-dornbirn.pages.dev).
  Sie sieht genauso aus wie die echte, ihr erkennt sie nur am `probe-` in der Adresse.
  Mails verschickt sie keine.

## Jonas

- eure Urlaubstage bis 8. Jänner auf der neuen Seite sperren, damit dort
  niemand einen Tisch bucht
- die Verbesserungen aus der Generalprobe veröffentlichen
- die Verwaltung der Domain bei Cloudflare vorbereiten und mit eurer Liste
  vergleichen; Gutscheine, Lieferservice und Post bleiben, wo sie sind
- am 14. Jänner umstellen, prüfen und danach zwei Wochen lang nachsehen

## Der Text für Brevo

> Betreff: DKIM-Einträge für eugen.family fehlen auf Ihrer Seite
>
> Guten Tag, in unserem Konto lässt sich die Domain eugen.family nicht
> authentifizieren. Unsere Einträge sind gesetzt:
> brevo1._domainkey.eugen.family zeigt auf b1.eugen-family.dkim.brevo.com,
> brevo2._domainkey.eugen.family auf b2.eugen-family.dkim.brevo.com. Diese
> beiden Ziele gibt es bei Ihnen aber nicht (Antwort NXDOMAIN, geprüft am
> 27. Dezember 2026). Bei unserer zweiten Domain wirtschaft-dornbirn.at sind sie
> vorhanden. Bitte legen Sie die beiden Einträge an oder nennen Sie uns die
> richtigen Ziele. Bitte bestätigen Sie außerdem, dass der Versand von
> Transaktions-E-Mails über die API für unser Konto freigeschaltet ist.
> Vielen Dank!
