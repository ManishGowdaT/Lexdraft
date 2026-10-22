# Partner intake: include by default

22 October 2026 — implementation scope: PartnerIntakeBuilder and its pure selection helper/tests only.

## Latest requirement correction

The user's follow-up explicitly requests zero default exclusions even when opening an older saved configuration. This supersedes the original new-configurations-only default below.

- Legacy selections without `builderMode: 'exclude-v1'` open with every eligible input included for partner review. Existing selected-field required settings/order/consent are preserved; newly included review inputs receive no automatic consent.
- The existing JSON selection now stores the mode marker when the partner explicitly saves. Later removals made through this workflow remain excluded across reloads. This prevents repeatedly undoing partner decisions.
- The marker is an optional literal in the strict builder request schema and is persisted by the existing builder-save service only. No database schema/migration, agreement metadata/hash, client form, autofill or business-workflow changes are needed. Frontend and backend should be deployed together.
- Loading does not modify the database or the live published form. Added inputs require review/authorization and explicit Save & Publish before clients see them.
- Focused verification covers all nine legacy upgrade paths, marker persistence and saved-empty/exclusion preservation.
- Correction verified: 112 scoped unit tests and 9 focused browser cases passed (desktop/tablet/mobile). Production build, backend TypeScript, scoped lint, source parity and whitespace checks passed. Automatic initialization does not trigger an unsaved-edit navigation warning; the legacy upgrade is saved only on explicit Save/Publish.

## Findings

- `getIntakeBuilder` returns `draft: null` only when no configuration exists. Existing configuration records contain their exact JSON selection and published-definition reference. An empty saved selection is still an existing choice.
- `PartnerIntakeBuilder.tsx` currently defaults null drafts to an empty list and puts the available inventory first. Save/Publish already persists the exact selection with optimistic revision checking.
- `builderSelection.ts` already resolves parent/dependency closure, review authorization and cascading removal. Required child removal currently leaves an invalid parent; reverse selection must explain and remove that dependent container too.
- Collection policy and publication validation protect staff/system fields and require explicit authorization on legal-review inputs. These contracts must remain unchanged.

## Implementation

1. Add a pure initialization helper: clone saved selections verbatim; only explicit null configurations receive all collectable fields in discovery order. Review fields are included as pending authorization, without consent flags. No automatic save or publication.
2. Add restore planning that preserves existing selections, required choices and sibling order; restored fields return to their source-relative position. Restore all uses one explicit review confirmation. Removal includes dependent parents when a required child or the final child is removed, with an impact confirmation.
3. Put Selected on the left and Excluded on the right, grouped by section. Use a shared search/section/policy toolbar for both panels, mobile Selected/Excluded switching, counts, minus/plus actions, restore-all, protected-control explanations and the existing form preview.
4. Show pending review fields clearly and offer one explicit authorization dialog. Block saving/preview/publication while selected review fields lack authorization; never send invented authorization. Partners may remove them instead.
5. Keep API calls, revision conflict handling, immutable publication, selection payload, client projection, field definitions, hashes, mappings and autofill unchanged.

## Verification

- All nine agreements: new defaults include every collectable field and zero protected fields; only review authorization issues may remain. Authorized defaults validate/project correctly.
- Existing empty, partial, reordered and published selections load unchanged, including required choices/authorization.
- Test removal/restoration of leaf, parent, required child and conditional controller; restore all; exact save payload; preview excludes removed fields; reload retains exclusions; revision failure retains edits.
- Browser check desktop/tablet/mobile, keyboard dialogs, both panels/search/filters and light/dark layouts. Run scoped unit regressions, TypeScript, source-parity check and lint. No live backend/database is started.

## Implementation outcome

Implemented in `src/components/client-intake/PartnerIntakeBuilder.tsx` and `shared/clientIntake/builderSelection.ts`; only directly related tests were updated.

- New configurations include all collectable nodes in discovery order, with legal-review nodes pending explicit authorization. Existing empty, partial, reordered and published configurations keep their exact saved fields, required settings and consent flags. Merely loading defaults does not save or publish them.
- Selected fields are grouped on the left; excluded inputs are on the right. Mobile starts on Selected and switches between both panels. Shared search, section/policy filters, counts, restore-all and the existing form preview are available.
- Removing a parent/controller cascades with an impact dialog. Removing a required child or the last selected child excludes its container too, keeping the selection valid. Restoration includes required parents/controllers, preserves existing order, and returns missing inputs at source-relative positions. Required-checkbox choices made in this editing session survive remove/restore. Across reload, only the saved selected configuration is persisted, as before.
- Legal-review selections require explicit acknowledgement before draft save, preview or publication; partners may remove them instead. Restore-all has an explicit review/impact confirmation. Protected controls are separately visible with explanations and have no Restore path.
- Save/Publish uses the existing exact selection payload and revision checks. No backend, database schema, agreement definition, source fingerprint, client UI, generator or autofill code changed. No migration or new environment configuration is required.

### Results

- **117 scoped unit tests passed**, including 43 field-builder tests and all-nine-agreement initialization, per-field removal/restore validity, compatibility, authorization and autofill/compiler regressions.
- **39 reverse-builder browser tests passed** across desktop, tablet and mobile: all nine agreements, explicit consent, selected/excluded movement, cascade confirmation, restoring required settings, saved-empty/partial preservation, reload retaining exclusions, preview omitting excluded inputs, exact publication payload, save-conflict retention and measured light/dark text contrast.
- **15 partner-request regression browser tests passed**. Updated only the builder interactions in those tests.
- **9 final browser rechecks passed** after the final section-scoped ordering, new-configuration status and long-label alignment adjustments.
- Frontend TypeScript/production build, scoped lint, whitespace check and all-nine source-parity check passed. Existing production bundle-size warning remains.
- Responsive widths checked: 360, 390, 768, 820, 1024 and 1440px. Light desktop/mobile and dark workspace screenshots were visually inspected. Test artifacts are in `test-results/reverse-builder/` and `test-results/reverse-final-check/`, containing synthetic data only.

Verification used local mocked APIs; it did not deploy or write to a live database. Normal staging smoke verification remains appropriate before release. There are no additional setup steps for this UI change.
