# 🚀 LexDraft — Render Deployment Guide

This guide provides step-by-step instructions and exact parameters for deploying **LexDraft** (Frontend, Express Backend, and PostgreSQL Database) on **[Render.com](https://render.com)**.

---

## 🛠️ Method 1: Automatic Blueprint Deployment (Recommended — 1 Click)

LexDraft includes a pre-configured `render.yaml` blueprint file in the repository root.

1. Push your repository to **GitHub / GitLab**.
2. Log into your **[Render Dashboard](https://dashboard.render.com)**.
3. Click **New +** → **Blueprint**.
4. Connect your GitHub repository.
5. Render will automatically detect `render.yaml` and provision:
   - **PostgreSQL Database** (`lexdraft-db`)
   - **Backend Web Service** (`lexdraft-backend`)
   - **Frontend Static Site** (`lexdraft-frontend`)
6. Enter backend secrets (Gemini, Grok, legacy Groq, and the Gmail SMTP password) when prompted in the UI, then click **Apply**. Keep mail credentials in the backend environment only.

---

## 📋 Method 2: Manual Step-by-Step Dashboard Setup

If you prefer configuring each service manually in the Render UI, follow the 3 steps below.

---

### Step 1: Create PostgreSQL Database

1. On the Render Dashboard, click **New +** → **PostgreSQL**.
2. Fill in the required fields:

| Field | Exact Value |
|---|---|
| **Name** | `lexdraft-db` |
| **Database** | `lex_draft` |
| **User** | `lexdraft_user` |
| **Region** | Select closest region (e.g., *Singapore / Oregon / Frankfurt*) |
| **Instance Type** | Free / Starter |

3. Click **Create Database**.
4. Once created, copy the **Internal Database URL** (e.g., `postgresql://lexdraft_user:password@dpg-...-a/lex_draft`).

---

### Step 2: Create Backend Web Service (Node.js API)

1. Click **New +** → **Web Service**.
2. Connect your GitHub repository.
3. Fill in the exact fields:

| Field Name | Value to Fill |
|---|---|
| **Name** | `lexdraft-backend` |
| **Language** | `Node` |
| **Root Directory** | `server` |
| **Build Command** | `npm install && npx prisma generate && npx prisma migrate deploy && npm run build` |
| **Start Command** | `npm run start` |
| **Instance Type** | Free / Starter |

4. Scroll to **Environment Variables** and add:

| Key | Value / Instructions |
|---|---|
| `NODE_ENV` | `production` |
| `PORT` | `10000` |
| `DATABASE_URL` | *Paste your Render Internal Database URL from Step 1* |
| `JWT_ACCESS_SECRET` | *Random string (e.g. `lexdraft_prod_access_secret_89237482`)* |
| `JWT_REFRESH_SECRET` | *Random string (e.g. `lexdraft_prod_refresh_secret_89237482`)* |
| `ALLOWED_ORIGIN` | `https://lexdraft-frontend.onrender.com` |
| `APP_BASE_URL` | `https://lexdraft-backend.onrender.com` |
| `GROQ_API_KEY` | *Your Groq API Key* |
| `GEMINI_API_KEY` | *Your Gemini API Key* |
| `GROK_API_KEY` | *Your xAI Grok API Key used by PDF-template classification fallback* |
| `GEMINI_MODEL` | Optional; defaults to `gemini-3.6-flash` |
| `GROK_MODEL` | Optional; defaults to `grok-2-latest` |
| `GROK_BASE_URL` | Optional; defaults to `https://api.x.ai/v1` |
| `REDIS_URL` | Linked from the `lexdraft-redis` Render Key Value service by `render.yaml` |
| `TEMPLATE_QUEUE_NAME` | `lexdraft-template-processing` |
| `CLASSIFICATION_MODE` | `mock` by default; use `live` only for intentional real-provider classification |
| `RUN_TEMPLATE_WORKER` | `true` for the co-located BullMQ worker |
| `STORAGE_DRIVER` | `database` for Postgres-backed immutable PDF assets |
| `OCR_SERVICE_URL` | `https://lexdraft-ocr.onrender.com` |
| `GEMINI_TRANSLATION_API_KEY` | *Your Gemini API Key* |
| `MAIL_PROVIDER` | `smtp` |
| `SMTP_HOST` | `smtp.gmail.com` |
| `SMTP_PORT` | `587` |
| `SMTP_SECURE` | `false` (STARTTLS) |
| `SMTP_FROM` | `ellipsonicinfra@gmail.com` |
| `SMTP_USER` | `ellipsonicinfra@gmail.com` |
| `SMTP_PASS` | *Gmail App Password stored as a backend secret; never commit it* |
| `SMTP_FROM_NAME` | Optional; defaults to `LexDraft Legal Workflow` |

5. Click **Create Web Service**. Wait for the build to finish.
   - Your backend will be live at `https://lexdraft-backend.onrender.com`.

---

### OCR sidecar configuration

The OCR service is deployed separately from the Node backend. Its current
configuration is defined in `render.yaml`:

| Key | Value / Instructions |
|---|---|
| `PADDLEOCR_LANG` | `en` |
| `OCR_MIN_CONFIDENCE` | Optional; defaults to `0.50` in `services/ocr-service/main.py` |

RapidOCR is the primary OCR engine and PaddleOCR is a lazy fallback. OCR does
not call Gemini, Grok, or Groq.

### Step 3: Create Frontend Static Site (React App)

1. Click **New +** → **Static Site**.
2. Connect your GitHub repository.
3. Fill in the exact fields:

| Field Name | Value to Fill |
|---|---|
| **Name** | `lexdraft-frontend` |
| **Root Directory** | *(Leave blank)* |
| **Build Command** | `npm install && npm run build` |
| **Publish Directory** | `dist` |

4. Add the following **Environment Variable**:

| Key | Value |
|---|---|
| `VITE_API_URL` | `https://lexdraft-backend.onrender.com/api` *(replace with your backend URL)* |

5. Scroll down to **Redirects / Rewrites** section and add SPA routing rule:
   - **Source**: `/*`
   - **Destination**: `/index.html`
   - **Action**: `Rewrite`

6. Click **Create Static Site**.

---

## 🔍 Verification

Once deployment completes:
1. Open your frontend URL: `https://lexdraft-frontend.onrender.com`.
2. Test user signup/login, document creation wizard, document vault, and settings.
3. Check backend health log: `https://lexdraft-backend.onrender.com/api/health`.
