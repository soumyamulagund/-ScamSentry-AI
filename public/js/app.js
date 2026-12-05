(function () {
  'use strict';
  const SAMPLES = [
    { label: 'Bank KYC (scam)', text: 'Dear customer, your SBI account will be blocked today. Update your KYC immediately at http://sbi-kyc-update.xyz/login and enter your OTP to avoid suspension.' },
    { label: 'WhatsApp payment (scam)', text: 'Hi, this is Rohan, I changed my number. I am in an urgent situation, please send Rs 15000 to this UPI id right now and don\'t tell Mom. I will return it tomorrow.' },
    { label: 'Courier fee (scam)', text: 'India Post: Your parcel is held due to incomplete address. Pay a redelivery fee of Rs 25 within 12 hours at https://bit.ly/indpost-fee or it will be returned.' },
    { label: 'Job offer (scam)', text: 'Work from home! Earn Rs 5000 per day by liking videos. No experience needed. Pay Rs 999 registration fee and contact us on WhatsApp to join today.' },
    { label: 'Investment (scam)', text: 'Join our VIP stock group. Guaranteed returns of 40% in 7 days. Deposit minimum Rs 10000 today, limited seats, last chance.' },
    { label: 'OTP request (scam)', text: 'This is the electricity office. Your power will be cut tonight. Please share the OTP you just received to confirm your bill payment.' },
    { label: 'Normal delivery', text: 'Your order #48213 has been shipped and will arrive on Monday. Track it in the app under My Orders.' },
    { label: 'Bank debit alert', text: 'Rs 450.00 debited from A/c XX1234 on 03-Dec at a grocery store. If not you, call the number on the back of your card. Never share your OTP or PIN.' }
  ];
  const $ = (id) => document.getElementById(id);
  const msg = $('msg'), sample = $('sample'), err = $('err'), result = $('result'), loading = $('loading'), btn = $('analyze');
  let last = null, lastText = '';

  SAMPLES.forEach((s, i) => { const o = document.createElement('option'); o.value = i; o.textContent = s.label; sample.appendChild(o); });
  sample.addEventListener('change', () => { if (sample.value !== '') { msg.value = SAMPLES[sample.value].text; update(); hideResult(); } });
  msg.addEventListener('input', update);
  function update() { $('count').textContent = msg.value.length + ' / 2000'; err.textContent = ''; }
  $('clear').addEventListener('click', () => { msg.value = ''; sample.value = ''; update(); hideResult(); msg.focus(); });
  $('menuBtn').addEventListener('click', (e) => { const n = $('nav'); const o = n.classList.toggle('open'); e.currentTarget.setAttribute('aria-expanded', o); });
  document.querySelectorAll('nav a').forEach((a) => a.addEventListener('click', () => $('nav').classList.remove('open')));
  function hideResult() { result.hidden = true; result.textContent = ''; last = null; }

  btn.addEventListener('click', async () => {
    const text = msg.value.trim();
    if (!text) { err.textContent = 'Please paste a message first.'; msg.focus(); return; }
    if (text.length > 2000) { err.textContent = 'Message is too long (max 2000 characters).'; return; }
    hideResult(); btn.disabled = true; loading.hidden = false;
    try {
      const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 30000);
      const res = await fetch('/api/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: text }), signal: ctrl.signal });
      clearTimeout(t);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'The check failed. Please try again.');
      last = data; lastText = text; render(data, text);
    } catch (e) {
      err.textContent = e.name === 'AbortError' ? 'The request took too long. Please try again.' : (e.message || 'Could not reach the server.');
    } finally { btn.disabled = false; loading.hidden = true; }
  });

  function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function list(title, items) {
    if (!items || !items.length) return;
    result.appendChild(el('h3', null, title));
    const ul = el('ul'); items.forEach((i) => ul.appendChild(el('li', null, i))); result.appendChild(ul);
  }
  // Builds the message with matching phrases wrapped in <mark>, using text nodes only (no innerHTML).
  function highlighted(text, phrases) {
    const box = el('div', 'msgbox');
    const lower = text.toLowerCase(); const spans = [];
    (phrases || []).forEach((p) => { const q = p.toLowerCase(); let i = lower.indexOf(q); if (i >= 0 && q.length > 2) spans.push([i, i + q.length]); });
    spans.sort((a, b) => a[0] - b[0]);
    let pos = 0;
    spans.forEach(([s, e]) => { if (s < pos) return; if (s > pos) box.appendChild(document.createTextNode(text.slice(pos, s))); box.appendChild(el('mark', null, text.slice(s, e))); pos = e; });
    box.appendChild(document.createTextNode(text.slice(pos)));
    return box;
  }
  function render(d, text) {
    const color = d.riskLevel === 'HIGH RISK' ? 'var(--red)' : d.riskLevel === 'SUSPICIOUS' ? 'var(--amber)' : 'var(--green)';
    result.textContent = ''; result.style.setProperty('--c', color);
    const v = el('div', 'verdict'); v.appendChild(el('div', 'lvl', d.riskLevel));
    const sc = el('div', 'score'); sc.appendChild(el('b', null, String(d.riskScore))); sc.appendChild(el('small', null, 'out of 100')); v.appendChild(sc);
    result.appendChild(v);
    const bar = el('div', 'bar'); const fill = el('i'); bar.appendChild(fill); result.appendChild(bar);
    requestAnimationFrame(() => { fill.style.width = d.riskScore + '%'; });
    result.appendChild(el('p', null, d.summary));
    if (d.reasoning) { result.appendChild(el('h3', null, 'Why this rating')); result.appendChild(el('p', null, d.reasoning)); }
    list('Red flags found', d.redFlags);
    result.appendChild(el('h3', null, 'Your message, with worrying phrases marked'));
    result.appendChild(highlighted(text, d.suspiciousPhrases));
    list('What to do now', d.recommendations);
    const fb = d.source === 'fallback';
    result.appendChild(el('span', 'badge' + (fb ? ' fb' : ''), fb ? 'Rule-based check (AI was unavailable). Less thorough than AI analysis.' : 'Analyzed by Google Gemini AI'));
    result.appendChild(el('p', 'fine', 'The score rates warning signs. It is not a probability of fraud, and no message can be guaranteed safe.'));
    const copy = el('button', 'btn ghost', 'Copy result'); copy.type = 'button'; copy.style.marginTop = '12px';
    copy.addEventListener('click', async () => {
      const t = ['ScamSentry AI result', d.riskLevel + ' (score ' + d.riskScore + '/100)', d.summary, '', 'Red flags:', ...(d.redFlags || []).map((x) => '- ' + x), '', 'What to do:', ...(d.recommendations || []).map((x) => '- ' + x)].join('\n');
      try { await navigator.clipboard.writeText(t); copy.textContent = 'Copied'; } catch (_) { copy.textContent = 'Copy not available'; }
      setTimeout(() => { copy.textContent = 'Copy result'; }, 2000);
    });
    result.appendChild(copy);
    result.hidden = false; result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
})();
