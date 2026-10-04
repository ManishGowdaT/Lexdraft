# LexDraft Client Interface — Phase 1 Plan

## Goal

Implement the authenticated client workspace shell described in Phase 1 of `CLIENT_INTERFACE_PREMIUM_UI_IMPLEMENTATION_PLAN.md`, using the verified source and token mapping in `CLIENT_INTERFACE_PHASE_0_BASELINE.md`.

## Implementation sequence

1. Replace the horizontal navigation strip with a persistent desktop sidebar containing all seven existing destinations, grouped into workspace and account sections.
2. Keep a compact mobile header and add an accessible navigation drawer with backdrop, close control, Escape handling, route-change close behavior, and scroll lock while open.
3. Refresh the shell header with LexDraft identity, client-workspace descriptor, user identity, and sign-out, using the existing LexDraft palette and typography tokens.
4. Apply shell-level canvas, sidebar, content spacing, borders, active navigation, hover, focus-visible, and dark-theme treatment. Keep all styling in `ClientLayout.tsx` and scope global variables via existing theme classes.
5. Preserve current routes, route guards, labels, sign-out behavior, content outlet, and page content. Do not edit staff UI or downstream client pages in this phase.

## Files

- Update `src/components/client/ClientLayout.tsx` only for runtime UI behavior.
- This plan is the phase-specific implementation record.

## Acceptance checklist

- [ ] Desktop (large breakpoint and wider): fixed/persistent vertical sidebar, no horizontal navigation strip, all seven routes directly visible and correctly active.
- [ ] Mobile/tablet: menu control is labelled and reports expanded state; drawer exposes the same links and account actions; backdrop and close control work; Escape closes; body scroll is restored after close; selecting a route closes the drawer.
- [ ] Keyboard users can tab to every item and see a clear focus ring; current route uses `aria-current="page"` through `NavLink` and visual active state.
- [ ] User name is visible or otherwise accessible at compact widths; sign-out remains available.
- [ ] Shell uses the LexDraft light/dark tokens documented in the Phase 0 baseline; no Hyer colors or global CSS changes.
- [ ] Route paths, `Outlet`, logout invocation, and post-logout redirect remain unchanged.
- [ ] No changes to login, partner/lawyer shell, page content, data, APIs, or authorization.

## Verification

Review the diff for scope, TypeScript structure, correct route links, focus/ARIA behavior, responsive breakpoints, and token usage. Do not run tests unless the user asks for tests or verification.
