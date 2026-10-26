# Lawyer agreement-category access: implementation plan & UI specification

Status: proposed; planning and design only. No live permissions or application code changed.
Prepared: 25 October 2026.

## 1. Requested outcome

A partner controls which agreement-template categories each lawyer can discover
and use. Example: Lawyer A receives Real Estate only; their generator shows All
and Real Estate, with only the six permitted property templates. Lawyer B can
receive a different combination. Partners retain full organization-scoped access.

This controls template discovery and new drafting, not ownership/access to every
saved agreement. Existing document/task authorization and separate download and
invitation switches remain in force. Category access never grants those rights.

## 2. Findings in the current code

- `src/components/settings/SettingsView.tsx` already exposes per-lawyer Client
  invitations / Document downloads switches and operation-specific save locks.
- `src/context/AppContext.tsx`, `src/services/dataRepository.ts`,
  `src/services/sessionInitialization.ts`, `src/types/index.ts` and
  `src/utils/permissions.ts` carry/use these permissions.
- `server/src/routes/auth.routes.ts` exposes partner-only
  `PATCH /auth/users/:id/action-permissions`; its controller, service and repository
  currently accept only the two booleans. Do not overload or regress this API.
- `server/prisma/schema.prisma` stores those booleans on User. There is currently
  no per-lawyer category grant.
- `server/src/middlewares/authenticate.ts` checks current user/session state, but
  does not enforce category access. Role authorization alone is insufficient.
- `server/src/services/templates.service.ts` currently scopes template reads by
  organization. Routes include list, detail, versions, review, master PDF, assets
  and manual DOCX source. Each read path needs an explicit access assessment.
- `src/utils/generatorCategories.ts` is display-only. It recognizes known IDs,
  category aliases and uploaded affidavit/attorney names. It must not silently
  become a security boundary based on editable labels or client-side regexes.
- `src/components/generation/DocumentGenerator.tsx` constructs eight built-in
  guided cards even when they are absent from the fetched list. Filtering API
  results alone will not hide all unauthorized wizard cards.
- `src/App.tsx` can open individual wizards independently of the generator list.
  Generation, task entry and autofill must also enforce access server-side.

## 3. Access contract (recommended)

| Mode | Behavior |
| --- | --- |
| ALL | All eligible categories, including future approved categories/templates |
| SELECTED | Only specifically granted category IDs; new templates in a granted category become available |
| NONE | No template discovery or new drafting; existing saved work retains current document ACLs |

Existing lawyers migrate explicitly to ALL to preserve current behavior. New
lawyer accounts default to NONE until a partner grants access. UI distinguishes
an unset/loading/error response from ALL: missing data must never grant access.
Partners can grant only within their organization and only to lawyer accounts.
They cannot restrict another partner or a client via this feature.

SELECTED requires one or more categories; use NONE deliberately for zero. In
SELECTED mode a new category is denied until granted. Clearly explain that new
templates assigned to an already granted category are included automatically.
Inactive/unapproved templates remain unavailable regardless of the category.

## 4. Authoritative categories and additive storage

Create an organization-scoped `TemplateAccessCategory` registry (stable ID,
stable key, display name, organizationId). Seed the current categories per firm:
real_estate, trusts_estates, affidavits, power_of_attorney, corporate, ip_tech,
employment, litigation, general. Preserve custom categories as distinct stable
registry entries rather than merging them by case-insensitive display text alone.

Add `LegalTemplate.accessCategoryId` with a category FK. Review a deterministic
backfill from known agreement IDs, document types, and existing category data;
use the existing display resolver only to propose the backfill, with review for
ambiguous/custom templates. Do not change template IDs, wizard input definitions,
stored legal text or the existing public client catalogue metadata. New templates
require an authoritative category before activation for restricted lawyers.

Add User.templateAccessMode and User.templateAccessRevision, plus
`LawyerTemplateCategoryGrant(userId, categoryId, organizationId)`. Use uniqueness
and composite tenant FKs/constraints to prevent cross-organization joins. Validate
role/tenant and category membership on every write. Record audit events with
actor, target, previous/new mode and category IDs; no legal content or answers.
Store a revision for optimistic concurrency. Do not put the mutable grant list
solely in JWT claims or browser localStorage.

Static guided templates must resolve to the same canonical registry records as
the API. If a required canonical template/category cannot be resolved, deny
restricted-lawyer access and report a recoverable configuration error.

## 5. APIs and enforcement

Proposed separate APIs (paths relative to /api):

- GET /auth/users/:id/template-access: partner-only, same tenant; mode, selected
  category IDs, revision, category/template counts and impact summary.
- PATCH /auth/users/:id/template-access: partner-only; strict body
  `{mode, categoryIds, expectedRevision}`. Transactional validation, grant updates,
  revision increment and audit. Conflict returns 409 without overwriting changes.
- GET /auth/me/template-access: current effective scope and revision for UI.
  Extend session/user initialization payloads carefully where useful.

Implement a centralized server policy (`template-access.service.ts`) and reuse it
for discovery and actions. Read current database grants on sensitive requests;
permission fetch failures deny restricted actions, rather than falling back to ALL.

Enforce list filtering before returning template metadata. Check detail/version,
review, source/asset/master-PDF/download endpoints before returning content. Inspect
customization/template-picker/search endpoints and existing caches for metadata
leakage. Audit every client-facing template route without changing client portal
semantics: this policy applies to EMPLOYEE only, not CLIENT intake publication.

Enforce generation in `documents.service.ts`, including generic/guided/PDF/DOCX
branches and task-bound generation. Enforce prefill in client-intake service for
the matching template. Routes alone are insufficient if services are reused.
Preserve all existing partner-only manual DOCX limitations; a category grant does
not expand supported lawyer actions.

Restricted/missing template reads return the established non-enumerating 404;
denied known actions use the existing 403 convention. Error responses must not
expose private template names/categories across tenant boundaries.

## 6. Assignment, revocation and existing work

Before assigning/converting a new task to a lawyer, validate category access. Show
why a lawyer is unavailable; allow the partner to grant access or select someone
else. Do not silently give permission because a task was assigned.

Revocation takes effect on the next protected request, including saves from an
already-open unsaved wizard. Clear cached restricted template metadata and guard
wizard entry/route changes. On focus/refetch or a permission-denied response,
refresh the effective scope and show a clear access-changed message. Do not pretend
that bytes already delivered can be erased from a device.

For existing saved documents, preserve the existing assigned-document read/edit,
review, signing and download rules. Do not retrospectively delete or hide legal
records through a template permission. Existing unsaved assigned tasks that now
need a blocked category cannot generate a new document: report them in the
partner's impact review for grant restoration or reassignment. No task status,
assignee, document version or approval is changed automatically.

## 7. UI design

Location: Settings & Team > lawyer row > Document access. Show an access summary
beside the existing invite/download controls. Open an accessible right-side sheet
on desktop, full-screen panel on mobile. The standalone prototype shows the
panel content in a spacious workspace for reviewing the design.

- Named lawyer identity and current saved state at top; keep draft changes local.
- Three explicit access modes, with concise future-template implications.
- Searchable category checkboxes with template counts and expandable examples.
- A live Lawyer view preview shows only allowed categories/templates. It is a
  representation of the proposed scope, not impersonation or a second session.
- Sticky footer: Discard / Review changes. Review modal shows old versus new
  scope, added/removed categories, future-template rule and affected open-work
  warning. Final action Save access, with pending/success/error states.
- No auto-save while checking categories. Changing the selected lawyer prompts
  before discarding an unsaved draft. Failed saves retain edits; 409 offers Reload
  latest rather than silently replacing someone else's permission update.
- Existing invite/download permissions stay separately labeled. Do not imply that
  a category selection allows downloading or inviting.
- Keyboard/focus trap, Escape, focus return, screen-reader labels/status, 44px
  targets, contrast, light/dark themes and responsive stacked layout.

Prototype: `output/design/LexDraft_Lawyer_Document_Access_Prototype.html`.
All identities and permissions in it are synthetic and stored only in page memory.

## 8. Phased implementation and acceptance

0. Inventory all template readers/generators, route/wizard entry points and
   existing document access paths. Save the canonical category/backfill report;
   agree on no implicit assignment override and existing-work behavior.
1. Add registry, mappings, grants, mode and revision in additive migrations.
   Backfill existing lawyers to ALL. Verify no template loss and tenant FKs on a
   staging clone; rehearse rollback preserving grants/history.
2. Add partner read/write and self-effective-access APIs, centralized authorization,
   audit and optimistic concurrency. Preserve invite/download contracts.
3. Enforce all template reads/generation/prefill, plus new task assignment and
   client-request conversion checks. Verify direct API denial, not only UI hiding.
4. Implement settings sheet, diff review and saved summary; map session state and
   frontend policy. Filter all static/dynamic cards, search, counts and tabs.
   Add route guards for every guided wizard and Template Studio entry.
5. Verify role/tenant matrix, every nine guided agreements, uploaded affidavit,
   manual DOCX/PDF/custom templates, alternate entry paths, copied URLs, version
   reads, source files, downloads and assignment/autofill. Test ALL/SELECTED/NONE,
   new categories/templates, renames/reclassification, concurrency, mid-wizard
   revocation, multiple sessions, unavailable policy API and previously saved work.
   Check desktop/tablet/mobile, both themes and keyboard/screen-reader navigation.
6. Deploy additive backend before frontend in staging, then a controlled rollout.
   Existing users remain ALL until explicitly restricted. Monitor denial/conflict
   events. Roll back with the effective policy intact or halt access, never by
   silently changing restricted lawyers to ALL.

Acceptance example: restricting Lawyer A to Real Estate yields only six eligible
property templates and All/Real Estate tabs; Trust Deed, Will, Affidavit and Power
of Attorney disappear from template search/discovery, and their API/generation
paths deny access. Lawyer B's grants and the partner's access remain independent.
Download/invite switches and previously saved-document workflows still behave
exactly according to their existing authority. Audit shows who changed access.

## 9. Primary files/modules to reuse or modify during implementation

- server/prisma/schema.prisma; a new additive migration (not created in this plan).
- server/src/routes/auth.routes.ts; controllers/auth.controller.ts;
  services/auth.service.ts; repositories/auth.repository.ts.
- server/src/routes/templates.routes.ts; controllers/templates.controller.ts;
  services/templates.service.ts; repositories/templates.repository.ts.
- server/src/services/documents.service.ts; repositories/documents.repository.ts;
  services/client-intake.service.ts; services/client-requests.service.ts;
  task assignment services/controllers discovered during Phase 0.
- New shared canonical category definitions and server template-access policy.
- src/components/settings/SettingsView.tsx; a local LawyerTemplateAccessPanel.
- src/types/index.ts; src/services/dataRepository.ts;
  src/services/sessionInitialization.ts; src/context/AppContext.tsx;
  src/utils/permissions.ts; src/utils/generatorCategories.ts.
- src/components/generation/DocumentGenerator.tsx; src/App.tsx;
  template studio/search/template-pickers and all direct wizard entry guards.

No implementation, migration or live permission edit is authorized by this design
artifact itself. The test list is proposed future verification, not a claim that
the permission feature has already been built or tested.
