# LexDraft Client Interface — Phase 6 Plan

## Goal

Bring client onboarding, sign-in, email verification, password recovery, and secure request connection into the LexDraft visual system, while preserving authentication semantics and safe redirects.

## Implementation sequence

1. **Client-scoped auth presentation** — Add `.client-auth` styling for public client registration and verification pages and the `expectedRole === 'client'` branch of shared `LoginPage`. Keep partner/lawyer and workspace-choice rendering outside the client scope.
2. **Registration and verification** — Refresh account creation, verification-in-progress/success/invalid states, resend feedback, password guidance, and navigation links. Preserve password length, API payloads, token extraction/removal, anti-enumeration copy, and return-to-client-login behavior.
3. **Password reset** — Restyle the shared reset-token page with the existing LexDraft tokens and responsive controls. The reset URL currently contains only `/reset-password/:token`, so role cannot be determined from that route; use neutral shared LexDraft styling without changing role-specific authentication behavior, APIs, validation, or redirects.
4. **Claim and client edge states** — Confirm the claim page uses the shell's client primitives and retain invalid-token, busy, error, and secure-link behavior. Review client loading, API error/retry, empty, stale, unauthorized, expired, disabled, and success states against the existing inventory; no state should imply new permissions.
5. **Review** — Confirm no login styling selector affects partner/lawyer branches and no route/security logic changed.

## Safe-change boundary

- Keep authentication endpoints, credentials, role checks, returnTo sanitization, remember-email behavior, token format, token history removal, and password validation unchanged.
- The shared reset page has no role signal in its URL. Keep its treatment neutral and shared; do not invent a role or new return URL.
- Preserve reset's current success redirect and all existing account verification/expiry disclosures.
- Never expose verification-token fragments in the URL after consumption.
- Keep anti-enumeration messaging for registration and verification resend.
- Keep client claim protected by existing client authentication and secure token validation.

## Acceptance checklist

- [ ] Client login has LexDraft colors, inputs, visibility toggle, remember-email, forgot-password, submit states, registration link, and safe return target.
- [ ] Partner/lawyer login and shared workspace chooser remain visually/functionally unchanged.
- [ ] Registration retains name/email/password controls, 15-character helper, errors, busy/success copy, and safe client login link.
- [ ] Verification retains verifying/verified/invalid states, resend behavior, notice, and sign-in links; URL fragment is removed before API request.
- [ ] Reset retains valid/loading/error/success states, password rules, theme toggle, APIs, and existing redirects; visual scope is explicitly shared because role is unavailable in the URL.
- [ ] Claim keeps client guards, token validation, error/busy state, and navigation to the connected matter.
- [ ] No new API capabilities, role inference, or security decisions are introduced.

## Verification

Review role-specific render branches and API/route diff; run `git diff --check`. Do not run tests unless explicitly requested.
