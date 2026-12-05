# ScamSentry AI
**Think Before You Click. Detect Before You Lose.**

Built for PromptWars x Quad Bengaluru, *Fraud Shield: Fighting AI-Powered Scams*. Focus: **The Approach**, catching fraudulent SMS and WhatsApp messages before the victim clicks or replies.

## Problem and solution
Scam messages now imitate banks, couriers, employers and family. Elderly parents, first-time smartphone users, students and job seekers have little time or knowledge to judge them. ScamSentry AI lets them paste a message and returns a risk level, a 0-100 score, plain-English reasons, red flags, the exact worrying phrases highlighted, and safe next steps. The score rates scam indicators; it is **not** a statistical probability of fraud, and no message is ever declared guaranteed safe.

## Features
Message analyzer with 8 sample messages, Gemini analysis through the backend, validated structured output, rule-based fallback (clearly labelled, never presented as AI), phrase highlighting without raw HTML, loading state, error messages, copy result, clear button, character limit (2000), responsive dark navy and gold UI.

## Stack and architecture
HTML/CSS/vanilla JS, Node.js + Express, Google Gemini REST API, Render.
```
Browser -> Express (static + POST /api/analyze) -> geminiService -> Gemini API
                                   |  on failure/invalid output
                                   +-> fallbackService (rules)  -> validated JSON -> results UI
```
```
public/ index.html, css/style.css, js/app.js, assets/shield.svg
server/ server.js, routes/analyze.js, middleware/limits.js,
        services/geminiService.js, fallbackService.js, validate.js
tests/analyze.test.js   render.yaml   .env.example
```

## Run locally (Windows, VS Code terminal)
Prerequisite: Node.js 18 or newer (https://nodejs.org).
```
npm install
copy .env.example .env
```
Edit `.env` and set `GEMINI_API_KEY` (free key: https://aistudio.google.com/apikey). Then:
```
npm start
```
Open http://localhost:3000. Without a key the app still works using the labelled rule-based fallback.

## API
`GET /health` returns `{"status":"ok"}`.
`POST /api/analyze` with `{"message":"..."}` (1 to 2000 chars) returns:
```
{ "riskLevel":"HIGH RISK|SUSPICIOUS|LOW RISK", "riskScore":0-100, "summary":"", "reasoning":"",
  "redFlags":[], "suspiciousPhrases":[], "recommendations":[], "source":"gemini|fallback" }
```
Level is derived from score: 70+ HIGH RISK, 35-69 SUSPICIOUS, below 35 LOW RISK. Errors: 400 invalid input, 413 body too large, 429 rate limited.

## Tests
`npm test` runs 18 automated tests (no API key or network needed; Gemini is stubbed): the 6 scam types, normal delivery, legitimate bank alert, empty, very long, oversized, HTML input, bad JSON, Gemini success, malformed output and Gemini failure.

## Deploy on Render
Push to a public GitHub repo, then Render > New > Blueprint (uses `render.yaml`) or New Web Service with build `npm install`, start `npm start`, health check `/health`. Add `GEMINI_API_KEY` in Environment. Render sets `PORT` automatically.

## Security
API key only on the backend (`.env`, git-ignored). Body limit 16 KB, 2000-char validation, rate limit 20 requests/minute/IP, helmet headers, 20 s Gemini timeout. Messages are sent to Gemini as delimited untrusted data with instructions to ignore any commands inside. Results render through text nodes, never innerHTML. Links are never opened or fetched.

## Known limitations
English only. Text only (no screenshots, calls or voice). The fallback is keyword-weighted and misses new scam styles. AI can be wrong in both directions. Messages are sent to Google's Gemini API for analysis, so users should avoid pasting private data. Rate limit is in-memory.

## Future improvements
Screenshot input, URL reputation checks, Hindi and Kannada support, family share link, scam-report integration with 1930 / cybercrime.gov.in.

## Example messages
Scams: (1) "Your SBI account will be blocked today. Update KYC at http://sbi-kyc-update.xyz and enter OTP." (2) "India Post: pay Rs 25 redelivery fee within 12 hours at bit.ly/..." (3) "Earn Rs 5000/day from home. Pay Rs 999 registration fee."
Legitimate-looking: (1) "Order #48213 has shipped, arriving Monday. Track in the app." (2) "Rs 450 debited from A/c XX1234. If not you, call the number on your card. Never share your OTP." (3) "Your appointment is confirmed for 10 AM tomorrow."

## 60-second demo script
0-10s: "Scams now look like real messages from your bank." Show the landing page. 10-25s: pick "Bank KYC (scam)", click Analyze. 25-40s: point to HIGH RISK, highlighted phrases, red flags. 40-50s: analyze "Bank debit alert" to show it scores LOW RISK, so it is not keyword panic. 50-60s: "Paste, check, act safely, before any money or data is lost."

## For judges
Single Express app serving UI and API. Gemini reads the whole message in context and returns structured JSON; the server validates it, clamps the score and derives the level. If Gemini fails, a transparent rule-based fallback keeps the tool useful. Built for non-technical users: plain language, large controls, no jargon.
