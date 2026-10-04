# LexDraft Client Interface — Phase 0 Baseline

Source review date: 2026-10-04

This is the pre-redesign source baseline for `CLIENT_INTERFACE_PREMIUM_UI_IMPLEMENTATION_PLAN.md`. It describes routes and behavior found in the code, and distinguishes routed UI from components that are not currently mounted by `App.tsx`.

## 1. Route and guard inventory

| URL | Route component | Guard / behavior verified in source |
|---|---|---|
| `/client/login` | `LoginEntry(expectedRole="client")` → `LoginPage` | Public entry. Authenticated users are redirected to a safe `returnTo` or role home. Shared login component; styling must be client-scoped. |
| `/client/register` | `ClientRegistrationPage` | Public. Posts client registration and shows a neutral email-verification notice. Carries a safe return target into the sign-in link. |
| `/client/verify-email` | `ClientEmailVerificationPage` | Public token verification, invalid/expired state, and resend-verification flow. |
| `/reset-password/:token` | `TokenRoute(reset)` → `ResetPasswordPage` | Public, shared reset UI; token and theme are passed to reset page. Actual route includes `:token`; it is not `/reset-password` without a token. Client styling must not alter staff reset UI. |
| `/services` | `ClientServicesPage` | Public service catalogue/request form. If a signed-in client opens it, the page redirects to `/client/services`. Other authenticated-role behavior is owned by this page and should be checked before changing. |
| `/client` and nested `/client/*` | `ClientLayout` and children | `RequireAuth` first, then `RequireClient`. Unauthenticated users go to `/client/login` with a safe return path; signed-in non-client roles go to their staff home. Unknown nested route redirects to `/client`. |
| `/client` | `ClientDashboardPage` | Authenticated client overview. Loads `/client/overview` using `useWorkspace`; refreshes on focus/visibility and every 45 seconds while visible. |
| `/client/services` | `ClientServicesPage` | Authenticated service catalogue and request form; authenticated mode posts to `/client/requests`. |
| `/client/requests` | `ClientRequestsPage` | Loads account-linked requests; supports requested-information response. |
| `/client/matters` | `ClientMattersPage` | Loads securely shared matters. |
| `/client/matters/:matterId` | `ClientCasePage` | Routed lifecycle/case page; loads `/client/matters/:matterId/lifecycle`. It is not the `ClientMatterDetailPage` export in `ClientMatterPages.tsx`. |
| `/client/claim/:token` | `ClientClaimPage` | Protected by both client guards; connects token to authenticated account and navigates to the resulting matter. |
| `/client/signatures/:signerId` | `ClientSigningPage` | Protected digital-signing flow. |
| `/client/documents` | `ClientDocumentsPage` | Lists released document versions. |
| `/client/documents/:releaseId` | `ClientDocumentPage` | Released document review/approval and conditional fulfillment. |
| `/client/account` | `ClientAccountPage` | Profile display and password reset email request. |
| `/client/help` | `ClientHelpPage` | Help guidance and link to account. |

### Route coverage notes

- `ClientMatterDetailPage` is exported from `ClientMatterPages.tsx`, but no route in `App.tsx` currently renders it. Treat it as unrouted/possibly legacy until confirmed; do not count it as a distinct user-visible route in implementation without checking intended behavior.
- The overview, lifecycle case page, and service catalogue each contain some duplicated or overlapping information. Phase 0 preserves the current output; later phases can improve hierarchy without dropping information.
- `LoginPage` is shared among client, partner, and lawyer sign-in. `ResetPasswordPage` is also shared. Any redesign of these files must use an explicit client-role boundary or a client-only wrapper.
- `/services` is a public route and must remain usable outside the authenticated client shell. Do not put `ClientLayout` around it globally.

## 2. Route-by-route content and interaction checklist

### Client login — `/client/login`

- Email and password fields with labels, email placeholder, browser autocomplete, and controlled values.
- Password visibility toggle with accessible dynamic label.
- Remember-email checkbox; forgot-password view with email field, send-reset action, busy state, and return-to-login action.
- Sign-in action and busy label; role-specific sign-in controls on shared form; client registration link.
- Login errors/statuses and safe `returnTo` behavior.
- Shared login page also has non-client workspace chooser; must remain unaffected by client UI work.

### Registration — `/client/register`

- Full name, email, password; field constraints and browser autocomplete.
- Password helper: minimum 15 characters; create-account button and busy/error states.
- Post-submit verification notice including link expiry and next steps; continue-to-sign-in action.
- Existing-account sign-in link and home link.

### Email verification — `/client/verify-email`

- Verifying, verified, and invalid/expired states.
- Verification success explains that account is ready and provides client sign-in action.
- Invalid state asks for registered email and provides resend action; includes busy, notice, and error states.
- Return-to-sign-in action.

### Password reset — `/reset-password/:token`

- Shared page consumes token, supports reset form and result states, and returns to sign-in. Confirm all client-visible labels and actions by reading the complete component during the phase that scopes its visual update. Do not change shared staff reset behavior.

### Secure request claim — `/client/claim/:token`

- Explains connection of an accepted public request to the signed-in, verified account.
- Connect action; invalid-token disabled state; busy, success-navigation, and error states.

### Client shell — all `/client/*` pages

- LexDraft/Client workspace identity, home link, signed-in user name, sign-out action, route navigation, active nav treatment, responsive navigation, main landmark, and content outlet.
- Current desktop navigation destinations: Overview, Services, My requests, Matters, Documents, Account, Help.
- Current mobile treatment is an overflow-x scrolling nav row. Navigation is persistent but not a desktop-only vertical sidebar; this is a Phase 1 redesign target.
- Sign-out awaits logout and routes to `/client/login`.

### Overview — `/client`

- Welcome with first name and workspace purpose.
- Refresh updates action; workspace loading/error state and retry.
- Requests: service-title snapshot, status, partner response, linked case action; empty-state secure-link explanation.
- Cases: matter title, current progress label, handler role/name, released document-version count, pending signer count, quotes and order statuses, delivery statuses and simulated marker; open case action.
- Case-empty explanation for signed-in vs public requests.
- Recent updates: latest 20 notifications with title/message, linked matter, timestamp of last update, 45-second visible refresh explanation.
- Browse legal services action.

### Services — `/client/services` and `/services`

- Service catalogue, service selection/context, dynamically configured questions, and request submission confirmation/error/loading/empty states.
- Authenticated submission uses current user name and verified email as read-only values, plus client request endpoint. Public submission collects name/email/phone.
- Dynamic field types present in source: text, email, number, date, select, multiselect, boolean; required flags and configured options.
- Submit action, idempotency key behavior, post-submit request identifier, authenticated “View my request” link, retry and loading states.
- Signed-in client on `/services` is redirected to `/client/services` after auth initialization.
- Capture exact catalogue field labels and copy from live API only at UI implementation time; server-provided service configuration determines these fields.

### Requests — `/client/requests`

- Intro states the account-linked scope and refresh behavior.
- Each request: service title, submitted date, status, partner response, converted matter link when present.
- `NEEDS_INFORMATION`: provide-information action opens dynamic field editor; text/email/number/date/select/multiselect/boolean controls; required markers; send response and cancel actions; saving/error states.
- Error alert with retry; submitted status notice; empty-state explanation of signed-in requests and secure invitation linking; browse-services and help actions.

### Matters — `/client/matters`

- Matter list: matter code, title, client name, released-document count, pending-decision count.
- Open matter action; loading, load error/retry, and empty-state explanation.

### Case lifecycle — `/client/matters/:matterId`

- Workspace back link, matter title; refresh action; load/error state.
- Current legal team tasks: label, handler role/name, updated and optional due date; description that this is a current snapshot, not event history; no-task explanation.
- Released documents/signing: only released versions, document title/version/approval state; private drafts explanation; no-release explanation; signer status and conditional digital review/sign action.
- Payments/fulfillment: quote currency/total and order status/provider; delivery option/status, simulated marker, pickup address, delivery events; no-record explanation.
- Updates: notification title/message/time and empty state.

### Documents — `/client/documents`

- Explanation that only released versions appear.
- Each row: document title, matter title, version, review/approval status.
- Open release action; loading, error/retry, and empty states.

### Released document — `/client/documents/:releaseId`

- Document and matter context, released version, approval status/expiry and decision permission (verify all labels against full component during later implementation).
- PDF/document content area and load/retry states.
- Approve and request-changes actions when authorized; read-only explanation when this client is not the designated approver.
- Confirmation dialog; cancel/confirm; request-changes reason textarea, character limit, disabled/busy state, saved/error feedback.
- Signing state/explanation when signatures exist.
- Conditional `ClientFulfillmentPanel` based on server permission.
- Preserve document release boundary and never style hidden draft content as accessible.

### Fulfillment panel — shown conditionally on released document

- Existing provider is Razorpay TEST and delivery is simulated; preserve notice adjacent to decision/action.
- Delivery options: standard, next day, same day, self pickup.
- Recipient name, phone, delivery address; address not required for pickup.
- Arrange pickup / get quote action, processing state, server-total quote.
- Open TEST checkout action; payment already confirmed, verified, failed, dismissed, unavailable, and retry-adjacent messages; refresh lifecycle after outcomes.
- `useWorkspace` loading/error and permission behavior. Do not present as production collection or real delivery.

### Digital signing — `/client/signatures/:signerId`

- Document title, version, signer name, full HTML content.
- Signature canvas; explicit electronic-sign consent checkbox; sign action disabled until signature and consent are present.
- Decline reason textarea and decline action disabled until minimum reason text is present.
- Busy state, recorded-response status, API error, loading/error/retry state.

### Account — `/client/account`

- Name, verified email, account type.
- Explanation: contact legal team for name/email correction; email changes require verification and cannot be done here.
- Password/security explanation that reset goes to verified email and completing reset signs out other active sessions.
- Send reset link action; sending, success, and error states.

### Help — `/client/help`

- Missing matter/document guidance and legal-team contact direction.
- Sign-in detail guidance with account settings link.
- Contact method guidance; explicitly says in-workspace messaging/support tickets are unavailable.

## 3. Existing design-system mapping

Source of truth: `src/index.css` (`:root`, `.dark`, `@theme`) with a few legacy aliases. `src/App.css` and Tailwind utility classes can override these locally.

| UI role | Existing light token/value | Existing dark value | Phase 1 client use |
|---|---|---|---|
| Main page canvas | `--color-stone-canvas: #fafaf9` | `#1c1917` | Client workspace base |
| Card/input surface | `--color-pure-white: #ffffff` | `#27241d` | Content surfaces and fields |
| Primary text | `--color-ink-black: #0c0a09` | `#f5f0eb` | Headings/body text |
| Secondary text | `--color-warm-gray: #78716c` | `#a8a29e` | Descriptions/helper text |
| Muted helper/disabled | `--color-ash-gray: #a8a29e` | `#78716c` | Secondary metadata/disabled states; check contrast before using for text |
| Borders/dividers | `--color-stone-border: #e8e6e5`; `--color-stone-muted: #d6d3d1` | `#3d3631`; `#504945` | Hairlines, control borders, row separators |
| Active selection wash | `--color-sky-wash: #c1e1f7` | `#1a3a52` | Selected nav/active row background |
| Brand CTA | `--color-cyan-signal: #2d8fd4` | `#3ba6f1` | Primary button/links where contrast passes |
| CTA/outline edge | `--color-cyan-edge: #2580c0` | `#2d8fd4` | Outlines/hover/focus accents; verify contrast by context |
| Status semantics | `--color-vivid-green: #15803d`; `--color-tangerine: #b45309`; `--color-lavender: #6d28d9` | `#34d399`; `#fbbf24`; `#a78bfa` | Status foregrounds only with readable surface treatment and non-color label |
| Typography family | `--font-inter` → Inter/system sans | same | Retain; no font dependency |
| Body / body leading | `--text-body: 15px`; `--leading-body: 1.6` | same | Working copy and labels; verify dense metadata remains legible |
| Body large | `--text-body-lg: 17px`; `--leading-body-lg: 1.6` | same | Intro and descriptive copy |
| Heading scale | 21px / 25px / 32px / 38px / 50px | same | Page title and section hierarchy; use 50px selectively |
| Spacing | 4px base; 8–112px scale; `--section-gap: 64px` | same | Spacious but scannable workspace rhythm |
| Card/input/button radii | cards 10px; inputs 6px; buttons 9999px (token values) | same | Existing LexDraft shapes; keep consistency rather than cloning Hyer geometry |
| Shadows | subtle card `0 4px 16px` at 5%; modal `0 8px 24px` at 8% | cards none; modal stronger | Reserve elevation for overlays and genuinely floating UI |

### Token caveats

- `@theme` aliases refer to CSS custom properties; some client JSX currently uses Tailwind `slate-*`, `sky-*`, and status utility colors directly instead of the semantic palette.
- The body uses `--bg-main`/`--text-body`; client shell sets its own hard-coded light/dark canvas. Dark mode mappings exist globally, but client shell/page currently use direct Tailwind dark classes and do not consistently consume global aliases.
- Do not assume `--color-ash-gray` is suitable for small text on white. Use measured contrast and prefer `--color-warm-gray` for readable helper copy.
- Current reference says buttons/fields need better placeholders. Preserve current accessible labels; placeholders are supplemental examples only, never replacements for labels.

## 4. Direct styling hotspots to normalize in later phases

This is a location audit, not a complete token-by-token count. The client pages use several overlapping palette systems:

| Files | Current styling patterns found | Planned normalization |
|---|---|---|
| `src/components/client/ClientLayout.tsx` | Hard-coded `#f5f7fa`; slate text/surfaces/borders; sky active/focus colors; dark slate utilities | Client shell tokens and sidebar-specific active/focus states; desktop sidebar/mobile nav behavior in Phase 1 |
| `src/pages/client/ClientDashboardPage.tsx` | `sky-800` links, generic border classes, hard-coded text sizes; shared card literal in `ClientWorkspacePages.tsx` | Shared client page/list/status/action patterns; Phase 3 |
| `src/pages/client/ClientWorkspacePages.tsx` | Reusable card uses slate border/surface and many slate/sky utilities; controls include generic `border` and `bg-slate-900` | Client-scoped surface, text, timeline, status, alert, and action variants; Phases 2–4 |
| `src/pages/client/ClientRequestsPage.tsx` | Slate surfaces, emerald success, rose errors, amber response, sky links; fields/buttons embedded inline | Semantic alert/status tokens and shared dynamic fields/actions; Phases 2–3 |
| `src/pages/client/ClientMatterPages.tsx` | Card literal uses slate + shadow; sky links/focus; generic form/modal controls; dark slate utilities | Shared cards, document rows, confirmation dialog, review controls; Phase 4 |
| `src/pages/client/ClientFulfillmentPanel.tsx` | Generic border fields/buttons, amber TEST notice, slate primary action | Tokenized form/quote/notice/button treatment while preserving TEST disclosures; Phase 5 |
| `src/pages/client/ClientAccountPage.tsx`, `ClientHelpPage.tsx` | Slate surfaces/text, sky section labels/focus, emerald/rose notices | Account/help patterns and semantic feedback; Phase 5 |
| `src/pages/client/ClientServicesPage.tsx` | Dynamic form styles and success/alert/field utility combinations | Catalogue, dynamic fields, public/auth variants; Phases 2–3 |
| `src/pages/ClientRegistrationPage.tsx`, `ClientEmailVerificationPage.tsx` | Hard-coded `#f7f6f2`, `#151718`, `#d9d8d1`; sky CTA; slate/rose status | Onboarding style aligned to brand, limited to client-specific pages; Phase 6 |
| `src/components/auth/LoginPage.tsx` | Shared page has same hard-coded onboarding colors; slate/sky controls and utilities | Add client-role scoped presentation without changing partner/lawyer/workspace chooser; Phase 6 |
| `src/pages/ResetPasswordPage.tsx` | Shared page mixes hard-coded `#F4F6F8`, ink alias, Tailwind slate and semantic CSS variables | Inspect full component and scope client return presentation without changing staff reset behavior; Phase 6 |
| `src/App.tsx` | Shared workspace canvas uses `#F4F6F8` and dark `#0a0b0d`; route guards separate client shell | Do not alter shared workspace canvas as a client redesign side effect |

The Hyer reference palette (`#000d10`, `#bc7155`, etc.) does not appear as a proposed LexDraft token. It is excluded from the client mapping.

## 5. Client page-pattern decisions

| Pattern | Baseline design decision |
|---|---|
| Shell/sidebar | Existing brand canvas and white/elevated surface, desktop vertical navigation, clear active marker; mobile drawer/compact menu rather than current horizontally scrolling nav. Preserve seven direct destinations. |
| Page title/intro | Eyebrow only when it adds context; strong 32–38px page title; short readable intro; actions aligned near title on wide screens and stacked on mobile. |
| Information surface | Use white surface, stone hairline, consistent 10px card radius, restrained shadow only if needed; group related fields with spacing/dividers. |
| Lists/timelines | Clear primary title then matter/status/date metadata; separator-based rows; preserve timestamps, handlers, version labels, counts, and explanatory notes. |
| Buttons | Cyan signal primary action; ink/outline secondary; semantic danger for decline/reject; quiet links for navigation. Preserve button wording and loading/disabled semantics. |
| Fields | Persistent visible label, optional example placeholder, helper/required/error line, 6px input radius, clear focus ring; dynamic fields must preserve type, options, required, and value semantics. |
| Status | Text label plus shape/icon/placement; status foreground and surface from semantic palette after contrast review. Never rely on hue alone. |
| Empty/loading/error | Consistent informational surface; concise next step; retry where currently available; preserve `role=status`, `role=alert`, and `aria-live` behavior. |
| Confirmation | Dialog title, consequence/context, required reason when relevant, Cancel and confirm action; retain modal semantics and disable conditions. |
| Document/signing | Protect reading space and keep review actions reachable; preserve content hierarchy, consent, permission boundaries, and full document readability. |
| Payment/fulfillment | Show total before checkout and TEST/simulated disclosure next to relevant action; communicate state transitions plainly. |

## 6. Phase acceptance checklist

- [ ] Route path, rendering component, auth guard, role guard, and redirect behavior preserved.
- [ ] Every fact/field/action in Section 2 remains represented.
- [ ] Conditional action visibility remains controlled by existing role/permission/data checks.
- [ ] Request, document, signing, checkout, and delivery disclosures remain present at the point of decision.
- [ ] Every field keeps a visible label, correct input type, required state, autocomplete, and helper/validation behavior.
- [ ] Loading, empty, retry/error, success, busy, disabled, invalid/expired, and no-permission states remain designed.
- [ ] Keyboard focus, landmarks, dialog semantics, and live announcements remain intact.
- [ ] Desktop sidebar is persistent; tablet/mobile navigation is discoverable and usable without horizontal page overflow.
- [ ] Existing light/dark theme behavior is coherent for routes where dark mode is supported.
- [ ] Client-specific styling has no unintended impact on shared staff login/reset/workspace UI.
- [ ] Brand colors continue to come from LexDraft tokens; no Hyer palette is introduced.

## 7. Source references

- Routes and guards: `src/App.tsx`, `src/routing.ts`
- Global tokens and base styles: `src/index.css`, `src/App.css`
- Shell: `src/components/client/ClientLayout.tsx`
- Authenticated client pages: `src/pages/client/ClientDashboardPage.tsx`, `ClientServicesPage.tsx`, `ClientRequestsPage.tsx`, `ClientMatterPages.tsx`, `ClientWorkspacePages.tsx`, `ClientFulfillmentPanel.tsx`, `ClientAccountPage.tsx`, `ClientHelpPage.tsx`
- Onboarding/shared auth: `src/pages/ClientRegistrationPage.tsx`, `src/pages/ClientEmailVerificationPage.tsx`, `src/pages/ResetPasswordPage.tsx`, `src/components/auth/LoginPage.tsx`
