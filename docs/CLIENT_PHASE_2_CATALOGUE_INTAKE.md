# Phase 2: Approved template catalogue and basic Client intake

## Delivered scope

- Existing active legal templates can be explicitly approved for the Client service catalogue by a Partner. New templates default to hidden. The public API exposes only approved title, short description, category, and a bounded list of basic questions; it never returns template content, wizard steps, clauses, or source keys.
- A Partner reviews available active templates and selects eligible existing basic variables, or creates up to 12 Client-only intake questions in the catalogue panel. Client-only fields use the existing versioned catalogue JSON and do not modify legal template content or drafting variables.
- Client requests can refer to an approved template directly. The submitted request stores the selected template, immutable title/version/intake snapshots and validated answers. Existing `ClientServiceOffering` submissions remain supported as a compatibility path if their fields are safe.
- The Partner inbox conversion now resolves the selected template from either the direct catalogue relationship or historic offering, so Lawyers continue receiving the existing workflow task tied to that template.
- On acceptance/assignment, existing template-bound answers retain their prior variable mapping. Client-only answers are passed to the Lawyer in labeled task notes, not inserted into document content.
- No migration has been applied to any database. The feature-gated API requires the new additive migration before enabling requests.

## Schema and migration

Migration: `20261003100000_client_approved_template_catalog`.

It creates `ClientCatalogVisibility` (`HIDDEN`/`PUBLIC`), adds public metadata plus an intake version/snapshot to `LegalTemplate`, makes `ClientRequest.offeringId` nullable, adds `catalogTemplateId`, backfills historic request template references, and adds indexes/foreign key. Default visibility is hidden, so no existing template becomes public on deployment.

Deployment order: back up the target DB; inspect the migration SQL; deploy through the normal controlled migration release; verify the migration status and `LegalTemplate`/`ClientRequest` columns; deploy app code; leave `CLIENT_REQUESTS_ENABLED=false` while verifying; enable only after at least one supported template has been explicitly reviewed and approved. No migration/deploy command was run during this work.

Rollback: disable `CLIENT_REQUESTS_ENABLED` first. Prefer a forward corrective migration. The migration is additive except for making the old required offering relation nullable (which is backward-compatible to existing code). Do not drop the new columns or enum during emergency rollback until the app version no longer references them and a backup has been verified. Historic rows retain their old `offeringId` values.

## Manual verification after migration in controlled environment

1. Keep the request feature flag off and verify the service catalogue and request endpoints fail closed.
2. Apply the migration to a test/staging database and verify all historic Client requests retain their offering link and receive `catalogTemplateId` from that offering.
3. Enable the feature in staging. As Partner, open Client Requests, pick an active template, set a Client-facing title/description/category, select existing basic variables or add up to 12 Client-only questions, confirm approval, and publish.
4. As unauthenticated visitor, open Client Services. Only explicitly published templates should appear. Confirm there is no preview, legal wizard, clause editor, internal template content or unapproved option set.
5. Submit a request with valid basic details as a verified Client. Confirm it appears only in that account's My Requests and in the Partner inbox. Alter the `catalogTemplateId`, tenant, role, source keys, or an unknown field in a direct API call; expect rejection or service-not-found without creating a request.
6. Hide the template and confirm it disappears from new catalogue reads while the previously submitted request remains readable and retains its submitted intake labels/version.
7. Exercise duplicate submission keys, concurrent duplicate submissions, invalid required values, bad select options, oversized data, and unauthorized CLIENT/EMPLOYEE attempts to use Partner catalogue configuration APIs.
8. In a non-production request, accept/assign and confirm the resulting Lawyer task references the same template, displays labeled Client-only answers in task notes, and leaves the existing Partner/Lawyer drafting path unchanged.

## Verification performed during implementation

- Prisma schema formatting, generation and validation succeeded.
- Frontend and backend TypeScript checks succeeded; frontend production build succeeded with the existing large-bundle warning.
- 34 unit tests and 4 feature-gate integration tests passed. Database-backed integration tests were not run and no database was accessed.
- The backend production build's Prisma generation step hit a Windows `EPERM` while renaming the query-engine DLL, likely because another process holds it. Backend TypeScript compilation itself passed.
