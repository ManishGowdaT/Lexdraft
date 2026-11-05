# OCR Phase 4 — asynchronous jobs in process memory

Date: 5 November 2026 (Asia/Calcutta).

Status: implemented and locally verified. This is the user-selected memory-only
alternative; it is **not durable** and must not be described as restart-safe.

## Behavior

- The existing authenticated Client, Partner, and Lawyer extraction endpoints accept
  an upload and return HTTP 202 with an owner-scoped job ID.
- The browser polls the authenticated status endpoint and receives the same extraction
  result shape used by the existing review UI. Canceling the UI makes a best-effort
  request to cancel queued/running work.
- One OCR job runs at a time with at most one additional job queued in each Node process.
  More submissions are rejected before multipart parsing with HTTP 503 and `Retry-After`.
- The Multer upload buffer transfers directly to the job, avoiding a second 12 MiB copy.
  Upload bytes are zeroed after processing or cancellation. Completed results remain in
  process memory for at most two minutes; expired results and timers are removed. The
  tracked-job table is capped at 64 entries.
- Job status and cancellation require the same authenticated user ID and role that
  submitted the upload. Responses are marked 
o-store`.

## Explicit limits

- Jobs, upload bytes and result suggestions exist only in one Node process. A process
  restart, redeploy, crash, or request routed to a different instance loses access to
  that job. The UI must ask the user to upload again if the status endpoint returns 404.
- Do not scale the backend horizontally or run multiple API workers expecting shared
  job visibility. The current in-memory queue is process-local. Durable cross-instance
  jobs require a separately designed queue and secure temporary-file storage, which were
  intentionally not introduced because the selected option forbids upload persistence.
- No database tables, Redis, disk files, external queue, new environment variables,
  deployment configuration, OCR extraction/mapping rules, or business workflow were
  added or changed in this phase.

## Verification

- Frontend and backend TypeScript checks passed.
- Focused OCR route/lifecycle/client job and authorization/party-mapping regression tests
  passed (155 tests across 13 files).
- Frontend and backend production builds passed after resolving the result typing at the
  two UI adapters. The two relevant browser suites passed (62 tests) using a temporary
  Vite-only Playwright config and mocked API routes. The normal development backend was
  not started because its script executes `prisma migrate deploy` against the configured
  database.
- No database, staging, production, Render, or external OCR service was contacted.

## Files in this phase

- `server/src/services/document-autofill/ocrJobs.service.ts`
- `server/src/routes/client-intake.routes.ts`
- `src/services/ocrJobs.ts`
- `src/components/client-intake/ClientIntakeDocumentUpload.tsx`
- `src/components/document-autofill/PartnerPartyAutofill.tsx`
- `tests/unit/ocrRouteLifecycle.test.ts`
- `tests/unit/ocrJobsClient.test.ts`
- `tests/e2e/client-ui/agreement-intake.spec.ts` (mock API contract)
- `tests/e2e/client-ui/staff-party-upload.spec.ts` (mock API contract)
- This phase record.

Phase 4's selected memory-only implementation is complete. Phase 5, if present in the
approved performance plan, should begin with deployment topology and failure-recovery
requirements; it must not imply durability without adding an explicitly approved
persistent queue and storage design.
