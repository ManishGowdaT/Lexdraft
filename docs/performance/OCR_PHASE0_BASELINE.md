# OCR Phase 0: observability and synthetic baseline

Date: 5 November 2026 (Asia/Calcutta).

## Scope and safety

This phase adds instrumentation and local synthetic benchmarking only. It does not change
admission, concurrency, inference engines, validation, deadlines, mappings, API payloads,
permissions, database objects, or the frontend. Nothing has been deployed.

Instrumentation is opt-in: set `OCR_TELEMETRY_ENABLED=true` independently on the Express
backend and Python OCR service to collect both sides. Leave it unset/false to disable.
No environment or Render Blueprint changes are required for the default disabled state.
Rollback: unset this flag and restart the respective services.

## Operational events

- `ocr_performance`: fixed stage, generated UUID correlation ID, elapsed milliseconds,
  outcome/status (where available), process CPU consumption and resource readings.
- `ocr_input_shape`: allowlisted format and coarse size bucket (small <=256 KiB,
  medium <=2 MiB, large otherwise). Never logs a filename or exact file size.
- `ocr_page_count`: validated PDF page count. Stage events also include backend
  active-stage counts at start/end; these are per-process observations, not queue metrics.
- Backend stages: request, upload, agreement authorization/context lookup, extraction,
  PDF open/text/render, image decode/encode, DOCX text, readiness, OCR transport, mapping.
- Python stages: RapidOCR import/initialization, image validation/decode, inference dispatch,
  RapidOCR inference, Paddle fallback/initialization, and complete OCR HTTP request.
- `X-LexDraft-OCR-Trace` carries only a generated UUID to Python when instrumentation is
  enabled. It does not replace the existing authentication token. Python normalizes valid
  UUIDs and replaces other incoming values. Async/thread context is request-local.

No document bytes, text, answers, field labels/values, filenames, paths, organization/user
IDs, exception messages, cookies, credentials or authorization headers enter these events.
Use the existing access/error logs for separately sanitized debugging information.

## Files in this phase

Modified:
- `server/src/routes/client-intake.routes.ts`
- `server/src/services/client-intake-document-extraction.service.ts`
- `server/src/services/document-autofill/documentExtractionPipeline.service.ts`
- `server/src/services/pdf-extraction/ocrClient.service.ts`
- `services/ocr-service/main.py`

Added:
- `server/src/services/document-autofill/ocrTelemetry.ts`
- `tests/unit/ocrTelemetry.test.ts`
- `services/ocr-service/tests/test_telemetry.py`
- `scripts/benchmark-ocr-phase0.cjs`
- `docs/performance/OCR_PHASE0_BASELINE.md`

Measurement semantics:

- Backend request timing begins at OCR upload-capacity middleware, after session/role
  authentication and rate limiting; it ends on response finish or disconnect (499).
  It is not complete browser/network latency. Authorization stage is the subsequent
  agreement/task-context lookup, not session authentication.
- Upload duration includes server-side multipart reception/validation. It is not a
  standalone network bandwidth measurement.
- Stage spans nest; do not sum parent and child spans. Failed internal spans report
  generic 500; request/transport events supply actual HTTP status where available.
- A successful HTTP response does not guarantee useful OCR text. Benchmark `correctFields`
  separately from HTTP success. Fallback stage events reveal fallback frequency, not accuracy.
- CPU/RSS are process-wide; overlapping requests share their resource consumption.
  Node RSS is an endpoint reading; Python peak RSS uses process lifetime high-water usage
  on supported Unix platforms and is null on Windows. Neither is per-document allocation.
- Node event-loop p95 is process lifetime since monitoring began (20 ms resolution), not
  a per-request measure. The synthetic runner resets its own histogram per fixture.
- There is currently no processing queue. Do not report invented queue waiting times.

## Reproducible local benchmark

1. Run `npm --prefix server run build` from the repository root.
2. Native-only: `node scripts/benchmark-ocr-phase0.cjs --samples=100`.
3. For real OCR, start the existing Python service on loopback, configure the same
   server-only OCR token in both processes, and set the tool's `OCR_SERVICE_URL` to that
   loopback address. Run `node scripts/benchmark-ocr-phase0.cjs --samples=100 --ocr`.
4. Extended fixtures: add `--extended` for rotated/dense images and scanned/mixed
   multi-page PDFs. Do an initial small-sample smoke run before the 100-sample baseline.

The runner rejects non-loopback, HTTPS, credential-bearing and parameter-bearing target URLs.
It generates all documents in memory using installed dependencies. It calls the compiled
normalization/mapping pipeline, not authenticated HTTP endpoints or the database. No fixture
files or extracted contents are written. It never reads client documents. The displayed
fixture names are fixed synthetic identifiers. Do not modify it to target Render/staging.

Metrics: first request separated from warm samples; successful-request nearest-rank
p50/p95/p99; successful throughput; errors; exact-match synthetic reference count; mapping
p95; Node CPU, sampled Node peak RSS and event-loop delay. Bursts of 1/5/10/25/50 run per
fixture and report successful/busy/other errors separately. Current safeguards may reject
even native-format bursts. This is baseline evidence, not a capacity improvement.

`correctFields` checks one synthetic non-party reference. It is not a certification of
identity-document accuracy, all nine agreement mappings, difficult scans, or orientation
handling. Existing agreement/party regression tests provide separate compatibility coverage.

## Local verification and limitations

Environment: Windows, Node 24.11.0, Python 3.12.0; not the deployed Docker/Render resource profile.
Synthetic OCR measurements use an isolated loopback Uvicorn process with an ephemeral token.
The runner does not measure browser rendering, WAN upload time, real Supabase query latency,
Render cold starts, Python process peak memory on Windows, or worker restart recovery.

The complete local run used 100 warm samples per format, after a separate first request:

| Workload | p50 ms | p95 ms | p99 ms | Successful/s | Errors | Exact synthetic references |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Digital PDF | 1.96 | 4.91 | 5.49 | 429.01 | 0 | 100/100 |
| DOCX | 1.87 | 3.82 | 5.82 | 462.04 | 0 | 100/100 |
| PNG | 723.16 | 1175.44 | 1725.01 | 1.24 | 0 | 100/100 |
| JPEG | 741.73 | 1043.81 | 1199.09 | 1.25 | 0 | 100/100 |
| One-page scanned PDF | 1774.12 | 2858.67 | 2989.21 | 0.53 | 0 | 100/100 |

The isolated Python process reached readiness in 2372 ms. This is local process startup,
not Render spin-up. Instrumentation was disabled for this baseline. Both services use real
RapidOCR inference; the frontend, route authentication and database are excluded.

Burst results preserve the pre-optimization limitations: native formats accept 2 of 50
concurrent pipeline calls, while OCR-dependent formats accept 1. Other calls receive the
existing busy/error behavior, including an admitted request whose OCR-service busy response
is currently collapsed into a generic extraction error. These are baseline findings for
Phases 1 and 2, not regressions introduced by telemetry.

Extended rotated/dense/multi-page fixtures are supplied but have not yet had the full
100-sample run. Their production-equivalent accuracy/performance baseline remains pending.

65 focused TypeScript tests and 14 Python tests pass, including payload preservation,
disabled-by-default silence, correlation isolation/thread propagation, non-disclosure,
sink-failure tolerance, service authentication, byte/pixel limits, concurrency and timeout.
Backend build/typecheck and frontend typecheck pass. Instrumentation remains disabled
unless explicitly configured.

Before sizing or claiming production SLOs, run the same corpus on isolated deployment-equivalent
resources and collect at least 100 successful samples per workload class. Extend the accuracy
corpus before tuning resolution/engine settings. No shared environment load test is authorized
by this tooling. Phase 1 may proceed with lifecycle correctness fixes using the local evidence;
production capacity acceptance remains pending these operational measurements.
