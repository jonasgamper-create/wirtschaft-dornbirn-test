# Adressen für den Umzug

Stand 29. Dezember 2026. Für Sarah, Hannah, Wolfgang und Jonas.

**Worum es geht:** Unter wirtschaft-dornbirn.at soll die neue Webseite erscheinen.
Vorgeschlagen ist Donnerstag, 14. Jänner 2027; Wolfgang sagt noch, ob der Tag passt.
Damit dann alles läuft, müssen Mail- und Internetadressen an der richtigen Stelle
eingetragen sein. Dieses Blatt geht sie Schritt für Schritt durch: welche Adresse,
wo sie hingehört, wer sie einträgt und woran man sieht, dass es geklappt hat. Die
genauen Klicks stehen im Blatt „Was noch zu tun ist“.

**Gut zu wissen:** Neue Mailadressen braucht ihr keine. Und am Umzugstag selbst wird
nur noch eine einzige Sache eingetragen (Schritt 6). An der Webseite muss dann
niemand etwas umstellen, sie erkennt an ihrer Adresse, dass sie die echte ist.

| Schritt | Was | Wer | Bis |
|---|---|---|---|
| 1 | Kommt in jedem Postfach Post an? | Hannah | Montag, 4. Jänner |
| 2 | Von welcher Adresse eure Gäste Post bekommen | Sarah | Freitag, 8. Jänner |
| 3 | Das Konto für eure Domain | Wolfgang, Sarah, Jonas | Montag, 4. Jänner |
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
- [ ] Dazu braucht es **ein Gmail-Postfach**, in das Sarah beim Umstellen (Schritt 2)
  selbst hineinschauen kann. Nur mit einem fremden Postfach sieht man, ob eure
  Bestätigungen bei Gästen ankommen.

**Geklappt hat es,** wenn Jonas zu jeder Adresse ein „kommt an, liest …“ hat.

**Und auf euren Geräten** (Sarah oder Markus, bis Mittwoch, 13. Jänner): In jedem
Mailprogramm steht, bei welchem Server es die Post holt. Heißt er dort
`wirtschaft-dornbirn.at` oder `www.wirtschaft-dornbirn.at`, käme auf diesem Gerät ab
dem Umzug nichts mehr an. Dann `dedi2634.your-server.de` eintragen, das ist derselbe
Rechner. `mail.wirtschaft-dornbirn.at` und alles, was auf `your-server.de` endet,
bleibt.

## Schritt 2 · Von welcher Adresse eure Gäste Post bekommen

Heute kommt jede Bestätigung von der privaten Adresse von Jonas. Viele Postfächer
weisen sie deshalb ab. Danach kommt sie von euch:

| Was der Gast bekommt | Absender |
|---|---|
| Bestätigung für Tisch und Bestellung, Absage, „ein Tisch ist frei“ am Mittag | service@wirtschaft-dornbirn.at |
| Warteliste für einen Abend in der Wirtschaft | veranstaltungen@wirtschaft-dornbirn.at |
| Warteliste für einen Abend im Kulturhaus | tickets@eugen.family |
| Rückfrage, wenn sich jemand für neue Termine anmeldet | uri@eugen.family |
| alles andere | willkommen@wirtschaft-dornbirn.at |

**Wo das eingetragen wird:** in der Wirt-Ansicht unter haus → Mailversand. Dort
kommt ein Schlüssel aus eurem Konto bei Brevo hinein, der Firma, die eure Mails
verschickt. Die fünf Adressen stehen schon bereit. Der Schlüssel gehört nur in
dieses Feld, nie in eine Nachricht.

- [ ] Bei Brevo **eugen.family einmal löschen und neu anlegen**. Dort fehlt etwas,
  das beim Anlegen entstehen sollte. Bei wirtschaft-dornbirn.at ist alles da.
- [ ] Sobald Jonas anruft: Schlüssel einfügen, Testmails ansehen, umstellen, zuerst
  auf der Testseite, dann in echt. Die Anleitung heißt „Mailversand selbst umstellen“
  und dauert 30 Minuten.
- [ ] Ist eugen.family bis dahin nicht fertig, macht das nichts. Dann kommen drei
  statt fünf Testmails, und was von eugen.family kommen soll, kommt vorerst von
  willkommen@. Die Webseite sieht jede Nacht nach und stellt den Rest selbst um.

**Geklappt hat es,** wenn eine Testreservierung im Gmail-Postfach aus Schritt 1
landet, im Posteingang, und der Absender service@wirtschaft-dornbirn.at heißt.

## Schritt 3 · Das Konto für eure Domain

Die neue Webseite liegt bei der Firma Cloudflare. Damit euer Name
wirtschaft-dornbirn.at, die Domain, dort hinzeigen kann, muss auch seine Verwaltung
dort liegen, im selben Konto. Gemietet bleibt der Name bei Hetzner. Das Konto kostet
nichts.

- [ ] Wolfgang schreibt „Ja“ dazu, dass Jonas das Konto anlegt und euch als
  Mitinhaber einlädt.
- [ ] Sarah meldet sich bei dash.cloudflare.com mit
  **veranstaltungen@wirtschaft-dornbirn.at** an und schaltet die
  Zwei-Faktor-Anmeldung ein. Das ist ein zweiter Code am Handy.
- [ ] Jonas lädt genau diese Adresse in das Konto „Wirtschaft Dornbirn“ ein, und
  Sarah nimmt die Einladung am selben Tag an.

**Geklappt hat es,** wenn Sarah nach dem Anmelden das Konto „Wirtschaft Dornbirn“
sieht. Daneben steht ein zweites, leeres. Das gehört zu ihrer Anmeldung und bleibt
unbenutzt.

## Schritt 4 · Die Liste der Domain übertragen

Zu jeder Domain gehört eine Liste. Sie sagt, wohin Webseite und Post gehen. Heute
liegt sie bei Hetzner. Jonas überträgt sie zu Cloudflare, bevor irgendetwas
umgestellt wird. Für Gäste ändert sich dabei nichts.

- [ ] Sarah kopiert die Liste bei Hetzner und schickt sie Jonas.
- [ ] Jonas macht daraus eine Datei und liest sie bei Cloudflare ein. Abgetippt wird
  nichts, so geht kein Buchstabe verloren. Danach steht dort:

| Name | Zeigt auf | Warum |
|---|---|---|
| wirtschaft-dornbirn.at und www | 78.47.8.180 | die alte Webseite, bis zum Umzug |
| mail | 78.47.8.180 | eure Postfächer. Bleibt immer so |
| gutscheine, lieferservice, tischreservierung | 78.47.8.180 | bleiben, wo sie sind |
| `*`, also alle übrigen Namen | 78.47.8.180 | fängt auf, was niemand aufgeschrieben hat |
| default2203._domainkey | genau wie bei Hetzner | die Unterschrift eurer eigenen Postfächer |
| die übrigen Einträge für Post und Brevo | genau wie bei Hetzner | sonst kommt keine Post an |

**Geklappt hat es,** wenn der Vergleich beider Listen „Alles gleich“ meldet, bei
Cloudflare kein Eintrag zu viel steht und jeder auf „DNS only“ (graue Wolke). Erst
dann geht es weiter.

## Schritt 5 · Zwei Namen bei Hetzner tauschen

Sarah oder Markus, 5 Minuten: konsoleh.hetzner.com → Produktübersicht → Domain
auswählen → **DNS** → **Nameserver ändern**. Ein Nameserver ist die Stelle, bei der
die Liste aus Schritt 4 liegt.

- [ ] Diese drei kommen heraus: `hydrogen.ns.hetzner.com`,
  `oxygen.ns.hetzner.com`, `helium.ns.hetzner.de`
- [ ] Diese zwei kommen hinein: Sie enden auf `.ns.cloudflare.com`. Jonas liest sie am
  Telefon vor, geschrieben stehen sie nur in eurer Gruppe. Kommen sie anders, zum
  Beispiel per Mail: nicht eintragen, Jonas anrufen.

Bei den Inhaberdaten der Domain muss eine **Telefonnummer** stehen. Die Mailadresse
dort bleibt, wie sie ist: Eine neue löst eine Bestätigungsmail aus, und wer sie
übersieht, dem kann die Domain gesperrt werden.

**Geklappt hat es,** wenn bei Cloudflare „Active“ steht, eure alte Webseite
aussieht wie immer und eine Mail in jede Richtung ankommt. Das kann bis zu zwei Tage
dauern.

## Schritt 6 · Der Umzug

- [ ] Jonas trägt bei Cloudflare in eurem Projekt zwei Adressen ein:
  `wirtschaft-dornbirn.at` und `www.wirtschaft-dornbirn.at`.

Mehr ist es nicht. Danach prüft Jonas alle alten Adressen, reserviert einmal
wirklich und sagt über den Link in der Mail wieder ab. Auch eine Bestellung geht
einmal wirklich hinaus. Für sie gibt es keinen Link zum Absagen: Jonas sagt der
Küche Bescheid und setzt sie in der Wirt-Ansicht auf „Abgeholt“. Klappt etwas nach
einer halben Stunde nicht, kommt die alte Webseite zurück, das dauert fünf Minuten.

## Schritt 7 · Google, Geräte und alte Formulare

- [ ] **Zuerst ein Foto** (Hannah) von den Links, die heute bei Google, Instagram und
  Facebook stehen. Geht ihr doch noch zurück, gehören genau diese wieder hinein.
- [ ] **Google-Eintrag der Wirtschaft** (Hannah), erst wenn die neue Seite zu sehen
  ist. Zeigt er weiter ins alte System, reservieren Gäste dort, wo niemand mehr
  nachsieht. Bei Google „my business“ suchen, dann:

| Feld | Wo bei Google | Neue Adresse |
|---|---|---|
| Webseite | Profil bearbeiten → Kontakt | https://wirtschaft-dornbirn.at/ |
| Speisekarte | Profil bearbeiten → Kontakt | https://wirtschaft-dornbirn.at/mittagskarte |
| Reservieren | Buchung → Link hinzufügen → Bevorzugten Link festlegen | https://wirtschaft-dornbirn.at/tischreservierung |
| Bestellen | Essen bestellen → Link hinzufügen → Als bevorzugt festlegen | https://wirtschaft-dornbirn.at/takeaway |

- [ ] **Den alten Anbieter dort ausschalten** (Hannah): unter „Buchung“ den Schalter
  neben seinem Namen auf „Aus“ stellen und bestätigen. Sonst stehen beide da. Nimmt
  Google nur einen der zwei letzten Links an, ist das Reservieren wichtiger.
- [ ] **Instagram und Facebook** (Hannah): Der Link im Profil heißt
  https://wirtschaft-dornbirn.at/
- [ ] **Altes Reservierungsformular schließen** (Hannah oder Jonas). Was dort für
  diesen Tag und später gebucht ist, in der Wirt-Ansicht mit **+ reservierung
  eintragen** nachtragen (Hannah).
- [ ] **Alten Lieferservice schließen** (Hannah oder Jonas), wenn Wolfgang dazu Ja
  gesagt hat. Sonst dort weiter jede Bestellung ansehen.
- [ ] **Alle Geräte im Haus** (Hannah): einmal
  https://wirtschaft-dornbirn.at/tischplan/wirt.html öffnen, in der Küche
  https://wirtschaft-dornbirn.at/tischplan/kueche.html, und den Hausschlüssel
  eingeben. Soll das Gerät bei Neuem klingeln, dort einmal haus → „Klingeln bei neuer
  Bestellung“ → **Auf diesem Gerät klingeln** drücken, das gilt je Adresse. Lesezeichen
  und App-Symbole mit `probe-` in der Adresse löschen: Das ist die Seite zum Üben, sie
  sieht genauso aus.
- [ ] **Links in den Mails an Gäste** (Jonas): zeigen ab dann auf
  wirtschaft-dornbirn.at. Bis dahin funktionieren die bisherigen weiter.

**Falls Jonas schreibt „Wir sind zurück auf der alten Seite“:** Die alte Seite kennt die
neuen Adressen nicht. Hannah stellt deshalb die alten Links bei Google, Instagram und
Facebook wieder ein, wie auf den Fotos. Das alte Formular und der alte Lieferservice
gehen wieder auf. Die Wirt-Ansicht öffnet ihr bis auf Weiteres unter
https://wirtschaft-dornbirn.pages.dev/tischplan/wirt.html. Was Gäste inzwischen gebucht
haben, steht dort und gilt.

## Schon eingetragen, hier ist nichts zu tun

| Adresse | Wofür |
|---|---|
| veranstaltungen@wirtschaft-dornbirn.at | Jeden Werktag um 8 Uhr, wie viele Reservierungen und Bestellungen es gibt, freitags der Wochenbericht. Dazu Anmeldecodes und Rechnungen der Konten. |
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

**Nicht mehr von selbst kommen neue Abende der „wirtschaft“ auf die Seite.** Heute
findet die Webseite sie auf eurer alten Eventseite, und die gibt es nach dem Umzug
nicht mehr. Ab dann trägt sie jemand von euch ein: Wirt-Ansicht → warteliste → **Neuen
Abend aufnehmen** → den Link von Ticketist einfügen. Was schon im Programm steht,
bleibt, und Abende auf eugen.family kommen weiter von selbst.
