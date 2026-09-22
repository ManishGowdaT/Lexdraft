# LexDraft S3 File Storage Migration — Implementation Plan

## Status and validated configuration

The server environment is configured for S3. The following required settings are present and non-empty; secret values were not read or recorded:

- `STORAGE_DRIVER=s3`
- `S3_BUCKET`
- `S3_REGION`
- `S3_ACCESS_KEY_ID`
- `S3_SECRET_ACCESS_KEY`

**Completed:** Phase 1 access probe and Phase 2 provider probe both passed. Each probe used a unique temporary object and deleted it after byte-for-byte verification. No historical application files were migrated during these phases.

**Completed in code:** Phase 3 routes new PDF templates, generated PDFs, sealed PDFs, and S3-backed template/document assets through the storage provider using scoped keys. The additive Prisma migration `20260922093000_add_s3_storage_keys` is ready to deploy; it has not been applied to the database in this workspace. Historical copies remain untouched for Phase 4's dry-run-first migration.

**Completed:** Phase 4's dry run found 456 unique destination objects (452 local exports and 4 database template assets), totaling 14,985,092 bytes, with zero source-content conflicts. The report is stored locally under `server/migration-reports/`; no files were uploaded, updated, or deleted.

**Completed:** The explicit Phase 4 execution uploaded all 456 planned objects (452 local exports and 4 database template assets) with zero failures or conflicts. Source files and legacy database bytes were retained for rollback.

**Production-safe Phase 5 checks completed:** the backend started successfully against the configured database, `/api/status` returned HTTP 200, unauthenticated template/document routes returned HTTP 401, and the scoped S3 provider probe passed list/upload/head/download/byte-verify/delete. No production template, document, signature, or database record was created or changed.

This is a **file-storage-only** migration. PostgreSQL/Supabase data, user accounts, clients, matters, agreement data, and template/document metadata remain in the existing database.

## Current storage inventory

The local server export directory currently contains **452 files** totaling **14,884,116 bytes** (about 14.2 MiB). The migration must also include binary assets stored in database tables.

| Source | Assets to move | Database state after migration |
| --- | --- | --- |
| `server/exports` | Generated PDFs, document PDFs, sealed/signed PDFs, and locally persisted template PDFs | Existing `pdfExportUrl` references remain API-relative, not public S3 URLs |
| `TemplateAsset.data` | Master/masked template PDFs and manual-DOCX source files | Keep metadata; replace binary storage reads with S3 reads after verified copy |
| `DocumentAsset.data` | Document-scoped binary assets, if records exist | Keep metadata; replace binary storage reads with S3 reads after verified copy |
| Newly uploaded files | PDF/DOCX templates and future generated documents | Write directly to S3 after cutover |

Signature image/base64 values are not part of this migration. They currently remain database data unless a separate migration is approved.

## Important implementation gaps to address

The project now has a real `S3ObjectStorageProvider` that uses AWS S3 upload, download, existence-check, and delete operations. It intentionally has no local-disk fallback when the S3 driver is configured.

Several document flows also bypass the storage provider and write/read `server/exports` directly. These must be changed so S3 becomes the only durable file store:

- final signing writes sealed PDFs directly in `signature.service.ts`;
- sealed-PDF downloading reads directly from the local filesystem in `documents.controller.ts`;
- legacy URL parsing assumes `/exports/<filename>`; and
- manual DOCX and other template/document assets are persisted as PostgreSQL `Bytes` rows.

## Target design

### Security model

- The S3 bucket stays private; no public object ACLs or public bucket URLs.
- The backend remains responsible for organization/user authorization.
- Downloads are served through the existing authenticated API routes. This avoids exposing raw object URLs and minimizes frontend changes.
- The backend uses the configured IAM credentials/role only; credentials are never returned to the frontend or committed to Git.

### Object naming

Object names must be deterministic, scoped, and collision-resistant. Proposed layout:

```text
templates/{templateId}/master.pdf
templates/{templateId}/masked.pdf
templates/{templateId}/source.docx
documents/{documentId}/generated-v{version}.pdf
documents/{documentId}/sealed.pdf
documents/{documentId}/assets/{filename}
```

The server will treat these as internal object keys. It will not store public S3 URLs in `masterPdfUrl`, `maskedPdfUrl`, or `pdfExportUrl`.

### Compatibility approach

Existing API-relative references such as `/exports/document_<id>_v1.pdf` and `/templates/<id>/pdf-asset?...` will continue to work during and after the migration. The routes will resolve the reference to an S3 object through the storage provider.

This avoids a disruptive database-wide URL conversion and preserves authorization checks. New code may use a small object-key mapping helper rather than extracting a raw filename from a URL.

## Implementation phases

### Phase 1 — Prepare and prove access

1. Add AWS SDK v3 dependencies: `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner` only if presigned URLs are later required.
2. Add strict S3 configuration validation when `STORAGE_DRIVER=s3`: require bucket, region, and a usable credential source.
3. Implement a staging-safe connectivity probe that uploads a uniquely named small test object, reads it, compares bytes, deletes it, and logs no secrets.
4. Do not activate production S3 storage until this probe succeeds.

**Acceptance:** the configured identity can list/check, upload, retrieve, and delete only objects in the intended bucket.

### Phase 2 — Implement the real S3 storage provider

1. Create an `S3Client` using region, credentials, and optional endpoint.
2. Replace local fallback behavior in `S3ObjectStorageProvider` with real AWS commands:
   - `PutObjectCommand` for uploads;
   - `GetObjectCommand` for reads;
   - `HeadObjectCommand` for existence checks; and
   - `DeleteObjectCommand` for deletion.
3. Convert S3 response streams safely to `Buffer`.
4. Apply content type and private cache behavior deliberately for each upload.
5. Preserve filename sanitization and prevent object-key traversal.
6. Make failures explicit: a configured S3 driver must fail safely rather than silently saving only to local disk.

**Acceptance:** the storage-provider test suite passes against S3 with no local-disk dependency.

### Phase 3 — Route all file operations through the provider

1. Update final signing to save `documents/{documentId}/sealed.pdf` through `storage.saveFile`.
2. Update sealed-PDF download to retrieve from `storage.getFile`; if regeneration is needed, regenerate and write the result back to S3.
3. Update generated document save/read paths to use the shared object-key helper.
4. Update PDF template master/masked paths to use the same helper while preserving current authenticated API endpoints.
5. Move `TemplateAsset.data` access behind a storage-backed asset service for `source.docx`, master/masked PDFs, and other template files.
6. Move `DocumentAsset.data` access behind the same pattern.
7. Remove direct `fs.readFile`, `fs.writeFile`, and `createReadStream` use for durable user documents. Temporary processing files, if any, remain local and are cleaned safely.

**Acceptance:** all uploads, previews, generation flows, sealed downloads, and template processing work while the local `exports` directory is unavailable.

### Phase 4 — Build a safe one-time migration tool

Create a server script with these properties:

1. **Dry-run by default:** reports the proposed objects, source type, byte count, checksum, and conflicts without writing S3.
2. **Explicit execution flag:** only uploads when run with `--execute`.
3. **Source coverage:** scans local `server/exports`, `TemplateAsset`, and `DocumentAsset` records.
4. **Stable destination mapping:** uses the target object-key convention above; records collisions and stops rather than overwriting unexpectedly.
5. **Integrity checks:** calculates SHA-256 before upload, uploads, downloads or `HeadObject`-verifies the target, and compares byte length/checksum where practical.
6. **Idempotency:** safely resumes after interruption; an existing matching S3 object is skipped and a mismatching one is reported as an error.
7. **Reporting:** produces a CSV/JSON report with successful, skipped, failed, and unresolved records. The report must contain no credentials.
8. **No deletion:** never remove source local/database assets during the migration.

**Acceptance:** a staging run completes with every eligible file either verified, intentionally skipped as an identical object, or clearly reported as unresolved.

### Phase 5 — Test before production cutover

Run against a staging/test bucket first:

1. Upload PDF template and retrieve it through the authenticated template route.
2. Upload/manual-save a DOCX template and retrieve its source asset.
3. Generate a document and retrieve its PDF.
4. Complete a signing flow and retrieve the sealed PDF.
5. Test authorization: an unauthenticated user and a user from another organization must not obtain files.
6. Simulate an absent local `exports` directory to prove the app reads S3.
7. Check expected error messages for missing objects and AWS access denial.

**Acceptance:** all tests pass without public bucket access and without reliance on persistent local disk.

### Phase 6 — Production migration and cutover

1. Take a database backup and an archive/copy of `server/exports` before starting.
2. Temporarily avoid new uploads, or run a final delta migration after the initial copy, so no files are missed.
3. Run the migration script in dry-run mode and review its report.
4. Run the script with `--execute`.
5. Compare source versus target counts and total bytes; investigate every failure before activation.
6. Deploy the S3-backed code with `STORAGE_DRIVER=s3`.
7. Perform smoke tests with real production accounts: template preview, generated document, sealed document, download permissions.
8. Keep the old local/database file copies intact for the agreed rollback period.

**Acceptance:** all active file flows retrieve from S3; migration reports have no unexplained failures; old copies have not been deleted.

### Phase 7 — Post-cutover monitoring and cleanup

1. Monitor S3/API errors, object-not-found responses, upload latency, and signing/download failures.
2. Keep an audit log of migration results and the bucket configuration.
3. After written approval and the retention period, decide whether to remove migrated byte columns from `TemplateAsset`/`DocumentAsset` and whether to archive old local exports.
4. Any deletion of historical data requires a separate approved cleanup plan; it is not part of this migration.

## Rollback plan

- Keep the old file sources untouched throughout migration and validation.
- If a production issue occurs, set `STORAGE_DRIVER` back to the prior driver and redeploy the previous known-good build.
- Use the migration report to identify and repair incomplete S3 objects before attempting cutover again.
- Do not delete S3 objects or source files as a rollback action.

## Deliverables

1. Real S3 storage provider and configuration validation.
2. Shared object-key/reference helper.
3. Refactored sealed-PDF, generated-document, template-PDF, DOCX-source, and document-asset flows.
4. S3 integration tests and a non-destructive access probe.
5. Dry-run-first migration script with checksum verification and a report.
6. Production cutover checklist and rollback instructions.

## Estimated effort

| Work | Estimate |
| --- | --- |
| Real S3 provider and refactoring | 90–150 minutes |
| Migration tool and integrity reporting | 60–120 minutes |
| Staging tests and fixes | 45–90 minutes |
| Production copy/cutover | 30–60 minutes for the current ~14.2 MiB local inventory; longer if database assets are substantial |

Expected engineering and validation time: **roughly 4–7 hours**. The production copy itself should be short for the currently measured local export directory, but the final duration depends on the amount of binary data in database asset tables and access/network speed.
