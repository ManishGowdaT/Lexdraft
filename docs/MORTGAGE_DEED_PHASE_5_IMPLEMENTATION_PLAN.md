# Mortgage Deed Phase 5 Implementation Plan — App Routing

## Objective

Make the Phase 4 `MortgageDeedWizard` reachable through the application's existing internal navigation state. Add one stable Mortgage Deed tab identifier, render the component from `App.tsx`, and give it the same self-scrolling layout treatment as other guided wizards.

Phase 5 adds routing only. It does not add cards, template picker entries, or lawyer-task routing; those are Phase 6. It does not register a backend template or add save/persistence behavior.

## Current routing pattern

- `src/context/AppContext.tsx` defines `NavTab` as a union of internal tab identifiers and holds `activeTab` in React state.
- `src/App.tsx` renders the current view in `MainContent.renderView()` using a `switch (activeTab)`.
- Existing wizard tabs include `release_deed_wizard` and `gift_deed_wizard`; the same IDs are also included in `isSelfScrolling` so each wizard owns its internal scroll regions.
- No React Router route for agreement wizards was found. This phase should add the internal `activeTab` route only; it must not invent a browser URL/deep-link format. If an actual router is introduced before implementation, reassess this scope first.
- `MortgageDeedWizard.tsx` already exists from Phase 4 and returns to the existing `document_generator` tab through its header Back action.

## Proposed identifier

Use this single internal navigation ID:

```ts
'mortgage_deed_wizard'
```

Keep it distinct from the backend template registration ID planned for Phase 7 (`tpl_simple_mortgage_deed`). Do not register or reference the backend template ID in app navigation during Phase 5.

## Target files

Expected changes:

- `src/context/AppContext.tsx` — add `'mortgage_deed_wizard'` to `NavTab`.
- `src/App.tsx` — import `MortgageDeedWizard`, add the matching `renderView` case, and include the tab ID in `isSelfScrolling`.
- `docs/MORTGAGE_DEED_PHASE_5_IMPLEMENTATION_PLAN.md` — append an execution record after implementation.

Read-only reference:

- `src/components/agreements/MortgageDeedWizard.tsx`
- Existing Gift Deed switch, tab-union, and self-scrolling patterns.

Do not modify `DocumentGenerator.tsx`, `LawyerWorkbench.tsx`, `TemplateStudio.tsx`, dashboard entry points, task-assignment selection, server code, seeds, or other agreement flows. Those are separate later phases.

## Routing behavior

1. Add the internal nav ID to the `NavTab` union without renaming or changing any existing value.
2. Import the existing Mortgage Deed component in `App.tsx` and add a switch case that returns `<MortgageDeedWizard />` for that ID.
3. Add the ID to `isSelfScrolling` so the parent layout gives the wizard a fixed-height flex shell and the component's form/preview regions control their own scrolling.
4. Leave all current tabs, roles, sidebar links, browser pathname handling, and access checks unchanged.
5. Do not add a new `window.location` convention, query string, nested route, React Router dependency, or URL history behavior. This project currently selects app views through `activeTab`; no direct browser route exists for the comparable Gift Deed wizard.
6. The ID becomes callable by future Phase 6 entry points, but Phase 5 itself does not create a visible navigation button. Confirm the existing wizard's Back button still returns to Document Generator.

## Implementation sequence

1. Reconfirm current `NavTab`, `MainContent.renderView`, and `isSelfScrolling` patterns before editing.
2. Add the new union member, component import, switch case, and self-scrolling entry as one narrow route change.
3. Run `npm run typecheck` and the focused Mortgage Deed state/config/compiler tests. This ensures the new component route and tab ID remain type-safe without running external workflow actions.
4. Inspect the diff to verify only `AppContext.tsx`, `App.tsx`, and this phase plan's execution record changed for Phase 5; preserve unrelated working-tree changes.
5. If an app shell or component test harness is available, verify selecting `activeTab = 'mortgage_deed_wizard'` renders the Mortgage wizard and its Back action returns to `document_generator`. Do not claim a direct URL route, since this app does not use one for these wizards.

## Verification checklist

- `NavTab` accepts the new internal ID and existing identifiers remain unchanged.
- `App.tsx` renders the Phase 4 component for the exact new ID.
- The wizard ID is included in the self-scrolling parent layout list.
- The component remains isolated from backend template registration and later navigation entry points.
- The wizard Back button continues to select Document Generator.
- Existing route cases, app pathname handling, role gates, and other wizard workflows are unchanged.
- `npm run typecheck` and focused Mortgage Deed tests pass.

## Acceptance criteria

- The Mortgage Deed wizard can be selected and rendered through the established internal tab mechanism.
- Its internal layout receives the correct self-scrolling shell.
- No visible card, task-template entry, server template ID, URL route, or persistence behavior is added in this phase.
- Existing wizard navigation and other app views continue to type-check and use unchanged identifiers.
- The Phase 5 execution record accurately reports implementation and verification results.

## Stop point

## Phase 5 execution record

Added the `mortgage_deed_wizard` internal tab to `NavTab`, mapped that ID to `<MortgageDeedWizard />` in `App.tsx`, and included it in the self-scrolling wizard shell.

- No URL route, visible navigation card, task-picker entry, template registration ID, or persistence path was added.
- The Mortgage component's Back action still selects `document_generator`.
- `npm run typecheck` passed.
- Focused Mortgage Deed tests passed: 4 files, 21 tests.
- `git diff --check` passed.
- No interactive app-shell/browser check was available in this environment. Direct rendering through the component switch is type-checked, but visual routing behavior was not manually verified.

Phase 5 internal routing is complete. Phase 5 does not authorize Phase 6 navigation cards or task-template picker changes.
