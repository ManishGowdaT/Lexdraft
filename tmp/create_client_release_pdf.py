from pathlib import Path
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Image, PageBreak, Table, TableStyle
from reportlab.lib.utils import ImageReader

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "output" / "pdf" / "LexDraft_Client_Release_Notes.pdf"
SHOT = ROOT / "tmp" / "client-release-shots"
NAVY, BLUE, MUTED, INK, PALE, LINE = (colors.HexColor(x) for x in ("#11243B", "#1D65D6", "#64748B", "#243447", "#EEF4FF", "#D9E2EC"))
s = getSampleStyleSheet()
s.add(ParagraphStyle(name="Kicker", parent=s["Normal"], fontName="Helvetica-Bold", fontSize=10, textColor=BLUE, alignment=TA_CENTER, spaceAfter=12))
s.add(ParagraphStyle(name="Cover", parent=s["Title"], fontName="Helvetica-Bold", fontSize=29, leading=35, textColor=NAVY, alignment=TA_CENTER, spaceAfter=14))
s.add(ParagraphStyle(name="Sub", parent=s["Normal"], fontSize=11, leading=16, textColor=MUTED, alignment=TA_CENTER))
s.add(ParagraphStyle(name="H1x", parent=s["Heading1"], fontName="Helvetica-Bold", fontSize=21, leading=26, textColor=NAVY, spaceAfter=8))
s.add(ParagraphStyle(name="H2x", parent=s["Heading2"], fontName="Helvetica-Bold", fontSize=13, leading=17, textColor=BLUE, spaceBefore=6, spaceAfter=5))
s.add(ParagraphStyle(name="Bodyx", parent=s["BodyText"], fontSize=9.4, leading=13.5, textColor=INK, spaceAfter=5))
s.add(ParagraphStyle(name="Step", parent=s["BodyText"], fontSize=9.1, leading=12.5, textColor=INK, leftIndent=8, firstLineIndent=-8, spaceAfter=3))
s.add(ParagraphStyle(name="Caption", parent=s["BodyText"], fontSize=7.8, leading=10, textColor=MUTED, alignment=TA_CENTER, spaceAfter=7))

def footer(c, d):
    c.saveState(); c.setStrokeColor(LINE); c.line(18*mm, 14*mm, 192*mm, 14*mm); c.setFont("Helvetica", 7.5); c.setFillColor(MUTED); c.drawString(18*mm, 9*mm, "LexDraft - Client Release Notes"); c.drawRightString(192*mm, 9*mm, f"Page {d.page}"); c.restoreState()

def shot(name, width=166*mm):
    p = SHOT / name; iw, ih = ImageReader(str(p)).getSize(); im = Image(str(p), width=width, height=width*ih/iw); im.hAlign = "CENTER"; return im

def cap(text): return Paragraph(text, s["Caption"])
def steps(items): return [Paragraph(f"- {x}", s["Step"]) for x in items]

story = [Spacer(1, 22*mm), Paragraph("LEXDRAFT WORKSPACE", s["Kicker"]), Paragraph("Client Release Notes", s["Cover"]), Paragraph("Template management, team controls, secure review, and decision tracking", s["Sub"]), Spacer(1, 12*mm), shot("02_manual_select.png", 145*mm), Spacer(1, 7*mm), Paragraph("Release overview - September 2026", s["Caption"]), PageBreak()]

story += [Paragraph("1. Manual DOCX Selection", s["H1x"]), Paragraph("Partners can convert an existing DOCX agreement into a reusable template by selecting only the text that should become a dynamic field.", s["Bodyx"]), Paragraph("How to use it", s["H2x"])] + steps(["Open Manual DOCX Selection from the workspace.", "Upload or replace the DOCX document.", "Select a name, date, address, amount, or other text in the agreement.", "Choose Create Field and define the field token.", "Repeat for each value that should be editable during generation.", "Enter values in the field panel, then select Save Template.", "Use the saved template from Document Generator."]) + [Spacer(1, 4*mm), shot("01_manual_upload.png", 157*mm), cap("Step 1 - Upload or replace the DOCX document."), shot("02_manual_select.png", 157*mm), cap("Step 2 - Select the exact text that should become a field."), PageBreak()]
story += [shot("03_manual_fields.png", 157*mm), cap("Step 3 - Review created fields, enter values, save the template, and generate when required."), PageBreak()]

story += [Paragraph("2. Lawyer Permission Controls", s["H1x"]), Paragraph("Partners can control two Lawyer actions at workspace level: inviting Clients and downloading agreements.", s["Bodyx"]), Paragraph("How to use it", s["H2x"])] + steps(["Open Settings & Team.", "Find the relevant Lawyer under Active Firm Members.", "Turn Allow Client Invitation on or off.", "Turn Allow Agreement Download on or off.", "The Lawyer's available actions follow the current toggle state."]) + [Spacer(1, 4*mm), shot("04_permissions.png", 165*mm), cap("Permission controls are displayed beside each active Lawyer."), PageBreak()]

story += [Paragraph("3. Secure Client Document Review", s["H1x"]), Paragraph("When a document is sent for Client review, the Client opens the review link and must enter the registered mobile number as the security code before the agreement is shown.", s["Bodyx"]), Paragraph("Client flow", s["H2x"])] + steps(["The Client receives the review email.", "The Client selects View Document.", "The security verification screen asks for the registered mobile number.", "After successful verification, the complete document becomes available for review.", "Approval or rejection actions are available only after verification."]) + [Spacer(1, 4*mm), shot("05_security_code.png", 166*mm), cap("The Client must verify the registered mobile number before viewing the agreement."), Spacer(1, 4*mm), Paragraph("Current implementation note: mobile-number verification is the security method for now. DigiLocker/Aadhaar verification is planned for a future release after the required integration and compliance work is completed." , s["Bodyx"]), PageBreak()]

story += [Paragraph("4. Lawyer Invitation Limit", s["H1x"]), Paragraph("Partners can set the maximum number of Lawyers allowed in the workspace. The limit helps prevent invitations beyond the firm's configured capacity.", s["Bodyx"]), Paragraph("How to use it", s["H2x"])] + steps(["Open Settings & Team.", "Enter the maximum number in the Lawyer Limit field.", "Review the active Lawyer count.", "New Lawyer invitations are restricted when the configured limit has been reached."]) + [Spacer(1, 5*mm), shot("06_lawyer_limit.png", 166*mm), cap("The Lawyer Limit is configured in the workspace information panel."), PageBreak()]

story += [Paragraph("5. Rejection Reason and Comments", s["H1x"]), Paragraph("Clients can explain why a document is not acceptable. The rejection reason is saved with the review record so the Partner can take corrective action.", s["Bodyx"]), Paragraph("Client and Partner flow", s["H2x"])] + steps(["The Client opens the document review page.", "The Client selects Reject.", "The Client enters the reason in the rejection field.", "The Client confirms the rejection.", "The document moves to the rejected workflow state.", "The Partner opens Workflow Kanban and selects View Reason to read the saved explanation."]) + [Spacer(1, 4*mm), shot("07_rejection_reason.png", 145*mm), cap("The rejection reason is entered before the Client confirms rejection."), PageBreak()]

story += [Paragraph("Planned for a Future Release", s["H1x"]), Paragraph("DigiLocker / Aadhaar verification", s["H2x"]), Paragraph("This integration is not enabled yet because it requires government/API onboarding, production credentials, consent management, identity-data security controls, and compliance validation. It will be implemented as a dedicated secure integration in a future release.", s["Bodyx"]), Paragraph("WhatsApp and SMS notifications", s["H2x"]), Paragraph("WhatsApp and regular SMS messaging are planned for a future release. They require provider accounts, approved message templates, sender configuration, delivery-status tracking, retry handling, and production billing/configuration. Email remains the current supported notification channel.", s["Bodyx"]), Spacer(1, 8*mm), Paragraph("Thank you", s["H2x"]), Paragraph("Please use the workspace areas described in this guide to review the new capabilities. Existing workflows and document records remain part of the same controlled lifecycle.", s["Bodyx"])]

doc = SimpleDocTemplate(str(OUT), pagesize=A4, rightMargin=18*mm, leftMargin=18*mm, topMargin=16*mm, bottomMargin=19*mm, title="LexDraft Client Release Notes")
doc.build(story, onFirstPage=footer, onLaterPages=footer)
print(OUT)
