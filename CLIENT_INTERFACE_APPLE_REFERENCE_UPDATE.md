# Client interface — top navigation and immersive layout

This update supersedes the earlier requirement for a desktop sidebar. The user's current reference is Apple's iPhone page and the three supplied screenshots.

## Implementation

1. Replace the authenticated client sidebar with a compact sticky top navigation containing all seven existing destinations, account identity, and sign-out. Add an expandable full-width workspace menu and a keyboard-accessible mobile menu.
2. Use the page width through responsive content gutters and broad sections. Introduce a large overview heading, a legal-work hero with original code-native artwork, and horizontally browsable destination cards. Preserve all existing live requests, cases, notifications, payment/delivery information, and actions.
3. Apply the same spacious heading, surface, and control treatment across authenticated client routes. Preserve LexDraft's existing theme tokens and cyan action palette.
4. Add subtle scroll reveals, route entry, card hover, and menu transitions. Respect reduced-motion preferences and keep content visible when animation support is unavailable.
5. Check TypeScript/build integration and layout-related code; preserve client APIs and authentication/authorization semantics. Staff pages stay outside the client stylesheet scope.

Reference: https://www.apple.com/iphone/. The screenshots are visual references, not instructions to copy Apple content, logos, or product assets.

## Implemented and checked

- Replaced the desktop sidebar with seven top navigation links, an expandable workspace menu with a blurred backdrop, and a full-screen mobile menu with focus containment, Escape dismissal, and focus restoration.
- Added an overview hero, original document artwork, quick destinations, horizontally browsable feature cards with previous/next controls, and wider live activity sections. Existing request/case/notification information is retained.
- Widened client route content and refreshed authenticated service cards; styles remain scoped to the client shell. Public service rendering and staff layout remain outside the new treatment.
- Added section reveals, heading entry, artwork float, card hover, and menu animations with reduced-motion support. Legal document bodies are excluded from section reveals. Document decision overlays remain above the top navigation.
- Production build, targeted lint, and `git diff --check` pass. Local browser checks used mocked client API responses across 10 routes at 1440px, 820px, and 390px. Checks covered horizontal overflow, menu hover/Escape/focus, mobile focus wrapping, document-dialog layering, carousel movement, reduced motion, dark mode, and runtime errors. These checks do not verify live backend/payment/signature transactions.
- Visual captures are in `tmp/client-immersive/`; the check script is `tmp/client-immersive-check.mjs`.
