-- Read-only. Run and securely retain output immediately before a staging change.
BEGIN READ ONLY;

SELECT current_database() AS database_name, current_user AS database_role,
       inet_server_addr() AS server_address;

SELECT r.rolname, r.rolcanlogin, r.rolinherit, r.rolbypassrls
FROM pg_roles r
WHERE r.rolname IN ('postgres', 'anon', 'authenticated', 'service_role', 'authenticator')
ORDER BY r.rolname;

SELECT member.rolname AS member_role, parent.rolname AS granted_role,
       m.inherit_option, m.set_option
FROM pg_auth_members m
JOIN pg_roles member ON member.oid = m.member
JOIN pg_roles parent ON parent.oid = m.roleid
WHERE member.rolname IN ('anon', 'authenticated', 'authenticator', 'service_role')
   OR parent.rolname IN ('anon', 'authenticated', 'service_role')
ORDER BY 1, 2;

SELECT c.relname, pg_get_userbyid(c.relowner) AS owner,
       c.relrowsecurity, c.relforcerowsecurity, c.relacl::text AS acl
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
ORDER BY c.relname;

SELECT n.nspname, c.relname, a.attname, a.attacl::text AS column_acl
FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
  AND a.attnum > 0 AND NOT a.attisdropped AND a.attacl IS NOT NULL
ORDER BY c.relname, a.attnum;

SELECT schemaname, tablename, policyname, roles, cmd, qual, with_check
FROM pg_policies WHERE schemaname = 'public'
ORDER BY tablename, policyname;

SELECT COALESCE(n.nspname, '<global>') AS schema_name,
       r.rolname AS creator_role, d.defaclobjtype,
       d.defaclacl::text AS default_acl
FROM pg_default_acl d
LEFT JOIN pg_namespace n ON n.oid = d.defaclnamespace
JOIN pg_roles r ON r.oid = d.defaclrole
WHERE d.defaclnamespace = 0 OR n.nspname = 'public'
ORDER BY 1, 2, 3;

SELECT p.proname, p.prorettype::regtype AS return_type,
       p.prosecdef AS security_definer, p.proacl::text AS acl,
       has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_execute,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated_execute
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' ORDER BY p.proname;

SELECT t.tgname, c.relname AS table_name, p.proname AS trigger_function, t.tgenabled
FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
JOIN pg_proc p ON p.oid = t.tgfoid
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND NOT t.tgisinternal ORDER BY t.tgname;

SELECT count(*) AS public_sequences
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'S';

ROLLBACK;
