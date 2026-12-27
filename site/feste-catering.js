(() => {
  'use strict';
  window.__EVENT_PAGE_ERRORS__ = [];
  window.addEventListener('error', event => window.__EVENT_PAGE_ERRORS__.push(event.message || 'Unbekannter Fehler'));

  const form = document.getElementById('eventInquiryForm');
  const occasion = document.getElementById('occasion');
  const location = document.getElementById('location');
  const date = document.getElementById('eventDate');
  const dateExactWrap = document.getElementById('eventDateExactWrap');
  const dateFlexible = document.getElementById('eventDateFlexible');
  const dateTextWrap = document.getElementById('eventDateTextWrap');
  const dateText = document.getElementById('eventDateText');
  const guests = document.getElementById('guestCount');
  const name = document.getElementById('contactName');
  const email = document.getElementById('contactEmail');
  const consent = document.getElementById('inquiryConsent');
  const status = document.getElementById('inquiryStatus');
  const phone = document.getElementById('contactPhone');
  const style = document.getElementById('cateringStyle');
  const message = document.getElementById('eventMessage');

  const query = new URLSearchParams(window.location.search);
  const qaMode = query.get('qa') === '1';
  const requestedOccasion = query.get('occasion');
  const requestedLocation = query.get('location');
  const requestedMessage = query.get('message');
  if (requestedOccasion && [...occasion.options].some(option => option.value === requestedOccasion)) occasion.value = requestedOccasion;
  if (requestedLocation && [...location.options].some(option => option.value === requestedLocation)) location.value = requestedLocation;
  if (requestedMessage) document.getElementById('eventMessage').value = requestedMessage.slice(0, 240);

  const today = new Date();
  const todayValue = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().split('T')[0];
  date.min = todayValue;
  // Kein vorbelegtes Datum: ein Fest plant niemand fuer heute. Vorbelegt ging
  // die Anfrage mit dem heutigen Tag hinaus, wenn der Gast das Feld uebersah -
  // der Wirt las einen Wunschtermin, den nie jemand gewaehlt hatte.

  // Der flexible Wunschtermin ist optionales Markup; ohne die Felder
  // bleibt das exakte Datum einfach Pflicht.
  const flexibleDate = () => Boolean(dateFlexible && dateFlexible.checked);
  function syncDateMode() {
    if (!dateFlexible || !dateExactWrap || !dateTextWrap || !dateText) return;
    const flexible = dateFlexible.checked;
    dateExactWrap.hidden = flexible;
    dateTextWrap.hidden = !flexible;
    date.required = !flexible;
    dateText.required = flexible;
    if (!flexible) dateText.value = '';
  }
  dateFlexible?.addEventListener('change', syncDateMode);
  syncDateMode();

  function chooseAndFocus(field, value) {
    field.value = value;
    document.getElementById('anfrage').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    window.setTimeout(() => field.focus(), 450);
  }

  document.querySelectorAll('[data-occasion]').forEach(button => button.addEventListener('click', () => chooseAndFocus(occasion, button.dataset.occasion)));
  document.querySelectorAll('[data-location]').forEach(button => button.addEventListener('click', () => chooseAndFocus(location, button.dataset.location)));

  form.addEventListener('submit', async event => {
    event.preventDefault();
    status.textContent = '';
    const required = [occasion, location, guests, name, email, flexibleDate() ? dateText : date];
    const missing = required.find(field => !field.value.trim());
    if (missing) {
      status.textContent = 'Bitte die markierten Pflichtangaben ergänzen.';
      missing.focus();
      return;
    }
    if (!email.validity.valid) {
      status.textContent = 'Bitte eine gültige E-Mail-Adresse eingeben.';
      email.focus();
      return;
    }
    if (!consent.checked) {
      status.textContent = 'Bitte die Datenschutzerklärung zur Kenntnis nehmen.';
      consent.focus();
      return;
    }
    const formattedDate = flexibleDate() ? dateText.value.trim() : new Intl.DateTimeFormat('de-AT', { dateStyle: 'long' }).format(new Date(`${date.value}T12:00:00`));
    const occasionLabel = occasion.value;
    const body = [
      'Guten Tag liebes Team der Wirtschaft Dornbirn,', '',
      'ich möchte unverbindlich eine Veranstaltung anfragen:',
      `Anlass: ${occasionLabel}`, `Ort: ${location.value}`, `Wunschtermin: ${formattedDate}`, `Ungefähre Gästezahl: ${guests.value}`, `Kulinarische Richtung: ${style.value}`,
      `Name: ${name.value.trim()}`, `E-Mail: ${email.value.trim()}`, phone.value.trim() ? `Telefon: ${phone.value.trim()}` : '',
      message.value.trim() ? `Weitere Wünsche: ${message.value.trim()}` : '', '',
      'Bitte melden Sie sich für die persönliche Abstimmung bei mir.', '', 'Vielen Dank!'
    ].filter(Boolean).join('\n');
    // Rueckfall, wenn der Dienst nicht antwortet: dieselbe Adresse wie
    // ANFRAGE_MAIL im Dienst - Anfragen gehen an Emma & Eugen (Hausentscheid
    // 03.11.2026; scripts/check-absender.mjs haelt beide gleich).
    const mailto = `mailto:uri@eugen.family?subject=${encodeURIComponent(`Anfrage ${occasionLabel} · ${formattedDate}`)}&body=${encodeURIComponent(body)}`;
    window.__LAST_INQUIRY_MAILTO__ = mailto;
    // Zuerst an den eigenen Dienst: er bestaetigt dem Gast automatisch.
    // Nur wenn er nicht antwortet, oeffnet sich das Mailprogramm.
    const knopf = form.querySelector('button[type="submit"]');
    if (knopf) knopf.disabled = true;
    status.textContent = 'Einen Moment, die Anfrage wird gesendet …';
    // Name, Mail und Telefon gehen als eigene Felder mit - in den Zeilen
    // stuenden sie sonst doppelt.
    const zeilen = body.split('\n').filter(z => z && !/^(Guten Tag|ich möchte|Bitte melden|Vielen Dank|Name:|E-Mail:|Telefon:)/.test(z));
    const antwort = qaMode ? { ok: false } : await (window.wirtschaftAnfrage?.({
      art: 'feste', betreff: `${occasionLabel} · ${formattedDate} · ${guests.value} Gäste`,
      name: name.value.trim(), email: email.value.trim(), telefon: phone.value.trim(),
      zeilen, einwilligung: true, website: form.querySelector('[name="website"]')?.value || ''
    }) || { ok: false });
    if (knopf) knopf.disabled = false;
    if (window.WIRTSCHAFT_PROBE && !qaMode) {
      if (antwort?.ok) form.reset();
      status.textContent = antwort?.ok
        ? 'Die Testanfrage ist in der Test-Wirt-Ansicht sichtbar. Es wurde keine E-Mail verschickt.'
        : 'Die Testanfrage konnte nicht gespeichert werden. Bitte später erneut versuchen.';
      return;
    }
    if (antwort?.ok) {
      const an = email.value.trim();
      form.reset();
      status.textContent = `Danke! Eure Anfrage ist bei uns angekommen. Ihr bekommt gleich eine Bestätigung an ${an} – wir melden uns persönlich.`;
      return;
    }
    status.textContent = `Die Anfrage für ${guests.value} Gäste am ${formattedDate} wurde im E-Mail-Programm vorbereitet. Bitte dort noch absenden.`;
    if (!qaMode) window.location.href = mailto;
  });
})();


/* Das Kulturhaus-Fenster: Kontaktdaten zeigen, bevor der Gast die Seite
   verlaesst. Ohne dialog-Unterstuetzung fuehrt der Weg direkt zur Seite des
   Kulturhauses - dann ist der Knopf ein Link. */
(() => {
  'use strict';
  const dialog = document.getElementById('khDialog');
  if (!dialog) return;
  document.querySelectorAll('[data-kh-dialog]').forEach(knopf => {
    knopf.addEventListener('click', () => {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else window.open('https://www.kulturhaus-dornbirn.at/', '_blank', 'noopener,noreferrer');
    });
  });
  // Klick auf die Flaeche neben dem Fenster schliesst es.
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
})();
