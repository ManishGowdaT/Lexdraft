# LexDraft Client Interface — Phase 7 Plan

## Goal

Complete the responsive, accessibility, and consistency review defined by the master implementation plan. Fix concrete issues in client-owned UI while preserving route behavior, permissions, APIs, and content. Keep shared staff pages outside client-only styling.

## Review sequence

1. **Responsive review** — Inspect the client shell/navigation and representative dense pages (overview, service/request forms, matter/document detail, signing, fulfillment) at mobile, tablet, and desktop layouts. Check overflow, reachable actions, long titles/codes, and layouts around existing breakpoints.
2. **Accessibility review** — Review semantic landmarks/headings, keyboard-visible focus, navigation current state and drawer behavior, field labels/help/errors, status announcements, icon-only controls, contrast/status meaning, and reduced-motion behavior. Fix actionable gaps without changing workflow semantics.
3. **Consistency review** — Compare client-owned controls and states against LexDraft tokens and shared client styles. Verify light/dark treatment only where currently supported; remove client-only declarations that conflict with the app theme.
4. **Scope review** — Confirm client styles are imported/applied only in client routes/components, and shared login/reset visual changes remain appropriately scoped or neutral. Confirm no non-client layout or route behavior was changed.
5. **Closeout** — Record any review fixes here, inspect the final diff, and run `git diff --check`. Do not run tests unless explicitly requested.

## Safe-change boundary

- No API, route, auth, permission, polling, signing, payment, or document-visibility changes.
- Preserve the desktop persistent sidebar and all seven authenticated destinations.
- Preserve all existing labels, disclosures, helper copy, and action meaning except for accessibility attributes or layout-only adjustments.
- Keep changes limited to concrete findings in Phase 7 review; do not expand the redesign scope.

## Acceptance checklist

- [ ] Mobile navigation exposes every authenticated destination and sign-out accessibly; active route is announced.
- [ ] Representative pages reflow without clipped actions or unintended horizontal page scrolling.
- [ ] Keyboard focus is visible and usable across navigation, forms, dialogs, and document/signature actions.
- [ ] Inputs have accessible labels and applicable help/error relationships; status and error updates are announced.
- [ ] Reduced-motion preferences are respected by client-specific transitions/animations.
- [ ] Client status is communicated in text as well as color; responsive long content remains readable.
- [ ] Dark mode treatment is consistent with existing app support.
- [ ] Non-client workspaces are not affected by client-specific styling.
- [ ] `git diff --check` passes; no tests run unless requested.

## Review findings and implementation notes

- The document decision dialog had modal semantics but no focus entry, focus containment, Escape close, or focus restoration. Added these behaviors and an explicit label for the change-reason field in `ClientMatterPages.tsx`.
- Added an accessible name to the signature drawing surface and a live announcement for its drawn/cleared state in `SignatureCanvas.tsx`. The component is shared with the staff signing page, so the change is limited to accessibility metadata and applies consistently to both uses.
- Source review confirms responsive reflow rules for the portal shell, navigation drawer, forms, document view, and fulfillment form; route actions remain visible in stacked layouts. Long names are truncated with a title in the shell, and document/matter content containers use `min-w-0`/responsive grids.
- A keyboard-only user still cannot draw a signature on the existing canvas. A typed-signature alternative would alter signing semantics and is not introduced as a layout/accessibility-only change. This remains an accessibility limitation to address with a product/legal decision.
- Reviewed source and responsive classes; no browser-based visual inspection was available in this pass. Tests were not run.

## Acceptance status

- [x] Mobile navigation exposes all seven destinations and sign-out; active links use `NavLink` current-page semantics.
- [x] Source review confirms the representative pages reflow through responsive grid/flex layouts, with no fixed-width page content found in the reviewed client pages.
- [x] Navigation and decision dialogs have keyboard focus handling; decision dialogs now contain and restore focus.
- [x] Forms use visible labels; status/error regions use semantic roles, and the signature canvas now has an accessible name and status announcement.
- [x] Client-specific shared transitions honor reduced-motion preferences.
- [x] Status text accompanies semantic colors; dark token mappings are used by the client shell and matter/document surfaces.
- [x] Client UI styling remains scoped to client roots; shared signature canvas change is accessibility-only.
- [x] `git diff --check` passes.
- [ ] Signature drawing itself remains pointer/touch-only; an equivalent keyboard signing method needs product/legal direction.
