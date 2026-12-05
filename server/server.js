require('dotenv').config();
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const analyzeRouter = require('./routes/analyze');
const { apiLimiter } = require('./middleware/limits');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // Render sits behind a proxy
app.use(helmet());
app.use(express.json({ limit: '16kb' }));
app.get('/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api', apiLimiter, analyzeRouter);
app.use(express.static(path.join(__dirname, '..', 'public')));
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request is too large.' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON.' });
  console.error('Unhandled error:', err.message);
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

module.exports = app;
if (require.main === module) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => {
    console.log(`ScamSentry AI running at http://localhost:${port}`);
    if (!process.env.GEMINI_API_KEY) console.warn('GEMINI_API_KEY not set: only the rule-based fallback will run.');
  });
}
