const LEVELS = ['HIGH RISK', 'SUSPICIOUS', 'LOW RISK'];
const levelFromScore = (s) => (s >= 70 ? 'HIGH RISK' : s >= 35 ? 'SUSPICIOUS' : 'LOW RISK');
const strList = (v, max, len) =>
  (Array.isArray(v) ? v : []).filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim().slice(0, len)).slice(0, max);

// Returns a clean result object, or throws if the model output is unusable.
function normalizeResult(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('Result is not an object');
  const score = Math.round(Number(raw.riskScore));
  if (!Number.isFinite(score)) throw new Error('Missing riskScore');
  const riskScore = Math.min(100, Math.max(0, score));
  // Level is always derived from the score so the two can never disagree.
  const riskLevel = levelFromScore(riskScore);
  if (typeof raw.summary !== 'string' || !raw.summary.trim()) throw new Error('Missing summary');
  return {
    riskLevel, riskScore,
    summary: raw.summary.trim().slice(0, 600),
    reasoning: typeof raw.reasoning === 'string' ? raw.reasoning.trim().slice(0, 800) : '',
    redFlags: strList(raw.redFlags, 10, 200),
    suspiciousPhrases: strList(raw.suspiciousPhrases, 10, 200),
    recommendations: strList(raw.recommendations, 8, 250)
  };
}
module.exports = { normalizeResult, levelFromScore, LEVELS };
