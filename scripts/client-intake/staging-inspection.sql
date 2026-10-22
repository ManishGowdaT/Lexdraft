-- Operator-run only, against an explicitly verified staging target.
-- READ ONLY: does not migrate, backfill, expose answers or repair anything.
BEGIN TRANSACTION READ ONLY;
SELECT current_database() AS database_name, current_schema() AS schema_name;
SELECT expected.table_name, to_regclass(format('public.%I', expected.table_name)) IS NOT NULL AS present
FROM (VALUES ('ClientIntakeConfiguration'), ('ClientIntakeDefinition'),
  ('ClientIntakeDraft'), ('ClientIntakeSubmission'), ('DocumentIntakePrefill')) expected(table_name);
SELECT table_name, column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public' AND (
  (table_name = 'DocumentIntakePrefill' AND column_name = 'appliedPaths') OR
  (table_name = 'WorkflowTask' AND column_name = 'acceptedIntakeSubmissionId') OR
  (table_name = 'ClientRequest' AND column_name IN ('intakeDefinitionId', 'intakeRevision')))
ORDER BY table_name, column_name;
SELECT c.relname AS table_name, t.tgname AS trigger_name, t.tgenabled AS enabled
FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND t.tgname IN (
  'intake_definition_append_only', 'intake_submission_append_only', 'intake_prefill_append_only');
SELECT c.relname AS table_name, con.conname AS constraint_name, con.convalidated AS validated
FROM pg_constraint con JOIN pg_class c ON c.oid = con.conrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND con.conname IN (
  'intake_prefill_paths_array', 'intake_prefill_version_fkey', 'intake_request_revision_valid');
ROLLBACK;
