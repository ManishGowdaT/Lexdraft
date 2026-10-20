-- Additive: historical provenance remains immutable and keeps NULL paths.
-- Validate on staging before deploying. No backfill invents previously applied paths.
BEGIN;
ALTER TABLE "DocumentIntakePrefill" ADD COLUMN "appliedPaths" JSONB;
ALTER TABLE "DocumentIntakePrefill" ADD CONSTRAINT "intake_prefill_paths_array"
  CHECK ("appliedPaths" IS NULL OR (jsonb_typeof("appliedPaths") = 'array' AND jsonb_array_length("appliedPaths") BETWEEN 1 AND 10000));
COMMIT;
