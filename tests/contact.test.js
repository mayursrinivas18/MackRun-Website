// Tests for api/contact.js. Run from the repo root: node --test
// fetch is stubbed, so nothing reaches Cloudflare or Resend.
const test = require('node:test');
const assert = require('node:assert');
const handler = require('../api/contact.js');

const VALID = { name: 'Jane', email: 'jane@example.com', message: 'Hi', 'cf-turnstile-response': 'tok' };

function call(body, { turnstile = true } = {}) {
  const sent = [];
  global.fetch = async (url, opts) => {
    sent.push(url);
    if (url.includes('turnstile')) return { json: async () => ({ success: turnstile }) };
    return { ok: true, text: async () => '' };
  };
  return new Promise((resolve) => {
    const res = {
      status(s) { this.code = s; return this; },
      json(p) { resolve({ code: this.code, body: p, sent }); },
      setHeader() {}, end() {},
    };
    handler({ method: 'POST', headers: { accept: 'application/json' }, body }, res);
  });
}

test.beforeEach(() => {
  process.env.TURNSTILE_SECRET_KEY = 'secret';
  process.env.RESEND_API_KEY = 'key';
});

test('sends a valid message after Turnstile passes', async () => {
  const r = await call(VALID);
  assert.strictEqual(r.code, 200);
  assert.ok(r.sent.some((u) => u.includes('resend.com')));
});

test('rejects a missing Turnstile token without calling Cloudflare or Resend', async () => {
  const r = await call({ ...VALID, 'cf-turnstile-response': '' });
  assert.strictEqual(r.code, 400);
  assert.deepStrictEqual(r.sent, []);
});

test('rejects when Cloudflare says the token is bad', async () => {
  const r = await call(VALID, { turnstile: false });
  assert.strictEqual(r.code, 400);
  assert.ok(!r.sent.some((u) => u.includes('resend.com')));
});

test('rejects an invalid email', async () => {
  const r = await call({ ...VALID, email: 'not-an-email' });
  assert.strictEqual(r.code, 400);
  assert.ok(!r.sent.some((u) => u.includes('resend.com')));
});

test('honeypot hits get a fake success and no email', async () => {
  const r = await call({ ...VALID, _gotcha: 'bot' });
  assert.strictEqual(r.code, 200);
  assert.deepStrictEqual(r.sent, []);
});
