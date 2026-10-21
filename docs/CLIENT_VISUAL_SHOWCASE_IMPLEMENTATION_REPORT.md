# Crafted chapters — client visual redesign report

21 October 2026. Implements `CLIENT_VISUAL_SHOWCASE_REDESIGN_PLAN.md`, saved before application edits.

## What changed

The previous folio was functional but over-relied on text, rules and uniform neutral space. This redesign adds original visual composition rather than replacing the workflow architecture:

- A composed aubergine homepage introduction with a layered illustrative cover, peach primary-action surface and short editorial copy. The existing context-aware CTA resolver is unchanged. On mobile, the action precedes the compact artwork.
- Portfolio-style agreement cards with original category motifs and coordinated cover colors. Single agreements use a deliberate split illustration/content layout on desktop; multiple agreements use a responsive collection.
- Services and My agreements adopt the same cover system. Released documents get compact illustrated thumbnails while keeping exact version and review status visible. No artwork contains actual legal document content.
- Requests, review controls, supporting sections and signing surfaces inherit the refined client palette; form structure, field definitions, document content and signing/decision handlers are unchanged.
- Light/dark tokens, visible focus, reduced-motion behavior and existing navigation utilities remain. No external images, third-party artwork, extra font, new dependency or network asset was added.

## Original artwork

`AgreementArtwork.tsx` creates decorative inline SVG using layered paper forms and architectural/botanical geometry. Property titles use a portal, Trust uses interwoven arches, Gift uses folded forms, Will uses a branch, authority uses a directional motif, and unknown names use a generic folio. Matching title text only selects decoration; it never identifies templates, binds fields, grants authority or infers workflow state. Art is `aria-hidden` and has no interactive descendants, signatures, certification badges or simulated legal text.

## Files for this iteration

- New `src/components/client/AgreementArtwork.tsx`
- `src/pages/client/ClientDashboardPage.tsx`: art-directed introduction and illustrated agreement collection; fetching/eligibility/draft resume unchanged.
- `src/pages/client/ClientServicesPage.tsx`: authenticated portal artwork only; guest branch unchanged.
- `src/pages/client/ClientMatterPages.tsx`: matter/document cover presentation only.
- `src/components/client/client-premium.css`: explicitly scoped showcase, palette, responsive and practical-screen presentation.
- `tests/e2e/client-ui/folio.spec.ts`: synthetic collection fixtures, single-item and gallery/theme screenshot tests added.
- New plan and this report.

All pre-existing working-tree edits from earlier tasks were retained. No backend, Prisma, shared legal definitions, API service, context/auth, staff component, public landing or package file was modified by this iteration.

## Screenshot-driven refinement

Actual Chromium screenshots were reviewed, not just source: desktop empty home, single-agreement split card, mixed-work home, Services gallery, and mobile dark document library. Review caught an inherited older Services palette and overly small catalog headings; both were corrected in client scope. A mobile filter was compressed by adjacent search width, so filters now take a full row at narrow widths. Tiny decorative thumbnail captions were removed from the compact document-library variant and the artwork scale increased. Dark brand-mark foreground is explicitly paired with its surface.

Screenshot directories: `test-results/visual-review`, `test-results/showcase-cards`, `test-results/showcase-final`. They contain synthetic test names/data, never production documents.

## Verification

- Production frontend build passed; existing large-bundle advisory remains. Main JS 3,040.32 kB (gzip 1,106.71 kB); CSS 266.33 kB (gzip 40.73 kB) at first build before final minor CSS refinements.
- Scoped lint passed without warnings for the changed artwork and page components.
- 28 unit tests passed across homepage presentation, guided-entry presentation, intake presentation and intake authorization.
- Single-agreement screenshots/behavior: three tests passed, desktop/tablet/mobile.
- Gallery fixtures/screenshots: three tests passed, covering Services, agreements and documents in light/dark across desktop/tablet/mobile. A final rerun captures the screenshot-driven refinements.
- Final results: **69 client workflow tests + 84 guided-intake tests + 3 single-showcase tests + 3 gallery tests + 15 partner regression tests passed: 174 distinct browser cases** across desktop/tablet/mobile. The gallery suite was rerun successfully after screenshot-driven refinements; that duplicate run is not counted twice.
- **34 unit tests passed**, including six decorative-artwork variants and 28 existing homepage/intake checks.
- Final production build passed: main JS 3,040.32 kB (gzip 1,106.71 kB), CSS 267.70 kB (gzip 40.91 kB). Existing large-bundle advisory remains.
- Agreement-source parity passed for all nine agreements; scoped lint and diff whitespace checks passed.
- Measured primary contrast: peach #F2D7C8 / aubergine #32233C 10.64:1; hero supporting text 10.09:1; plum #5B3D64 / white 9.14:1; dark accent #DEC3E8 / canvas #16131B 11.44:1. These measurements do not certify every token/state combination.
- Final screenshot review also included tablet dark Services, mobile dark Documents after the filter fix, and the mobile first-time homepage. Action visibility, decorative cover distinctions, wrapped labels and responsive navigation remained intact.

## Boundaries

Browser tests mock API responses; they establish frontend behavior, not live email/payment/database integration. No production writes or deployment were performed. Keyboard/semantic/reduced-motion testing is not formal WCAG certification or a manual screen-reader audit. Real-device keyboards, every browser, every theme/state permutation and 400% zoom were not exhaustively certified. The pre-existing Will beneficiary descriptor limitation remains outside this visual task. Artwork is symbolic and must never be represented to users as their actual agreement preview.
