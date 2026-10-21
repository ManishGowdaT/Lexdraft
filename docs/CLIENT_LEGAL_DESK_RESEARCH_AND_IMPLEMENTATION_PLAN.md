# LexDraft — The Legal Desk

21 October 2026. Research and implementation plan, saved before source changes. Automatically implement under the user's request. Earlier uncommitted work remains the baseline.

## 1. Research method and evidence

Inspected all twelve supplied public websites through web extraction and actual in-app browser screenshots. Desktop captures included initial pages; Airbnb was inspected again after its loading placeholders resolved, Pentagram after scrolling into its editorial feature, and Instrument after its initial blank render resolved. Notion redirected from notion.so to notion.com; Airbnb localized to airbnb.co.in. Pentagram's web fetch timed out, but its browser page and editorial section loaded. Aesop's extraction reported offline/server warnings and its media was incomplete in the browser: treat visual-media conclusions as provisional.

These are public marketing/discovery pages, not authenticated onboarding studies. No accounts were created. Competitor mobile layouts, screen readers, empty authenticated workspaces, detailed motion timing and conversion performance were not tested. Conclusions about translation to LexDraft are design judgments, not measured user-research findings. No assets were downloaded or copied.

### Critical reference analysis

| Public reference | Observed composition and distinctive quality | UX principle / useful translation | Do not adopt |
| --- | --- | --- | --- |
| [Apple](https://www.apple.com/) | Narrow global category navigation; centered product story, brief supporting text, two differentiated actions and one product image. The product remains the focal point rather than surrounding decoration. | Put a real available service and its next step at the center of discovery. Use one strong display statement and disciplined action hierarchy. | Giant retail-image sections for every legal task; promotional launch urgency, commerce language or Apple's artwork. |
| [Linear](https://linear.app/) | Dark near-monochrome surface, assertive sans heading, restrained nav and a real product-interface demonstration below. Borders and text contrast create depth with little color. | Make operational detail readable and subordinate to the current task. Legal intake/review needs product clarity rather than decorative cover imagery. | Its team-management density, dark-only assumption, issue jargon or animated example activity presented as client work. |
| [Stripe](https://stripe.com/) | Broad typographic statement, dominant action, visually separate flowing color region and clear product navigation; brand logos sit below the proposition. | Separate explanation, action and evidence. Give service discovery a substantive role rather than a generic empty state. | Signature gradients, financial claims, logo proof, fabricated legal guarantees and multi-product enterprise complexity. |
| [Ramp](https://ramp.com/) | Concise benefit statement, immediately usable entry control, restrained white/black composition with a sharp action accent; product explanation begins below. | Entry should do something useful. Put actual service choice within the first visit rather than describing a future dashboard. | Lead-capture email fields for already-signed-in clients, financial metrics or neon accent replication. |
| [Notion](https://www.notion.com/) | Oversized plain-language headline, very clear primary/secondary actions, product example and recognizable illustration language. Navigation remains compact despite broad capabilities. | Reduce initial decision load and explain what happens after the first action. Keep service choice and private-draft expectations concrete. | Mascots, agent promises, extensive feature mega-menus and the illustrated style itself. |
| [Airbnb](https://www.airbnb.com/) | Destination search and category choice lead the page; real available listings make the zero-booking state useful. Dense image/title/metadata groups enable comparison; loading skeletons precede real content. | The strongest zero-data insight: discovery does not require personal activity. Show only actual published offerings, category filters and exact descriptions. Provide useful loading/error/no-results states. | Travel imagery, ratings, prices, urgency, wishlists or “popular” claims unsupported by LexDraft data. |
| [Aesop](https://www.aesop.com/) | Quiet product/category navigation and editorial story/action layering; neutral surfaces and understated controls. Hero media did not fully resolve in this session. | Thoughtful language and typography can make a functional catalog feel intentional; separate discovery from transactional controls. | Low-contrast text over images, oversized autoplay media, product ritual language or inferred media details that were not visible. |
| [Bon Appétit](https://www.bamco.com/) | Bold green field, unusual serif composition, central arched human/service media, pill navigation and explicit service-oriented questions. | Ask a useful human question, organize around client intent, vary section proportions and give visual identity a coherent system. | Their green/pink combination, arched video, circular badges, playful claim language or any brand asset. |
| [Lounge Lizard](https://www.loungelizard.com/) | Split composition pairs dense red information panel with a large city/media scene and dominant growth message. Contrast and purpose differ across regions. | Use purposeful asymmetry: service navigator beside an explanatory selected-service panel, rather than uniform three-column cards. | Moving background, dense agency sales copy, red brand palette, growth claims or portfolio imitation. |
| [Pentagram](https://www.pentagram.com/) | Quiet navigation, central discipline/audience selector; scrolling exposes a strong editorial heading and a considered long-form feature beside media. Cookie notice obscured part of the view. | Treat category selection as navigation and explanatory content as a deliberate editorial module. Keep full labels and predictable controls. | Large initial empty space, art-gallery ambiguity, project imagery or hiding important controls for aesthetic minimalism. |
| [Instrument](https://www.instrument.com/) | Huge wordmark, compact pill-like navigation, confident project demonstration and a strong scale contrast between identity and work. Initial blank render subsequently resolved. | Establish one coherent identity then change scale for useful content. Give supporting client pages a shared masthead and task typography. | Extreme wordmark size, demo video, hidden content before animation or agency-award claims. |
| [Ordinary Folk](https://www.ordinaryfolk.co/) | Sparse multi-column navigation, oversized conversational text and a clear play trigger with exceptionally simple visual rhythm. | Use direct human language and short content sequences; a recognizable welcome can coexist with clear service choice. | Giant greeting consuming the client's viewport, autoplay/motion dependence, novelty cursor or unverified process claims. |

## 2. Codebase audit and why previous versions underperformed

Read the real `ClientLayout`, `ClientDashboardPage`, `ClientServicesPage`, Requests, collection/detail pages, shared client primitives, intake workspace, current CSS and public landing identity. Existing API/eligibility transport remains reusable.

- Home's data architecture is overview + drafts. Its no-work state contains a generic three-step explanation but no real catalog. The client must leave to find anything tangible.
- Repeated visual revisions changed decoration without changing that information architecture: first metric cards, then text folio rows, then purple hero/illustrated covers. All still depend on existing activity.
- A prominent illustration depicts an abstract document rather than helping select a service. The same object repeats on every card. It consumes space and makes categories appear more different than their actual published definitions warrant.
- The current `AgreementArtwork` title classifier is decoration only, but still imposes repeated pastel visuals. Remove it from the client composition; do not replace it with another cover generator.
- Existing homepage action eligibility and ID linkage are correct presentation boundaries. Preserve `clientHomeAction`, `clientNextSteps`, actual draft lookup and existing access rechecks.
- `ClientServicesPage` already has catalog loading, search/category, exact offering identity, guarded submission, current intake/legacy fallback and draft resume. Reuse these; add only a selection handoff from the home catalog using existing IDs.
- `client-premium.css` contains successive composition layers. Remove the latest “Crafted chapters” block rather than appending a new counter-layer to it. New rules remain scoped to the authenticated client shell.
- Public landing uses paper/ink/serif/Inter and restrained color. Keep the intellectual continuity, but no public code changes. Staff tools retain their own composition.

## 3. Creative direction: The Legal Desk

A contemporary service atelier: near-white paper, deep evergreen ink, a deliberate vermilion accent and confident mixed-scale typography. No purple welcome box, pastel legal covers, generic stock photos, fake previews or repeated three-column gallery. Visual richness comes from an asymmetric service navigator, large exact service names, compact category indexes, a selected-service editorial stage and a horizontal process diagram that explains a real journey.

The home is a usable place to begin: **“Life moves forward. Make it official.”** for a verified empty account; **“Your legal desk.”** for returning clients. A quiet personal greeting can accompany it, but not a data dashboard. Keep the contextual primary CTA as the single filled dominant action. A real catalog module uses outlined/text actions subordinate to it. No invented recommendation, price, deadline, testimonial, guarantee or legal advice.

### Initial page architecture

1. Compact masthead and clear persistent routes/utilities.
2. Open editorial introduction (not a colored hero container), contextual primary action and concise next-step explanation. Errors/loading must not imply an empty account.
3. For a new client: **real published service discovery immediately**. Left: search/category, indexed exact offering choices. Right: selected offering category/title/description, existing request destination, and clear “your legal team reviews the request” context. No selection produces a request automatically.
4. Three-step explanation integrated as a meaningful process band: Choose → Share details privately/save → Team review. No progress or completed-step implication.
5. Sharing/privacy/help guidance with existing destinations.

### Returning state architecture

Eligible actions remain first (same expiry/designation ordering). One saved draft gets a private-draft continuation panel. One active agreement gets a focused dossier including real task/context, not a gallery cover. Two/many agreements use a compact two-column index/dossier layout and View all; request/matter deduplication remains ID-based. Released versions remain distinct. Completed/released work offers its real destination; no new completion inference. Service discovery remains available lower down for another request.

## 4. Page compositions

- **Home:** state-sensitive introduction + actionable work or real-service discovery. Optional catalog errors have independent retry; overview errors do not clear the real service catalog or imply personal work is absent.
- **Services:** a two-column editorial service directory with numbered entries, real categories and descriptions, search/filter, existing request button; no cover thumbnails. Preserve guest branch, intake fallback and drafts.
- **Requests:** focused selected-response architecture remains. Match masthead, typography and green/white surfaces; retain full messages and correction/view-submission paths.
- **My agreements:** two-column dossier collection with actual matter code/status/linked document counts. Single agreement has a structured full-width panel rather than oversized visual cover. No N+1 lifecycle calls.
- **Documents:** compact publication index with exact version/status/action, no simulated previews; genuine reader stays in detail.
- **Intake:** existing section navigation, one repeating-entry editor and action dock; only surrounding tokens/surfaces. No field, validation, mapping, schema, order or persistence changes.
- **Review/signing/payment/claim:** neutral reader/transaction surfaces, compact anchors and clear action contrast. Preserve exact content, version, consent, confirmation, reasons and provider/mock labeling.
- **Account/Help:** shared editorial masthead, readable task guidance and existing identity/reset controls; no fake live chat or profile editing.

## 5. Components and precise files

New `src/components/client/ClientServiceDiscovery.tsx`: independently loads existing `/client-services`, filters/selects real offerings, returns an ID-only Services handoff. Abort on unmount; show loading/retry/unavailable/no-match states. No server/API-contract changes.

Modify:

- `src/pages/client/ClientDashboardPage.tsx`: replace decorative introduction and activity gallery with Legal Desk layout; preserve all hooks, eligibility, data, action links, drafts and updates.
- `src/pages/client/ClientServicesPage.tsx`: remove art; add an idempotent UI selection effect for `location.state.serviceId` only after current offerings load. Existing `chooseService` behavior initializes existing request key; never auto-submit or alter resume data.
- `src/pages/client/ClientMatterPages.tsx`: remove decoration; structured matter/document indexes. No fetch/decision/download changes.
- `src/components/client/ClientLayout.tsx`: retain route links/utilities; neutral masthead styling, optional concise Home label. No auth/logout handler changes.
- `src/components/client/client-premium.css`: remove Crafted chapters overrides and introduce scoped Legal Desk composition, responsive/contrast/motion rules. Preserve shared aliases and public styles.
- `tests/e2e/client-ui/folio.spec.ts`: replace previous-art assertions with new service-first/dossier semantics, fixture no-work home with real catalog, verify category/search/service handoff/error and no fake work.
- Existing workspace/intake/partner tests reused; add screenshots for reader and guided intake without altering their source contracts.

Keep the unused artwork module/test if needed as previous work; removing it is not required to remove it from the UI. No backend, shared definitions, routing/auth, package or compiler changes.

## 6. Tokens, responsive and accessibility

Canvas #F8F9F6, surface white, ink #142B25, deep green #173D32, restrained vermilion #AA3B29, pale sage #E9EFE8. Existing Newsreader display + Inter functional type; metadata at least 13px. Dark uses green-black canvas, lighter ink and dedicated surface/contrast values. No external media/font or dependency.

Functional text stays readable (16px body), headings 36–56px based on viewport/role, 4px spacing rhythm with deliberate 24/32px sections, 44px controls. Service navigator has accessible buttons with selected state and a named detail region; native search/select; no ARIA tab claim unless full keyboard tab behavior implemented. Keep selection stable during filtering when possible, never submit via selection. No screen-sized blank areas.

Desktop 1440: open intro + side primary action; asymmetric discovery columns. Tablet 820: balanced columns or stacked selector/detail before clipping. Mobile 390/320: CTA and catalog controls before detail; search/results never horizontal-only. Search result list can scroll inside a bounded container, but keyboard focus stays visible. Process band stacks into numbered readable rows. No parallax/autoplay; 120–180ms color/focus transitions and reduced-motion override.

## 7. Execution sequence and acceptance gates

1. Research/audit/plan: this document; all twelve references inspected, limitations recorded.
2. Build service discovery + new home composition: preserve primary CTA resolver; test zero/no-catalog/error/loading/search/selection and home handoff to existing intake.
3. Replace current service/collection covers, consolidate visual layer and align supporting screens: compile/lint, desktop screenshots, inspect proportion and density, then refine.
4. Responsive/visual verification: screenshot zero/one/draft/action/many, Services, intake and review at desktop/tablet/mobile; light/dark, keyboard and reduced motion. Verify main action in initial viewport and no body overflow.
5. Regression: homepage/collection tests, existing workspace/draft/correction/intake tests for nine agreements, partner tests, source parity, production build and forbidden-path diff audit. Report actual results and unverified real integrations.

### Visual acceptance checklist

- Zero-data home visibly contains actual offered services (or a truthful catalog error/empty state), useful selection and process explanation, not empty activity lists.
- No purple hero, `AgreementArtwork` thumbnails or three-column pastel service gallery renders on any modified client page.
- A client with one agreement has an intentional dossier and a useful next step. Many-client collection uses readable records and existing view-all access.
- Exactly one dominant home CTA remains selected by existing eligibility. All underlying features and exact routes remain accessible.
- Published offering IDs/titles/descriptions/categories come from the API; no fabricated service cards or recommendations.
- Intake/review/signing remain focused with original payloads; no draft overwrite or hidden legal data.
- Real screenshots must show intentional density and hierarchy, not merely successful compilation. Record any screenshot-based refinement.
- Browser tests mock APIs; do not claim live production/payment/email testing or WCAG certification. External responsive/onboarding research limitations remain explicit.
