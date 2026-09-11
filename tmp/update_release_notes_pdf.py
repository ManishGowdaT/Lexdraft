from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Image, PageBreak, Table, TableStyle, KeepTogether
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase import pdfmetrics
from PIL import Image as PILImage
from pathlib import Path

ROOT = Path(r"C:\Users\Manish gowda\OneDrive\Desktop\LexDraft")
OUT = ROOT / "output" / "pdf" / "LexDraft_Client_Release_Notes.pdf"
OUT.parent.mkdir(parents=True, exist_ok=True)

BLUE = colors.HexColor("#155EEF")
NAVY = colors.HexColor("#172B4D")
MUTED = colors.HexColor("#52606D")
PALE = colors.HexColor("#F3F7FF")
GREEN = colors.HexColor("#087F5B")

styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name="CoverTitle", parent=styles["Title"], fontName="Helvetica-Bold", fontSize=28, leading=34, textColor=NAVY, alignment=TA_CENTER, spaceAfter=14))
styles.add(ParagraphStyle(name="CoverSub", parent=styles["Normal"], fontSize=12, leading=18, textColor=MUTED, alignment=TA_CENTER, spaceAfter=8))
styles.add(ParagraphStyle(name="Section", parent=styles["Heading2"], fontName="Helvetica-Bold", fontSize=17, leading=22, textColor=NAVY, spaceBefore=8, spaceAfter=8))
styles.add(ParagraphStyle(name="Feature", parent=styles["Heading3"], fontName="Helvetica-Bold", fontSize=13, leading=17, textColor=BLUE, spaceBefore=8, spaceAfter=5))
styles.add(ParagraphStyle(name="Body2", parent=styles["BodyText"], fontSize=10.5, leading=15, textColor=colors.HexColor("#243B53"), spaceAfter=7))
styles.add(ParagraphStyle(name="Step", parent=styles["BodyText"], fontSize=10, leading=14, leftIndent=12, firstLineIndent=-12, textColor=colors.HexColor("#243B53"), spaceAfter=4))
styles.add(ParagraphStyle(name="Small", parent=styles["BodyText"], fontSize=8.5, leading=11, textColor=MUTED, alignment=TA_CENTER))

def para(text, style="Body2"):
    return Paragraph(text, styles[style])

def shot(path, max_w=6.7*inch, max_h=5.4*inch):
    p = Path(path)
    if not p.exists():
        return para(f"Screenshot unavailable: {p.name}", "Small")
    with PILImage.open(p) as im:
        w, h = im.size
    scale = min(max_w / w, max_h / h)
    image = Image(str(p), width=w*scale, height=h*scale)
    image.hAlign = "CENTER"
    return image

def footer(canvas, doc):
    canvas.saveState()
    canvas.setStrokeColor(colors.HexColor("#D9E2EC"))
    canvas.line(0.65*inch, 0.48*inch, 7.65*inch, 0.48*inch)
    canvas.setFont("Helvetica", 8)
    canvas.setFillColor(MUTED)
    canvas.drawString(0.65*inch, 0.29*inch, "LexDraft | Client Release Notes")
    canvas.drawRightString(7.65*inch, 0.29*inch, f"Page {doc.page}")
    canvas.restoreState()

story = []
story += [Spacer(1, 1.3*inch), para("LexDraft", "CoverTitle"), para("Client Release Notes", "CoverSub"), Spacer(1, 12), para("Updates after our review call", "Section"), para("This release adds controlled workflow improvements for Partners, Lawyers, and Clients. Existing document-generation, review, approval, signature, and vault workflows remain available.", "CoverSub"), Spacer(1, 20)]
story.append(Table([[para("RELEASE HIGHLIGHTS", "Feature"), para("Production workflow improvements", "Body2")]], colWidths=[2.1*inch, 4.2*inch], style=TableStyle([("BACKGROUND", (0,0), (-1,-1), PALE), ("BOX", (0,0), (-1,-1), 0.7, colors.HexColor("#C7D7FE")), ("VALIGN", (0,0), (-1,-1), "MIDDLE"), ("LEFTPADDING", (0,0), (-1,-1), 12), ("RIGHTPADDING", (0,0), (-1,-1), 12)])))
story += [Spacer(1, 25), para("Prepared for client review", "CoverSub"), PageBreak()]

features = [
 ("1. Manual DOCX Selection", "Partners can upload a DOCX document and manually select the text that should become reusable dynamic fields. After defining field tokens and values, the template can be saved in Template Studio and used from Document Generator.", ["Open Manual DOCX selection.", "Upload or replace the DOCX file.", "Select text in the document and choose Create Field.", "Define the field token and value, then repeat for the remaining fields.", "Save Template and use the approved template for document generation."], ROOT/"tmp/client-release-shots/01_manual_upload.png"),
 ("2. Lawyer Permission Controls", "Partners can control lawyer capabilities using dedicated permission toggles. The controls include Allow Client Invitation and Allow Agreement Download, making access decisions visible and manageable at firm level.", ["Open Settings & Team.", "Find the lawyer under Active Firm Members.", "Enable or disable Allow Client Invitation and Allow Agreement Download as required.", "The selected permissions apply to the lawyer's available actions."], ROOT/"tmp/client-release-shots/04_permissions.png"),
 ("3. Password-Protected Client Document Review", "Documents sent to Clients for review require a security password/PIN before the agreement is displayed. The Client must verify successfully before viewing the document or taking an approval action.", ["Open the View Document link from the review email.", "Enter the security code requested on the review page.", "For the current release, the code is the mobile number registered for the Client.", "After successful verification, review the agreement and continue with the available action."], ROOT/"tmp/client-release-shots/05_security_code.png"),
 ("4. Lawyer Invitation Limit", "Partners can define the maximum number of Lawyers allowed in the workspace. Further lawyer invitations are restricted once the configured limit has been reached.", ["Open Settings & Team.", "Locate the Law Firm Workspace Info panel.", "Enter the required Lawyer Limit.", "The workspace enforces the configured limit for future invitations."], ROOT/"tmp/client-release-shots/06_lawyer_limit.png"),
 ("5. Rejection Reason and Comments", "Clients can provide a rejection reason when returning a document. The reason is retained with the review record and shown to the Partner through Workflow Kanban, helping the team understand what must be corrected.", ["Open the client review link and verify access.", "Choose Reject.", "Enter the reason or comments in the rejection field.", "Confirm rejection.", "The Partner can open View Reason from the rejected workflow item."], ROOT/"tmp/client-release-shots/07_rejection_reason.png"),
]
for title, desc, steps, image in features:
    story += [para(title, "Feature"), para(desc)]
    story += [para(f"<b>How to use:</b> {' '.join(f'<br/>• {s}' for s in steps)}")]
    story += [shot(image), Spacer(1, 6), PageBreak()]

story += [para("6. Additional Property Data: Property Type and BHK Type", "Feature"), para("Residential Rental Agreement now captures more precise property information in the Property step. Users can select Apartment / Flat, Independent House, Shop, Office, Godown, or Land / Building / Shed. Existing BHK choices remain available: 1 RK, 1 BHK, 2 BHK, 3 BHK, 4 BHK, and Other."), para("<b>How to use:</b><br/>• Open Residential Rental Agreement and go to Property.<br/>• Enter the rental property address.<br/>• Select the appropriate Property Type.<br/>• Select the BHK Type where applicable.<br/>• Continue through the wizard. The selected values appear in the live agreement preview and final generated agreement."), shot(r"C:\Users\Manish gowda\AppData\Local\Temp\codex-clipboard-c97ca24a-aa17-401b-bbe8-24982ff25199.png"), PageBreak()]
story += [para("7. Furnishing Details with Quantities", "Feature"), para("The Residential Rental Agreement Property step now includes a furnishing details section for furnished and semi-furnished properties. Users can record included items and quantities for Beds, Fans, Tubes, Sofas, ACs, Electric Geysers, Gas Geysers, Chairs, Tables, Washing Machines, Curtains, Bulbs, and other supported items."), para("<b>How to use:</b><br/>• Select Fully Furnished or Semi-Furnished.<br/>• In Furnishing Details, use + to add an item and - to reduce its quantity.<br/>• The selected items and quantities are shown in the agreement preview.<br/>• Save or generate the agreement; the details remain part of the document record and final document."), shot(r"C:\Users\Manish gowda\AppData\Local\Temp\codex-clipboard-5a6ea30e-9ef5-404f-ae2e-a54093cd0a4e.png"), PageBreak()]
story += [para("8. Page Setup and Page Size", "Feature"), para("Document Vault now provides Page Setup controls for adjusting the document page size to suit review and export requirements. Available options include A4, Legal, Letter, A3, and A5. The selected size is applied to the document editing and preview workspace while preserving the document content."), para("<b>How to use:</b><br/>• Open a document in Document Vault.<br/>• Select Page Setup in the editor toolbar.<br/>• Choose the required page size.<br/>• Review the layout in the editor and save the document when satisfied."), shot(r"C:\Users\Manish gowda\AppData\Local\Temp\codex-clipboard-ed7cbe1c-39ee-4b6b-8184-bf05bf921a3a.png"), PageBreak()]

story += [para("9. Edit in Preview", "Feature"), para("Document Vault includes a rich legal editor for making controlled edits directly in the document preview before saving or sending it for review. This helps the team correct wording, formatting, and presentation while keeping the document inside the existing controlled lifecycle."), para("<b>What can be done here:</b><br/>• Edit document text directly in the preview.<br/>• Apply bold, italic, underline, strikethrough, subscript, and superscript formatting.<br/>• Change font family and font size.<br/>• Apply paragraph styles and text alignment.<br/>• Create numbered or bulleted lists and adjust indentation.<br/>• Insert tables, dates, and other supported editor elements.<br/>• Change page size from Page Setup and review the resulting layout.<br/>• Save a draft version, review version history, add comments, use AI Copilot, or send the document to the client for review."), shot(r"C:\Users\Manish gowda\AppData\Local\Temp\codex-clipboard-c5a0325d-0790-4c71-b491-7e0cab561ac3.png"), PageBreak()]

story += [para("Features planned for a future release", "Section"), para("<b>DigiLocker / Aadhaar verification</b><br/>DigiLocker and Aadhaar verification have not been enabled in this release because they require government/API onboarding, production credentials, consent management, identity-data security controls, and compliance validation. This will be implemented as a dedicated secure integration in a future release."), para("<b>WhatsApp and SMS notifications</b><br/>WhatsApp and regular SMS messaging are planned for a future release. They require provider accounts, approved message templates, sender configuration, delivery-status tracking, retry handling, and production billing/configuration. Email remains the current supported notification channel."), para("<b>Agreement delivery options</b><br/>A future release will provide a choice of agreement delivery methods so the sender can select the preferred channel and delivery workflow for each document."), para("<b>Payment Gateway</b><br/>Payment processing is planned for a future release and will require gateway onboarding, secure checkout, webhook verification, refund handling, transaction records, and production payment configuration."), Spacer(1, 15), para("Where to check the updates", "Section"), para("Template Studio - review and manage Manual DOCX templates<br/>Document Generator - use saved templates<br/>Settings & Team - manage lawyer permissions and workspace limits<br/>Residential Rental Agreement - capture property, BHK, and furnishing details<br/>Document Vault - edit documents in preview and adjust page setup<br/>Client Review - verify the security password before document access<br/>Workflow Kanban - monitor approvals, rejections, and rejection reasons", "Body2"), Spacer(1, 20), para("Thank you. Please use the workspace areas listed above to review the new capabilities. Existing workflows and document records remain part of the same controlled lifecycle.", "CoverSub")]

doc = SimpleDocTemplate(str(OUT), pagesize=A4, rightMargin=0.65*inch, leftMargin=0.65*inch, topMargin=0.65*inch, bottomMargin=0.65*inch, title="LexDraft Client Release Notes", author="LexDraft")
doc.build(story, onFirstPage=footer, onLaterPages=footer)
print(OUT)
