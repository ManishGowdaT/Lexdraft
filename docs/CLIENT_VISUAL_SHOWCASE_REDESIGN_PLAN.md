# LexDraft — visual showcase redesign

21 October 2026. Saved before application changes. Automatically implement under the user's request; preserve the existing Personal Legal Folio functionality.

## Audit

The previous transformation fixed hierarchy but made home, catalog and agreements visually interchangeable: pale canvas, serif title, horizontal lines and text rows. One agreement has little visual weight; many agreements become a reading exercise. Home has no authored visual object. Service tiles suppress their icons, and matter cards were deliberately flattened. Typography alone cannot satisfy the new visual brief.

Existing behavior to retain: `clientHomeAction` eligibility ordering, draft resume state, `clientNextSteps`, ID-only request/matter linking, overview refresh/error clearing, Services public branch, guided forms, corrections, review/download/signing/fulfillment transport and current routes. Existing uncommitted work is the baseline.

## Reference research

Reviewed accessible content at https://www.loungelizard.com/ and https://www.bamco.com/. The former presents distinctive project imagery; the latter organizes a service story through themed visual sections. Apply purposeful image/content composition and variation between sections, without copying their layouts, imagery, background video or assets. Web extraction does not establish pixel-level or animation fidelity; evaluate LexDraft's actual rendered result directly.

## Creative direction — Crafted chapters

Aubergine ink, porcelain surfaces, warm peach and soft sage with existing blue reserved for familiar utility actions. Serif headlines paired with readable Inter controls. Abstract architectural drawings, layered paper shapes and geometric bindings create document-specific cover art. Property documents use architectural portals; trusts use interwoven arches; gifts use paired folded forms; wills use botanical branches; authority documents use a compass-like geometry; unknown categories use a restrained paper composition. Classification affects decoration only, never fields, permissions or document identity. Explicit decorative semantics (`aria-hidden`) and no pseudo-document text, seals, signatures, fake page content or certification claims.

## Components and composition

1. New `AgreementArtwork.tsx`: original inline SVG visual system, deterministic theme from display title, no remote image or library. SVG assets are scalable, low-cost and decorative. Reuse for all client collections and home.
2. Homepage: a composed dark editorial introduction with primary task, short personal context and a compact artwork panel. Primary action precedes decoration in DOM/mobile layout. Retain loading/error states. Agreement collection becomes portfolio-style cards; single agreement uses a generous split card, multiple agreements use a responsive grid. Art carries visual character; exact title/status/action remain plain and readable. No invented legal preview.
3. Services: selectable showcase cards with category artwork, exact catalog title, description and current request action. Only authenticated portal rendering changes; `/services` guest branch remains as-is.
4. My agreements and Documents: adopt the same cover/content system; preserve each actual released version as a separate record. Requests retain compact response workflows with a modest visual accent rather than illustrated full-size forms.
5. Practical screens: keep form fields/reader content/signature canvas neutral and unchanged. Shell, headings, section accents and action surfaces provide continuity without styling `.prose` or exported legal documents.

## Responsive / accessibility

Desktop: hero copy/action with artwork to the right, 2–3-column collections; one card can span the collection with split art/content. Tablet: 2-column cards, balanced hero. Mobile: action before compact artwork and single-column cards. Avoid wide fixed sizes, body overflow and decorative overlays above controls. No essential information inside art; native links/buttons, visible focus, 44px targets and reduced-motion remain. Hover may raise artwork by 2–4px; keyboard focus gets an equally clear outline. Maintain light/dark readable surfaces; measured primary color combinations and screenshot review required. No autoplay, parallax or new dependency.

## Implementation sequence

1. Establish artwork/component contract and home/card composition; typecheck and targeted homepage tests.
2. Integrate Services, agreements and document library; retain all actions/data; run existing workflow and intake suites.
3. Align shell and practical pages through explicit client-only selectors; do not modify legal content styles or staff/public CSS.
4. Capture desktop/tablet/mobile light/dark screenshots; critically inspect zero/one/many and Services/agreements. Refine spacing/proportion if needed.
5. Run final browser/unit/build/source-parity checks. Record changed files, results and limitations.

## Acceptance

- Visually meaningful transformation: distinctive original cover art, varied composition, dimensional surfaces and clear sections, not only changed font size or whitespace.
- Zero/one/many work states feel intentional. Exactly one dominant home CTA remains resolved by existing eligibility; all other actions still reachable.
- No schema/API/server/permission/business changes, no staff/public landing changes, no generated-document styling changes, no new runtime dependency.
- Cover art never looks like an actual document preview; unknown titles receive a generic decorative fallback.
- Desktop/tablet/mobile and light/dark review, keyboard/reduced-motion checks, no horizontal overflow, existing intake/save/review/request/sign tests remain green.
- Tests use mocked APIs; manual assistive technology and real email/payment integration limitations are disclosed rather than certified by screenshots.
