# Deployment and environment

Root render.yaml, server/Dockerfile, services/ocr-service/Dockerfile and .github/workflows/ci.yml are the authoritative definitions. Blueprint names are defaults; confirm actual URLs in the deployed environment.

server/src/start.ts holds readiness closed while migration deployment completes. Read the [migration recovery runbook](../CLIENT_INTAKE_MIGRATION_RECOVERY.md) before resolving a failed migration. Do not reset production or mark unknown migrations applied to bypass failures.

server/.env.example lists environment keys. Configure DATABASE_URL, JWT secrets, frontend origin, mail and enabled integrations. server/src/config/env.ts defines feature flags, defaults and validation. STORAGE_DRIVER chooses file storage; REDIS_URL and worker settings configure the queue.

Set backend OCR_SERVICE_URL to a reachable service. Its image listens on port 8000 with /health. RapidOCR initializes at startup; PaddleOCR is a fallback. Readable PDFs, DOCX and TXT use backend text extraction. VITE_API_URL is a frontend build variable; never put backend secrets in Vite variables.

The backend image includes LibreOffice and uses runtime fonts/master assets. The pinned Node version also appears in CI and package engines. Deployment definitions are unchanged by cleanup.

Use the current configuration and migration recovery runbook when preparing a deployment.

## Backend and OCR on one Docker host

Use the root `compose.yaml` to run the backend and OCR together. In your server deployment environment file, set `LEXDRAFT_SERVER_ENV_FILE` to the absolute path of that same file and set `OCR_SERVICE_TOKEN` to a fresh shared secret of at least 32 characters. Keep the file outside the build context and include your existing backend environment settings. Then run from the repository root:

```sh
docker compose --env-file /absolute/path/to/lexdraft-server.env up -d --build
docker compose --env-file /absolute/path/to/lexdraft-server.env ps
```

Use `LEXDRAFT_BACKEND_PORT` if your reverse proxy expects a different host port. Compose sets the backend OCR URL to `http://ocr:8000` and passes the shared token to both containers. OCR is reachable on the Compose network and has no published host port. Docker restarts the containers after a process exit or daemon restart unless they were explicitly stopped. The OCR health check reports whether the engine loaded. The login warm-up uses the same internal URL. Browser CORS applies to frontend requests to the backend only.
