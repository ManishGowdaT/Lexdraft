from pathlib import Path
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Image, PageBreak, Table, TableStyle, KeepTogether
from reportlab.lib.utils import ImageReader

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "output" / "pdf" / "LexDraft_Client_Release_Notes.pdf"
OUT.parent.mkdir(parents=True, exist_ok=True)

NAVY = colors.HexColor("#11243B")
BLUE = colors.HexColor("#1D65D6")
INK = colors.HexColor("#243447")
MUTED = colors.HexColor("#64748B")
PALE = colors.HexColor("#EEF4FF")
LINE = colors.HexColor("#D9E2EC")

styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name="CoverKicker", parent=styles["Normal"], fontName="Helvetica-Bold", fontSize=10, leading=14, textColor=BLUE, alignment=TA_CENTER, spaceAfter=12))
styles.add(ParagraphStyle(name="CoverTitle", parent=styles["Title"], fontName="Helvetica-Bold", fontSize=30, leading=36, textColor=NAVY, alignment=TA_CENTER, spaceAfter=14))
styles.add(ParagraphStyle(name="CoverSub", parent=styles["Normal"], fontSize=12, leading=18, textColor=MUTED, alignment=TA_CENTER))
styles.add(ParagraphStyle(name="H1x", parent=styles["Heading1"], fontName="Helvetica-Bold", fontSize=21, leading=26, textColor=NAVY, spaceAfter=8))
styles.add(ParagraphStyle(name="H2x", parent=styles["Heading2"], fontName="Helvetica-Bold", fontSize=13, leading=17, textColor=BLUE, spaceBefore=7, spaceAfter=5))
styles.add(ParagraphStyle(name="Bodyx", parent=styles["BodyText"], fontSize=9.7, leading=14, textColor=INK, spaceAfter=6))
styles.add(ParagraphStyle(name="Smallx", parent=styles["BodyText"], fontSize=8, leading=11, textColor=MUTED))
styles.add(ParagraphStyle(name="Step", parent=styles["BodyText"], fontSize=9.2, leading=13, textColor=INK, leftIndent=8, firstLineIndent=-8, spaceAfter=4))

def footer(canvas, doc):
    canvas.saveState()
    canvas.setStrokeColor(LINE)
    canvas.line(18*mm, 14*mm, 192*mm, 14*mm)
    canvas.setFont("Helvetica", 7.5)
    canvas.setFillColor(MUTED)
    canvas.drawString(18*mm, 9*mm, "LexDraft - Client Release Notes")
    canvas.drawRightString(192*mm, 9*mm, f"Page {doc.page}")
    canvas.restoreState()

def screenshot(name, width=165*mm):
    path = ROOT / "audit_screenshots_v3" / name
    reader = ImageReader(str(path))
    iw, ih = reader.getSize()
    height = width * ih / iw
    img = Image(str(path), width=width, height=height)
    img.hAlign = "CENTER"
    return img

def bullets(items):
    return [Paragraph(f"- {x}", styles["Step"]) for x in items]

story = []
story += [Spacer(1, 28*mm), Paragraph("LEXDRAFT WORKSPACE", styles["CoverKicker"]), Paragraph("Client Release Notes", styles["CoverTitle"]), Paragraph("New workflow controls, template management, secure review, and decision tracking", styles["CoverSub"]), Spacer(1, 16*mm), screenshot("008_template_studio.png", 145*mm), Spacer(1, 13*mm), Paragraph("Release overview - September 2026", styles["Smallx"]), PageBreak()]

story += [Paragraph("What's new", styles["H1x"]), Paragraph("This release introduces five workflow improvements for Partners, Lawyers, and Clients. Existing document generation, review, approval, and vault workflows remain available.", styles["Bodyx"]), Spacer(1, 4*mm)]

features = [
    ("1. Manual DOCX Selection", "Create reusable templates from DOCX files by selecting the fields that should become dynamic variables.", ["Open Template Studio.", "Choose Manual DOCX selection and upload the source DOCX.", "Select the required dynamic fields.", "Save the template, then use it from Document Generator."]),
    ("2. Lawyer permission controls", "Partners can control whether Lawyers may invite Clients and download agreements.", ["Open Settings & Team.", "Locate the selected Lawyer.", "Use the permission toggles to enable or disable Client Invitation and Agreement Download.", "The setting applies to the Lawyer's permitted actions."]),
    ("3. Secure Client document review", "A Client must enter the registered security password/PIN before the document is displayed or approval actions are available.", ["Send the document for Client review using the existing workflow.", "The Client opens the View Document link.", "The Client enters the required password/PIN.", "After successful verification, the document and approval actions are displayed."]),
    ("4. Lawyer invitation limit", "Partners can set a maximum Lawyer capacity for the workspace. New invitations are restricted when the limit is reached.", ["Open Settings & Team.", "Set the Lawyer limit.", "Review the active Lawyer count before sending another invitation."]),
    ("5. Rejection reason and comments", "Clients must provide a reason when rejecting a document. Partners can review the saved reason from Workflow Kanban.", ["The Client selects Reject.", "Enter a reason in the required rejection field.", "Submit the rejection.", "Open the rejected Kanban item and select View Reason."]),
]

for idx, (title, desc, steps) in enumerate(features):
    story += [Paragraph(title, styles["H2x"]), Paragraph(desc, styles["Bodyx"])] + bullets(steps)
    if idx == 1:
        story += [Spacer(1, 4*mm), screenshot("014_settings.png", 155*mm), PageBreak(), Paragraph("Workflow screens", styles["H1x"])]
    elif idx == 2:
        story += [Spacer(1, 4*mm), screenshot("007_doc_vault.png", 155*mm), PageBreak(), Paragraph("Operational visibility", styles["H1x"])]
    elif idx == 3:
        story += [Spacer(1, 4*mm), screenshot("009_kanban.png", 155*mm)]

story += [PageBreak(), Paragraph("Where clients can check the updates", styles["H1x"]), Paragraph("The release is available through the existing workspace navigation:", styles["Bodyx"])]
rows = [[Paragraph("Area", styles["Smallx"]), Paragraph("What to check", styles["Smallx"])], ["Template Studio", "Manual DOCX templates and reusable field selections"], ["Document Generator", "Saved templates and populated document generation"], ["Settings & Team", "Lawyer permissions and Lawyer limit"], ["Client Review", "Password/PIN verification before document access"], ["Workflow Kanban", "Approval, rejection status, and View Reason"]]
table = Table(rows, colWidths=[48*mm, 120*mm], repeatRows=1)
table.setStyle(TableStyle([("BACKGROUND", (0,0), (-1,0), PALE), ("TEXTCOLOR", (0,0), (-1,0), NAVY), ("FONTNAME", (0,0), (-1,0), "Helvetica-Bold"), ("FONTNAME", (0,1), (-1,-1), "Helvetica"), ("FONTSIZE", (0,0), (-1,-1), 8.8), ("LEADING", (0,0), (-1,-1), 12), ("TEXTCOLOR", (0,1), (-1,-1), INK), ("GRID", (0,0), (-1,-1), 0.35, LINE), ("VALIGN", (0,0), (-1,-1), "TOP"), ("TOPPADDING", (0,0), (-1,-1), 7), ("BOTTOMPADDING", (0,0), (-1,-1), 7)]))
story += [table, Spacer(1, 9*mm), screenshot("006_doc_gen.png", 145*mm), Spacer(1, 4*mm), Paragraph("Document Generator - select a saved template, complete the variables, preview the result, and continue through the existing draft-to-vault workflow.", styles["Smallx"]), PageBreak()]

story += [Paragraph("Planned for a future release", styles["H1x"]), Paragraph("DigiLocker / Aadhaar verification", styles["H2x"]), Paragraph("This integration is not enabled yet because it requires government/API onboarding, production credentials, consent management, identity-data security controls, and compliance validation. It will be implemented as a dedicated secure integration in a future release.", styles["Bodyx"]), Paragraph("WhatsApp and SMS notifications", styles["H2x"]), Paragraph("WhatsApp and regular SMS messaging are planned for a future release. They require provider accounts, approved message templates, sender configuration, delivery-status tracking, retry handling, and production billing/configuration. Email remains the current supported notification channel.", styles["Bodyx"]), Spacer(1, 10*mm), Paragraph("Thank you", styles["H2x"]), Paragraph("Please use the workspace areas listed above to review the new capabilities. Existing workflows and document records remain part of the same controlled lifecycle.", styles["Bodyx"])]

doc = SimpleDocTemplate(str(OUT), pagesize=A4, rightMargin=18*mm, leftMargin=18*mm, topMargin=17*mm, bottomMargin=19*mm, title="LexDraft Client Release Notes")
doc.build(story, onFirstPage=footer, onLaterPages=footer)
print(OUT)
