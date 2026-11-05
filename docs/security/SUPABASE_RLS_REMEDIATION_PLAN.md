# Supabase Data API and RLS Remediation

Status date: 2026-11-03. Staging database hardening has been applied and verified. The staging Data API dashboard setting remains pending action-time confirmation. Production database and settings have not been changed.

## Verified architecture and findings

- The application uses Express APIs and Prisma PostgreSQL connections. The frontend uses the LexDraft API; repository searches found no Supabase SDK or direct PostgREST, GraphQL, Supabase Auth, or Supabase Storage calls. File storage paths use the application's existing storage providers.
- Both configured PostgreSQL URLs resolve to distinct Supabase projects: `DATABASE_URL` is the project named **Lexdraft staging** (`xpygquahozucvstjtlio`); `PRODUCTION_DATABASE_URL` resolves to **ManishGowdaT's Project** (`wfkxeuhpsqyvdakmxzww`). In both, the DB session is `postgres` with `BYPASSRLS`.
- Before remediation, both databases had 46 public tables (including `_prisma_migrations`) with RLS disabled, no public RLS policies or column-level grants, and excessive `anon`/`authenticated` table grants. Staging now has RLS on all 46 tables and no such table grants. The three append-only intake triggers still use the existing non-security-definer trigger function `lexdraft_intake_append_only()`.
- The public schema has zero sequences today. Default ACLs for objects created by `postgres` grant table/sequence privileges to `anon`, `authenticated`, and `service_role`; the function defaults also grant execute to these roles. `supabase_admin` has similar defaults, but the connected `postgres` role is not a member and cannot safely alter those defaults.
- Staging Data API remains enabled pending the separate dashboard action; its prior state exposed all 46 tables and one function across two schemas, with automatic new-table exposure on. Production Data API settings remain unchanged.
- A private custom-format staging dump is stored outside Git. Its public application schema was restored into a fresh isolated PostgreSQL 18 cluster on loopback: 46 public tables, 90 migration-history rows, 85 applied, and 0 unresolved. A full Supabase-platform restore to vanilla PostgreSQL was not verified because the local installation lacks the Supabase-managed `supabase_vault` extension.
- The current repository contains 47 Prisma migration directories; read-only `prisma migrate status` reports the staging database schema is up to date. Prisma schema validation and backend TypeScript typecheck pass.

## Phase plan

### Phase 1 — Verify target, exposure, dependencies, and recovery

**Complete with a recovery limitation.** Staging target identity, Data API exposure, table ACL/RLS state, roles, defaults, functions/triggers, and application access paths were inspected. The public application schema restore succeeded locally; a full Supabase-platform restore to vanilla PostgreSQL is limited by the unavailable `supabase_vault` extension. Production was inspected read-only only.

### Phase 2 — Prepare isolated remediation and rollback

Prepared artifacts:

- `docs/security/supabase-staging-rls-hardening.sql` — staging-only, guarded, transactional script. It revokes table privileges from `PUBLIC`, `anon`, and `authenticated`; enables RLS with no policies (deny by default); restricts direct execution of the trigger-only helper; and removes unsafe default grants for objects created by the application migration role `postgres`.
- `docs/security/supabase-rls-verification.sql` — read-only checks for RLS, effective grants, trigger/default privilege state, and app-role access.

The SQL intentionally does not change the `public` schema's `USAGE`, `service_role` grants, database ownership, or Prisma privileges. It does not create permissive policies. Because the app uses the `postgres` owner/BYPASSRLS connection, LexDraft API behavior continues through its existing Express authorization. This does not add tenant isolation to direct SQL access.

The `supabase_admin` default ACL cannot be altered by the application's current database role. It remains a separately documented residual: Supabase-managed objects should not be created in `public`; if that requirement changes, a Supabase-supported owner/admin procedure is needed. No event trigger or broad role escalation is proposed.

### Phase 3 — Apply and test staging only

**Database hardening applied; remaining checks are in progress.** The exact staging project host, `postgres` BYPASSRLS role, 46-table inventory, migration state, and PostgreSQL default-privilege gates were checked immediately before the transaction. A read-only pre-change catalog snapshot is retained outside Git.

1. `supabase-staging-rls-hardening.sql` committed on staging project `xpygquahozucvstjtlio` using the `postgres` role.
2. Post-change checks report 46/46 public tables with RLS, zero public policies, zero `anon`/`authenticated` table privileges, preserved `postgres` and `service_role` access, no direct API-role execute on the trigger helper, and all three append-only triggers enabled. Direct SQL reads as `anon` and `authenticated` were denied. Prisma reports the 47-migration schema up to date.
3. Nine targeted unit-test files passed (82 tests) for auth/session, intake/OCR mapping, request submission, signing, and download authorization. These are unit/code tests; live end-to-end staging workflows were not exercised, and the Render runtime database target has not been independently verified.
4. No direct Supabase Data API consumer was found in the LexDraft application source. The staging Data API remains enabled with its prior exposure settings pending the separately confirmed dashboard action.
5. The `supabase_admin` default ACL remains unchanged as Supabase-managed. The staging transaction changed existing app tables and `postgres`-owned defaults only. A post-change Security Advisor review has not yet been completed.

Production database and settings remain untouched. Do not begin production rollout until staging Data API handling, live application smoke coverage, and Security Advisor review are complete, with separate explicit production approval.

### Phase 4 — Production rollout preparation

**Not started; no production change authorized or performed.** After a successful staging rollout, verify the live Render runtime's actual database target and role, take and restore-test a production backup, check all production consumers, and produce a production-specific script with fresh inventory/ACL guards. The manually verified current production Data API exposure is documented above. A production rollout requires a separate explicit approval immediately before execution. The current connection cannot change `supabase_admin` defaults because `postgres` is not a member of that role; production rollout must retain this limitation unless Supabase provides a supported admin procedure.

## Compatibility and scope

RLS without policies denies API roles while preserving the trusted database owner/BYPASSRLS connection. Revoking `PUBLIC`, `anon`, and `authenticated` grants leaves the explicit `postgres` owner and `service_role` permissions unchanged. Existing intake append-only triggers remain installed; the trigger function remains available to its trigger context while direct API execution is removed. New app-owned public tables/sequences will not be granted to public API roles by `postgres` defaults. New app-owned functions require explicit grants; the implicit global `PUBLIC EXECUTE` default is revoked for functions created by `postgres` (all schemas), so any future RPC must be explicitly reviewed and granted.

This is database access-control work only. No API, frontend, business workflow, schema, migration, or record has been changed.
