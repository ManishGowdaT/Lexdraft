# Supabase production rollout — approval required

**Status: PREPARATION ONLY. Do not execute production SQL or change Production Supabase settings from this checklist.** The Production project is `wfkxeuhpsqyvdakmxzww`; its Data API is currently enabled, with `public` and `graphql_public` exposed, 46/47 tables exposed, one function exposed, and automatic exposure configured. The exact project and settings were verified in the Supabase dashboard. Production DB catalog inspection was read-only.

## Required gates before requesting rollout approval

- Staging remediation has been applied to the separately named `Lexdraft staging` project and all security/application regression checks pass.
- Verify the **live Render runtime's** database host and role from deployment configuration without displaying credentials. The current project files do not prove which URL Render currently uses.
- Create a production backup through a supported method and prove restore into an isolated target. Retain the recovery location and responsible operator.
- Inventory any REST, GraphQL, BI, or external integrations that use Supabase directly. LexDraft application source uses Express + Prisma, but repository inspection cannot establish third-party consumers.
- Capture the production preflight snapshot immediately before change and compare the 46-table, grants, policies, functions, triggers, memberships, and defaults against the reviewed baseline. Stop on drift.
- Obtain explicit user approval for the Production rollout immediately before execution.

## Supabase Dashboard steps (manual, after approval)

1. Confirm project reference `wfkxeuhpsqyvdakmxzww` in the project selector and re-open **Integrations → Data API → Settings**.
2. If the external-consumer check confirms no dependency, disable the Production Data API and save. If any consumer requires it, keep it enabled but retain only required schemas and keep table grants/RLS restrictive. Do not expose `graphql_public` without a documented consumer.
3. Do not enable “automatically expose new tables” for any exposed schema. Re-check and save only after confirming the selected schemas/tables.
4. Review the Security Advisor after SQL application; do not accept a suggestion that adds broad `anon`/`authenticated` policies.

## SQL required (generate only after staging success)

Use the reviewed staging script as the source. Before production, generate a separate production-targeted copy with:

- an explicit production project acknowledgement (`wfkxeuhpsqyvdakmxzww`),
- the freshly verified complete public table inventory and role/function/trigger checks,
- a transaction boundary, low lock/statement timeouts, and fail-closed assertions,
- RLS enabled on every reviewed app table (including `_prisma_migrations`) with no permissive policies,
- `PUBLIC`, `anon`, and `authenticated` table/function grants revoked while preserving the verified Prisma owner and `service_role` grants,
- `postgres` default privileges restricted for future app-owned tables/sequences/functions,
- a pre-change ACL/RLS/default-privilege snapshot and narrowly scoped rollback procedure.

The production SQL is intentionally not generated or executable now: the staging transaction has not passed its recovery and application-test gates, and current production inventory may drift before rollout. The active session cannot modify `supabase_admin` defaults; resolve that limitation through a Supabase-supported admin procedure or keep Supabase-managed objects out of `public`.

## Post-change checks and rollback

- Verify `46/46` reviewed production public tables have RLS enabled; no `anon` or `authenticated` table/column privileges remain; the approved trusted roles retain access; trigger inventory is unchanged; default grants are safe.
- Probe `anon` and `authenticated` directly and through REST/GraphQL if those endpoints remain enabled. Confirm protected tables return authorization failures, without querying or exposing customer rows.
- Confirm Render readiness and Prisma read/write access, then monitor login/session, intake/OCR review, drafting/versioning, approvals, signing, and document delivery.
- Before transaction commit, use `ROLLBACK` on any failure. After commit, restore only from the captured exact snapshot and only after reviewed approval; never run blanket grants or disable RLS as an automatic recovery.
