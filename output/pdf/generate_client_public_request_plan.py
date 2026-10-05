"""Generate the public Client request workflow implementation plan PDF.

Run with the configured Python runtime from this folder. Source of plan content:
CLIENT_PUBLIC_REQUEST_WORKFLOW_IMPLEMENTATION_PLAN.md
"""
from pathlib import Path
import re
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak,
    KeepTogether, Preformatted, Flowable,
)
from reportlab.graphics.shapes import Drawing, Rect, String, Line, Polygon

HERE = Path(__file__).resolve().parent
SOURCE = HERE / "CLIENT_PUBLIC_REQUEST_WORKFLOW_IMPLEMENTATION_PLAN.md"
OUTPUT = HERE / "CLIENT_PUBLIC_REQUEST_WORKFLOW_IMPLEMENTATION_PLAN.pdf"
INK = colors.HexColor("#172B3A")
MUTED = colors.HexColor("#526675")
BLUE = colors.HexColor("#236A9A")
PALE = colors.HexColor("#EAF3F8")
GRID = colors.HexColor("#D8E2E8")
AMBER = colors.HexColor("#FFF4DF")
GREEN = colors.HexColor("#EAF5ED")
PURPLE = colors.HexColor("#F1ECF8")

styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name="PlanTitle", parent=styles["Title"], fontName="Helvetica-Bold", fontSize=24, leading=29, alignment=0, textColor=INK, spaceAfter=10))
styles.add(ParagraphStyle(name="PlanH1", parent=styles["Heading1"], fontName="Helvetica-Bold", fontSize=17, leading=21, textColor=INK, spaceBefore=3, spaceAfter=11, keepWithNext=True))
styles.add(ParagraphStyle(name="PlanH2", parent=styles["Heading2"], fontName="Helvetica-Bold", fontSize=11.5, leading=14, textColor=BLUE, spaceBefore=8, spaceAfter=5, keepWithNext=True))
styles.add(ParagraphStyle(name="PlanH3", parent=styles["Heading3"], fontName="Helvetica-Bold", fontSize=9.7, leading=12, textColor=INK, spaceBefore=6, spaceAfter=4, keepWithNext=True))
styles.add(ParagraphStyle(name="PlanBody", parent=styles["BodyText"], fontName="Helvetica", fontSize=8.7, leading=12, textColor=INK, spaceAfter=6))
styles.add(ParagraphStyle(name="PlanBullet", parent=styles["PlanBody"], leftIndent=13, firstLineIndent=-9, spaceAfter=4))
styles.add(ParagraphStyle(name="PlanTable", parent=styles["PlanBody"], fontSize=7.1, leading=9.3, spaceAfter=1))
styles.add(ParagraphStyle(name="PlanTableHead", parent=styles["PlanTable"], fontName="Helvetica-Bold", textColor=colors.white))
styles.add(ParagraphStyle(name="PlanSmall", parent=styles["PlanBody"], fontSize=7.6, leading=10, textColor=MUTED))
styles.add(ParagraphStyle(name="PlanCoverSub", parent=styles["PlanBody"], fontSize=12, leading=16, textColor=MUTED, spaceAfter=18))
styles.add(ParagraphStyle(name="PlanDiagramTitle", parent=styles["Heading1"], fontName="Helvetica-Bold", fontSize=17, leading=21, textColor=INK, alignment=TA_CENTER, spaceAfter=14))


def inline(text):
    text = text.translate(str.maketrans({"—": "-", "–": "-", "‑": "-", "→": "->", "’": "'", "‘": "'", "“": '"', "”": '"', "•": "-", "✅": "[ ]"}))
    safe = escape(text)
    safe = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", safe)
    safe = re.sub(r"`([^`]+)`", r'<font name="Courier">\1</font>', safe)
    return safe


def p(text, style="PlanBody"):
    return Paragraph(inline(text), styles[style])


def make_table(lines):
    rows = [[cell.strip() for cell in row.strip().strip("|").split("|")] for row in lines]
    rows = [row for row in rows if not all(re.fullmatch(r"[:\- ]+", cell) for cell in row)]
    if not rows:
        return Spacer(1, 1)
    columns = max(map(len, rows))
    rows = [row + [""] * (columns - len(row)) for row in rows]
    data = [[p(cell, "PlanTableHead" if i == 0 else "PlanTable") for cell in row] for i, row in enumerate(rows)]
    available = A4[0] - 34 * mm
    weights = {2: [0.24, 0.76], 3: [0.23, 0.37, 0.40], 4: [0.18, 0.28, 0.27, 0.27]}.get(columns, [1 / columns] * columns)
    widths = [available * weight for weight in weights]
    table = Table(data, colWidths=widths, repeatRows=1, hAlign="LEFT", splitByRow=1)
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), INK), ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F3F7F9")]),
        ("LEFTPADDING", (0, 0), (-1, -1), 5), ("RIGHTPADDING", (0, 0), (-1, -1), 5),
        ("TOPPADDING", (0, 0), (-1, -1), 5), ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("LINEBELOW", (0, 0), (-1, -1), .35, GRID), ("BOX", (0, 0), (-1, -1), .4, GRID),
    ]))
    return table


class PageCanvas(canvas.Canvas):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._states = []

    def showPage(self):
        self._states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        total = len(self._states)
        for state in self._states:
            self.__dict__.update(state)
            self.setStrokeColor(GRID)
            self.line(17 * mm, 14 * mm, A4[0] - 17 * mm, 14 * mm)
            self.setFillColor(MUTED)
            self.setFont("Helvetica", 7.4)
            self.drawString(17 * mm, 9 * mm, "LEXDRAFT | PUBLIC CLIENT REQUEST WORKFLOW | DESIGN ONLY")
            self.drawRightString(A4[0] - 17 * mm, 9 * mm, f"{self._pageNumber} / {total}")
            super().showPage()
        super().save()


def box(d, x, y, w, h, title, body="", fill=PALE, stroke=BLUE, font=8.2):
    d.add(Rect(x, y, w, h, rx=6, ry=6, fillColor=fill, strokeColor=stroke, strokeWidth=1.1))
    title_y = y + h * 0.63 if body else y + h / 2 - 3
    d.add(String(x + w / 2, title_y, title, textAnchor="middle", fontName="Helvetica-Bold", fontSize=font, fillColor=INK))
    if body:
        d.add(String(x + w / 2, y + h * 0.32, body, textAnchor="middle", fontName="Helvetica", fontSize=font - .7, fillColor=INK))


def arrow(d, x1, y1, x2, y2, color=BLUE, dashed=False):
    d.add(Line(x1, y1, x2, y2, strokeColor=color, strokeWidth=1.25, strokeDashArray=[3, 2] if dashed else None))
    import math
    angle = math.atan2(y2 - y1, x2 - x1)
    size = 6
    pts = [x2, y2,
           x2 - size * math.cos(angle - .55), y2 - size * math.sin(angle - .55),
           x2 - size * math.cos(angle + .55), y2 - size * math.sin(angle + .55)]
    d.add(Polygon(pts, fillColor=color, strokeColor=color))


def architecture_diagram():
    d = Drawing(495, 610)
    box(d, 20, 535, 205, 52, "PUBLIC REQUESTER", "No account or role selection", GREEN, colors.HexColor("#46905C"))
    box(d, 270, 535, 205, 52, "BOSS / PARTNER", "Authenticated staff workspace", PURPLE, colors.HexColor("#8063A8"))
    box(d, 20, 438, 205, 60, "PUBLIC UI", "Approved service names only", GREEN, colors.HexColor("#46905C"))
    box(d, 270, 438, 205, 60, "PARTNER INBOX", "Tenant-scoped triage / accept", PURPLE, colors.HexColor("#8063A8"))
    arrow(d, 122, 535, 122, 499); arrow(d, 372, 535, 372, 499)
    box(d, 20, 340, 205, 62, "STRICT PUBLIC API", "Rate limit + consent + validation", PALE)
    box(d, 270, 340, 205, 62, "BOSS-ONLY API", "State + tenant + role checks", PALE)
    arrow(d, 122, 438, 122, 402); arrow(d, 372, 438, 372, 402)
    box(d, 102, 245, 291, 55, "ONE BACKEND / AUTHORITY", "Trusted tenant resolution; no client-supplied role/org", colors.HexColor("#F3F6F8"), colors.HexColor("#71818B"), 8.1)
    arrow(d, 122, 340, 190, 300); arrow(d, 372, 340, 305, 300)
    box(d, 102, 150, 291, 55, "DATABASE + OUTBOX", "Public inquiry, audit event, idempotent notification", AMBER, colors.HexColor("#C78B26"), 8)
    arrow(d, 247, 245, 247, 205)
    box(d, 20, 48, 205, 62, "PARTNER HANDLING", "Partner-owned task/workflow", PURPLE, colors.HexColor("#8063A8"))
    box(d, 270, 48, 205, 62, "LAWYER HANDOFF", "Existing EMPLOYEE task/workbench", PALE)
    arrow(d, 190, 150, 122, 110); arrow(d, 305, 150, 372, 110)
    d.add(String(247, 15, "Authenticated CLIENT portal remains a separate, explicitly granted access path.", textAnchor="middle", fontName="Helvetica-Oblique", fontSize=7.6, fillColor=MUTED))
    return d


def journey_diagram():
    d = Drawing(495, 650)
    x, w, h = 44, 270, 42
    steps = [
        ("1. Open public catalogue", "No login required", GREEN),
        ("2. Choose approved document", "Name and description only", GREEN),
        ("3. Enter name, email, phone", "Consent + abuse checks", GREEN),
        ("4. Submit request", "Server validates service and tenant", PALE),
        ("5. Confirmation + reference", "No status lookup or portal access", PALE),
        ("6. Partner reviews in inbox", "Prefilled contact + selected service", PURPLE),
        ("7. Partner accepts", "Choose self-handle or assign Lawyer", PURPLE),
        ("8. Atomic internal handoff", "Client + Matter + Task + outbox", AMBER),
        ("9. Existing legal workflow", "Partner or assigned Lawyer", PALE),
        ("10. Legal team contacts requester", "Later portal access requires verified identity", GREEN),
    ]
    top = 620
    for i, (title, body, fill) in enumerate(steps):
        y = top - i * 57
        box(d, x, y - h, w, h, title, body, fill, font=8.2)
        if i < len(steps) - 1:
            arrow(d, x + w / 2, y - h, x + w / 2, y - 57, color=BLUE)
    # Decision outcomes to the right of steps 6-8.
    box(d, 344, 278, 130, 50, "REJECT", "Safe closure notice", AMBER, colors.HexColor("#C78B26"), 7.5)
    box(d, 344, 218, 130, 50, "CLARIFICATION", "Partner contacts requester", AMBER, colors.HexColor("#C78B26"), 7.2)
    box(d, 344, 158, 130, 50, "SELF-HANDLE", "Partner-owned task", PURPLE, colors.HexColor("#8063A8"), 7.5)
    box(d, 344, 98, 130, 50, "ASSIGN LAWYER", "Existing task handoff", PALE, BLUE, 7.2)
    arrow(d, 314, 360, 344, 303, colors.HexColor("#C78B26"), True)
    arrow(d, 314, 360, 344, 243, colors.HexColor("#C78B26"), True)
    arrow(d, 314, 303, 344, 183, colors.HexColor("#8063A8"), True)
    arrow(d, 314, 303, 344, 123, BLUE, True)
    box(d, 35, 10, 440, 41, "FAILURE / RECOVERY", "Duplicate submit -> idempotent receipt | expired staff session -> reauth | DB/outbox error -> retry/reconcile safely", colors.HexColor("#F3F6F8"), colors.HexColor("#71818B"), 7.1)
    return d


def parse_markdown():
    lines = SOURCE.read_text(encoding="utf-8").splitlines()
    story = []
    i = 0
    section = 0
    in_code = False
    code = []
    while i < len(lines):
        line = lines[i].rstrip()
        if line.startswith("```"):
            if in_code:
                story.append(Preformatted("\n".join(code), ParagraphStyle("code", fontName="Courier", fontSize=7.3, leading=9, textColor=INK, backColor=colors.HexColor("#F3F6F8"), borderPadding=7, spaceAfter=8)))
                code = []
                in_code = False
            else:
                in_code = True
            i += 1
            continue
        if in_code:
            code.append(line)
            i += 1
            continue
        if not line.strip():
            i += 1
            continue
        if line.startswith("# "):
            story.append(Spacer(1, 35 * mm))
            story.append(p(line[2:], "PlanTitle"))
            story.append(p("Public service catalogue -> anonymous minimum-contact request -> Partner review -> Partner handling or existing Lawyer assignment", "PlanCoverSub"))
            story.append(p("Repository-audited, phased production implementation plan", "PlanBody"))
            story.append(Spacer(1, 5 * mm))
            story.append(p("One LexDraft project, backend and database. The public request flow does not create an authenticated CLIENT account or grant access to internal matters.", "PlanSmall"))
            story.append(PageBreak())
        elif line.startswith("### "):
            story.append(p(line[4:], "PlanH3"))
        elif line.startswith("## "):
            section += 1
            story.append(p(line[3:], "PlanH1"))
        elif line.startswith("|"):
            block = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                block.append(lines[i])
                i += 1
            story.extend([make_table(block), Spacer(1, 7)])
            continue
        elif line.startswith("- [ ]"):
            story.append(p("[ ] " + line[5:].strip(), "PlanBullet"))
        elif line.startswith("- "):
            story.append(p("- " + line[2:], "PlanBullet"))
        elif re.match(r"^\d+\. ", line):
            story.append(p(line, "PlanBullet"))
        elif line.startswith("**") and line.endswith("**"):
            story.append(p(line, "PlanBody"))
        else:
            story.append(p(line))
        i += 1
    story.extend([PageBreak(), p("Architecture and trust boundaries", "PlanDiagramTitle"), architecture_diagram(), PageBreak(), p("Public request and Partner handoff journey", "PlanDiagramTitle"), journey_diagram()])
    return story


def main():
    SimpleDocTemplate(
        str(OUTPUT), pagesize=A4, leftMargin=17 * mm, rightMargin=17 * mm,
        topMargin=17 * mm, bottomMargin=20 * mm,
        title="LexDraft Public Client Request Workflow Implementation Plan",
        author="LexDraft project planning",
        subject="Anonymous public catalogue/request with Partner acceptance and existing Lawyer workflow",
    ).build(parse_markdown(), canvasmaker=PageCanvas)
    print(OUTPUT)


if __name__ == "__main__":
    main()
