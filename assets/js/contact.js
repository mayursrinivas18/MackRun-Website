// Contact page: preselect "I'm a" from ?role=, route cards, submit to /api/contact
(function () {
  var form = document.getElementById('contact-form');
  if (!form) return;

  // Query-string values used across the site, mapped to the 8 role options
  var ROLE_ALIASES = {
    clinic: 'clinic', clinics: 'clinic', pt: 'clinic', therapist: 'clinic', physio: 'clinic',
    patient: 'patient', patients: 'patient',
    athlete: 'athlete', athletes: 'athlete', runner: 'athlete', runners: 'athlete',
    coach: 'coach', coaches: 'coach',
    team: 'team', teams: 'team', league: 'team',
    research: 'research', researcher: 'research',
    investor: 'investor', investors: 'investor',
    other: 'other'
  };

  function selectRole(key) {
    var value = ROLE_ALIASES[String(key || '').toLowerCase()];
    if (!value) return false;
    var radio = form.querySelector('input[name="role"][value="' + value + '"]');
    if (radio) radio.checked = true;
    return !!radio;
  }

  selectRole(new URLSearchParams(window.location.search).get('role'));

  // Route cards pick the matching role without reloading the page
  document.querySelectorAll('.contact-route[data-role]').forEach(function (link) {
    link.addEventListener('click', function (e) {
      if (!selectRole(link.dataset.role)) return;
      e.preventDefault();
      if (window.history && history.replaceState) {
        history.replaceState(null, '', '?role=' + link.dataset.role);
      }
      form.scrollIntoView({ behavior: 'smooth', block: 'start' });
      document.getElementById('f-name').focus({ preventScroll: true });
    });
  });

  // Submit to the Vercel function (native validation runs first)
  var status = document.getElementById('form-status');
  var submitBtn = form.querySelector('button[type="submit"]');
  var FALLBACK = 'Your message didn’t send. Try again, or email contact@mackrunlabs.com.';

  function show(message, state) {
    status.textContent = message;
    status.dataset.state = state;
  }

  // Result of a no-JavaScript post (the function redirects back here)
  var params = new URLSearchParams(window.location.search);
  if (params.get('sent')) show('Message sent. We’ll be in touch soon.', 'ok');
  else if (params.get('error')) show(FALLBACK, 'error');

  form.addEventListener('submit', function (e) {
    e.preventDefault();

    var data = {};
    new FormData(form).forEach(function (value, key) { data[key] = value; });

    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending…';
    show('', '');

    fetch(form.getAttribute('action'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(data)
    }).then(function (res) {
      if (res.status === 404 || res.status === 405 || res.status === 501) {
        // A plain static server (python -m http.server) has no /api route
        throw new Error('The form only sends on the deployed site. Locally, run "npx vercel dev" to test it.');
      }
      return res.json().catch(function () { return {}; }).then(function (body) {
        if (!res.ok || !body.ok) throw new Error(body.error ? body.error + ' Or email contact@mackrunlabs.com.' : FALLBACK);
        form.reset();
        show('Message sent. We’ll be in touch soon.', 'ok');
      });
    }).catch(function (err) {
      show(err && err.message && err.message !== 'Failed to fetch' ? err.message : FALLBACK, 'error');
    }).finally(function () {
      if (window.turnstile) turnstile.reset(); // tokens are single-use
      submitBtn.disabled = false;
      submitBtn.textContent = 'Send message';
    });
  });
})();
