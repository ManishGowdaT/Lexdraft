# LexDraft Client Interface — Phase 8 Plan

## Goal

Close out the client UI against the master plan’s global acceptance criteria. Phase 8 is an additional finalization phase because the master plan ends at Phase 7. Keep product behavior, legal signing meaning, and staff styling stable.

## Implementation sequence

1. **Remaining client visual consistency** — Review components embedded in the client routes that are shared with staff. Where their styling currently uses hard-coded slate colors, add an opt-in client palette treatment that uses existing LexDraft tokens while leaving default staff presentation intact.
2. **Accessibility closure and documented boundary** — Recheck the Phase 7 decision-dialog improvements, labels, live updates, and signature canvas. Do not add a new signature method or change signing authorization/consent as part of visual closeout. Record any input-method limitation that requires product/legal direction.
3. **Global acceptance audit** — Confirm all seven client destinations, navigation, brand tokens, responsive source patterns, route/security boundaries, payment/legal disclosures, and client-only styling scope against the master plan.
4. **Closeout** — Update this plan with completed work and known limitations, inspect the final changes, and run `git diff --check`. Do not run tests unless explicitly requested.

## Safe-change boundary

- Preserve APIs, routes, authorization, document visibility, payment semantics, legal disclosures, signing consent, and authentication behavior.
- Shared components may receive an explicit client appearance option; default rendering on staff routes must remain unchanged.
- Use only existing LexDraft color tokens; no new palette or external font dependency.
- Do not introduce a typed-signature option or alternative signing input without product/legal direction.

## Acceptance checklist

- [ ] Embedded client controls use the LexDraft palette consistently, including the signing surface; staff default styling stays unchanged.
- [ ] All seven authenticated destinations remain reachable through desktop sidebar and mobile navigation.
- [ ] Responsive layouts retain page content/actions; review is source-based unless browser inspection is available.
- [ ] Dialog focus, field labels, status announcements, consent copy, test-payment notices, and secure-sharing explanations remain intact.
- [ ] Existing auth/security/payment/signing behavior is unchanged.
- [ ] Keyboard-only signature drawing limitation is documented if it remains unresolved.
- [ ] `git diff --check` passes; no tests run unless requested.

## Implementation notes

- Added an opt-in `clientPalette` presentation to `SignatureCanvas`. Client signing now uses existing ink, stone-border, warm-gray, and input/button radius tokens; the default presentation used by staff remains unchanged. White canvas fill is preserved so the exported signature image remains opaque and consistent with existing behavior.
- Retained the signature canvas accessible name and live drawn/cleared announcement, plus the Phase 7 decision-dialog focus handling. The canvas itself still accepts pointer/touch drawing only.
- Confirmed `App.tsx` exposes all seven authenticated destinations through the client layout and that secure-sharing, private-draft, electronic-consent, TEST-payment, and simulated-delivery disclosures remain in their existing pages.
- No API, route, permission, payment, auth, or signature submission semantics changed. Review was source-based; no tests or browser visual checks were run.

## Acceptance status

- [x] Client signing surface can opt into LexDraft tokens without changing staff default styling.
- [x] All seven destinations remain reachable through desktop sidebar and mobile drawer.
- [x] Source review confirms responsive layouts retain content and actions.
- [x] Dialog focus, labels, live status, consent copy, and legal/payment disclosures remain intact.
- [x] Existing auth, security, payment, and signing behavior is unchanged.
- [ ] Keyboard-only users still cannot draw on the signature canvas; an equivalent input method needs product/legal direction.
- [x] `git diff --check` passes; no tests run.
