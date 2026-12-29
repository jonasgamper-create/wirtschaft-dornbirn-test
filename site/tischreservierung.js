(() => {
  'use strict';

  // Personenzahl als Schrittwahl mit Tippfeld: die Knoepfe fuer den Daumen,
  // das Feld fuer die Zwoelfergruppe - zwoelfmal Plus ist kein Bedienweg.
  document.querySelectorAll('[data-stepper]').forEach(box => {
    const min = Number(box.dataset.min);
    const max = Number(box.dataset.max);
    const field = box.querySelector('input');
    const einheit = box.querySelector('[data-einheit]');
    let value = Number(box.dataset.value);
    const paint = () => {
      field.value = String(value);
      if (einheit) einheit.textContent = value === 1 ? 'Person' : 'Personen';
      box.querySelector('[data-step="-1"]').disabled = value <= min;
      box.querySelector('[data-step="1"]').disabled = value >= max;
    };
    box.addEventListener('click', event => {
      const step = event.target.closest('[data-step]');
      if (!step) return;
      value = Math.min(max, Math.max(min, value + Number(step.dataset.step)));
      paint();
      field.dispatchEvent(new Event('input', { bubbles: true }));
    });
    // Getippt: waehrend der Eingabe nichts ueberschreiben, erst beim Verlassen
    // in die Grenzen holen. Wer "15" tippt, darf nicht nach der "1" gestoppt
    // werden.
    field.addEventListener('input', () => {
      const getippt = Math.trunc(Number(field.value));
      if (Number.isFinite(getippt) && getippt >= min && getippt <= max) {
        value = getippt;
        if (einheit) einheit.textContent = value === 1 ? 'Person' : 'Personen';
        box.querySelector('[data-step="-1"]').disabled = value <= min;
        box.querySelector('[data-step="1"]').disabled = value >= max;
      }
    });
    field.addEventListener('blur', () => {
      const getippt = Math.trunc(Number(field.value));
      value = Number.isFinite(getippt) && getippt >= min
        ? Math.min(max, getippt)
        : value;
      paint();
      field.dispatchEvent(new Event('input', { bubbles: true }));
    });
    paint();
  });

  // Uhrzeit als Tippfelder statt Zeitrad.
  const timeField = document.getElementById('time');
  document.getElementById('timeSlots')?.addEventListener('click', event => {
    const button = event.target.closest('[data-time]');
    if (!button) return;
    button.parentElement.querySelectorAll('[data-time]').forEach(other => other.setAttribute('aria-checked', String(other === button)));
    timeField.value = button.dataset.time;
    timeField.dispatchEvent(new Event('input', { bubbles: true }));
  });

  const form = document.getElementById('bookingForm');
  const submit = document.getElementById('submitBooking');
  const alertBox = document.getElementById('formAlert');
  const day = document.getElementById('day');
  const iso = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  if (day) day.min = iso(new Date());

  // Ein Griff aufs Feld oeffnet den Kalender - nicht nur das kleine Symbol
  // rechts. Am Handy ist dieses Symbol ein Ziel von wenigen Millimetern; wer
  // danebentippt, steht vor einem Feld, in das er von Hand ein Datum tippen
  // soll. showPicker() gibt es nicht ueberall und wirft ausserhalb einer
  // echten Geste - dann bleibt es beim gewohnten Verhalten.
  if (day && typeof day.showPicker === 'function') {
    const oeffne = event => {
      // Der Klick aufs eigene Symbol oeffnet den Kalender schon selbst; ein
      // zweiter Aufruf wuerde ihn im selben Moment wieder zuklappen.
      if (event.type === 'click' && event.offsetX > day.clientWidth - 40) return;
      try { day.showPicker(); } catch { /* keine Geste oder nicht unterstuetzt */ }
    };
    day.addEventListener('click', oeffne);
    // Auch bei Tastaturbedienung: wer mit Tab hierher springt, bekommt
    // denselben Kalender statt einer stillen Eingabezeile.
    day.addEventListener('focus', () => {
      try { day.showPicker(); } catch { /* Fokus ohne Geste - dann eben nicht */ }
    });
  }

  const nameOf = { day: 'Tag', time: 'Uhrzeit' };

  function markField(field, show) {
    const label = field.closest('label');
    if (!label) return;
    label.classList.toggle('invalid', show);
    let message = label.querySelector('.field-error');
    if (show) {
      if (!message) {
        message = document.createElement('p');
        message.className = 'field-error';
        label.appendChild(message);
      }
      message.textContent = `${nameOf[field.name] || 'Angabe'} fehlt noch.`;
    } else if (message) {
      message.remove();
    }
  }

  timeField?.addEventListener('input', () => markField(timeField, false));

  // Hinweise erst nach dem Verlassen eines Felds, nicht beim Tippen.
  form?.querySelectorAll('input').forEach(field => {
    field.addEventListener('blur', () => { if (field.required) markField(field, !field.checkValidity()); });
    field.addEventListener('input', () => { if (field.checkValidity()) markField(field, false); });
  });

  // Der Knopf bleibt bedienbar: fehlt etwas, sagt er was und springt hin.
  submit?.addEventListener('click', event => {
    const missing = [...form.querySelectorAll('input')]
      .filter(field => field.required && (field.type === 'hidden' ? !field.value : !field.checkValidity()));
    if (!missing.length) { alertBox.hidden = true; return; }
    event.preventDefault();
    missing.forEach(field => markField(field, true));
    const names = missing.map(field => nameOf[field.name] || field.name);
    alertBox.hidden = false;
    alertBox.textContent = names.length === 1 ? `Es fehlt noch: ${names[0]}.` : `Es fehlen noch: ${names.join(', ')}.`;
    const first = missing[0];
    const target = first.type === 'hidden' ? first.closest('label').querySelector('button') : first;
    target.focus({ preventScroll: true });
    const box = target.getBoundingClientRect();
    scrollTo({ top: scrollY + box.top - window.innerHeight * 0.35, behavior: 'smooth' });
  });

})();
