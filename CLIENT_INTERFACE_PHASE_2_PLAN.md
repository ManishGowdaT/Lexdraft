# LexDraft Client Interface — Phase 2 Plan

## Goal

Create one client-scoped visual foundation for common controls and states, grounded in the existing LexDraft tokens documented in `CLIENT_INTERFACE_PHASE_0_BASELINE.md`. Apply it to the authenticated shell subtree without changing route behavior, API behavior, or staff styling.

## Work sequence

1. Add a client-only stylesheet and attach its scope to `ClientLayout`; leave shared/global CSS untouched.
2. Normalize client headings, paragraph/helper text, links, input/select/textarea controls, checkboxes, buttons, focus rings, disabled states, and semantic feedback using existing palette/radius/shadow variables.
3. Normalize common content surfaces and preserve request/review/payment status semantics; use text and existing labels in addition to color.
4. Keep public onboarding and shared login/reset pages outside this stylesheet; their visual changes require client-specific role scoping in Phase 6.
5. Audit the resulting diff to ensure styles do not leak outside `.client-ui` and do not hide or change existing information or actions.

## Files

- Add `src/components/client/client-ui.css` for `.client-ui`-scoped common patterns.
- Update `src/components/client/ClientLayout.tsx` to import the stylesheet and provide the style scope.
- No page-level data, action, route, or permission changes.

## Acceptance checklist

- [ ] Existing tokens remain the only brand palette source; no Hyer colors are introduced.
- [ ] Authenticated client headings and secondary copy inherit readable brand typography and colors.
- [ ] Inputs, selects, textareas, checkboxes, and buttons have consistent dimensions, borders, focus-visible and disabled states.
- [ ] Primary actions use the LexDraft cyan token with readable foreground; neutral/destructive actions retain their meaning.
- [ ] Common bordered white surfaces use stone borders and client card radius.
- [ ] Existing status labels and semantic alert meaning remain visible and are not conveyed by color alone.
- [ ] Styles are scoped to authenticated client pages; staff login, partner/lawyer workspace, and public onboarding are unaffected.
- [ ] No route, action, permission, helper copy, field label, or accessibility semantics change.

## Verification

Review CSS scope, token references, selector targets, and diff formatting. Do not run tests unless explicitly requested.
