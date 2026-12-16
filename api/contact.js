// Vercel serverless function: POST /api/contact
// Receives the contact form and emails it through Resend (https://resend.com).
//
// Environment variables (Vercel → Project → Settings → Environment Variables):
//   RESEND_API_KEY  required. API key from Resend.
//   CONTACT_TO      optional. Where messages go. Default: contact@mackrunlabs.com
//   CONTACT_FROM    optional. Sender shown in the inbox; its domain must be verified
//                   in Resend. Default: MackRun website <website@mackrunlabs.com>

const ROLES = {
  clinic: 'Physical therapist or clinic',
  patient: 'Patient',
  athlete: 'Athlete',
  coach: 'Coach',
  team: 'Sports team or league',
  research: 'Researcher',
  investor: 'Investor',
  other: 'Something else',
};

const LIMITS = { name: 200, email: 320, organization: 200, message: 5000 };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Single-line fields: trim and strip control characters/newlines
function line(value) {
  return String(value == null ? '' : value).replace(/[\u0000-\u001f\u007f]+/g, ' ').trim();
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function parseBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch (_) {
      return Object.fromEntries(new URLSearchParams(req.body));
    }
  }
  return {};
}

// Cloudflare Turnstile: confirm the widget's token server-side so direct POSTs fail.
// shortcut: with no TURNSTILE_SECRET_KEY set the check is skipped (so deploying before setup
// doesn't break the form); once the key is in Vercel it is enforced.
async function passesTurnstile(token, req) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    console.warn('contact: TURNSTILE_SECRET_KEY is not set; skipping bot check');
    return true;
  }
  if (!token) return false;
  try {
    const params = new URLSearchParams({ secret, response: String(token) });
    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    if (ip) params.set('remoteip', ip);
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: params });
    const result = await r.json();
    if (!result.success) console.warn('contact: Turnstile rejected', result['error-codes']);
    return result.success === true;
  } catch (err) {
    console.error('contact: Turnstile verify failed', err);
    return false;
  }
}

// JSON for the page's script; a redirect back to the form for no-JS posts
function reply(req, res, status, payload) {
  const wantsJson = String(req.headers.accept || '').includes('application/json');
  if (wantsJson) return res.status(status).json(payload);
  res.setHeader('Location', payload.ok ? '/contact/?sent=1#contact-form' : '/contact/?error=1#contact-form');
  return res.status(303).end();
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Use POST.' });
  }

  const body = parseBody(req);

  // Honeypot: real people never fill this hidden field. Pretend it worked.
  if (line(body._gotcha)) return reply(req, res, 200, { ok: true });

  if (!(await passesTurnstile(body['cf-turnstile-response'], req))) {
    return reply(req, res, 400, { ok: false, error: 'Please complete the human check and try again.' });
  }

  const name = line(body.name);
  const email = line(body.email);
  const organization = line(body.organization);
  const message = String(body.message == null ? '' : body.message).trim();
  const role = Object.prototype.hasOwnProperty.call(ROLES, body.role) ? body.role : 'other';

  const errors = [];
  if (!name) errors.push('Add your name.');
  if (!EMAIL_RE.test(email)) errors.push('Add a valid email address.');
  if (!message) errors.push('Add a message.');
  if (name.length > LIMITS.name || email.length > LIMITS.email ||
      organization.length > LIMITS.organization || message.length > LIMITS.message) {
    errors.push('One of the fields is too long.');
  }
  if (errors.length) return reply(req, res, 400, { ok: false, error: errors.join(' ') });

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error('contact: RESEND_API_KEY is not set');
    return reply(req, res, 500, { ok: false, error: 'The form is not configured yet.' });
  }

  const to = process.env.CONTACT_TO || 'contact@mackrunlabs.com';
  const from = process.env.CONTACT_FROM || 'MackRun website <website@mackrunlabs.com>';
  const roleLabel = ROLES[role];

  const rows = [
    ['Name', name],
    ['Email', email],
    ['Organization', organization || '—'],
    ["I'm a", roleLabel],
  ];
  const text = rows.map(([k, v]) => `${k}: ${v}`).join('\n') + `\n\n${message}\n`;
  const html =
    '<table style="font:14px/1.5 -apple-system,Segoe UI,sans-serif;border-collapse:collapse">' +
    rows.map(([k, v]) =>
      `<tr><td style="padding:2px 16px 2px 0;color:#76696B">${escapeHtml(k)}</td><td>${escapeHtml(v)}</td></tr>`).join('') +
    '</table>' +
    `<p style="font:15px/1.6 -apple-system,Segoe UI,sans-serif;white-space:pre-wrap;margin-top:20px">${escapeHtml(message)}</p>`;

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: email,
        subject: `Website: ${roleLabel} — ${name}`.slice(0, 200),
        text,
        html,
      }),
    });
    if (!response.ok) {
      console.error('contact: Resend responded', response.status, await response.text());
      return reply(req, res, 502, { ok: false, error: 'The message could not be sent.' });
    }
  } catch (err) {
    console.error('contact: request to Resend failed', err);
    return reply(req, res, 502, { ok: false, error: 'The message could not be sent.' });
  }

  return reply(req, res, 200, { ok: true });
};
