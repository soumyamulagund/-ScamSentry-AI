const { levelFromScore } = require('./validate');

// Weighted signals: a verdict needs a combination of signals, not one keyword.
const SIGNALS = [
  { w: 70, flag: 'Asks for OTP, PIN, CVV or password', re: /\b(otp|pin|cvv|password|passcode)\b.{0,40}\b(share|send|enter|tell|reply|provide)\b|\b(share|send|enter|tell|reply|provide)\b.{0,40}\b(otp|pin|cvv|password)\b/i },
  { w: 22, flag: 'Contains a link to click', re: /https?:\/\/\S+|\b(?:www\.)\S+|\b\S+\.(?:xyz|top|click|info|live|in\.net|co\.in)\/?\S*/i },
  { w: 12, flag: 'Uses a shortened link', re: /\b(bit\.ly|tinyurl\.com|t\.co|cutt\.ly|rb\.gy|is\.gd)\/\S+/i },
  { w: 18, flag: 'Creates urgency or a deadline', re: /\b(immediately|urgent(ly)?|within \d+ ?(hours?|hrs?|minutes?|mins?)|today only|last chance|expires? (today|soon)|act now|right now)\b/i },
  { w: 20, flag: 'Threatens account block, suspension or legal action', re: /\b(blocked|suspend(ed)?|deactivated|frozen|legal action|arrest|police|cbi|warrant|penalty)\b/i },
  { w: 18, flag: 'Pushes a KYC or account update', re: /\b(kyc|pan (card )?(update|verification)|update your (account|details|pan))\b/i },
  { w: 18, flag: 'Asks you to pay a fee or send money', re: /\b(registration fee|processing fee|customs fee|pay (rs\.?|₹|inr)?\s?\d+|send (rs\.?|₹)?\s?\d+|deposit|transfer .{0,20}(rs|₹))\b|(rs\.?|₹)\s?\d[\d,]*\s?(fee|charges?)/i },
  { w: 18, flag: 'Promises unrealistic earnings or returns', re: /\b(guaranteed (returns?|profit)|double your money|earn (rs\.?|₹)?\s?\d[\d,]*\s?(per|a|\/)\s?(day|hour)|\d{2,}% (returns?|profit)|work from home.{0,40}(earn|salary))\b/i },
  { w: 14, flag: 'Claims to be a bank, government body or courier', re: /\b(sbi|hdfc|icici|axis bank|rbi|income tax|uidai|aadhaar|india post|fedex|dhl|bluedart|customs|trai)\b/i },
  { w: 12, flag: 'Asks you to keep it secret or not tell anyone', re: /\b(don'?t tell|do not tell|keep (this )?(confidential|secret)|do not inform)\b/i },
  { w: 12, flag: 'Unexpected prize, refund or lottery', re: /\b(you (have )?won|lottery|lucky draw|refund of|cashback of|claim your (prize|reward))\b/i },
  { w: 12, flag: 'Unknown sender asking you to pay or contact on WhatsApp/Telegram', re: /\b(whatsapp|telegram)\b.{0,50}\b(contact|join|message|apply)\b/i }
];
// Signals that lower the score (normal notifications), only when nothing risky is asked.
const CALMING = /\b(do not share (your )?(otp|pin)|never share|if not you|call the (number|helpline) on (the back of )?your card)\b/i;

// Warnings such as "never share your OTP" are protective, so remove them before matching.
const NEGATED = /\b(never|do not|don'?t|not)\s+(to\s+)?(share|send|tell|reveal|give)\b[^.!?]{0,40}/gi;

function analyzeWithRules(message) {
  const scan = message.replace(NEGATED, ' ');
  const hits = SIGNALS.filter((s) => s.re.test(scan));
  let score = hits.reduce((n, s) => n + s.w, 0);
  const combos = hits.length;
  if (combos >= 3) score += 10;
  if (combos >= 4) score += 10;
  if (CALMING.test(message) && !hits.some((h) => h.w >= 30)) score -= 10;
  score = Math.max(0, Math.min(100, score));
  const riskLevel = levelFromScore(score);
  const phrases = [];
  for (const s of hits) {
    const m = scan.match(s.re);
    if (m && m[0].trim().length > 2 && m[0].length <= 80) phrases.push(m[0].trim());
  }
  const recs = ['Do not click any link in this message.', 'Never share your OTP, PIN, CVV or password with anyone.'];
  if (riskLevel !== 'LOW RISK') recs.push('Contact your bank or the company using the number on its official website or your card, not this message.', 'Show this message to a trusted family member before doing anything.');
  else recs.push('If you are unsure, check directly with the company through its official app or website.');
  const summary = riskLevel === 'HIGH RISK'
    ? 'This message shows several common scam patterns. Treat it as dangerous.'
    : riskLevel === 'SUSPICIOUS'
      ? 'This message shows some scam warning signs. Be careful and verify before acting.'
      : 'This message shows few scam warning signs, but no message can be guaranteed safe.';
  return {
    riskLevel, riskScore: score, summary,
    reasoning: hits.length
      ? `The rule-based check found ${hits.length} warning sign(s) and combined them into a score of ${score}.`
      : 'The rule-based check found none of the common scam warning signs it looks for. It can miss new scam styles.',
    redFlags: hits.map((h) => h.flag),
    suspiciousPhrases: [...new Set(phrases)].slice(0, 10),
    recommendations: recs,
    source: 'fallback'
  };
}
module.exports = { analyzeWithRules };
