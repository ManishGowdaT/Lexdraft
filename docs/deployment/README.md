# Deployment and environment

Root render.yaml, server/Dockerfile, services/ocr-service/Dockerfile and .github/workflows/ci.yml are the authoritative definitions. Blueprint names are defaults; confirm actual URLs in the deployed environment.

server/src/start.ts holds readiness closed while migration deployment completes. Read the [migration recovery runbook](../CLIENT_INTAKE_MIGRATION_RECOVERY.md) before resolving a failed migration. Do not reset production or mark unknown migrations applied to bypass failures.

server/.env.example lists environment keys. Configure DATABASE_URL, JWT secrets, frontend origin, mail and enabled integrations. server/src/config/env.ts defines feature flags, defaults and validation. STORAGE_DRIVER chooses file storage; REDIS_URL and worker settings configure the queue.

Set backend OCR_SERVICE_URL to a reachable service. Its image listens on port 8000 with /health. RapidOCR initializes at startup; PaddleOCR is a fallback. Readable PDFs, DOCX and TXT use backend text extraction. VITE_API_URL is a frontend build variable; never put backend secrets in Vite variables.

The backend image includes LibreOffice and uses runtime fonts/master assets. The pinned Node version also appears in CI and package engines. Deployment definitions are unchanged by cleanup.

Use the current configuration and migration recovery runbook when preparing a deployment.
