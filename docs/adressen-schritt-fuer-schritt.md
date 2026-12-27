# Adressen für den Umzug

Stand 27. Dezember 2026. Für Sarah, Hannah, Wolfgang und Jonas.

**Worum es geht:** Unter wirtschaft-dornbirn.at soll die neue Webseite erscheinen.
Vorgeschlagen ist Donnerstag, 14. Jänner 2027; Wolfgang sagt noch, ob der Tag passt.
Damit dann alles läuft, müssen Mail- und Internetadressen an der richtigen Stelle
eingetragen sein. Dieses Blatt geht sie Schritt für Schritt durch: welche Adresse,
wo sie hingehört, wer sie einträgt und woran man sieht, dass es geklappt hat. Eure
übrigen Aufgaben stehen im Blatt „Was noch zu tun ist“.

**Gut zu wissen:** Neue Mailadressen braucht ihr keine. Und am Umzugstag selbst wird
nur noch eine einzige Sache eingetragen (Schritt 6). An der Webseite muss dann
niemand etwas umstellen, sie erkennt an ihrer Adresse, dass sie die echte ist.

| Schritt | Was | Wer | Bis |
|---|---|---|---|
| 1 | Kommt in jedem Postfach Post an? | Hannah | Montag, 4. Jänner |
| 2 | Von welcher Adresse eure Gäste Post bekommen | Sarah, Jonas | Freitag, 8. Jänner |
| 3 | Das Konto für eure Domain | Wolfgang, Jonas, Sarah | Montag, 4. Jänner |
| 4 | Die Liste der Domain übertragen | Sarah, Jonas | Montag, 4. Jänner |
| 5 | Zwei Namen bei Hetzner tauschen | Sarah oder Markus | Dienstag, 5. Jänner, 9 Uhr; spätestens Montag, 11. Jänner |
| 6 | Der Umzug | Jonas | Donnerstag, 14. Jänner, 8 Uhr |
| 7 | Google, Geräte und alte Formulare | Hannah, Jonas | am selben Vormittag |

## Schritt 1 · Kommt in jedem Postfach Post an?

Hannah, 10 Minuten. Schickt an jede Adresse eine kurze Mail und seht nach, ob sie
ankommt und wer sie liest. Bei veranstaltungen@ ist das schon belegt.

- [ ] willkommen@wirtschaft-dornbirn.at
- [ ] service@wirtschaft-dornbirn.at
- [ ] uri@eugen.family
- [ ] tickets@eugen.family
- [ ] Dazu nennt ihr Jonas **eine Gmail-Adresse** von jemandem aus dem Haus. Nur
  mit einem fremden Postfach sieht man, ob eure Bestätigungen bei Gästen ankommen.

**Geklappt hat es,** wenn Jonas zu jeder Adresse ein „kommt an, liest …“ hat.

## Schritt 2 · Von welcher Adresse eure Gäste Post bekommen

Heute kommt jede Bestätigung von der privaten Adresse von Jonas. Viele Postfächer
weisen sie deshalb ab. Danach kommt sie von euch:

| Was der Gast bekommt | Absender |
|---|---|
| Bestätigung für Tisch und Bestellung | service@wirtschaft-dornbirn.at |
| Warteliste für einen Abend in der Wirtschaft | veranstaltungen@wirtschaft-dornbirn.at |
| Warteliste für einen Abend im Kulturhaus | tickets@eugen.family |
| Hinweise auf neue Abende | uri@eugen.family |
| alles andere | willkommen@wirtschaft-dornbirn.at |

**Wo das eingetragen wird:** in der Wirt-Ansicht unter haus → Mailversand. Dort
kommt ein Schlüssel aus eurem Konto bei Brevo hinein, der Firma, die eure Mails
verschickt. Die fünf Adressen stehen schon bereit. Der Schlüssel gehört nur in
dieses Feld, nie in eine Nachricht.

- [ ] Sarah schreibt Brevo. Dort fehlt noch etwas für eugen.family. Der fertige
  Text steht im Blatt „Was noch zu tun ist“.
- [ ] Hat Brevo geantwortet: Schlüssel einfügen, fünf Testmails abwarten,
  umstellen. Die Anleitung heißt „Mailversand selbst umstellen“.
- [ ] Antwortet Brevo bis 8. Jänner nicht: Sarah und Jonas stellen gemeinsam nur
  wirtschaft-dornbirn.at um, eine halbe Stunde am selben Bildschirm. Was von
  eugen.family kommen soll, kommt dann vorerst von willkommen@.

**Geklappt hat es,** wenn eine Testreservierung mit der Gmail-Adresse aus Schritt 1
im Posteingang landet und der Absender service@wirtschaft-dornbirn.at heißt.

## Schritt 3 · Das Konto für eure Domain

Die neue Webseite liegt bei der Firma Cloudflare. Damit euer Name
wirtschaft-dornbirn.at, die Domain, dort hinzeigen kann, muss auch seine Verwaltung
dort liegen, im selben Konto. Gemietet bleibt der Name bei Hetzner. Das Konto kostet
nichts.

- [ ] Wolfgang schreibt „Ja“ dazu, dass Jonas das Konto anlegt und euch als
  Mitinhaber einlädt.
- [ ] Jonas legt es an und lädt **veranstaltungen@wirtschaft-dornbirn.at** ein.
- [ ] Sarah nimmt die Einladung an und schaltet die Zwei-Faktor-Anmeldung ein. Das
  ist ein zweiter Code am Handy.

**Geklappt hat es,** wenn sich Sarah auf dash.cloudflare.com anmelden kann.

## Schritt 4 · Die Liste der Domain übertragen

Zu jeder Domain gehört eine Liste. Sie sagt, wohin Webseite und Post gehen. Heute
liegt sie bei Hetzner. Jonas überträgt sie zu Cloudflare, bevor irgendetwas
umgestellt wird. Für Gäste ändert sich dabei nichts.

- [ ] Sarah kopiert die Liste bei Hetzner und schickt sie Jonas. Der Weg steht im
  Blatt „Was noch zu tun ist“.
- [ ] Jonas trägt sie bei Cloudflare ein:

| Name | Zeigt auf | Warum |
|---|---|---|
| wirtschaft-dornbirn.at und www | 78.47.8.180 | die alte Webseite, bis zum Umzug |
| mail | 78.47.8.180 | eure Postfächer. Bleibt immer so |
| gutscheine, lieferservice, tischreservierung | 78.47.8.180 | bleiben, wo sie sind |
| `*`, also alle übrigen Namen | 78.47.8.180 | fängt auf, was niemand aufgeschrieben hat |
| die Einträge für Post und Brevo | genau wie bei Hetzner | sonst kommt keine Post an |

**Geklappt hat es,** wenn der Vergleich beider Listen „Alles gleich“ meldet. Erst
dann geht es weiter.

## Schritt 5 · Zwei Namen bei Hetzner tauschen

Sarah oder Markus, 5 Minuten: konsoleh.hetzner.com → Domain auswählen → **DNS** →
**Nameserver ändern**. Ein Nameserver ist die Stelle, bei der die Liste aus
Schritt 4 liegt.

- [ ] Diese drei kommen heraus: `hydrogen.ns.hetzner.com`,
  `oxygen.ns.hetzner.com`, `helium.ns.hetzner.de`
- [ ] Diese zwei kommen hinein: Jonas schickt sie, sie enden auf
  `.ns.cloudflare.com`
- [ ] Beim selben Besuch die Inhaberdaten der Domain ansehen. Dort gehören hinein:
  Firma, Anschrift, **eine Telefonnummer** und willkommen@wirtschaft-dornbirn.at.
  Gibt es ein zweites Feld für eine Mailadresse: eine, die nicht auf
  wirtschaft-dornbirn.at endet.

**Geklappt hat es,** wenn bei Cloudflare „Active“ steht, eure alte Webseite
aussieht wie immer und eine Mail in jede Richtung ankommt. Das kann bis zu einen Tag
dauern.

## Schritt 6 · Der Umzug

- [ ] Jonas trägt bei Cloudflare in eurem Projekt zwei Adressen ein:
  `wirtschaft-dornbirn.at` und `www.wirtschaft-dornbirn.at`.

Mehr ist es nicht. Danach prüft Jonas alle alten Adressen, reserviert einmal
wirklich, bestellt einmal wirklich und sagt über den Link in der Mail wieder ab.
Klappt etwas nach einer halben Stunde nicht, kommt die alte Webseite zurück, das
dauert fünf Minuten.

## Schritt 7 · Google, Geräte und alte Formulare

- [ ] **Google-Eintrag der Wirtschaft** (Hannah). Zeigt er weiter ins alte System,
  reservieren Gäste dort, wo niemand mehr nachsieht.

| Feld bei Google | Neue Adresse |
|---|---|
| Webseite | https://wirtschaft-dornbirn.at/ |
| Speisekarte | https://wirtschaft-dornbirn.at/mittagskarte |
| Reservieren | https://wirtschaft-dornbirn.at/tischreservierung |
| Bestellen | https://wirtschaft-dornbirn.at/takeaway |

- [ ] **Instagram und Facebook** (Hannah): Der Link im Profil heißt
  https://wirtschaft-dornbirn.at/
- [ ] **Altes Reservierungsformular schließen** (Hannah oder Jonas).
- [ ] **Alle Geräte im Haus** (Hannah): einmal
  https://wirtschaft-dornbirn.at/tischplan/wirt.html öffnen, in der Küche
  https://wirtschaft-dornbirn.at/tischplan/kueche.html, und den Hausschlüssel
  eingeben. Lesezeichen und App-Symbole mit `probe-` in der Adresse löschen: Das ist
  die Seite zum Üben, sie sieht genauso aus.
- [ ] **Links in den Mails an Gäste** (Jonas): zeigen ab dann auf
  wirtschaft-dornbirn.at. Bis dahin funktionieren die bisherigen weiter.

## Schon eingetragen, hier ist nichts zu tun

| Adresse | Wofür |
|---|---|
| veranstaltungen@wirtschaft-dornbirn.at | Jeden Werktag um 8 Uhr die Liste mit Reservierungen und Bestellungen, freitags der Wochenbericht. Dazu Anmeldecodes und Rechnungen der Konten. |
| service@wirtschaft-dornbirn.at | Jede Bestellung zum Mitnehmen, sofort |
| uri@eugen.family | Jede Anfrage für Feste, Catering und Künstler, sofort |
| willkommen@wirtschaft-dornbirn.at | Steht als Kontakt auf der Webseite und im Impressum |
| wirtschaft-dornbirn.at, mit und ohne www | Das Programm hinter der Webseite nimmt Reservierungen von dort schon heute an |
| 54 alte Adressen eurer Webseite | Führen auf die passende neue Seite, die der einzelnen Abende direkt zu ihrem Abend |

## Was von selbst umschaltet

- Die Webseite erkennt an ihrer Adresse, dass sie die echte ist. Niemand muss einen
  Schalter umlegen.
- Reservierungen, Bestellungen und Anfragen stehen in derselben Wirt-Ansicht wie
  vorher.
- Alte Links aus Google, Mails und von Plakaten führen auf die passende neue Seite.
- Die gedruckten QR-Codes auf den Karten gehen weiter.
- Google darf die neue Seite erst unter eurem Namen zeigen, vorher ist sie gesperrt.
- Die Verschlüsselung, also das Schloss im Browser, richtet Cloudflare selbst ein.
