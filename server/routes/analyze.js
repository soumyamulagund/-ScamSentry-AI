const express = require('express');
const { analyzeWithGemini } = require('../services/geminiService');
const { analyzeWithRules } = require('../services/fallbackService');
const router = express.Router();
const MAX_LEN = 2000;

router.post('/analyze', async (req, res) => {
  const message = req.body && req.body.message;
  if (typeof message !== 'string' || !message.trim()) return res.status(400).json({ error: 'Please paste a message to analyze.' });
  if (message.length > MAX_LEN) return res.status(400).json({ error: `Message is too long. Limit is ${MAX_LEN} characters.` });
  const text = message.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim();
  try {
    return res.json(await analyzeWithGemini(text));
  } catch (err) {
    console.warn('Gemini unavailable, using rule-based fallback:', err.message);
    return res.json(analyzeWithRules(text));
  }
});
module.exports = router;
