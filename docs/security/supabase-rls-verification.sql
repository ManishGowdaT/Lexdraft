-- Read-only verification. Run only after the staging hardening transaction commits.
BEGIN READ ONLY;

SELECT current_database() AS database_name, current_user AS database_role;

SELECT
  count(*) AS public_tables,
  count(*) FILTER (WHERE c.relrowsecurity) AS rls_enabled,
  count(*) FILTER (WHERE c.relforcerowsecurity) AS force_rls_enabled
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p');

SELECT c.relname AS table_without_protection
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
  AND (NOT c.relrowsecurity
    OR has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    OR has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'));

SELECT c.relname AS role_or_default_grant
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
  AND NOT has_table_privilege('postgres', c.oid, 'SELECT');

SELECT p.proname, p.prorettype::regtype AS return_type,
       p.prosecdef AS security_definer,
       has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_execute,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated_execute
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public';

SELECT t.tgname, p.proname AS trigger_function, t.tgenabled
FROM pg_trigger t JOIN pg_proc p ON p.oid = t.tgfoid
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND NOT t.tgisinternal
ORDER BY t.tgname;

SELECT d.defaclrole::regrole AS creator_role,
       d.defaclobjtype,
       COALESCE(n.nspname, '<global>') AS schema_name,
       a.grantee::regrole AS grantee, a.privilege_type
FROM pg_default_acl d
LEFT JOIN pg_namespace n ON n.oid = d.defaclnamespace
CROSS JOIN LATERAL aclexplode(d.defaclacl) a
WHERE d.defaclnamespace = 0 OR n.nspname = 'public'
ORDER BY 1, 2, 3, 4;

ROLLBACK;

-- Optional role probes, run separately (each probe should fail with permission denied):
-- BEGIN; SET LOCAL ROLE anon; SELECT 1 FROM public."User" LIMIT 0; ROLLBACK;
-- BEGIN; SET LOCAL ROLE authenticated; SELECT 1 FROM public."User" LIMIT 0; ROLLBACK;
