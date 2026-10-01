from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    KeepTogether,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)


OUT = Path(__file__).with_name("signing_mode_manual_digital_implementation_plan.pdf")

INK = colors.HexColor("#14243A")
BLUE = colors.HexColor("#2563EB")
PALE_BLUE = colors.HexColor("#EFF6FF")
SLATE = colors.HexColor("#475569")
PALE = colors.HexColor("#F8FAFC")
LINE = colors.HexColor("#D8E1EC")
GREEN = colors.HexColor("#047857")


def build_styles():
    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(
        name="PlanTitle", parent=styles["Title"], fontName="Helvetica-Bold",
        fontSize=24, leading=29, textColor=INK, alignment=TA_LEFT,
        spaceAfter=8,
    ))
    styles.add(ParagraphStyle(
        name="Subtitle", parent=styles["Normal"], fontName="Helvetica",
        fontSize=10, leading=15, textColor=SLATE, spaceAfter=12,
    ))
    styles.add(ParagraphStyle(
        name="Section", parent=styles["Heading2"], fontName="Helvetica-Bold",
        fontSize=14, leading=18, textColor=INK, spaceBefore=12, spaceAfter=7,
        keepWithNext=True,
    ))
    styles.add(ParagraphStyle(
        name="Subsection", parent=styles["Heading3"], fontName="Helvetica-Bold",
        fontSize=10.5, leading=14, textColor=BLUE, spaceBefore=7, spaceAfter=4,
        keepWithNext=True,
    ))
    styles.add(ParagraphStyle(
        name="BodyPlan", parent=styles["BodyText"], fontName="Helvetica",
        fontSize=9.3, leading=14, textColor=INK, spaceAfter=5,
    ))
    styles.add(ParagraphStyle(
        name="BulletPlan", parent=styles["BodyText"], fontName="Helvetica",
        fontSize=9.1, leading=13.5, textColor=INK, leftIndent=12,
        firstLineIndent=-8, bulletIndent=0, spaceAfter=3,
    ))
    styles.add(ParagraphStyle(
        name="Small", parent=styles["BodyText"], fontName="Helvetica",
        fontSize=8, leading=11, textColor=SLATE,
    ))
    styles.add(ParagraphStyle(
        name="Callout", parent=styles["BodyText"], fontName="Helvetica-Bold",
        fontSize=9.2, leading=14, textColor=INK,
    ))
    styles.add(ParagraphStyle(
        name="CellHead", parent=styles["BodyText"], fontName="Helvetica-Bold",
        fontSize=8.5, leading=11, textColor=colors.white,
    ))
    styles.add(ParagraphStyle(
        name="Cell", parent=styles["BodyText"], fontName="Helvetica",
        fontSize=8.2, leading=11.5, textColor=INK,
    ))
    styles.add(ParagraphStyle(
        name="CenterSmall", parent=styles["Small"], alignment=TA_CENTER,
    ))
    return styles


def paragraph(text, style):
    return Paragraph(text, style)


def bullet(text, styles):
    return Paragraph("• " + text, styles["BulletPlan"])


def header_footer(canvas, doc):
    canvas.saveState()
    width, height = A4
    canvas.setFillColor(INK)
    canvas.rect(0, height - 7 * mm, width, 7 * mm, fill=1, stroke=0)
    canvas.setFont("Helvetica-Bold", 8)
    canvas.setFillColor(INK)
    canvas.drawString(18 * mm, 12 * mm, "LEXDRAFT  /  IMPLEMENTATION PLAN")
    canvas.setFont("Helvetica", 8)
    canvas.setFillColor(SLATE)
    canvas.drawRightString(width - 18 * mm, 12 * mm, f"Page {doc.page}")
    canvas.setStrokeColor(LINE)
    canvas.line(18 * mm, 16 * mm, width - 18 * mm, 16 * mm)
    canvas.restoreState()


def make_pdf():
    styles = build_styles()
    doc = SimpleDocTemplate(
        str(OUT), pagesize=A4,
        rightMargin=18 * mm, leftMargin=18 * mm,
        topMargin=17 * mm, bottomMargin=21 * mm,
        title="Manual and Digital Signature Modes - Implementation Plan",
        author="LexDraft",
    )
    story = []
    story.append(Spacer(1, 4 * mm))
    story.append(paragraph("Manual and Digital Signature Modes", styles["PlanTitle"]))
    story.append(paragraph(
        "Implementation plan for restoring a clear signing-mode choice in the existing Configure Signing Process flow.",
        styles["Subtitle"],
    ))

    callout = Table([[paragraph(
        "Requested outcome: show <b>Manual Signature</b> and <b>Digital Signature</b> at the top of every signing setup. "
        "Digital must retain the current signing flow. Manual keeps the signer names, roles, order, and document signature positions, "
        "but sends no client signing email; the Partner records offline completion and advances the workflow.",
        styles["Callout"],
    )]], colWidths=[174 * mm])
    callout.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), PALE_BLUE),
        ("BOX", (0, 0), (-1, -1), 0.7, colors.HexColor("#BFDBFE")),
        ("LEFTPADDING", (0, 0), (-1, -1), 10),
        ("RIGHTPADDING", (0, 0), (-1, -1), 10),
        ("TOPPADDING", (0, 0), (-1, -1), 9),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 9),
    ]))
    story += [callout, Spacer(1, 4 * mm)]

    story.append(paragraph("Repository findings", styles["Section"]))
    findings = [
        "The Partner currently opens <b>SignatureConfigModal</b> from Workflow Kanban. It configures signer type, name, email, role, and signing order, but has no Manual/Digital mode selector.",
        "The database already contains a <b>SignatureRequest.method</b> string (default <b>manual</b>) and signer method metadata. This is a partial foundation, not a complete manual workflow.",
        "The normal request path currently activates the first signer, creates a secure signing link, and sends a signing email. So the existing default value does not prevent email delivery.",
        "Signer emails are currently required in the modal and API. Manual mode therefore needs mode-aware validation and a server-side no-email path.",
        "The existing sequential digital-signature flow is implemented and should remain the unchanged Digital Signature option. The screenshot is consistent with a missing mode choice in the modal UI.",
    ]
    for item in findings:
        story.append(bullet(item, styles))

    story.append(paragraph("Target behavior", styles["Section"]))
    rows = [
        [paragraph("Mode", styles["CellHead"]), paragraph("Partner experience", styles["CellHead"]), paragraph("Client and document behavior", styles["CellHead"])],
        [paragraph("Digital Signature", styles["Cell"]), paragraph("Keep the present signer configuration, ordering, activation, status tracking, and completion behavior.", styles["Cell"]), paragraph("Keep secure signing links and existing sequential signer emails. No change to current digital flow.", styles["Cell"])],
        [paragraph("Manual Signature", styles["Cell"]), paragraph("Keep signer roles, names, order, and placements. Do not require an email solely to record an offline signature. Provide Partner-only controls to record who signed and when, then complete/advance the approved workflow.", styles["Cell"]), paragraph("Do not send signing-request email or create client signing tokens. Render the same named signature blocks/positions for offline signing and retain an auditable record of Partner confirmation.", styles["Cell"])],
    ]
    table = Table(rows, colWidths=[31 * mm, 70 * mm, 73 * mm], repeatRows=1)
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), INK),
        ("BACKGROUND", (0, 1), (-1, -1), PALE),
        ("GRID", (0, 0), (-1, -1), 0.45, LINE),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 7),
        ("RIGHTPADDING", (0, 0), (-1, -1), 7),
        ("TOPPADDING", (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
    ]))
    story.append(table)

    story.append(paragraph("Implementation steps", styles["Section"]))
    steps = [
        ("1. Restore the mode selector", "Add two clearly labelled choices at the top of Configure Signing Process. Default to Digital Signature to preserve the current behavior for users who proceed immediately. Keep the selector visible for every agreement/template."),
        ("2. Carry the selected mode through the API", "Add an explicit validated mode value (digital or manual) to the request payload. Store it in the existing SignatureRequest.method field using normalized values. Do not rely on the current default, since the present creation path emails signers regardless."),
        ("3. Keep Digital Signature behavior unchanged", "For digital mode, retain the existing email validation, secure-token issuance, sequential activation, client notifications, signing pages, and completion logic."),
        ("4. Implement Manual Signature without outbound signer email", "For manual mode, retain signer identities, order, and role mapping; allow missing email where it is not needed for offline signing. Do not invoke token creation or signing-request email dispatch. Preserve signature name placements and the existing approved document snapshot."),
        ("5. Add Partner-confirmed manual completion", "Show Partner-only actions to mark each configured signer as signed manually, with a recorded timestamp and actor. Advance only when all required signers are confirmed. Reuse the established workflow completion path where safe, and label the result as manually signed."),
        ("6. Keep audit and status views truthful", "Display the selected method in status views and audit events. Manual completion must not claim that a client signed online, that an email was sent, or that an electronic signature was cryptographically verified."),
        ("7. Preserve compatibility", "Treat existing requests with method values such as manual, digital, or legacy defaults deliberately. Existing in-progress requests must remain readable and follow their stored state; do not rewrite past records or resend messages during rollout."),
    ]
    for title, detail in steps:
        story.append(KeepTogether([
            paragraph(title, styles["Subsection"]),
            paragraph(detail, styles["BodyPlan"]),
        ]))

    story.append(paragraph("Safety boundaries", styles["Section"]))
    for item in [
        "Change only the signing configuration UI, signature-request service/controller validation, method persistence, Partner completion controls, and directly related status/audit presentation.",
        "Do not modify agreement templates, clause text, signature role detection, placement positions, approval email, client review, payments/delivery, or the existing digital signing sequence.",
        "Manual mode must never call the digital signer activation/email path. Enforce this on the server even if a client sends a forged mode or skips the UI.",
        "Keep manual completion Partner-authorized and auditable; reject repeat completion, out-of-order confirmation where sequence matters, and completion while signers remain unsigned.",
    ]:
        story.append(bullet(item, styles))

    story.append(paragraph("Verification checklist", styles["Section"]))
    checks = [
        "Both choices appear at the top for every agreement, Digital is the default, and its sequential signer-email behavior remains unchanged.",
        "Manual keeps the signer roles, order, names, and document placements, while sending no external signing email or link.",
        "Only a Partner can record each offline signature; the audit trail records who and when, and workflow completion waits for all required signers.",
        "Existing digital requests and their tokens/statuses continue working unchanged.",
    ]
    for item in checks:
        story.append(bullet(item, styles))

    story.append(paragraph("Acceptance criteria", styles["Section"]))
    story.append(paragraph(
        "Digital mode remains unchanged. Manual mode preserves signer names and placements, sends no signing email/link, and lets a Partner record offline signatures and advance the approved workflow with an audit trail. Unrelated agreement and workflow behavior remains unchanged.",
        styles["BodyPlan"],
    ))

    doc.build(story, onFirstPage=header_footer, onLaterPages=header_footer)
    print(OUT)


if __name__ == "__main__":
    make_pdf()
