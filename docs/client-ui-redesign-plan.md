# LexDraft client refinement implementation plan

21 October 2026. **Implementation authorized by the subsequent “proceed” instruction.** Companion research: `ui-research.md`.

## Gate and scope

Read the source article and opened every linked website. Nine returned readable content; Hall of Zero Limits did not. Visual browser access is disabled in Work settings. Exact reference typography/grid/color/motion review remains incomplete. After this limitation was reported, the user instructed us to proceed. Continue with original design decisions and the actual code audit; do not represent reference visual research as complete.

Scope: `/client/*`, guest `/services`, client register/verify/claim and the unified login presentation. Unified login is shared by all roles: its logic, role resolution and return destinations must remain unchanged. Partner/lawyer authenticated UI and public landing are excluded. Preserve APIs, guards, eligibility, polling, drafts, field definitions/mappings, request payloads, signing consent, release rules, payment TEST notices and legal/security text.

## Actual code findings

1. `ClientServiceDiscovery.tsx` renders a native category select. `ClientListTools.tsx` also renders a select, used by Services and other collection filters. Keep legal input selects and fulfillment choices: only discovery filters change.
2. Home already resolves its CTA through `clientHomeAction`/`clientNextSteps`. Its attention list precedes work content but follows a large introduction and a separate refresh strip. Compact the introductory status and make the attention block the first substantial work section; do not reorder eligibility priorities.
3. Home shows `matter.matterCode` verbatim. Matter list/detail and released-document headings do too. Introduce presentation-only reference formatting; never alter IDs or search matching. Hide meaningless placeholders from eyebrows, with an existing date/category or truthful generic fallback.
4. `clientFormatting.ts` provides a safe en-GB date, but `ClientWorkspacePages.tsx` still calls locale-dependent date/time methods. Standardize display only, retain timestamps and timezone semantics.
5. Service descriptions are rendered directly; blank descriptions have only a Home fallback. Add one shared presentation helper for empty/obvious placeholder copy; keep the original metadata, title and API response. Add seed cleanup TODO, not a data migration.
6. `ClientStageTracker` already computes the current stage from existing tasks, approvals, signers and deliveries, with an explicit non-history disclosure. Reuse it on Home; do not duplicate a simplified state machine.
7. Client stylesheet has multiple historical override layers. Add a focused refinement layer and explicit tokens; avoid global typography or shared button changes that leak into staff screens.
8. Public Services uses `.client-public-services`, separate from portal wrappers, and genuine guest contact submission. It currently lacks the portal filter UI. Preserve guest submission and authentication restoration/redirect effects.
9. `LoginPage.tsx` uses shared `.client-auth` styling and remembered email/role-safe destinations. Register/verify are in the client auth implementation; claim is `ClientClaimPage` in `ClientWorkspacePages.tsx`. Locate exact exported auth components before editing; do not assume nonexistent dedicated page files.
10. Existing mobile menu already has focus trapping, Escape, focus restoration and responsive closing. Preserve those mechanics. Existing request correction dialogs, intake navigation and PDF/Word exports remain functional components.

## Concept

Refine the current Personal Legal Desk into a warm, composed legal folio: editorial serif titles with concise Inter UI, evergreen action surfaces, warm paper backgrounds and explicit task hierarchy. A client should immediately know what needs attention, what stage their agreement is at and what happens next. Home/Services may use restrained section contrast and short decorative entrance motion; forms, documents, signing and payment remain stable and fully visible from first paint.

### Pattern selection

Pattern numbers refer to the research document. Home: 1,5,6,9,10; Services: 2,7,8,12; Requests: 1,6,9; Matters: 5,6,9; Documents/review: 4,6,11,12; signing/payment: 4,11,12; Account/Help/auth: 3,9,10,11. Reject copied reference layouts/assets, custom cursors, scroll-jacking, WebGL, oversized loaders, hidden task actions and claims unsupported by LexDraft data. Reference visual motifs remain unselected until visual research is possible.

## Proposed exact tokens

Retain current identity; these are original LexDraft choices, not sampled competitor colors.

| Token | Light | Dark |
| --- | --- | --- |
| Canvas | #F8F7F2 | #101C18 |
| Surface | #FFFFFF | #172820 |
| Subtle surface | #EEEFE7 | #20382C |
| Ink | #142B25 | #EDF4E9 |
| Body | #283B34 | #DDE8DC |
| Muted | #52635B | #B1C4B5 |
| Border | #D2DCD2 | #375142 |
| Strong border | #97AA9C | #688975 |
| Form-control boundary | #688975 | #688975 |
| Accent | #245743 | #C4D9AC |
| Primary fill | #173D32 | #D8E6CB |
| Primary label | #FFFFFF | #142B25 |
| Signal | #AA3B29 | #F3A38C |

- Display: existing serif stack; headings 34–56px fluid, 1.08 line-height, weight 400; section 26–34px; task title 22–28px. Do not change agreement document fonts/content.
- UI: existing Inter; body 15/24px, labels 13/20px, metadata 12/18px, eyebrow 11/16px with .08em tracking. Never use eyebrow size for important legal information.
- Spacing: 4,8,12,16,24,32,48,64px. Page padding 18px at 360px, 24px tablet, 32px desktop. Full available content width with sensible reader text measures.
- Radius: controls 6px, panels 12px, compact chips pill. Borders 1px, accent rule 2px. Elevation: none for index rows; floating dialog `0 16px 48px rgb(20 43 37 / 14%)`.
- Motion: hover 140ms ease-out; optional Home/Services entrance 220ms cubic-bezier(.2,.7,.2,1), maximum 40ms stagger, content visible without animation/JS. No interaction over 300ms; reduced-motion removes decorative transforms/animations/transitions. No animated task-page route remounts.
- Contrast gates: 4.5:1 normal text, 3:1 large text and meaningful UI boundaries; measure actual computed rendered pairs. Existing status tones must be checked independently.

## Page layouts

| Page | Proposed hierarchy and preserved actions |
| --- | --- |
| Home | Short greeting, primary eligible action, compact refresh/date; attention block; focused agreements with existing stage guide; private drafts; released versions; service explorer and help. Empty user gets real discovery and honest guidance, no empty dashboard counters |
| Services catalog | Editorial heading; search and wrap-safe category button group; numbered real offerings and useful fallback descriptions; no invented prices. Guest route uses scoped identity and retains existing guest fields |
| Request/intake | Preserve guided intake steps, conditional/repeating fields, draft save/resume, review and payloads. Frame the existing form; preserve errors, focus and unsaved safeguards |
| My requests | Existing filters/list/detail/correction interaction; compact rows with plain-language status and one-line next step, attention response readily available |
| Matters list/detail | Recognizable title, useful reference/date, current-stage guide, assigned team, shared documents, payment/delivery and updates. Existing section anchors remain; no implied completed history |
| Documents/review | Version/title/review status before preview; existing action rail and mobile anchors; retain PDF/Word, released-version identity, expiry and decision constraints |
| Signature | Stable document preview, authorized signer context, signature pad, explicit unchanged consent, submit/decline; no reveals or decorative transitions around controls |
| Fulfillment/payment | Existing options/quote/cost breakdown/TEST-mode notice and checkout/status. Calm panels; no new payment semantics |
| Account | Identity and existing security actions grouped; readable support copy; no profile capability added |
| Help | Existing topics in clear groups with native disclosures and privacy guidance; all support details retained |
| Login | Shared account sign-in with refined brand/form proportions; role-safe redirect, remembered email and reset remain identical |
| Register | Existing client-only fields/validation/verification explanation, clear sign-in return |
| Verify | Clear pending/success/error/resend presentation; existing token/API behavior |
| Claim | Existing explicit connect action and token validation; preserve ownership disclosures and guard |

## Components and states

- `ClientCategoryFilter` (new): labelled group of native buttons with `aria-pressed`; no tab roles unless actual tab panels. Wrap at narrow widths, no horizontal page overflow; preserve raw option values; keyboard Tab/Enter/Space; clear selection is an explicit All button. This avoids inventing fragile custom listbox keyboard behavior.
- Presentation helpers in `clientFormatting.ts`: safe date/date-time, meaningful reference, placeholder description fallback. Pure functions; unit-test real/empty/invalid/mixed-case inputs.
- Existing `ClientListTools`: opt-in category group so unrelated request/status filters do not accidentally change. Preserve search/results/clear states.
- Existing primitives: primary/secondary/quiet/danger buttons; loading/disabled/focus/hover; chips with words and tone; cards/rows with actual destinations; inputs with labels/helper/error; skeleton and retry/empty/no-match states; accessible existing dialogs/toasts. Never hide content behind entrance opacity.
- Existing `ClientStageTracker`, `ClientRequestStatus`, `ClientNextSteps` reused; no new status or eligibility logic.

## Sequential implementation and acceptance

### 0. Research and baseline
Complete visual research or explicitly resolve missing evidence with user. Save this plan first. Record pre-existing working tree; preserve all prior work. Baseline frontend tests/build; no backend startup or migration.

### 1. Tokens, shell and primitives
Implement scoped tokens/category component/presentation helpers. Preserve nav semantics/focus trap and role guards. Acceptance: 360–1440px no overflow, keyboard/focus, light/dark computed contrast. Run scoped lint, typecheck and production build; unit tests. Commit only changes attributable to this phase; do not sweep existing uncommitted work into the commit.

### 2. Home and Services vertical slice
Compact status, attention-first hierarchy, real stage guides, meaningful metadata and description fallback; replace category selects on Home and catalog. Apply equivalent guest styling without changing guest submission/redirect. Acceptance: new/draft/information/review/sign/progress/completed/many scenarios, search/filter/clear and ID handoff, no automatic submission or draft overwrite. Run phase lint/typecheck/build plus responsive browser tests.

### 3. Requests and Matters
Unify dates/status text/ref display and row rhythm using existing detail interactions. Acceptance: corrections/save/retry unchanged; ID relationships, stage truthfulness, task/delivery dates and anchors preserved. Repeat gates and relevant browser tests.

### 4. Documents, review, signature and payment
Refine stable task panels; retain every legal/security disclosure, expiry, consent and TEST label. Acceptance: PDF/Word, HTML fallback, view-only/expired, approve/reject, pad/consent/decline and quote/checkout fixtures unchanged. Repeat gates; no business handler edits.

### 5. Account, Help and auth
Refine scoped presentation; leave shared login behavior intact. Acceptance: register/verify/claim/reset/remembered email, role-safe redirect and support/privacy content remain. Check 360px and dark mode. Repeat gates.

### 6. QA and release report
Run all existing client/intake and staff-regression fixture suites, pure helper units, source parity, scoped lint, typecheck/build. Capture desktop 1440, tablet 820 and mobile 360/390 layouts in both themes. Keyboard focus, reduced motion, labels/statuses and contrast. Manual screen-reader/real device limitations reported honestly; no WCAG certification without audit. Document changed files, phase commits, results and seed TODO. No deployment implied.

After each phase, append results below. If an unintended behavior changes, stop that phase, report it and restore/repair before continuing. Intended presentation interactions (category buttons replacing a select) must retain identical filtering semantics.

## Data cleanup TODO (not a UI migration)

Partner-maintained service descriptions containing obvious scaffolding such as `THIS IS ...` should be replaced with reviewed descriptions in the catalog/seed source by the content owner. UI fallback remains generic and makes no legal-suitability promise. Existing saved answers and service metadata are not rewritten.

## Commit boundary

At the start, the workspace contained extensive uncommitted client/intake work. Isolated checkpoint `4c7a4d2` included only new files and previously clean files changed in this request. On resumption, integration commit `a266f68` was already present and the working tree was clean. No history reset, stash or rewrite was used to manufacture per-phase commits.

## Changelog

- Phase 1: scoped token layer, native-button category primitive, display-only formatting helpers and three unit cases added. Scoped lint/typecheck/build passed; unit tests passed after a sandbox temporary-file permission failure on the initial attempt. Existing build size advisory remains. Existing uncommitted files were not swept into a commit.
- Phase 2: Home/Services use category buttons, actual stage guide, compact status and shared description fallback. Public catalog gains the same discovery controls while its submission handlers remain unchanged. Scoped lint/typecheck/build passed; responsive vertical-slice checks recorded below on completion.
- Phase 2 verification: six desktop/tablet/mobile category/directory/handoff browser cases passed.
- Phase 3: normalized reference/date/status display and refined request/matter section hierarchy. Search still uses original codes; all polling and correction handlers retained. Lint/typecheck/build passed (existing Fast Refresh export warning). Responsive request regression checks run separately.
- Phase 4: document review, signing and fulfillment panels receive stable borders, spacing and readable action headings. No legal text, consent, TEST notice, eligibility or transaction handler changed. Phase gates recorded on completion.
- Phase 3 verification: all six responsive correction/save-refresh cases passed. Phase 4 lint/typecheck/build passed; task browser regression run follows.
- Phase 5: Account/Help/claim panels and client auth visual tokens refined. Login/register/verify handlers and disclosures untouched. Screenshot review found the selected category background being overridden by older styles; strengthened the client-only selector and added a computed-color assertion.
- Phase 4/5 verification: first task run passed 14/15 with one isolated mobile quote failure. Three traced repeats passed; the header-only PDF fixture invoked the native error viewer, so replaced it with a valid blank PDF for representative preview behavior. No payment application code changed. Subsequent quote/guest/auth/claim run passed 9/9. Phase 5 lint/typecheck/build passed. Final suite includes a 360px guest/auth check and dark auth screenshot/assertion.

- Research/preparation: source article read, all ten destinations attempted; nine readable, one empty. Visual browser disabled; requested access/screenshots. The plan was saved before implementation. The subsequent instruction to proceed authorized the original code-grounded design; reference-site visual/motion details remain unverified.
- Phase 6, completed-run records checked 22 October: production preview suites passed 87 client/public/auth, 84 intake and 15 partner cases (186 distinct). Final contrast adjustment passed six overlapping responsive checks; unit suite passed 88 tests. Scoped lint/typecheck/source parity/whitespace checks passed. See `CLIENT_UI_REFINEMENT_REPORT.md` for evidence, commit boundaries and remaining manual/live-integration limitations.
- Additional QA, 22 October: six new responsive browser cases passed for category keyboard operation/focus/reduced motion/reflow and 320px login contrast/Tab order in both themes. No application changes. Immediate transition-frame assertions were corrected to measure settled colors; lint/typecheck/whitespace passed. Actual browser zoom and manual screen-reader checks remain outside this automated verification.
