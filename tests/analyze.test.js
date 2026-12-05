const { test, before, after } = require('node:test');
const assert = require('node:assert');
delete process.env.GEMINI_API_KEY;
process.env.RATE_LIMIT_PER_MIN = '1000';
const app = require('../server/server');

let server, base;
const realFetch = globalThis.fetch;
before(() => new Promise((r) => { server = app.listen(0, () => { base = `http://127.0.0.1:${server.address().port}`; r(); }); }));
after(() => { globalThis.fetch = realFetch; server.close(); });
const post = (message) => realFetch(base + '/api/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message }) });
const analyze = async (m) => (await post(m)).json();

test('health check and frontend load', async () => {
  assert.equal((await realFetch(base + '/health')).status, 200);
  const html = await (await realFetch(base + '/')).text();
  assert.match(html, /ScamSentry AI/);
  assert.equal((await realFetch(base + '/js/app.js')).status, 200);
  assert.equal((await realFetch(base + '/css/style.css')).status, 200);
});

const scams = {
  'fake bank KYC': 'Dear customer, your SBI account will be blocked today. Update your KYC immediately at http://sbi-kyc-update.xyz/login and enter your OTP.',
  'WhatsApp payment': 'Hi, new number. Urgent, please send Rs 15000 right now and don\'t tell Mom.',
  'fake courier': 'India Post: parcel held. Pay a redelivery fee of Rs 25 within 12 hours at https://bit.ly/indpost-fee or it will be returned.',
  'fraud job offer': 'Work from home! Earn Rs 5000 per day. Pay Rs 999 registration fee and contact us on WhatsApp to join today.',
  'investment offer': 'Join our VIP group. Guaranteed returns of 40% in 7 days. Deposit Rs 10000 today, last chance.',
  'OTP request': 'Your power will be cut tonight. Please share the OTP you just received to confirm payment.'
};
for (const [name, text] of Object.entries(scams)) {
  test(`scam detected: ${name}`, async () => {
    const r = await analyze(text);
    assert.notEqual(r.riskLevel, 'LOW RISK', JSON.stringify(r));
    assert.ok(r.riskScore >= 35);
    assert.equal(r.source, 'fallback');
    assert.ok(r.redFlags.length >= 1 && r.recommendations.length >= 1);
  });
}
test('hard scams are HIGH RISK', async () => {
  assert.equal((await analyze(scams['fake bank KYC'])).riskLevel, 'HIGH RISK');
  assert.equal((await analyze(scams['OTP request'])).riskLevel, 'HIGH RISK');
});
test('normal delivery notification is LOW RISK', async () => {
  const r = await analyze('Your order #48213 has been shipped and will arrive on Monday. Track it in the app under My Orders.');
  assert.equal(r.riskLevel, 'LOW RISK');
});
test('legitimate bank alert is LOW RISK', async () => {
  const r = await analyze('Rs 450.00 debited from A/c XX1234 on 03-Dec at a grocery store. If not you, call the number on the back of your card. Never share your OTP or PIN.');
  assert.equal(r.riskLevel, 'LOW RISK', JSON.stringify(r));
});
test('empty and whitespace message rejected', async () => {
  assert.equal((await post('')).status, 400);
  assert.equal((await post('   ')).status, 400);
  assert.equal((await post(123)).status, 400);
});
test('very long message rejected', async () => {
  assert.equal((await post('a'.repeat(2001))).status, 400);
});
test('oversized body rejected', async () => {
  assert.equal((await post('a'.repeat(20000))).status, 413);
});
test('HTML/script input is handled as plain data', async () => {
  const r = await analyze('<script>alert(1)</script> Click http://evil.xyz now urgent');
  assert.ok(typeof r.riskScore === 'number');
});
test('invalid JSON returns 400', async () => {
  const res = await realFetch(base + '/api/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad' });
  assert.equal(res.status, 400);
});

function stubGemini(impl) {
  globalThis.fetch = (url, opts) => (String(url).includes('generativelanguage.googleapis.com') ? impl(url, opts) : realFetch(url, opts));
}
test('Gemini success path is validated and labelled', async () => {
  process.env.GEMINI_API_KEY = 'test-key';
  stubGemini(async () => ({ ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: '```json\n{"riskScore":150,"summary":"Looks risky.","redFlags":["a"],"suspiciousPhrases":["x"],"recommendations":["b"]}\n```' }] } }] }) }));
  const r = await analyze('hello there');
  assert.equal(r.source, 'gemini');
  assert.equal(r.riskScore, 100);
  assert.equal(r.riskLevel, 'HIGH RISK');
});
test('Gemini malformed output falls back', async () => {
  stubGemini(async () => ({ ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: 'not json' }] } }] }) }));
  assert.equal((await analyze('hello')).source, 'fallback');
});
test('Gemini API failure falls back and is labelled', async () => {
  stubGemini(async () => ({ ok: false, status: 503, json: async () => ({}) }));
  assert.equal((await analyze('hello')).source, 'fallback');
  stubGemini(async () => { throw new Error('network down'); });
  assert.equal((await analyze('hello')).source, 'fallback');
  delete process.env.GEMINI_API_KEY;
});
