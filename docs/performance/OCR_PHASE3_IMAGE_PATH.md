# OCR Phase 3 — Image Path Benchmark and Optimization

## Plan

1. Benchmark current image preprocessing against direct upload to the existing OCR service using synthetic, labeled samples only.
2. Compare extraction output by the existing stable field mapper before accepting the faster path.
3. Remove redundant preprocessing only for image uploads where the OCR service already accepts PNG, JPEG, and WebP. Keep PDF rasterization unchanged because its scale and coordinate handling are relied upon downstream.
4. Run focused extraction, transport, build, and type checks.

## Implementation

Image uploads now retain and send their original bytes and MIME type to the existing OCR service. This removes the Node-side image decode, canvas draw, and PNG re-encode before OCR. Existing raster-dimension and pixel limits still run before forwarding. PDF pages continue through the existing PNG rasterization path. OCR engine selection, readiness checks, extraction, field mapping, error handling, and result contracts were not changed.

The benchmark in `scripts/benchmark-ocr-phase3.cjs` compares the previous image conversion path with direct-byte upload through a local loopback OCR service. It uses synthetic fixtures and verifies that both paths produce matching mapped values, including a known synthetic reference. It does not access databases, deployed services, or user documents.

## Benchmark results

Corrected local synthetic A/B run; 30 samples per PNG, JPEG, and rotated PNG case:

| Fixture | Previous p50 / p95 | Direct bytes p50 / p95 |
| --- | ---: | ---: |
| PNG | 647.64 / 782.57 ms | 546.26 / 681.69 ms |
| JPEG | 601.38 / 863.33 ms | 571.72 / 977.61 ms |
| Rotated PNG | 666.16 / 864.64 ms | 614.90 / 845.62 ms |

A separate 10-sample run also covered WebP. Median latency was lower for direct-byte upload in all four fixture types. The JPEG p95 was higher in the 30-sample run, so the benchmark does not establish a universal tail-latency improvement. A/B extraction outputs and expected synthetic mapped values matched in the accepted runs.

The implementation removes an intermediate image decode/canvas/PNG buffer, but process memory was not instrumented; no quantified RSS reduction is claimed. Synthetic fixtures establish regression behavior, not general OCR accuracy on real identity documents or agreements.

## Verification

- Focused OCR and intake regression suite: 92 tests passed across 9 files.
- Backend build (`npm --prefix server run build`): passed; Prisma client generation and TypeScript compilation only, no migrations.
- Frontend typecheck (`npm run typecheck`): passed.
- `git diff --check`: passed; Git emitted only its existing line-ending conversion notice for one test file.
- No database, Supabase, Render, or production OCR endpoint was contacted. No deployment was performed.

## Files changed for Phase 3

- `server/src/services/document-autofill/documentExtractionPipeline.service.ts`
- `server/src/services/pdf-extraction/ocrClient.service.ts`
- `server/src/services/document-autofill/ocrTelemetry.ts`
- `tests/unit/clientIntakeDocumentExtraction.test.ts`
- `tests/unit/ocrClientPhase1.test.ts`
- `scripts/benchmark-ocr-phase3.cjs`
- `docs/performance/OCR_PHASE2_ADMISSION.md` (phase sequence note)
- This phase record.

## Scope and next step

Only the shared OCR image-upload preprocessing path, its MIME-aware transport, directly related tests, and the synthetic benchmark/documentation were changed. PDF processing, OCR service behavior, client/partner/lawyer workflows, mappings, APIs, database, environment configuration, and unrelated functionality remain unchanged.

Phase 3 is complete. Phase 4's selected process-memory-only asynchronous job handling is documented in `OCR_PHASE4_MEMORY_ONLY_JOBS.md`; it is not durable across process restarts or multiple backend instances.
