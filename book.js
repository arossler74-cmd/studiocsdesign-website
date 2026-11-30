/* Book a consultation — form behaviour. Vanilla JS, no dependencies.

   Two keys turn on the two services; both are public by design (they go in the page) and are
   locked to this site where they are created:

   1. WEB3FORMS_KEY — sends each request to the studio's inbox as an email.
      Create it at https://web3forms.com with the studio address; the key arrives by email.
      Until it is set, "Send request" opens the visitor's own email app with everything filled in.

   2. MAPS_KEY — suggests addresses as the visitor types (Google Places).
      Google Cloud console → APIs & Services: enable "Maps JavaScript API" and "Places API (New)",
      create an API key, restrict it to the websites https://www.studiocsdesign.com/* and
      https://studiocsdesign.com/* and to those two APIs. Until it is set, the address is typed by hand. */
(() => {
  'use strict';

  const WEB3FORMS_KEY = '89ac7c63-513a-47c1-8a86-6acfc68cd24d';
  const MAPS_KEY = 'AIzaSyDOir1uLTR2PYqPQTP-gYndNO2bU7DZkUM';
  const STUDIO_EMAIL = 'contact@studiocsdesign.com';

  const $ = (s, r = document) => r.querySelector(s);
  const form = $('#bookForm'), msg = $('#formMsg'), btn = form.querySelector('button[type=submit]');

  /* ─── Validation: checked on submit, then live on each field the visitor corrects ─── */
  const NEED = {
    first_name: 'Please add your first name.',
    last_name: 'Please add your last name.',
    email: 'Please add an email address I can reply to.',
    phone: 'Please add a phone number.',
    street: 'Please add the street address of the home.',
    city: 'Please add the city.',
    state: 'Required.',
    zip: 'Required.',
    project_type: 'Please choose one.'
  };
  function check(name) {
    const els = form.elements[name], field = (els.length && !els.tagName ? els[0] : els).closest('.field');
    let bad = '';
    if (name === 'project_type') bad = form.querySelector('input[name=project_type]:checked') ? '' : NEED[name];
    else {
      const v = els.value.trim();
      if (!v) bad = NEED[name];
      else if (name === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) bad = 'That email address does not look complete.';
      else if (name === 'phone' && v.replace(/\D/g, '').length < 7) bad = 'That phone number looks too short.';
      else if (name === 'zip' && !/^\d{5}(-\d{4})?$/.test(v) && form.elements.state.value.trim().length <= 2) bad = '5 digits.';
    }
    let err = field.querySelector('.err');
    field.classList.toggle('is-bad', !!bad);
    const target = name === 'project_type' ? field.querySelector('.chips') : els;
    if (bad) {
      if (!err) { err = document.createElement('p'); err.className = 'err'; err.id = 'err-' + name; field.appendChild(err); }
      err.textContent = bad;
      target.setAttribute('aria-invalid', 'true'); target.setAttribute('aria-describedby', err.id);
    } else {
      err && err.remove();
      target.removeAttribute('aria-invalid'); target.removeAttribute('aria-describedby');
    }
    return !bad;
  }
  let tried = false;
  form.addEventListener('input', e => { if (tried && NEED[e.target.name]) check(e.target.name); });
  form.addEventListener('change', e => { if (tried && NEED[e.target.name]) check(e.target.name); });

  /* phone: (949) 555-0123 as it is typed, for US numbers */
  form.elements.phone.addEventListener('input', e => {
    const el = e.target, d = el.value.replace(/\D/g, '');
    if (el.value.trim().startsWith('+') || d.length > 10) return;
    if (e.inputType && e.inputType.startsWith('delete')) return;
    el.value = d.length < 4 ? d : d.length < 7 ? '(' + d.slice(0, 3) + ') ' + d.slice(3) : '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6);
  });

  /* ─── Submit ─── */
  const val = n => (form.elements[n] && form.elements[n].value || '').trim();
  function collect() {
    const type = form.querySelector('input[name=project_type]:checked');
    const address = [val('street') + (val('unit') ? ', ' + val('unit') : ''), val('city'), (val('state') + ' ' + val('zip')).trim()].filter(Boolean).join(', ');
    return {
      'Name': val('first_name') + ' ' + val('last_name'),
      'Email': val('email'),
      'Phone': val('phone'),
      'Address': address,
      'Project': type ? type.value : '',
      'Start': val('timeline'),
      'Heard about the studio': val('referral'),
      'About the home': val('message')
    };
  }
  function done(viaEmailApp) {
    const first = val('first_name');
    $('#doneName').textContent = first ? ', ' + first : '';
    if (viaEmailApp) $('#doneText').textContent = 'Your email app should now be open with your request written out. Press send there, and Cybelle will be in touch within two business days.';
    form.hidden = true;
    const d = $('#done'); d.hidden = false; d.focus({ preventScroll: true });
    const top = $('.book-card').getBoundingClientRect().top + scrollY - 110;
    if (scrollY > top) scrollTo({ top, behavior: 'smooth' });
  }
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (form.elements.botcheck.value) return;                       // a bot filled the hidden field
    tried = true;
    const ok = Object.keys(NEED).map(check).every(Boolean);
    if (!ok) {
      msg.textContent = 'A few details are missing; they are marked above.'; msg.classList.add('is-bad');
      const first = form.querySelector('[aria-invalid="true"]');
      first && (first.matches('.chips') ? first.querySelector('input') : first).focus();
      return;
    }
    msg.classList.remove('is-bad');
    const data = collect();

    if (!WEB3FORMS_KEY) {                                          // no sending service yet: hand over to the email app
      const body = Object.entries(data).filter(([, v]) => v).map(([k, v]) => k + ': ' + v).join('\n');
      location.href = 'mailto:' + STUDIO_EMAIL + '?subject=' + encodeURIComponent('Consultation request — ' + data['Name']) + '&body=' + encodeURIComponent(body);
      setTimeout(() => done(true), 400);
      return;
    }

    btn.disabled = true; btn.querySelector('span').textContent = 'Sending…'; msg.textContent = '';
    try {
      const res = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(Object.assign({
          access_key: WEB3FORMS_KEY,
          subject: 'Consultation request — ' + data['Name'],
          from_name: 'studiocsdesign.com',
          email: data['Email'],                                    // replies go straight to the visitor
          botcheck: ''
        }, data))
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok || out.success === false) throw new Error(out.message || res.status);
      done(false);
    } catch (err) {
      btn.disabled = false; btn.querySelector('span').textContent = 'Send request';
      msg.classList.add('is-bad');
      msg.innerHTML = 'Something went wrong sending your request. Please try again, or write to <a href="mailto:' + STUDIO_EMAIL + '">' + STUDIO_EMAIL + '</a>.';
    }
  });

  /* ─── Address suggestions (Google Places API, New) ───
     Our own list under the field, so it matches the page; the script loads the first time the
     field is focused. Choosing a suggestion fills street, city, state and ZIP. */
  const street = form.elements.street, list = $('#addrList');
  if (!MAPS_KEY) return;
  let places = null, token = null, items = [], active = -1, timer = 0, seq = 0;
  function loadMaps() {
    if (loadMaps.p) return loadMaps.p;
    return (loadMaps.p = new Promise((res, rej) => {
      window.__mapsReady = res;
      const s = document.createElement('script');
      s.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(MAPS_KEY) + '&loading=async&callback=__mapsReady';
      s.async = true; s.onerror = rej; document.head.appendChild(s);
    }).then(() => google.maps.importLibrary('places')).then(lib => { places = lib; token = new lib.AutocompleteSessionToken(); }));
  }
  street.addEventListener('focus', () => { loadMaps().catch(() => {}); }, { once: true });

  function close() { list.hidden = true; list.innerHTML = ''; street.setAttribute('aria-expanded', 'false'); street.removeAttribute('aria-activedescendant'); items = []; active = -1; }
  function mark(i) {
    active = i;
    [...list.querySelectorAll('li[role=option]')].forEach((li, k) => li.setAttribute('aria-selected', String(k === i)));
    if (i >= 0) street.setAttribute('aria-activedescendant', 'addr-' + i); else street.removeAttribute('aria-activedescendant');
  }
  async function suggest() {
    const q = street.value.trim(), my = ++seq;
    if (q.length < 3) return close();
    try {
      await loadMaps();
      const { suggestions } = await places.AutocompleteSuggestion.fetchAutocompleteSuggestions({ input: q, sessionToken: token, includedRegionCodes: ['us'] });
      if (my !== seq) return;                                       // a newer keystroke won
      items = suggestions.map(s => s.placePrediction).filter(Boolean).slice(0, 5);
      if (!items.length) return close();
      list.innerHTML = items.map((p, i) =>
        '<li role="option" id="addr-' + i + '" aria-selected="false" data-i="' + i + '">' + esc(p.mainText ? p.mainText.text : p.text.text) +
        (p.secondaryText ? '<small>' + esc(p.secondaryText.text) + '</small>' : '') + '</li>').join('') +
        '<li class="powered" aria-hidden="true">powered by Google</li>';
      list.hidden = false; street.setAttribute('aria-expanded', 'true'); active = -1;
    } catch (_) { close(); }
  }
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  async function pick(i) {
    const p = items[i]; if (!p) return;
    close();
    try {
      const place = p.toPlace();
      await place.fetchFields({ fields: ['addressComponents'] });
      const get = (type, short) => { const c = (place.addressComponents || []).find(c => c.types.includes(type)); return c ? (short ? c.shortText : c.longText) : ''; };
      const num = get('street_number'), route = get('route');
      street.value = [num, route].filter(Boolean).join(' ') || (p.mainText ? p.mainText.text : street.value);
      const set = (n, v) => { if (v) { form.elements[n].value = v; if (tried) check(n); } };
      set('city', get('locality') || get('sublocality') || get('postal_town') || get('administrative_area_level_3'));
      set('state', get('administrative_area_level_1', true));
      set('zip', get('postal_code'));
      if (tried) check('street');
      token = new places.AutocompleteSessionToken();                // a new session after each choice
      form.elements.unit.focus();
    } catch (_) {
      street.value = p.text ? p.text.text : street.value;
    }
  }
  street.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(suggest, 180); });
  street.addEventListener('keydown', e => {
    if (list.hidden) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); mark(Math.min(items.length - 1, active + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); mark(Math.max(0, active - 1)); }
    else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); pick(active); }
    else if (e.key === 'Escape') close();
  });
  list.addEventListener('mousedown', e => e.preventDefault());       // keep focus in the field
  list.addEventListener('click', e => { const li = e.target.closest('li[data-i]'); if (li) pick(+li.dataset.i); });
  street.addEventListener('blur', () => setTimeout(close, 120));
})();
