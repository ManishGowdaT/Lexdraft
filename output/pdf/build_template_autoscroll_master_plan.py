from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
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


OUT = Path(__file__).with_name("TEMPLATE_AUTO_SCROLL_MASTER_IMPLEMENTATION_PLAN.pdf")
NAVY = colors.HexColor("#16243A")
BLUE = colors.HexColor("#2563EB")
PALE = colors.HexColor("#EFF5FF")
INK = colors.HexColor("#253247")
MUTED = colors.HexColor("#627189")
LINE = colors.HexColor("#D8E0EA")


class PlanDoc(BaseDocTemplate):
    def __init__(self, filename):
        super().__init__(str(filename), pagesize=letter, leftMargin=0.68*inch,
                         rightMargin=0.68*inch, topMargin=0.72*inch,
                         bottomMargin=0.68*inch, title="Template Auto-Scroll Master Implementation Plan",
                         author="LexDraft")
        frame = Frame(self.leftMargin, self.bottomMargin, self.width, self.height,
                      id="normal", leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)
        self.addPageTemplates(PageTemplate(id="main", frames=frame, onPage=self.decorate))

    def decorate(self, canvas, doc):
        canvas.saveState()
        w, h = letter
        canvas.setFillColor(NAVY)
        canvas.rect(0, h-0.20*inch, w, 0.20*inch, stroke=0, fill=1)
        canvas.setStrokeColor(LINE)
        canvas.line(doc.leftMargin, 0.48*inch, w-doc.rightMargin, 0.48*inch)
        canvas.setFont("Helvetica", 8)
        canvas.setFillColor(MUTED)
        canvas.drawString(doc.leftMargin, 0.30*inch, "LEXDRAFT  /  PRODUCT IMPLEMENTATION PLAN")
        canvas.drawRightString(w-doc.rightMargin, 0.30*inch, f"{doc.page}")
        canvas.restoreState()


styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name="EyebrowX", fontName="Helvetica-Bold", fontSize=8,
    leading=11, textColor=BLUE, spaceAfter=7, tracking=1.1))
styles.add(ParagraphStyle(name="TitleX", fontName="Helvetica-Bold", fontSize=25,
    leading=29, textColor=NAVY, spaceAfter=9))
styles.add(ParagraphStyle(name="DeckX", fontName="Helvetica", fontSize=10.5,
    leading=15, textColor=MUTED, spaceAfter=14))
styles.add(ParagraphStyle(name="H1X", fontName="Helvetica-Bold", fontSize=15,
    leading=19, textColor=NAVY, spaceBefore=9, spaceAfter=7, keepWithNext=True))
styles.add(ParagraphStyle(name="H2X", fontName="Helvetica-Bold", fontSize=10.2,
    leading=13, textColor=BLUE, spaceBefore=5, spaceAfter=4, keepWithNext=True))
styles.add(ParagraphStyle(name="BodyX", fontName="Helvetica", fontSize=9,
    leading=13, textColor=INK, spaceAfter=6))
styles.add(ParagraphStyle(name="SmallX", fontName="Helvetica", fontSize=8,
    leading=11, textColor=INK, spaceAfter=2))
styles.add(ParagraphStyle(name="BulletX", parent=styles["BodyX"], leftIndent=13,
    firstLineIndent=-8, bulletIndent=0, spaceAfter=3))
styles.add(ParagraphStyle(name="TableHeadX", fontName="Helvetica-Bold", fontSize=8,
    leading=10, textColor=colors.white))
styles.add(ParagraphStyle(name="TableX", fontName="Helvetica", fontSize=7.7,
    leading=10, textColor=INK))
styles.add(ParagraphStyle(name="CalloutX", fontName="Helvetica-Bold", fontSize=9,
    leading=13, textColor=NAVY, backColor=PALE, borderColor=colors.HexColor("#C9DAFF"),
    borderWidth=0.6, borderPadding=9, spaceBefore=4, spaceAfter=10))

for style_name in ("BodyX", "BulletX", "SmallX", "TableX"):
    styles[style_name].leading -= 0.6
styles["BodyX"].spaceAfter = 5
styles["BulletX"].spaceAfter = 2


def P(text, style="BodyX"):
    return Paragraph(text, styles[style])


def bullets(items):
    return [Paragraph(f"&#8226;&nbsp; {item}", styles["BulletX"]) for item in items]


def make_table(headers, rows, widths):
    data = [[P(h, "TableHeadX") for h in headers]]
    for row in rows:
        data.append([P(cell, "TableX") for cell in row])
    table = Table(data, colWidths=widths, repeatRows=1, hAlign="LEFT")
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), NAVY),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 7),
        ("RIGHTPADDING", (0, 0), (-1, -1), 7),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("GRID", (0, 0), (-1, -1), 0.35, LINE),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F7F9FC")]),
    ]))
    return table


story = [
    Spacer(1, 0.16*inch),
    P("MASTER PLAN  /  REUSABLE WORKFLOW", "EyebrowX"),
    P("Template Auto-Scroll<br/>Experience", "TitleX"),
    P("A reusable, one-template-at-a-time plan for bringing the existing Residential Rental Agreement wizard’s form and live-preview auto-scroll experience to other templates.", "DeckX"),
    P("Plan status: ready to apply when a target template is selected. This document establishes the reference behavior and rollout method; it does not audit or prescribe changes for any other template yet.", "CalloutX"),
    P("1. Reference standard: Residential Rental Agreement", "H1X"),
    P("The existing House Rental wizard is the behavioral source of truth. Its experience is built from a controlled form pane, an independent preview pane, a single field-focus callback, an iframe message contract, and target resolution inside the compiled document.", "BodyX"),
    make_table(["Capability", "Reference behavior to reproduce"], [
        ("Form scroll", "The wizard shell fills the available viewport. The question pane scrolls independently. On validation failure, the first invalid question is brought into view without moving the preview pane."),
        ("Live-preview scroll", "Form focus/click sends one `lexdraft-scroll-to` message. The iframe resolves the mapped `data-field` or section/text anchor, scrolls the relevant clause into a comfortable viewport position, and highlights the matching document occurrence(s)."),
        ("Step navigation", "Step tabs, Back, and Continue update the active form step. Continue validates first; invalid fields are revealed in the form pane. Rental does not independently auto-scroll the preview solely because a tab changed."),
        ("Preview/form synchronization", "A field-to-preview map connects form field keys to generated document content. The last focused field is replayed after iframe reload so regenerated content remains aligned."),
        ("Scroll-position handling", "The iframe stores its active target and manual scroll position in `sessionStorage`, distinguishes programmatic scrolling from manual scrolling, and restores the active target or saved Y position after load."),
        ("Responsive behavior", "Header and pane layout stay within the app viewport; form and preview have separate scroll regions; step tabs scroll horizontally; preview can be hidden to give the form more room."),
    ], [1.48*inch, 5.68*inch]),
    Spacer(1, 7),
    P("Architecture to reuse", "H2X"),
    *bullets([
        "React wizard owns step state, validation, last-focused field, and one `scrollToFieldInPreview` callback.",
        "Compiled HTML owns `data-field` anchors and an iframe listener for the established `lexdraft-scroll-to` message.",
        "The preview iframe reports height separately; its scrolling remains internal to the preview document.",
        "Field maps cover generated clauses that do not have a direct one-to-one field marker; stable markers are preferred over text matching.",
    ]),
    P("2. Repeatable delivery process", "H1X"),
    make_table(["Phase", "Work performed for each selected template", "Exit evidence"], [
        ("A. Audit", "Trace the target wizard from entry point through form render, validation, tab navigation, preview compilation, iframe lifecycle, message listener, and responsive layout. Compare findings against the Rental reference only.", "Short gap matrix with exact files, functions, missing behavior, existing reuse points, and risks."),
        ("B. Map", "Map every target form field and repeatable/conditional input to stable preview selectors. Identify hidden/conditional fields, duplicate occurrences, localized templates, and lifecycle re-render cases.", "Field-to-preview map and explicit fallback rules; unresolved selectors are listed before implementation."),
        ("C. Implement", "Add missing behavior in the selected template’s existing architecture. Reuse the Rental message contract where compatible. Keep one field callback and shared resolution logic within that template’s compiled preview.", "Focused diff limited to the selected wizard, its compiler/template assets, and targeted tests."),
        ("D. Verify", "Run focused tests and UI checks for field focus, navigation, validation, iframe rebuild, manual scrolling, responsive layout, and conditional/repeater fields.", "Test results and a manual verification record for the selected template."),
        ("E. Close", "Check scope, regression risk, and preservation of UI, legal content, compiler behavior, and generation workflow. Do not roll changes into other templates.", "Acceptance checklist passes; summarize any deferred edge cases before selecting the next template."),
    ], [0.72*inch, 4.27*inch, 2.17*inch]),
    P("3. Implementation rules", "H1X"),
    *bullets([
        "Work on one explicitly selected template per iteration. Never propagate implementation changes to other templates as part of that iteration.",
        "Inspect before editing. Reuse that template’s current wizard, compiler, preview iframe, and state patterns wherever possible.",
        "Use one generic focus/click callback at the field-rendering boundary; do not add hand-written scroll logic for each field.",
        "Use stable `data-field` anchors for direct content. Use a compact field map only for content whose structure needs a section or text fallback.",
        "Resolve exact repeated-row keys before base-field fallbacks. Make conditional or absent targets safe no-ops or intentional fallbacks.",
        "Keep form scrolling, preview scrolling, and application-page scrolling isolated. Do not let one pane’s navigation move another pane accidentally.",
        "Preserve the target’s legal wording, document structure, compiler output semantics, save/generation flow, and existing controls.",
        "Use the existing preview lifecycle to replay the last target after content rebuild, but replay without animation so a newly loaded iframe does not sweep from its initial top position. Prevent saved manual position from overriding a newer explicit field or step target.",
        "Keep desktop behavior stable and make the split-pane experience usable at narrow widths through existing hide/show or responsive layout conventions.",
        "Do not change the Rental reference while working on another template; treat it as read-only behavior unless separately requested.",
    ]),
    P("4. Standard verification matrix", "H1X"),
    P("Select tests appropriate to the target architecture, but cover every applicable row. Use synthetic values and non-production records for interactive verification.", "BodyX"),
    make_table(["Scenario", "Expected result"], [
        ("Focus/click each field type", "The matching preview content is scrolled into view and highlighted; no duplicate movement or stale target."),
        ("Move between steps", "The intended form step is visible; preview behavior matches the agreed target behavior and does not desynchronize field focus."),
        ("Validation failure", "The first invalid field is revealed in the form pane; preview position remains independently controlled."),
        ("Repeated fields / rows", "Focusing a field in a later row targets that row, with exact key lookup before any group fallback."),
        ("Conditional or optional content", "Visible target is resolved correctly; missing target does not throw, select hidden content, or jump to unrelated text."),
        ("Multiple occurrences", "The intended first occurrence is brought into view and matching occurrences receive consistent highlighting."),
        ("Preview rebuild / language change", "The current target is replayed instantly against the newly compiled content after the iframe is ready; it does not visibly travel from the document top."),
        ("Manual preview scroll and reload", "Manual position can be restored; a newer form focus or navigation command wins over stale saved state."),
        ("Independent panes", "Form actions move only the form pane where expected; preview commands move only the iframe document."),
        ("Responsive and preview toggle", "Narrow viewport remains operable; horizontal step navigation, scrolling, and preview hide/show remain usable."),
        ("Regression/scope", "Target content, compiler output, and generation workflow remain correct; unrelated templates are untouched."),
    ], [2.03*inch, 5.13*inch]),
    P("5. Acceptance criteria for each template", "H1X"),
    *bullets([
        "Every interactive form field with corresponding document content uses the common synchronization path; no per-field scrolling implementations are introduced.",
        "Moving through the form keeps the relevant preview content visible, including the selected behavior for step navigation.",
        "Form and preview are independently scrollable and remain synchronized through edits, navigation, and preview rebuilds.",
        "Scroll restoration is deterministic: manual position is preserved when appropriate, explicit new targets take precedence, and iframe reload replay is instant.",
        "Responsive behavior remains usable on narrow screens without unintended outer-page or cross-pane scrolling.",
        "Existing UI, legal document content, compiler semantics, and workflow are preserved.",
        "Only the selected template and its focused tests are changed; verification evidence is recorded before moving to the next template.",
    ]),
    P("6. Scope and decision gates", "H1X"),
    make_table(["In scope for each later iteration", "Out of scope unless separately requested"], [
        ("One selected wizard; its preview compiler/template; targeted tests; minimal responsive adjustments needed for the same experience.", "A repository-wide refactor, changing the Rental reference, modifying other templates, or replacing the compiler/preview architecture."),
        ("Reuse of an existing shared helper only when it is already safe and does not cause behavior changes in unrelated templates.", "Changes to legal language, document layout/content, persistence, signing, generation steps, or unrelated UI redesign."),
        ("A focused test plan and implementation summary for the selected template.", "Batch rollout to templates that have not yet been named and individually audited."),
    ], [3.58*inch, 3.58*inch]),
    Spacer(1, 9),
    KeepTogether([
        P("Next-step contract", "H2X"),
        P("When a template is named, first audit that template against the reference standard in this plan. Return its concrete gap report and implementation approach, then apply and verify that template only. Repeat the same controlled cycle for each subsequently selected template.", "BodyX"),
    ]),
]


def build():
    doc = PlanDoc(OUT)
    doc.build(story)
    print(f"Created: {OUT}")


if __name__ == "__main__":
    build()
