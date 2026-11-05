# OCR Phase 1 — deadlines, failures and cancellation

Date: 5 November 2026 (Asia/Calcutta).

Status: implemented and locally verified. No deployment or database change performed.
Phase 0 instrumentation and local benchmark tooling remain in place.

## Changes

- Shared OCR-only timeout policy: browser 150 seconds, server operation 125 seconds,
  extraction/mapping 120 seconds, OCR page call up to 45 seconds, readiness wait up to
  20 seconds. Each page call is capped by its remaining extraction time. Python retains
  its existing 40-second inference timeout and inference-slot protection.
- Ordinary API requests retain their existing 60-second timeout. The OCR browser timer
  now also covers reading the response body. Successful endpoint envelopes and suggestion
  structures do not change; authentication refresh/retry behavior is preserved.
- Caller disconnects and cancellation abort downstream OCR fetches and caller-owned
  readiness probes. Shared login warm-up continues for other users. PDF.js document and
  rendering cancellation hooks are used; remaining pages, decoding and mapping stages
  check cancellation/deadlines before proceeding.
- Timers and listeners are removed, and upload buffers are erased in finally blocks.
  Processing capacity is not released by racing native work against a timeout.
- OCR transport returns an optional internal failure category while preserving candidates
  and manualMappingRequired for the existing template PDF caller. It does not throw
  new transport errors into that caller's workflow.
- Intake maps service authentication/configuration errors to 502, busy to 503 with a
  Retry-After hint, unavailable to 503, timeout to 504, malformed service responses to
  502, and service resource-limit rejection to 422. Cancellation is an internal 499;
  a disconnected caller receives no attempted JSON response. Real unreadable content
  retains the existing manual-entry behavior.
- Provider error bodies are discarded, not copied into errors or logged. Native PDF
  text remains available with a specific warning when supplemental OCR fails; a pure
  scan reports the actual service failure instead of claiming the image was unreadable.

## Budget and cancellation boundaries

Browser timing includes upload and response delivery per HTTP attempt. The server
operation budget begins after multipart reception and includes agreement/task context
lookup. The extraction budget also includes readiness and mapping through the adapter.
The larger browser budget provides transfer/response headroom, not a guaranteed WAN SLO.
An existing session-refresh retry remains a separate attempt; its behavior is unchanged.

Deadlines are cooperative. Synchronous native decoding, encoding or parsing cannot be
forcibly preempted by a JavaScript timer. Checks run immediately after these operations,
and no new page or OCR call is started once expiry is observed. Python native inference
may finish after its HTTP request times out or disconnects; its semaphore stays occupied
until that native work really exits. No process-kill workaround was introduced. Phase 2
now admits only two requests before multipart parsing and retains existing bounded format
processing. Native preprocessing is still synchronous; queueing, fairness, additional
workers and horizontal scaling remain later phases.

## Verification

- 118 focused TypeScript tests passed across lifecycle, HTTP upload/disconnect cleanup,
  scoped frontend timers, login/warm-up, session-refresh compatibility, logging,
  agreement extraction/mapping, party autofill, and the separate PDF template extractor.
- 15 Python tests passed, including the new proof that a timed-out inference retains
  its slot, rejects overlapping work as busy, and releases capacity after completion.
- Frontend/backend builds and typechecks passed. Frontend still reports the existing
  large-bundle warning. Git whitespace checks passed.
- A real isolated loopback RapidOCR smoke run exercised JPEG, PNG, scanned PDF, digital
  PDF and DOCX: three sequential warm samples per format, all successful and all with
  the expected synthetic reference. This is compatibility evidence, not a new p95 SLO.
- Burst checks at 1/5/10/25/50 preserve existing admission limits. At 50, OCR-dependent
  fixtures produced 1 success and 49 busy responses, with zero generic errors. Phase 0
  had 1 success, 48 busy responses and 1 generic error. Capacity has not increased.

All live-service smoke traffic used an ephemeral loopback-only Python process and a
temporary synthetic credential; the process was stopped afterward. No shared staging
or production environment was load-tested. Synthetic values only; no client documents.

## Files in this phase

Modified (in addition to existing Phase 0 changes where applicable):
- `server/src/routes/client-intake.routes.ts`
- `server/src/services/client-intake-document-extraction.service.ts`
- `server/src/services/document-autofill/documentExtractionPipeline.service.ts`
- `server/src/services/pdf-extraction/ocrClient.service.ts`
- `server/src/services/pdf-extraction/ocrReadiness.service.ts`
- `src/services/api.ts`
- `tests/unit/ocrClientPhase1.test.ts`

Added:
- `shared/ocrRequestPolicy.ts`
- `server/src/services/document-autofill/ocrProcessingControl.ts`
- `tests/unit/ocrLifecycle.test.ts`
- `tests/unit/ocrRequestPolicy.test.ts`
- `tests/unit/ocrRouteLifecycle.test.ts`
- `services/ocr-service/tests/test_lifecycle.py`
- `docs/performance/OCR_PHASE1_LIFECYCLE.md`

Python runtime source, model configuration, UI components, field definitions, mappings,
database schema/migrations, Supabase settings and Render settings were not changed in
Phase 1. The Python runtime file remains modified by the earlier Phase 0 instrumentation.

## Deployment and rollback

No new environment variables or dependencies are required. Existing OCR URL and service
authentication still apply. Deploy frontend first, then backend, so older backend PDFs
can benefit from the longer OCR-only browser budget during a rolling rollout.
No deployment was executed by this task. Verify deployed cancellation and timeout/error
messages in a separately approved environment before claiming production readiness.

Rollback only Phase 1 additions to the request policy, lifecycle controls and callers;
retain Phase 0 instrumentation and all security protections. Successful endpoint contracts
are unchanged, so there is no data migration or queue-drain procedure. Reverting to the
older browser timeout reintroduces its previous mismatch with long PDF extraction.

Phase 2 is documented in `OCR_PHASE2_ADMISSION.md`; Phase 3 is documented in
`OCR_PHASE3_IMAGE_PATH.md`. The next phase uses process-memory-only async jobs by user
choice; it is not restart-safe or shared across multiple backend instances. See
`OCR_PHASE4_MEMORY_ONLY_JOBS.md`. These phases do not raise OCR engine capacity for large
bursts.
