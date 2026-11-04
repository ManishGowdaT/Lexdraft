-- Applied to verified staging project xpygquahozucvstjtlio on 2026-11-03.
-- Retained as the reviewed, staging-specific change record; never use on production.
-- Intended for staging project xpygquahozucvstjtlio (Lexdraft staging).
-- Run with psql and explicitly pass -v target_project_ref=xpygquahozucvstjtlio.
-- This is an operator acknowledgement, not server attestation: independently
-- verify the connected host/project in Supabase before running this script.
-- Run only after the required recovery/restore test and pre-change snapshots.
-- This script deliberately fails closed on target/schema/role drift.

\set ON_ERROR_STOP on
\if :{?target_project_ref}
\else
  \echo 'Required: psql -v target_project_ref=<verified Supabase project ref>'
  \set target_project_ref __MISSING_REQUIRED_ACK__
\endif

BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '30s';
SELECT set_config('lexdraft.reviewed_project_ref', :'target_project_ref', true);

DO $guard$
DECLARE
  expected_tables text[] := ARRAY[
    'ActivityLog', 'AuthSession', 'Client', 'ClientAccess',
    'ClientAgreementApproval', 'ClientDocumentRelease', 'ClientIntakeConfiguration',
    'ClientIntakeDefinition', 'ClientIntakeDraft', 'ClientIntakeSubmission',
    'ClientMatterAccess', 'ClientNotification', 'ClientRequest', 'ClientServiceOffering',
    'CustomizationRequest', 'DeliveryEvent', 'DocumentAsset', 'DocumentDelivery',
    'DocumentIntakePrefill', 'DocumentReview', 'DocumentSigner', 'DocumentVersion',
    'EmailLog', 'EmailVerification', 'InlineComment', 'LegalDocument', 'LegalTemplate',
    'Matter', 'Notification', 'Organization', 'PasswordReset', 'PaymentEvent',
    'PaymentOrder', 'PaymentQuote', 'RefreshToken', 'ReviewCycle', 'SignatureRequest',
    'TemplateAsset', 'TemplateCandidate', 'TemplateVariable',
    'TemplateVariableOccurrence', 'TemplateVersion', 'User', 'WorkflowTask',
    'WorkspaceInvitation', '_prisma_migrations'
  ];
  actual_tables text[];
  public_functions text[];
  append_only_triggers text[];
  t text;
BEGIN
  IF current_setting('lexdraft.reviewed_project_ref', true) <> 'xpygquahozucvstjtlio' THEN
    RAISE EXCEPTION 'Staging acknowledgement is wrong; independently verify the connected Supabase project';
  END IF;
  IF current_database() <> 'postgres'
     OR current_user <> 'postgres'
     OR NOT EXISTS (
       SELECT 1 FROM pg_roles WHERE rolname = current_user AND rolbypassrls
     ) THEN
    RAISE EXCEPTION 'Unexpected database or executor role; stop and re-verify';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_roles target_role
    WHERE target_role.rolbypassrls
      AND (pg_has_role('anon', target_role.oid, 'MEMBER')
        OR pg_has_role('authenticated', target_role.oid, 'MEMBER'))
  ) THEN
    RAISE EXCEPTION 'An API role can assume a BYPASSRLS role; stop for review';
  END IF;

  SELECT array_agg(c.relname::text ORDER BY c.relname::text)
    INTO actual_tables
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p');
  IF actual_tables IS DISTINCT FROM expected_tables THEN
    RAISE EXCEPTION 'Public table inventory drift; stop for review';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public') THEN
    RAISE EXCEPTION 'Public policies appeared since review; stop for review';
  END IF;
  -- Supabase-managed creator defaults (for example supabase_admin) are not
  -- modified here. Their Data API exposure is handled separately in supported
  -- Supabase configuration; this script changes app-owned postgres defaults only.
  -- Per-schema defaults cannot revoke grants inherited from global table or
  -- sequence defaults. Do not broaden this public-schema remediation silently.
  IF EXISTS (
    SELECT 1
    FROM pg_default_acl d
    CROSS JOIN LATERAL aclexplode(d.defaclacl) a
    WHERE d.defaclrole = 'postgres'::regrole
      AND d.defaclnamespace = 0
      AND d.defaclobjtype IN ('r', 'S')
      AND (a.grantee = 0 OR a.grantee IN ('anon'::regrole, 'authenticated'::regrole))
  ) THEN
    RAISE EXCEPTION 'Unsafe global table or sequence defaults exist; review and remediate them separately';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public."_prisma_migrations"
    WHERE finished_at IS NULL AND rolled_back_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Unresolved Prisma migration; stop for review';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
      AND pg_get_userbyid(c.relowner) <> 'postgres'
  ) THEN
    RAISE EXCEPTION 'A public table has a different owner; stop for review';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
      AND a.attnum > 0 AND NOT a.attisdropped AND a.attacl IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'Column-level grants exist; stop for review';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('S', 's')
  ) THEN
    RAISE EXCEPTION 'Public sequence inventory changed; stop for review';
  END IF;

  SELECT array_agg(p.proname::text ORDER BY p.proname::text)
    INTO public_functions
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public';
  IF public_functions IS DISTINCT FROM ARRAY['lexdraft_intake_append_only']::text[] THEN
    RAISE EXCEPTION 'Public function inventory drift; stop for review';
  END IF;
  SELECT array_agg(DISTINCT t.tgname::text ORDER BY t.tgname::text)
    INTO append_only_triggers
  FROM pg_trigger t
  JOIN pg_proc p ON p.oid = t.tgfoid
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND NOT t.tgisinternal
    AND p.proname = 'lexdraft_intake_append_only';
  IF append_only_triggers IS DISTINCT FROM ARRAY[
    'intake_definition_append_only', 'intake_prefill_append_only',
    'intake_submission_append_only'
  ]::text[] THEN
    RAISE EXCEPTION 'Append-only trigger inventory drift; stop for review';
  END IF;

  FOREACH t IN ARRAY expected_tables LOOP
    EXECUTE format(
      'REVOKE ALL PRIVILEGES ON TABLE public.%I FROM PUBLIC, anon, authenticated', t
    );
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;

  -- This helper is trigger-only; its three existing triggers remain installed.
  REVOKE ALL PRIVILEGES ON FUNCTION public.lexdraft_intake_append_only()
    FROM PUBLIC, anon, authenticated;

  -- Future application-owned public tables/sequences are not API-role accessible.
  ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
    REVOKE ALL PRIVILEGES ON TABLES FROM PUBLIC, anon, authenticated;
  ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
    REVOKE ALL PRIVILEGES ON SEQUENCES FROM PUBLIC, anon, authenticated;
  ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
    REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated;
  -- PostgreSQL grants EXECUTE to PUBLIC by default. Remove that implicit grant
  -- for future postgres-owned functions in all schemas; future RPCs need review.
  ALTER DEFAULT PRIVILEGES FOR ROLE postgres
    REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
  ALTER DEFAULT PRIVILEGES FOR ROLE postgres
    REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated;
END
$guard$;

DO $verify$
DECLARE
  t text;
  r text;
  p text;
BEGIN
  FOR t IN SELECT c.relname::text FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relname = t AND c.relrowsecurity
    ) THEN
      RAISE EXCEPTION 'RLS is not enabled on %', t;
    END IF;
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
      FOREACH p IN ARRAY ARRAY[
        'SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER'
      ] LOOP
        IF has_table_privilege(r, format('public.%I', t), p) THEN
          RAISE EXCEPTION 'Role % retains % on %', r, p, t;
        END IF;
      END LOOP;
    END LOOP;
    IF NOT has_table_privilege('postgres', format('public.%I', t), 'SELECT') THEN
      RAISE EXCEPTION 'Prisma owner access changed on %', t;
    END IF;
  END LOOP;

  IF has_function_privilege('anon', 'public.lexdraft_intake_append_only()', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.lexdraft_intake_append_only()', 'EXECUTE') THEN
    RAISE EXCEPTION 'API role retains trigger-helper EXECUTE';
  END IF;
  IF (SELECT count(*) FROM pg_trigger t JOIN pg_proc p ON p.oid = t.tgfoid
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.proname = 'lexdraft_intake_append_only'
        AND NOT t.tgisinternal) <> 3 THEN
    RAISE EXCEPTION 'Append-only triggers changed';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM pg_default_acl d
    CROSS JOIN LATERAL aclexplode(d.defaclacl) a
    WHERE d.defaclrole = 'postgres'::regrole
      AND (d.defaclnamespace = 'public'::regnamespace
        OR (d.defaclobjtype = 'f' AND d.defaclnamespace = 0))
      AND d.defaclobjtype IN ('r', 'S', 'f')
      AND (a.grantee = 0 OR a.grantee IN ('anon'::regrole, 'authenticated'::regrole))
  ) THEN
    RAISE EXCEPTION 'Unsafe postgres-owned default privileges remain';
  END IF;
END
$verify$;

-- Review verification output before committing. Any raised exception aborts the transaction.
COMMIT;
