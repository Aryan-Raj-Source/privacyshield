# PrivacyShield — Smart Zero-Trust Personal Data Architecture

**Track:** SNH'26 Web Development | **Problem ID:** 03SNH-WD-03  
**Tagline:** *Your Data. Your Browser. Your Control.*

---

## 1. Problem Statement & Solution Overview

Traditional web applications transmit raw personal data to centralized servers for processing, creating unnecessary exposure, logging, and compliance risks.

**PrivacyShield** is a browser-first, zero-trust computation platform that:
1. Classifies sensitive attributes locally in the browser.
2. Evaluates a deterministic policy engine to route tasks across **LOCAL**, **HYBRID**, **REMOTE**, or **OFFLINE_FALLBACK** modes.
3. Strips direct identifiers and converts quantitative figures into coarse categorical bands before any remote request.
4. Enforces strict server-side Pydantic validation that rejects raw PII keys (`extra="forbid"`).
5. Reconstructs personalized, actionable insights in browser memory by combining remote cohort codes with locally held context.

---

## 2. Architecture Diagram

```
+-------------------------------------------------------------------+
|                        BROWSER (ZERO-TRUST)                       |
|                                                                   |
|  [Raw JSON Input] --> [Sensitivity Classifier (Rules + Heuristic)]|
|         |                             |                           |
|         v                             v                           |
|  [Local Compute Engine] <---> [Execution Decision Engine]         |
|   (DTI, Savings, Runway)       (LOCAL / HYBRID / REMOTE / OFFLINE)|
|         |                             |                           |
|         |                    (if HYBRID or REMOTE)                |
|         |                             v                           |
|         |              [Data Minimization Engine]                 |
|         |               (SHA-256 Pseudonym + Coarse Bands)        |
|         |                             |                           |
|         v                             v                           |
|  [Result Reconstruction] <--- [Instrumented Fetch / Offline Queue]|
|   (Personalized Output)               |                           |
+---------------------------------------|---------------------------+
                                        | HTTPS JSON (Minimized Only)
                                        v
+-------------------------------------------------------------------+
|                      FLASK BACKEND (STATELESS)                    |
|  POST /api/compute   -> Pydantic Strict Validation (No Raw PII)   |
|  POST /api/classify  -> Structural Entropy Metadata Classifier    |
|  GET  /api/health    -> Health & Zero-PII Policy Status           |
|  GET  /api/metrics   -> Aggregate-Only Counters                   |
+-------------------------------------------------------------------+
```

---

## 3. Technology Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Lucide React, Recharts
- **Local Processing & Persistence:** TypeScript engines, Web Crypto API (SHA-256 pseudonymization), IndexedDB, PWA Service Worker
- **Backend:** Python, Flask, Flask-CORS, Pydantic v2
- **Testing:** Vitest, React Testing Library, Pytest
- **Deployment:** Vercel

---

## 4. Core Engines

- **Sensitivity Classification (`classificationEngine.ts`):** Classifies fields into `PUBLIC`, `INTERNAL`, `PERSONAL`, `SENSITIVE`, and `HIGHLY_SENSITIVE`, clearly distinguishing `RULE_BASED` rules from `HEURISTIC_ML` entropy scoring.
- **Execution Decision Engine (`decisionEngine.ts`):** Evaluates sensitivity, task requirements, network status, local capability, and user consent to select `LOCAL`, `HYBRID`, `REMOTE`, or `OFFLINE_FALLBACK` with a full rule trace.
- **Data Minimization (`minimizationEngine.ts`):** Filters direct identifiers, buckets exact financial amounts, generates session pseudonyms via Web Crypto SHA-256, calculates byte reduction, and discloses residual re-identification risks.
- **Result Reconstruction (`reconstructionEngine.ts`):** Combines server recommendation codes and cohort benchmarks with local memory to produce personalized dollar targets without ever transmitting raw income, debt, or identity.
- **Offline & Connectivity (`orchestrator.ts`, `sw.js`, `storageService.ts`):** Supports offline local fallback and queues only minimized, consent-checked payloads in IndexedDB.

---

## 5. API Documentation

- `GET /api/health` — Returns service health and `zero_raw_pii_policy: true`.
- `GET /api/metrics` — Returns aggregate request counters (`pii_retained: false`).
- `POST /api/compute` — Accepts strictly minimized categorical features (`MinimizedFinancialFeatures`), rejects unexpected sensitive keys (`HTTP 422`), and returns cohort/actuarial scoring.
- `POST /api/classify` — Classifies structural field metadata (`entropy_score`, `value_type`, `has_digits`, `has_special_chars`).

---

## 6. Installation & Local Setup

### Backend
```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
# source .venv/bin/activate
pip install -r requirements.txt
python app.py
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

Copy `.env.example` to `.env` if customizing `VITE_API_BASE_URL`, `FLASK_PORT`, or `CORS_ORIGINS`.

---

## 7. Automated Testing

### Backend (Pytest)
```bash
backend\.venv\Scripts\pytest backend\tests\test_api.py -v
```

### Frontend (Vitest)
```bash
cd frontend
npm test
```

---

## 8. Security & Privacy Limitations

- **Minimization != Anonymity:** Coarse categorical brackets combined with `age_group` and `region_tier` carry residual re-identification risk if linked with external datasets.
- **Session Pseudonyms:** SHA-256 session pseudonyms prevent raw name/email transmission but allow intra-session correlation.
- **Production Hardening:** Production deployments should place the Flask API behind HTTPS/TLS, rate limiting, and authenticated session controls.
