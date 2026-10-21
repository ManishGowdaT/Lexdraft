# Client agreement intake — Phase 6 verification

Date: 21 October 2026

## Status

Local verification implemented. **Phase 6 release acceptance remains pending staging and production-format verification.** Keep `CLIENT_INTAKE_ENABLED=false` until the remaining gates pass. No database connection, migration, deployment or production feature setting was changed during this work.

## Implemented

- `tests/unit/clientIntakePrefill.test.ts`: nine agreement compiler/state equivalence cases using independent manual path assignments and synthetic long text/special characters; conflict confirmation; false/zero; linked amount words; mortgage dates; source fingerprints; unpublished keys; nested donors/aliases; duplicate row IDs; immutable answers and idempotence.
- `tests/unit/clientIntakeAuthorization.test.ts`: mocked backend checks for assigned lawyers, organization-scoped partners, other users/tenants, inactive accounts, completed tasks, saved documents, reassignment, stale sources, tampered answers, invented paths, wrong submission/version, locked targets and successful provenance persistence.
- Disabled-route integration suite now explicitly mocks Prisma, permits a cold app import and safely closes its HTTP server. It does not exercise enabled database routes.
- `docs/evidence/client-intake-phase6/render-pairs.cjs`: isolated Chromium comparison of nine paired compiler HTML outputs, with all external resources blocked. Requires identical HTML and dimensions; permits at most ten differing pixels with channel difference at most 16 for raster noise. Actual measured differences are recorded in `RENDER_RESULTS.json`.

## Results

- 20 focused suites / **143 tests passed** across intake, request handoff, authorization, compiler, rejection/review routing and PDF/Word export regression checks.
- After expanding compiler fixtures to long text, all **16 prefill tests passed again**; generated paired HTML is synthetic and contains no customer data.
- Frontend and backend TypeScript checks passed.
- Scoped lint and diff whitespace checks passed.
- Deterministic intake source parity passed for all nine agreements.
- Screenshot results are recorded separately in the evidence directory. Screenshot parity establishes equivalence for these fixtures, not correctness of every layout or field. The Will screenshot was visually inspected; no general visual approval is inferred for the remaining outputs.

## Reproduce

Run the focused test files listed above together with `clientIntakeDiscovery`, compiler, export, rejection, request and staff authorization suites. Set `CLIENT_INTAKE_WRITE_EVIDENCE=true` only when deliberately refreshing synthetic HTML using `clientIntakePrefill.test.ts`. Then run `node docs/evidence/client-intake-phase6/render-pairs.cjs` from the repository root. Optionally set `PHASE6_CHROMIUM_PATH` to a local Chromium executable. Screenshots are written under `output/client-intake-phase6`.

## Required before release

1. Apply and validate Phase 2/5 migrations on an explicitly verified staging database, including existing rows, append-only constraints, rollback behavior and concurrent transactions. These mocked tests do not prove database constraints or atomicity.
2. Publish fresh selections for the current source fingerprints. Exercise client draft/save/submit/corrections, partner request review, self-assignment and lawyer assignment. Preserve prior revisions and verify the accepted submission stays pinned.
3. Exercise preview/apply/save, reassignment and source changes during save, duplicate generation/retries and actual persisted document/version/provenance records.
4. Compare live wizard preview, saved rich text, production PDF and actual Word output rendered through Office/LibreOffice. Check headers, footers, page breaks, tables, fonts, pagination and text extraction. Existing export unit tests do not prove rendered Office alignment. PDF image-copy DOCX is not equivalent to editable Word paragraphs.
5. Expand visual fixtures beyond one factual root input: maximum repeaters for every agreement, multiline/long property descriptions, conditional sections, localized scripts/translations and source PDF placement bounds. Unreviewed Studio/PDF formats must remain blocked.
6. Complete the real lifecycle: lawyer submission, partner approval/release, client rejection, authorized rework, rerelease, individual signer email flow, final signed storage and fulfillment. Do not infer this from isolated review-routing tests.
7. Review all rendered pages and client/staff UI accessibility, focus, narrow layouts and error recovery. Record staging evidence and obtain acceptance before enabling the feature.

## Scope protection

No application permissions, compilers, document layouts, task states, approval/signature behavior or database schema were changed in Phase 6. Only verification tests, a disabled-route test harness and synthetic evidence/documentation were added or adjusted. Existing source-pin/generated metadata changes present at the start were preserved.
