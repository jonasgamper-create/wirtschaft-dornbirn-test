// Pruefung der Eintragsliste (28.12.2026): Wird aus dem Text der Hetzner Console
// eine Datei, mit der Webseite und Post den Wechsel zu Cloudflare ueberstehen?
//
// Durchgerechnete Beispiele ohne Netz. Die Schluessel sind erfunden, die Namen
// sind die echten: genau diese Zeilen duerfen nicht verlorengehen.
import { BEKANNT, fehltImText, fuerCloudflare, leseZonentext, werte, werteImText } from './zonentext.mjs';

const fehler = [];
const gleich = (was, ist, soll) => {
  const [a, b] = [ist, soll].map(x => JSON.stringify(x, null, 1));
  if (a !== b) fehler.push(`${was}\n    ist:  ${a}\n    soll: ${b}`);
};

// So zeigt Hetzner die Liste: kurze Namen, $ORIGIN, SOA ueber mehrere Zeilen,
// ein langer Schluessel in Stuecken, ein alter Eintrag ohne Punkt am Ende.
const HETZNER = `$ORIGIN wirtschaft-dornbirn.at.
$TTL 86400
@	IN	SOA	hydrogen.ns.hetzner.com. dns.hetzner.com. (
		2026103107 ; serial
		86400 10800 3600000 3600 )
@	IN	NS	helium.ns.hetzner.de.
@	IN	NS	hydrogen.ns.hetzner.com.
@	IN	NS	oxygen.ns.hetzner.com.
@	IN	A	78.47.8.180
@	60	IN	MX	10 mail
@	3600	IN	TXT	"brevo-code:beispiel"
	3600	IN	TXT	"v=spf1 a mx include:spf.brevo.com ~all"
*	IN	CNAME	www
_dmarc	IN	TXT	"v=DMARC1; p=none; rua=mailto:rua@dmarc.brevo.com" ; Bericht an Brevo
brevo1._domainkey	IN	CNAME	b1.wirtschaft-dornbirn-at.dkim.brevo.com.
brevo2._domainkey	IN	CNAME	b2.wirtschaft-dornbirn-at.dkim.brevo.com.
default2203._domainkey	IN	TXT	"v=DKIM1;p=AAAA" "BBBB" "CCCC"
mail	1h	IN	A	78.47.8.180
news	IN	NS	a.ns.emailvision.net
news	IN	NS	b.ns.emailvision.net
shop	IN	CNAME	@
www	IN	A	78.47.8.180
`;
const { eintraege, unklar } = leseZonentext(HETZNER);
gleich('Der ganze Text ist verständlich', unklar, []);
gleich('Alle Zeilen gelesen', eintraege.map(e => `${e.name} ${e.art}`), ['@ SOA', '@ NS', '@ NS', '@ NS', '@ A', '@ MX', '@ TXT', '@ TXT', '* CNAME',
  '_dmarc TXT', 'brevo1._domainkey CNAME', 'brevo2._domainkey CNAME', 'default2203._domainkey TXT', 'mail A', 'news NS', 'news NS', 'shop CNAME', 'www A']);

const { zeilen, hinweise } = fuerCloudflare(eintraege);
const GRAU = ' ; cf_tags=cf-proxied:false';
gleich('Datei für Cloudflare', zeilen, [
  `wirtschaft-dornbirn.at. 300 IN A 78.47.8.180${GRAU}`,
  'wirtschaft-dornbirn.at. 300 IN MX 10 mail.wirtschaft-dornbirn.at.',
  'wirtschaft-dornbirn.at. 300 IN TXT "brevo-code:beispiel"',
  'wirtschaft-dornbirn.at. 300 IN TXT "v=spf1 a mx include:spf.brevo.com ~all"',
  `*.wirtschaft-dornbirn.at. 300 IN A 78.47.8.180${GRAU}`,
  '_dmarc.wirtschaft-dornbirn.at. 300 IN TXT "v=DMARC1; p=none; rua=mailto:rua@dmarc.brevo.com"',
  `brevo1._domainkey.wirtschaft-dornbirn.at. 300 IN CNAME b1.wirtschaft-dornbirn-at.dkim.brevo.com.${GRAU}`,
  `brevo2._domainkey.wirtschaft-dornbirn.at. 300 IN CNAME b2.wirtschaft-dornbirn-at.dkim.brevo.com.${GRAU}`,
  'default2203._domainkey.wirtschaft-dornbirn.at. 300 IN TXT "v=DKIM1;p=AAAA" "BBBB" "CCCC"',
  `mail.wirtschaft-dornbirn.at. 300 IN A 78.47.8.180${GRAU}`,
  `shop.wirtschaft-dornbirn.at. 300 IN A 78.47.8.180${GRAU}`,
  `www.wirtschaft-dornbirn.at. 300 IN A 78.47.8.180${GRAU}`,
  `gutscheine.wirtschaft-dornbirn.at. 300 IN A 78.47.8.180${GRAU}`,
  `lieferservice.wirtschaft-dornbirn.at. 300 IN A 78.47.8.180${GRAU}`,
  `tischreservierung.wirtschaft-dornbirn.at. 300 IN A 78.47.8.180${GRAU}`,
  `neu.wirtschaft-dornbirn.at. 300 IN A 78.47.8.180${GRAU}`,
]);
gleich('Was anders ist, wird gesagt', hinweise.map(h => h.split(' ')[0]), ['*', 'news', 'shop', 'gutscheine', 'lieferservice', 'tischreservierung', 'neu']);

// Was in die Datei geschrieben ist, liest sich genauso wieder heraus.
const zurueck = leseZonentext(zeilen.join('\n'));
gleich('Die Datei ist verständlich', [zurueck.unklar, zurueck.eintraege.length], [[], zeilen.length]);
for (const paar of BEKANNT) {
  const [name, art] = paar.split(' ');
  gleich(`${paar} steht unverändert in der Datei`, werteImText(zurueck.eintraege, name, art), werteImText(eintraege, name, art));
  if (!werteImText(eintraege, name, art)) fehler.push(`${paar} fehlt im Beispiel`);
}

// Jeder Anbieter teilt lange Texte anders. Derselbe Schluessel ist trotzdem derselbe.
const antwort = wert => ({ eintraege: [{ ttl: 300, sorte: 'TXT', wert }] });
gleich('Anders geteilter Schlüssel gilt als gleich', werte(antwort('"v=DKIM1;p=AAAABB" "BBCCCC"'), 'TXT'), werteImText(eintraege, 'default2203._domainkey', 'TXT'));
if (werte(antwort('"v=DKIM1;p=AAAABB" "BBCCCD"'), 'TXT') === werteImText(eintraege, 'default2203._domainkey', 'TXT')) fehler.push('Ein anderer Schlüssel gilt als gleich');

// Beim Kopieren aus einer Mail zerrissen oder verziert.
gleich('Krumme Anführungszeichen', leseZonentext('@ IN TXT “v=spf1 a mx ~all”').eintraege, [{ name: '@', art: 'TXT', wert: ['"v=spf1 a mx ~all"'] }]);
gleich('Zerrissene Zeile fällt auf', leseZonentext('www IN A 78.47.8.180\ndefault2203._domainkey IN TXT "v=DKIM1;p=AAAA\nBBBB"').unklar.map(u => u.nr), [2, 3]);
gleich('Offene Klammer fällt auf', leseZonentext('www IN A 78.47.8.180\n@ IN SOA a. b. ( 1 2').unklar.map(u => u.nr), [2]);
gleich('Fremde Domain fällt auf', leseZonentext('$ORIGIN eugen.family.\nwww IN A 78.47.8.180').unklar.map(u => u.nr), [2]);
// Was still verlorenginge: ein fehlender Umbruch, ein fehlendes Ziel, ein verschwundener Stern.
for (const [was, text] of [
  ['Zwei Einträge in einer Zeile', 'autoconfig IN CNAME mail autodiscover IN CNAME autodiscover.anbieter.example.'],
  ['Zwei Texte in einer Zeile', '@ IN TXT "v=spf1 a mx ~all" _dmarc IN TXT "v=DMARC1; p=none"'],
  ['MX ohne Ziel', 'post IN MX 10'], ['SRV ohne Ziel', '_imaps._tcp IN SRV 0 1 993'],
  ['Stern als Aufzählungspunkt', '• IN CNAME www'], ['Stern verschwunden', 'IN CNAME www']
]) gleich(`${was} fällt auf`, [leseZonentext(text).unklar.length, leseZonentext(text).eintraege.length], [1, 0]);

// Leer oder abgeschnitten: Es wird gesagt, was fehlt.
gleich('Im ganzen Text fehlt nichts', fehltImText(eintraege), []);
gleich('Leerer Text', fehltImText(leseZonentext('').eintraege), BEKANNT);
gleich('Abgeschnittener Text', fehltImText(leseZonentext(HETZNER.split('brevo1._domainkey')[0]).eintraege),
  ['www A', 'mail A', 'brevo1._domainkey CNAME', 'brevo2._domainkey CNAME', 'default2203._domainkey TXT']);

// „\;“ und „;“ sind dasselbe. In der Datei steht die einfache Schreibweise.
const strich = leseZonentext('_dmarc IN TXT "v=DMARC1\\; p=none\\; rua=mailto:rua@dmarc.brevo.com"').eintraege;
gleich('Backslash vor dem Strichpunkt gilt als gleich', werteImText(strich, '_dmarc', 'TXT'), werteImText(eintraege, '_dmarc', 'TXT'));
gleich('… und steht nicht in der Datei', fuerCloudflare(strich).zeilen[0], '_dmarc.wirtschaft-dornbirn.at. 300 IN TXT "v=DMARC1; p=none; rua=mailto:rua@dmarc.brevo.com"');
gleich('… und ohne Anführungszeichen geht nichts verloren', leseZonentext('info IN TXT v=DKIM1\\;k=rsa\\;p=ABC ; Rest').eintraege, [{ name: 'info', art: 'TXT', wert: ['"v=DKIM1;k=rsa;p=ABC"'] }]);
gleich('… auch nicht in der Antwort eines Nameservers', werte(antwort('"v=DMARC1\\; p=none"'), 'TXT'), '"v=DMARC1; p=none"');
gleich('Ein echter Backslash bleibt', fuerCloudflare(leseZonentext('info IN TXT "haus\\\\post"').eintraege).zeilen[0], 'info.wirtschaft-dornbirn.at. 300 IN TXT "haus\\\\post"');
gleich('Das unsichtbare Zeichen am Dateianfang stört nicht', leseZonentext(`\uFEFF${HETZNER.split('\n').slice(2).join('\n')}`), { eintraege, unklar });

// Eintraege, die den Umzug still verderben koennten, werden angesagt.
const achtung = fuerCloudflare(leseZonentext('@ IN AAAA 2a01:4f8::1\n@ IN CAA 0 issue "letsencrypt.org"').eintraege).hinweise.filter(h => h.startsWith('Achtung'));
gleich('IPv6 und CAA werden angesagt', achtung.length, 2);
const post = text => fuerCloudflare(leseZonentext(text).eintraege).hinweise.filter(h => h.startsWith('Achtung')).map(h => h.split(' ')[1]);
gleich('Post, die an der Hauptadresse hängt, wird angesagt', post('rechnung IN MX 10 @\n_imaps._tcp IN SRV 0 1 993 www\n@ IN MX 10 mail'), ['rechnung', '_imaps._tcp']);
// Eine Unterdomain, die ein anderer Anbieter wirklich fuehrt, bleibt stehen.
gleich('Echte Weitergabe bleibt', fuerCloudflare(leseZonentext('news IN NS ns1.anbieter.example.').eintraege).zeilen[0], 'news.wirtschaft-dornbirn.at. 300 IN NS ns1.anbieter.example.');

if (fehler.length) {
  console.error(`Eintragsliste der Domain: ${fehler.length} Fehler\n${fehler.map(f => `- ${f}`).join('\n')}`);
  process.exit(1);
}
console.log('Eintragsliste der Domain: Hetzner-Text → Datei für Cloudflare geprüft. OK');
