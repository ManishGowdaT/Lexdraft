# OCR Phase 2 — early admission and bounded preprocessing

Date: 5 November 2026 (Asia/Calcutta).

Status: implemented and locally verified. No deployment or database change performed.

## Plan and implementation

1. Admit requests before parsing multipart files so rejected work does not allocate an upload buffer.
2. Align the HTTP admission cap with the extraction pipeline's existing two-job limit.
3. Reject obviously oversized declared multipart requests before reading their body, while retaining Multer's authoritative per-file limit for chunked or inaccurate requests.
4. Reuse the existing PDF page/render, image pixel/dimension, and DOCX archive/decompression safeguards; do not alter document interpretation or OCR behavior.
5. Verify contention, early size rejection, normal extraction compatibility, and TypeScript builds.

## What changed

- The four authenticated Client, Partner, and Lawyer OCR routes now admit at most two active upload/extraction requests per Node process. Previously four uploads could be buffered while only two extractions were allowed, causing avoidable memory use and late busy rejections.
- A third concurrent request receives the existing safe 503 busy response and `Retry-After: 2` before Multer parses or buffers the multipart body. Capacity is released on response finish/close or request abort, with the existing idempotent release guard.
- Requests declaring more than the 12 MiB file allowance plus 64 KiB multipart overhead are rejected with 413 before multipart parsing. Multer still enforces the 12 MiB file-size limit, including when content length is absent or inaccurate.
- The 12 MiB limit is shared by route-level Multer enforcement and the extraction pipeline to prevent drift.

## Existing processing bounds retained

- PDF: at most 20 pages; OCR page render is limited to 16 million pixels and 5,000 pixels per edge.
- Raster images: at most 5,000 pixels per edge and 16 million pixels in the Node preprocessing path; Python separately enforces its configured byte, dimension, and 40-million-pixel limits before decode.
- DOCX: archive entry count, total uncompressed bytes, per-entry bytes, compression ratio, and document XML size remain bounded before parsing.
- Python inference remains one concurrent model task per service instance. No queues, workers, OCR engine behavior, field mapping, form values, or response payloads changed.

The two-request cap is per Node process, not distributed across Render instances. It intentionally does not promise that bursts of many users run immediately: excess requests receive a prompt retry response. Queueing/fair scheduling and capacity changes remain separate later work.

## Verification

- Focused OCR and intake regression suite: 89 tests passed across 9 files, including multipart route lifecycle, pre-upload admission under contention, declared oversized request rejection, cancellation and cleanup, OCR transport/readiness, mapping, and client/lawyer party upload flows.
- Backend build (`npm --prefix server run build`): passed (Prisma client generation and TypeScript compilation only; no migration command).
- Frontend typecheck (`npm run typecheck`): passed.
- No database, external OCR service, staging, or production was contacted.

Loopback HTTP route tests require local socket permission. An initial sandboxed attempt failed with Windows `EACCES`; the same suite passed when run with permission limited to the local test process.

## Scope and rollout

Only the OCR request policy, the directly related intake upload route, the extraction pipeline's shared file-size constant, focused route tests, and this phase note changed. Client UI, OCR engines, extraction/mapping semantics, agreement definitions, APIs, authentication rules, database, Render configuration, dependencies, and unrelated workflows were not changed.

No new environment variables or deployment steps are required. No deployment was performed. Verify real Render memory/concurrency behavior before changing the admission cap. Phase 2 is complete. Phase 3 image-path optimization is documented in `OCR_PHASE3_IMAGE_PATH.md`; Phase 3 is complete. Phase 4 uses process-memory-only asynchronous OCR jobs by user choice; it is not durable across restarts or instances. See `OCR_PHASE4_MEMORY_ONLY_JOBS.md`.
