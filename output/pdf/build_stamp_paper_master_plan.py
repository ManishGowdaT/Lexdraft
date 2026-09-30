from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    BaseDocTemplate,
    Frame,
    KeepTogether,
    PageTemplate,
    PageBreak,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
)


OUTPUT = Path(__file__).with_name("STAMP_PAPER_SPACE_MASTER_IMPLEMENTATION_PLAN.pdf")
NAVY = colors.HexColor("#14233B")
BLUE = colors.HexColor("#155EEF")
PALE_BLUE = colors.HexColor("#EEF4FF")
PALE_GRAY = colors.HexColor("#F5F7FA")
TEXT = colors.HexColor("#273449")
MUTED = colors.HexColor("#5E6B7D")
LINE = colors.HexColor("#D8E0EA")
GREEN = colors.HexColor("#16794B")


class PlanDoc(BaseDocTemplate):
    def __init__(self, filename):
        super().__init__(str(filename), pagesize=letter, leftMargin=0.68 * inch,
                         rightMargin=0.68 * inch, topMargin=0.72 * inch,
                         bottomMargin=0.62 * inch, title="Stamp Paper Space - Master Implementation Plan",
                         author="LexDraft")
        frame = Frame(self.leftMargin, self.bottomMargin, self.width, self.height,
                      leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0,
                      id="main")
        self.addPageTemplates(PageTemplate(id="all", frames=[frame], onPage=self.draw_chrome))

    @staticmethod
    def draw_chrome(canvas, doc):
        canvas.saveState()
        width, height = letter
        canvas.setFillColor(NAVY)
        canvas.rect(0, height - 0.16 * inch, width, 0.16 * inch, stroke=0, fill=1)
        canvas.setStrokeColor(LINE)
        canvas.line(doc.leftMargin, 0.46 * inch, width - doc.rightMargin, 0.46 * inch)
        canvas.setFont("Helvetica", 8)
        canvas.setFillColor(MUTED)
        canvas.drawString(doc.leftMargin, 0.29 * inch, "LEXDRAFT  /  TEMPLATE IMPLEMENTATION PLAN")
        canvas.drawRightString(width - doc.rightMargin, 0.29 * inch, f"{doc.page}")
        canvas.restoreState()


styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name="Eyebrow", parent=styles["Normal"], fontName="Helvetica-Bold",
                          fontSize=8, leading=11, textColor=BLUE, spaceAfter=7, tracking=1.15))
styles.add(ParagraphStyle(name="TitlePlan", parent=styles["Title"], fontName="Helvetica-Bold",
                          fontSize=25, leading=29, textColor=NAVY, alignment=TA_LEFT,
                          spaceAfter=8))
styles.add(ParagraphStyle(name="Deck", parent=styles["Normal"], fontName="Helvetica",
                          fontSize=10.5, leading=15, textColor=MUTED, spaceAfter=11))
styles.add(ParagraphStyle(name="H1Plan", parent=styles["Heading1"], fontName="Helvetica-Bold",
                          fontSize=16, leading=20, textColor=NAVY, spaceBefore=5, spaceAfter=8,
                          keepWithNext=True))
styles.add(ParagraphStyle(name="H2Plan", parent=styles["Heading2"], fontName="Helvetica-Bold",
                          fontSize=10.5, leading=14, textColor=BLUE, spaceBefore=7, spaceAfter=4,
                          keepWithNext=True))
styles.add(ParagraphStyle(name="BodyPlan", parent=styles["BodyText"], fontName="Helvetica",
                          fontSize=9, leading=13, textColor=TEXT, spaceAfter=5))
styles.add(ParagraphStyle(name="SmallPlan", parent=styles["BodyText"], fontName="Helvetica",
                          fontSize=7.8, leading=10.5, textColor=TEXT, spaceAfter=1))
styles.add(ParagraphStyle(name="TableHeadPlan", parent=styles["BodyText"], fontName="Helvetica-Bold",
                          fontSize=8, leading=10, textColor=colors.white))
styles.add(ParagraphStyle(name="CalloutPlan", parent=styles["BodyText"], fontName="Helvetica-Bold",
                          fontSize=9, leading=13, textColor=NAVY))
styles.add(ParagraphStyle(name="CenterSmallPlan", parent=styles["BodyText"], fontName="Helvetica-Bold",
                          fontSize=8, leading=10, textColor=MUTED, alignment=TA_CENTER))


def P(text, style="BodyPlan"):
    return Paragraph(text, styles[style])


def bullet(text):
    return Paragraph(f"<font color='{BLUE.hexval()}'>&bull;</font>&nbsp;&nbsp;{text}", styles["BodyPlan"])


def make_table(rows, widths, header=True, font_size=7.6):
    cooked = []
    for row_index, row in enumerate(rows):
        cooked.append([
            Paragraph(str(cell), styles["TableHeadPlan"] if header and row_index == 0 else styles["SmallPlan"])
            for cell in row
        ])
    table = Table(cooked, colWidths=widths, repeatRows=1 if header else 0, hAlign="LEFT")
    commands = [
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 7),
        ("RIGHTPADDING", (0, 0), (-1, -1), 7),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("GRID", (0, 0), (-1, -1), 0.45, LINE),
    ]
    if header:
        commands.extend([("BACKGROUND", (0, 0), (-1, 0), NAVY),
                         ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, PALE_GRAY])])
    else:
        commands.append(("BACKGROUND", (0, 0), (-1, -1), PALE_BLUE))
    table.setStyle(TableStyle(commands))
    return table


def build_story():
    story = [
        Spacer(1, 0.1 * inch),
        P("MASTER PLAN  /  ALL EXISTING TEMPLATES", "Eyebrow"),
        P("Stamp Paper Space", "TitlePlan"),
        P("Reusable implementation plan for adding an optional, blank execution-space block to every LexDraft agreement and deed wizard.", "Deck"),
        make_table([
            ["DECISION", "STANDARD"],
            ["When enabled", "Reserve a blank stamp-paper area at the very top of page 1. Show a short centered label in live preview; saved drafts and exports keep the same area empty for the physical stamp."],
            ["Visual reference", "Residential Rental Agreement stamp image rectangle: 763:321 aspect ratio, full available document text width, then 24pt bottom margin."],
            ["Asset rule", "Do not embed, fetch, or render any stamp-paper image. Reuse only the measured geometry and normal document typography."],
            ["Default", "Off for new drafts; missing values in saved drafts must behave as off."],
        ], [1.18 * inch, 5.78 * inch]),
        Spacer(1, 9),
        P("Reference audit", "H1Plan"),
        P("The Residential Rental Agreement exposes <b>Is there stamp paper space needed for execution?</b> in its final details flow. Its compiler inserts the block before the document title when the value is yes. The reference slot uses the 763:321 aspect ratio, full document text width, and 24pt bottom gap. Apply that geometry without inserting stamp artwork. The live preview may show a centered <b>SPACE FOR STAMP PAPER</b> guide label; saved draft and exported document HTML must preserve the same sized region with empty content so the physical stamp can be pasted there.", "BodyPlan"),
        P("Observed architecture", "H2Plan"),
        bullet("Rental is configuration-driven: its question lives in <b>houseRentalConfig.ts</b>; rendering is handled by <b>HouseRentalWizard.tsx</b> and <b>HouseAgreementCompiler.ts</b>. The config and compiler currently contain parallel stamp markup, which should be consolidated."),
        bullet("Release Deed already has an <b>includeStampPaper</b> yes/no field and a default of no, but code search shows no compiler output tied to it. Wire that existing state instead of adding a duplicate question."),
        bullet("Agreement of Sale, Gift Deed, Simple Mortgage Deed, Trust Deed, Will, Lease Agreement, and Special Power of Attorney use other config/type/compiler paths. Each needs the option in its final/signing step and a first-page compiler hook."),
        P("Implementation boundary", "H2Plan"),
        P("This is a plan only. Apply it to the one template named in a later request; preserve each template's document text, fields, compiler/export workflow, and other templates during that rollout.", "BodyPlan"),
        PageBreak(),
        P("Implementation design", "Eyebrow"),
        P("One contract, template-specific wiring", "H1Plan"),
        P("Add one small shared rendering contract and style, then wire each template's existing state and compiler through its native architecture. Do not add field-by-field or per-clause scroll behavior.", "BodyPlan"),
        P("Shared behavior", "H2Plan"),
        bullet("Add a yes/no value named consistently (for example <b>stampPaperSpace</b>) to each form state; initialize it to <b>no</b>. Keep Release Deed's existing <b>includeStampPaper</b> key or migrate it with a backward-compatible read."),
        bullet("Place the question once in the final details/signing step. Use the rental wording consistently and reuse each wizard's existing yes/no control, validation, localization, and focus-to-preview mapping."),
        bullet("Create shared stamp-space markup/styles: full document text width, <b>aspect-ratio: 763 / 321</b>, and a <b>24pt</b> bottom gap with page-break-inside avoidance. Put sizing in trusted document CSS that survives that template's save sanitizer."),
        bullet("When enabled, insert one block before the document title. Interactive/live preview contains a centered <b>SPACE FOR STAMP PAPER</b> guide label. Saved draft and exported HTML retain the same class and dimensions but have empty inner content. Off state emits no spacer."),
        bullet("Keep the normal document heading and body after the reserved block, with natural page flow. Use the existing compiler options to distinguish interactive preview from persistent output; never add an img tag, data URI, external image URL, or government seal."),
        PageBreak(),
        P("Affected files by template", "H2Plan"),
        make_table([
            ["TEMPLATE", "PRIMARY FILES TO WIRE"],
            ["Residential Rental Agreement", "src/config/agreements/houseRentalConfig.ts; src/components/agreements/HouseRentalWizard.tsx; src/types/houseWizardTypes.ts; src/utils/HouseAgreementCompiler.ts; src/index.css; shared/localization/houseRental.ts"],
            ["Agreement of Sale", "src/config/agreements/agreementOfSaleConfig.ts; src/types/agreementOfSaleWizardTypes.ts; src/components/agreements/AgreementOfSaleWizard.tsx; src/utils/AgreementOfSaleCompiler.ts"],
            ["Release Deed", "src/config/agreements/releaseDeedConfig.ts; src/types/releaseDeedWizardTypes.ts; src/components/agreements/ReleaseDeedWizard.tsx; src/utils/ReleaseDeedCompiler.ts (wire existing includeStampPaper)"],
            ["Gift Deed", "src/config/agreements/giftDeedConfig.ts; src/types/giftDeedWizardTypes.ts; src/components/agreements/GiftDeedWizard.tsx; src/utils/GiftDeedCompiler.ts"],
            ["Simple Mortgage Deed", "src/config/agreements/mortgageDeedConfig.ts; src/types/mortgageDeedWizardTypes.ts; src/components/agreements/MortgageDeedWizard.tsx; src/utils/MortgageDeedCompiler.ts"],
            ["Trust Deed", "src/config/agreements/trustDeedConfig.ts; src/types/trustDeedWizardTypes.ts; src/components/agreements/TrustDeedWizard.tsx; src/utils/TrustDeedCompiler.ts"],
            ["Will", "src/config/agreements/willConfig.ts; src/types/willWizardTypes.ts; src/components/agreements/WillWizard.tsx; src/utils/WillCompiler.ts"],
            ["Lease Agreement", "src/config/agreements/leaseAgreementConfig.ts; src/types/leaseAgreementWizardTypes.ts; src/components/agreements/LeaseAgreementWizard.tsx; src/utils/LeaseAgreementCompiler.ts; shared/leaseAgreementStyles.ts"],
            ["Special Power of Attorney", "src/components/agreements/SpecialPowerOfAttorneyWizard.tsx; shared/specialPowerOfAttorney.ts; shared/specialPowerOfAttorneyCompiler.ts; src/utils/SpecialPowerOfAttorneyCompiler.ts"],
            ["Shared support", "src/index.css or the existing compiler stylesheet wrappers; add one shared stamp-space renderer only if the selected compiler can safely reuse it. Update the selected template's localization resources where labels are localized."],
        ], [1.52 * inch, 5.44 * inch]),
        PageBreak(),
        P("Verification and rollout", "Eyebrow"),
        P("Tests and acceptance", "H1Plan"),
        P("Implement and review one requested template at a time. Compare the rendered stamp rectangle with the rental reference using the same preview zoom and page width; do not approve based only on the form control appearing.", "BodyPlan"),
        P("Code-level tests", "H2Plan"),
        bullet("State tests: default is no; yes survives state updates and save/reopen; older drafts with no property render exactly like no."),
        bullet("Compiler and persistence tests for each template: no omits the stamp block; yes inserts exactly one block before the title; preview includes the guide label; saved/exported markup has empty inner content and retains 763:321 geometry plus the 24pt gap after sanitization; no image or data URI."),
        bullet("Wizard tests: one yes/no question in the final/signing step; changing it updates live preview; field-to-preview focus works through the existing sync path."),
        bullet("Export tests: saved/exported document preserves the same blank area, title position, page breaks, and text flow as preview, while only preview shows the guide label. Confirm no missing or duplicated image assets."),
        bullet("Responsive checks at narrow and wide form/preview layouts: control remains usable, preview stays synchronized, and the stamp slot remains at document text width without horizontal overflow."),
        P("Acceptance criteria", "H2Plan"),
        make_table([
            ["CHECK", "PASS CONDITION"],
            ["Choice", "The user can select Yes or No in the selected template; default is No and existing saved drafts still open."],
            ["Geometry", "Yes reserves a blank first-page rectangle at the top, width 100% of the document text area, ratio 763:321, followed by 24pt spacing."],
            ["Placeholder", "Live preview shows a centered guide label. Saved draft, reopened editor, and exported output have no text in the slot; the empty 763:321 area and 24pt gap remain intact. No stamp artwork, image, seal, or remote asset appears."],
            ["Document integrity", "No leaves the prior page layout unchanged. Yes moves the document title/body down by the reference space. Legal wording and ordering remain unchanged."],
            ["Synchronization", "Preview and persistent output retain identical stamp-space geometry and document flow; only the live preview includes guidance text. Standard preview auto-scroll continues to target the right content without jumping to page one."],
            ["Scope", "Only the selected template changes during each rollout; all other templates retain their existing behavior."],
        ], [1.25 * inch, 5.71 * inch]),
        Spacer(1, 9),
        P("Known implementation risks", "H2Plan"),
        P("Some compilers own their CSS and HTML; others share wrappers or configuration renderers. The shared helper should be adopted only where markup can be safely reused. Keep the contract and measured dimensions common, while using the target compiler's existing document wrapper. Avoid changing output margins, legal text, page size, or user workflows as part of this feature.", "BodyPlan"),
        Spacer(1, 6),
        P("Prepared 30 September 2026  |  Master plan for the existing LexDraft template set", "CenterSmallPlan"),
    ]
    return story


def main():
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    doc = PlanDoc(OUTPUT)
    doc.build(build_story())
    print(OUTPUT)


if __name__ == "__main__":
    main()
