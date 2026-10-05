# LexDraft Client Interface — Phase 0 Plan

## Goal

Establish a verified baseline for the client UI redesign before changing components. Phase 0 delivers a route/content/behavior checklist, an audit of the existing LexDraft design tokens and client-specific styling, and reusable page-pattern decisions. It does not change UI behavior or application code.

## Work sequence

1. **Confirm route ownership and guards.** Trace client and adjacent public routes in `src/App.tsx` and `src/routing.ts`. Record which component renders each route and which authentication/role checks apply.
2. **Inventory displayed information and controls.** Inspect each routed page and shared child component. Record information groups, fields, actions, notices, permissions, and loading/empty/error/success states.
3. **Map brand tokens.** Read `src/index.css` and `src/App.css`. Record the existing light/dark colors, typography, spacing, radii, shadows, and focus conventions that should govern the redesign.
4. **Audit client-specific styling.** Identify hard-coded colors and utility classes in client pages and shared onboarding/login pages. Mark shared components for scoped treatment so staff views are not accidentally restyled.
5. **Define page patterns.** Specify shell/navigation, title/intro, information surfaces, status labels, buttons, fields, alerts, empty/loading/error states, and confirmation dialogs in terms of the existing tokens.
6. **Publish the acceptance checklist.** Create a route-by-route baseline that later phases can check for preserved information, controls, accessibility, permissions, and responsive behavior.

## Phase 0 deliverables

- `CLIENT_INTERFACE_PHASE_0_BASELINE.md`: verified route/guard inventory, page-level content and interaction checklist, token mapping, styling hotspots, shared-component risk notes, and acceptance checklist.
- This plan: sequence and scope used to produce the baseline.

## Safe-change boundary

- Read the source and document the baseline. No JSX/CSS/component edits, route changes, API changes, permission changes, or authentication changes in Phase 0.
- Do not add duplicate palette definitions. Phase 1 may add client-scoped aliases only if implementation demonstrates they are needed, and those aliases must point to the existing global tokens.
- Do not apply Hyer colors, logo, aviation imagery, or exact component geometry. Translate only its hierarchy, restraint, and editorial spacing into LexDraft's existing visual system.
- Keep client styling isolated from shared staff UI. The shared login and reset components require explicit client-role scoping in later implementation.

## Completion criteria

- Every active client-facing route and its guard/redirect behavior is documented.
- The checklist covers every displayed information group and interactive control, including conditional, loading, empty, failure, and success states.
- Existing palette and supporting tokens are mapped to proposed client patterns; direct color-class hotspots are recorded.
- Any route/component ambiguity is marked explicitly rather than treated as confirmed UI.
- No behavior or source styling was changed during Phase 0.
