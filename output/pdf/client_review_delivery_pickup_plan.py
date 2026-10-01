from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    BaseDocTemplate,
    Frame,
    PageTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    KeepTogether,
)


OUTPUT = Path(__file__).with_name("client_review_delivery_pickup_implementation_plan.pdf")
NAVY = colors.HexColor("#14233B")
BLUE = colors.HexColor("#2563EB")
PALE_BLUE = colors.HexColor("#EFF6FF")
INK = colors.HexColor("#172033")
MUTED = colors.HexColor("#5E6B7D")
LINE = colors.HexColor("#D9E1EC")
GREEN = colors.HexColor("#087F5B")


class PlanDocTemplate(BaseDocTemplate):
    def __init__(self, filename):
        super().__init__(
            str(filename),
            pagesize=letter,
            leftMargin=0.68 * inch,
            rightMargin=0.68 * inch,
            topMargin=0.72 * inch,
            bottomMargin=0.68 * inch,
            title="Client Review, Delivery and Self-Pickup Implementation Plan",
            author="LexDraft Product Engineering",
        )
        frame = Frame(self.leftMargin, self.bottomMargin, self.width, self.height, id="main")
        self.addPageTemplates(PageTemplate(id="plan", frames=frame, onPage=self._draw_page))

    @staticmethod
    def _draw_page(canvas, doc):
        canvas.saveState()
        width, height = letter
        canvas.setFillColor(NAVY)
        canvas.rect(0, height - 0.22 * inch, width, 0.22 * inch, fill=1, stroke=0)
        canvas.setStrokeColor(LINE)
        canvas.line(doc.leftMargin, 0.48 * inch, width - doc.rightMargin, 0.48 * inch)
        canvas.setFont("Helvetica", 8)
        canvas.setFillColor(MUTED)
        canvas.drawString(doc.leftMargin, 0.31 * inch, "LEXDRAFT  |  IMPLEMENTATION PLAN  |  01 OCT 2026")
        canvas.drawRightString(width - doc.rightMargin, 0.31 * inch, f"Page {doc.page}")
        canvas.restoreState()


def build_styles():
    base = getSampleStyleSheet()
    return {
        "eyebrow": ParagraphStyle("Eyebrow", parent=base["Normal"], fontName="Helvetica-Bold", fontSize=8, leading=11, textColor=BLUE, spaceAfter=8, tracking=1.2),
        "title": ParagraphStyle("TitleCustom", parent=base["Title"], fontName="Helvetica-Bold", fontSize=25, leading=30, textColor=NAVY, alignment=TA_LEFT, spaceAfter=10),
        "subtitle": ParagraphStyle("Subtitle", parent=base["Normal"], fontSize=11, leading=16, textColor=MUTED, spaceAfter=18),
        "h1": ParagraphStyle("H1Custom", parent=base["Heading1"], fontName="Helvetica-Bold", fontSize=17, leading=21, textColor=NAVY, spaceBefore=3, spaceAfter=10, keepWithNext=True),
        "h2": ParagraphStyle("H2Custom", parent=base["Heading2"], fontName="Helvetica-Bold", fontSize=11, leading=14, textColor=BLUE, spaceBefore=8, spaceAfter=4, keepWithNext=True),
        "body": ParagraphStyle("BodyCustom", parent=base["BodyText"], fontSize=9.2, leading=13.5, textColor=INK, spaceAfter=6),
        "small": ParagraphStyle("SmallCustom", parent=base["BodyText"], fontSize=8, leading=11, textColor=MUTED, spaceAfter=4),
        "bullet": ParagraphStyle("BulletCustom", parent=base["BodyText"], fontSize=9, leading=13, textColor=INK, leftIndent=13, firstLineIndent=-8, bulletIndent=0, spaceAfter=4),
        "callout": ParagraphStyle("Callout", parent=base["BodyText"], fontName="Helvetica-Bold", fontSize=10, leading=14, textColor=NAVY, spaceAfter=0),
        "tablehead": ParagraphStyle("TableHead", parent=base["BodyText"], fontName="Helvetica-Bold", fontSize=8, leading=10, textColor=colors.white),
        "tablecell": ParagraphStyle("TableCell", parent=base["BodyText"], fontSize=7.8, leading=10.5, textColor=INK),
    }


S = build_styles()


def P(text, style="body"):
    return Paragraph(text, S[style])


def bullet(text):
    return Paragraph("&#8226; " + text, S["bullet"])


def callout(text, background=PALE_BLUE, border=BLUE):
    table = Table([[P(text, "callout")]], colWidths=[7.05 * inch])
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), background),
        ("BOX", (0, 0), (-1, -1), 0.8, border),
        ("LEFTPADDING", (0, 0), (-1, -1), 12),
        ("RIGHTPADDING", (0, 0), (-1, -1), 12),
        ("TOPPADDING", (0, 0), (-1, -1), 10),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
    ]))
    return table


def data_table(headers, rows, widths):
    cells = [[P(h, "tablehead") for h in headers]]
    cells += [[P(value, "tablecell") for value in row] for row in rows]
    table = Table(cells, colWidths=widths, repeatRows=1, hAlign="LEFT")
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), NAVY),
        ("GRID", (0, 0), (-1, -1), 0.45, LINE),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F7F9FC")]),
        ("LEFTPADDING", (0, 0), (-1, -1), 7),
        ("RIGHTPADDING", (0, 0), (-1, -1), 7),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    return table


def make_story():
    story = [
        Spacer(1, 0.28 * inch),
        P("PRODUCT EXPERIENCE / CLIENT REVIEW", "eyebrow"),
        P("Client Review, Delivery<br/>and Self-Pickup", "title"),
        P("Implementation plan for the secure agreement review page and the Payments &amp; Delivery workflow", "subtitle"),
        callout("Two user-visible problems share one review flow: the agreement and actions are compressed into a narrow centered column, and the client can choose courier delivery but cannot choose self-pickup."),
        Spacer(1, 0.2 * inch),
        P("1. Summary and current behavior", "h1"),
        P("The review email opens a server-rendered page from <b>client-approval.controller.ts</b>. Its current layout uses a narrow centered card, places the agreement viewer, delivery form, status, and approve/reject controls in one vertical stack, and sets the embedded viewer to a fixed height. This leaves wide unused margins on desktop and forces clients to scroll through the whole sequence."),
        P("The same page currently offers Standard, Next Day, and Same Day courier service only. The server accepts those three enum values, requires recipient and shipping-address fields, creates a non-zero delivery quote, and sends it through payment checkout. The internal Payments &amp; Delivery screen displays only those courier options and their delivery statuses."),
        P("The workflow already has useful foundations: the review token and verification cookie protect status, quote, payment, and PDF routes; the quote price is calculated server-side; payment callbacks are verified server-side; and delivery events are recorded. The implementation should extend these boundaries instead of adding client-only state."),
        P("Evidence in the repository", "h2"),
        bullet("Review page and email-linked markup: <font name='Courier'>server/src/controllers/client-approval.controller.ts</font>."),
        bullet("Delivery quote, payment, and client decision logic: <font name='Courier'>server/src/services/client-approval.service.ts</font>."),
        bullet("Persisted delivery option/status and payment records: <font name='Courier'>server/prisma/schema.prisma</font>."),
        bullet("Internal operations UI: <font name='Courier'>src/components/delivery/PaymentsDeliveryPage.tsx</font>."),
        Spacer(1, 0.1 * inch),
        P("2. Target client experience", "h1"),
        P("Desktop and tablet layout", "h2"),
        bullet("Use the available viewport width with a readable maximum width. Replace the narrow single-column card with a desktop two-column layout: agreement viewer as the primary pane, review decision and delivery/pickup controls as the secondary pane."),
        bullet("Keep the agreement viewer independently scrollable at a useful height; keep delivery choice, payment summary, and decision state visible beside it on wide screens. Do not make the whole page a long centered column."),
        bullet("Use a clear page title and a compact client/matter/version summary. Provide visible loading, viewer fallback, payment, and delivery states."),
        P("Mobile and accessibility", "h2"),
        bullet("At narrow widths, stack the agreement and actions in a deliberate order, collapse the two-column layout, and keep all controls full width without horizontal overflow."),
        bullet("Make delivery and pickup choices keyboard-operable radio cards with visible focus and selected states. Associate labels, validation errors, and status updates with the related inputs."),
        bullet("Keep Approve and Reject actions available without requiring users to hunt below unrelated content. A compact sticky action area may be used on mobile if it does not cover fields or viewer controls."),
        P("3. Delivery and self-pickup behavior", "h1"),
        P("Add self-pickup as a first-class fulfillment choice across the full data path. Selection must be persisted on the server and then shown consistently in client status, payment records, emails/notifications, and the internal Payments &amp; Delivery screen."),
        data_table(
            ["Concern", "Courier delivery", "Self-pickup"],
            [
                ["Choice and details", "Standard / Next Day / Same Day; collect recipient, phone, and shipping address.", "Self-pickup choice; collect the pickup contact and show a verified firm pickup location and instructions."],
                ["Price and payment", "Server-calculated courier fee; use a verified payment before marking the courier request paid.", "No courier fee. Do not create a fake paid order. If no separate charge applies, persist a zero-value quote/selection and skip gateway checkout."],
                ["Fulfillment status", "Existing payment and shipping lifecycle: pending, paid, scheduled, out for delivery, delivered.", "Pickup-specific state and event, such as ready for pickup and collected; do not label it as out for delivery or delivered by courier."],
                ["Operations view", "Display option, fee, address, courier details, and shipping status.", "Display Self-pickup, pickup location/contact, zero courier fee, and pickup readiness/collection events."],
            ],
            [1.05 * inch, 3.0 * inch, 3.0 * inch],
        ),
        Spacer(1, 0.13 * inch),
        P("Required payment/approval rule", "h2"),
        callout("Proposed rule based on the current fee-only quote: courier delivery requires verified payment of the selected courier fee before the delivery can be marked paid. Self-pickup has no courier charge, so the client should not be blocked by a nonexistent shipping payment. Keep agreement approval as a separate decision unless the product owner confirms a distinct agreement-fee payment gate.", background=colors.HexColor("#F0FDF4"), border=GREEN),
        Spacer(1, 0.1 * inch),
        P("Implementation phases", "h1"),
        P("Phase 1 - Define the fulfillment contract", "h2"),
        bullet("Confirm whether self-pickup is free and identify the source of the pickup address, opening hours, and contact. Do not reuse the client's shipping address as pickup location."),
        bullet("Define pickup lifecycle labels and what firm staff must record when an agreement becomes ready and when it is collected."),
        bullet("Confirm whether approval is independent from delivery payment. Current server decision processing appears separate from payment verification; do not introduce an unrequested legal approval gate."),
        P("Phase 2 - Responsive review page", "h2"),
        bullet("Refactor the review page HTML/CSS into semantic viewer, fulfillment, status, and decision regions. Use a two-column desktop composition and an ordered stacked mobile composition."),
        bullet("Replace fixed narrow-card assumptions with responsive breakpoints. Preserve secure PDF access, token handling, CSP nonce usage, and viewer fallback behavior."),
        bullet("Persist the selected fulfillment choice before rendering status. Invalidate a previous quote when option/details change, and prevent stale payment quotes from being used."),
        P("4. Backend, data, and operations plan", "h1"),
        P("Phase 3 - Persist self-pickup safely", "h2"),
        bullet("Extend the DeliveryOption domain with SELF_PICKUP through a forward-only database migration and update shared TypeScript types, API validation, labels, and seed/test fixtures."),
        bullet("Update quote creation to validate fields by fulfillment type. Courier options keep recipient, phone, address, cutoff, and server-owned rates. Self-pickup does not require a shipping address or courier phone and must have a server-owned zero courier charge."),
        bullet("Persist pickup details separately or in a typed, validated fulfillment object. Avoid storing pickup-only details in fields named address when that would confuse downstream courier handling."),
        bullet("Create a zero-value quote/selection record only if current payment invariants permit zero totals; otherwise persist fulfillment selection separately and skip payment-order creation. Never send a zero amount to the payment gateway."),
        bullet("Make quote creation idempotent for retries and ensure a changed option invalidates earlier quote/payment attempts. Keep provider signatures and amount checks authoritative on the server."),
        P("Phase 4 - Status, notifications, and internal Payments &amp; Delivery", "h2"),
        bullet("Add pickup-specific statuses and allowed transitions, audit events, status response fields, and notification wording. A pickup selection must not enter courier-only transitions."),
        bullet("Update the Payments &amp; Delivery filters, summary counts, option labels, detail panel, and action controls to show Self-pickup and pickup progress even when no payment order exists."),
        bullet("Update client status polling and email/notification messages so the selected option, amount, and next action stay consistent. Avoid announcing payment pending for a zero-fee pickup."),
        P("Phase 5 - Approval and safe rollout", "h2"),
        bullet("Apply the confirmed rule at the server action boundary, not only by disabling a browser button. Courier payment checks should use verified payment records; pickup should follow its confirmed zero-fee rule."),
        bullet("Retain pending review token authorization, verification-cookie checks, single-use/expiry behavior, audit logging, CSRF protections where applicable, and existing rejection behavior."),
        bullet("Deploy the additive enum/status migration before the application rollout. Keep existing courier rows readable and avoid rewriting prior delivery/payment history."),
        KeepTogether([
            P("5. Verification and acceptance criteria", "h1"),
            bullet("Wide desktop: agreement and controls use the viewport efficiently; client, matter, and version summary remains readable; the viewer has its own useful scroll area."),
            bullet("Mobile and tablet: content stacks with no horizontal overflow; users can reach pickup, payment/status, Approve, and Reject controls; error/focus states remain visible."),
            bullet("Courier regression: each existing courier tier keeps its price, same-day cutoff, required shipping fields, quote calculation, payment verification, and status transitions."),
            bullet("Self-pickup: server accepts the choice without shipping address, applies zero courier cost, creates no gateway order for a zero amount, and reflects the exact choice and status on Payments &amp; Delivery."),
            bullet("Security: invalid/expired tokens cannot view status, quote, or change fulfillment; forged prices/options and stale quotes are rejected; approval rule is enforced server-side if confirmed."),
            bullet("Data compatibility: old delivery rows, payment history, internal summaries, and client notifications continue to render correctly after migration."),
        ]),
        P("6. Main risks and decisions", "h1"),
        data_table(
            ["Risk / decision", "Plan response"],
            [
                ["Pickup location is not configured", "Identify a firm-controlled source or add Partner-managed pickup details before enabling pickup. Never expose an empty or inferred address."],
                ["Payment and agreement approval are conflated", "Current quote lines appear to represent delivery fees. Confirm whether approval depends on courier payment or is independent; implement that rule server-side."],
                ["Zero-value gateway requests", "Do not create payment-provider orders for SELF_PICKUP when the courier charge is zero."],
                ["Old UI clients and historical rows", "Use additive schema changes, stable response fields, safe labels for unknown values, and preserve old records."],
                ["Long agreement documents", "Keep the PDF viewer usable at multiple screen sizes and maintain a direct open/download fallback."],
            ],
            [2.0 * inch, 5.05 * inch],
        ),
        Spacer(1, 0.14 * inch),
        callout("Definition of done: clients can review the agreement in a balanced responsive layout, choose courier delivery or self-pickup, see the correct amount and status, and the firm sees the same fulfillment choice in Payments &amp; Delivery."),
        Spacer(1, 0.1 * inch),
        P("Prepared from the supplied screenshots and the current review, delivery, payment, and operations code paths. This is an implementation plan; it does not change production behavior.", "small"),
    ]
    return story


def main():
    doc = PlanDocTemplate(OUTPUT)
    doc.build(make_story())
    print(f"Created {OUTPUT}")


if __name__ == "__main__":
    main()
