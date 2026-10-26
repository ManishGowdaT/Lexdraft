# Lawyer agreement-category access implementation

Implemented locally, 25 October 2026. Not deployed; no database migrations or
permission changes were executed against development or production databases.

## Partner UI

Settings & Team now has a compact **Agreement access** disclosure beside each
lawyer's existing invitation/download controls. The existing settings page,
generator cards and application layout were retained; the standalone design
prototype was not substituted for the live page.

Choose All categories, Selected categories only, or No templates. Selected mode
has searchable checkboxes and active-template counts. Save access is explicit;
Cancel restores the last saved scope. A reduction prompts for confirmation and
explains the effect on new/unsaved drafting. Errors retain selections; concurrent
saves produce 409 and offer an explicit reload. Download/invitation booleans are
never included in this permission update payload.

## Enforcement

- Same-organization active partners alone can update active lawyer scopes.
- Server-derived categories and fresh DB grants govern template listing, detail,
  versions, review, source DOCX, master PDF, PDF asset, customization visibility
  and customization submission.
- New document generation is checked before processing and again within its
  persistence transaction. A shared user-row lock serializes that check with a
  partner updating permissions.
- New task assignment/client-request conversion checks the selected handler.
  Existing-document task assignment retains the existing document ACL behavior.
- Task-linked intake prefill checks category access. Existing saved documents,
  drafts/version history, approval and signing workflows retain their original
  document-level authority; they are not deleted by template restrictions.
- Generator filters include built-in static cards; category tabs/counts derive
  from the permitted inventory. Every direct guided-wizard entry is guarded.
- Lawyer scopes refresh on focus and every 30 seconds while visible. Backend
  checks apply on each protected request even before the next UI refresh. Policy
  outages fail closed for discovery/new drafting. An already-open guarded wizard
  stays mounted but hidden on revocation to avoid losing unsaved state in that tab.

## Deliberate simplification from the design plan

The user requested a small toggle/dropdown addition and no wider UI changes.
Instead of a new category registry/backfill and category-administration feature,
this implementation uses the existing category resolver shared between frontend
and backend, with server-generated category keys stored per lawyer. Built-in keys
are deterministic; custom keys retain Unicode and use a custom namespace. Renaming
a custom category changes its key, so selected-category lawyers must be regranted
that renamed category. New templates in an already allowed category are included;
new categories are denied in SELECTED mode. This rule is explained in Settings.
The prototype's impact-count modal was replaced with a small confirmation; it
does not calculate affected-task counts or automatically reassign work.

## Migration and rollout

Migration: `20261025190000_lawyer_template_access`.

Adds a three-value mode, category-key array and nonnegative revision to User.
Existing rows are explicitly initialized to ALL; the final new-row default is
NONE. Partners bypass category restrictions within their organization. New
lawyers need a grant from their partner. No new env variable is required.

Deploy backend and migration before the matching frontend. Existing `npm run dev`
and Render startup run pending migrations through their existing paths. This
agent did not run either startup command or apply a live migration. A readiness
query reports missing permission columns before serving API traffic.

Do not roll back to an older backend that ignores these permissions after lawyers
have been restricted. Preserve the new columns/grants and roll forward or halt
restricted actions. A deployed PostgreSQL check is required before release signoff.

## Verification performed

- Frontend TypeScript + production Vite build: passed. Existing bundle-size
  warning remains; no bundle refactor was attempted.
- Backend TypeScript check: passed.
- Scoped Vitest: **40 passed**, covering category mappings, six property
  agreements, Unicode categories, fresh authority, missing grants, partner/ALL
  preservation, revocation, tenant constraints, row locking, exact update fields,
  conflict rejection, invalid scopes, sessions, saved-document edit permissions
  and intake authorization. Existing intake mocks now explicitly describe legacy
  lawyers with ALL access, matching the migration.
- Synthetic browser verification: **15 checks passed** across 1440px, 820px and
  390px widths: settings selection/save, NONE revocation confirmation/payload,
  no page-width overflow, Real Estate-only generator/tabs, direct Will denial.
  No backend/customer records were used. Temporary screenshots/scripts are under
  `tmp/category-access/`; these are evidence, not a new product page.
- Intake source parity: passed for all nine agreements.
- Scoped diff whitespace check: passed.

## Remaining acceptance limits

No live PostgreSQL migration/transaction race, actual concurrent sessions,
production cache behavior, dark-mode browser run, assistive-technology session,
or complete export/signing regression suite was performed for this change.
Unit/browser mocks are not a production deployment certificate. Validate the
additive migration and a partner-to-lawyer grant/revoke flow in staging before
production rollout. Application documents/data, .env, Redis and Docker settings
were not changed by this implementation.

## Files

New: shared/templateCategories.ts; server migration; template-access service,
controller and middleware; compact LawyerAgreementAccess settings component;
TemplateAccessBoundary; permission unit tests and this report.

Modified directly related surfaces: schema, auth/template routes and response
mapping, template reads/customization, generation persistence, new task assignment
and request conversion, intake prefill check, session/context/type mapping,
generator inventory and direct wizard routing. Existing category-display helper
re-exports the shared resolver. See Git diff for exact paths.
