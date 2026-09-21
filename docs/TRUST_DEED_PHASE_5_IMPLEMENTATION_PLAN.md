# Trust Deed — Phase 5 Implementation Plan: App Routing

## Goal

Wire the already-built Trust Deed wizard into the application's active-tab routing, following the existing Gift Deed route pattern. This phase makes the wizard mountable through typed application state and gives it the same self-scrolling page layout as the other agreement wizards.

## Current foundations

- Wizard component: `src/components/agreements/TrustDeedWizard.tsx`
- Route switch and layout behavior: `src/App.tsx`
- Active tab union: `src/context/AppContext.tsx` (`NavTab`)
- Pattern to mirror: `gift_deed_wizard`

Phase 5 is routing only. User-facing links and buttons that open the wizard belong to Phase 6; template registration belongs to Phase 7; backend and persistence handling belong to Phase 8. Do not add those pieces here.

## Planned files

### `src/context/AppContext.tsx`

Add `'trust_deed_wizard'` to the `NavTab` string union alongside the other agreement wizard tabs. Search the repository for any other exhaustive `NavTab` maps or switches and update only those that require a case for the new tab to type-check or render correctly.

### `src/App.tsx`

1. Import `TrustDeedWizard` from `./components/agreements/TrustDeedWizard`.
2. Add a `case 'trust_deed_wizard': return <TrustDeedWizard />;` branch in `renderView`, adjacent to the Gift Deed and other agreement wizard cases.
3. Add `'trust_deed_wizard'` to the `isSelfScrolling` tabs list so the wizard receives the same fixed-height, overflow-hidden app shell as `gift_deed_wizard`.

Keep placement and behavior parallel to Gift Deed; do not refactor existing routes or layout behavior as part of this change.

## Navigation and verification approach

Phase 6 owns permanent navigation entry points, so Phase 5 should not add a sidebar, generator card, dashboard action, or template link. Verify the route by temporarily setting the active tab to `trust_deed_wizard` through an existing local harness or a short-lived development-only route trigger. Remove any temporary trigger after confirming the component mounts. Do not leave test-only navigation in the app.

Smoke-check that:

- the Trust Deed wizard renders from the App route without a blank page or runtime import error;
- the wizard uses the intended self-scrolling layout and its own pane scroll behavior;
- switching among its seven sections still works and the live preview remains visible;
- returning to Gift Deed and other existing routes retains their current behavior.

## Implementation sequence

1. Inspect `NavTab` consumers and App route/layout switches for exhaustive handling.
2. Add the new tab key to `NavTab`.
3. Import the Trust Deed wizard and add its route case to `src/App.tsx`.
4. Include the tab key in the self-scrolling layout list beside Gift Deed.
5. Run `npx tsc --noEmit` and `git diff --check`.
6. Verify the route with a temporary local trigger or harness, then remove that trigger and inspect the final diff to confirm the permanent change is limited to routing/type wiring.

## Acceptance criteria

- `trust_deed_wizard` is a valid typed `NavTab` value.
- App routing renders `<TrustDeedWizard />` for that active tab.
- The wizard is listed in the self-scrolling page layout.
- A local smoke check confirms the route mounts and existing agreement routes remain functional.
- No persistent navigation entry point, template registration, save/submit behavior, backend handler, or unrelated workflow change is introduced.
- `npx tsc --noEmit` passes.

## Stop point

After the route, layout registration, type check, and smoke check are complete, report the changed paths and results. Stop and wait for the user's explicit `PROCEED` before beginning Phase 6 Navigation Entry Points.
