from pathlib import Path
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether

ROOT = Path(__file__).resolve().parent
OUT = ROOT / 'DATE_DISPLAY_MASTER_IMPLEMENTATION_PLAN.pdf'
NAVY = colors.HexColor('#16243A')
BLUE = colors.HexColor('#2563EB')
PALE = colors.HexColor('#EFF5FF')
INK = colors.HexColor('#253247')
MUTED = colors.HexColor('#627189')
LINE = colors.HexColor('#D8E0EA')

styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name='Eyebrow', fontName='Helvetica-Bold', fontSize=8, leading=11, textColor=BLUE, spaceAfter=7, tracking=1.1))
styles.add(ParagraphStyle(name='TitlePlan', fontName='Helvetica-Bold', fontSize=21, leading=24, textColor=NAVY, spaceAfter=9))
styles.add(ParagraphStyle(name='Deck', fontName='Helvetica', fontSize=10, leading=14, textColor=MUTED, spaceAfter=12))
styles.add(ParagraphStyle(name='H1Plan', fontName='Helvetica-Bold', fontSize=13, leading=16, textColor=NAVY, spaceBefore=5, spaceAfter=3, keepWithNext=True))
styles.add(ParagraphStyle(name='BodyPlan', fontName='Helvetica', fontSize=8.1, leading=10.4, textColor=INK, spaceAfter=2.4))
styles.add(ParagraphStyle(name='BulletPlan', parent=styles['BodyPlan'], leftIndent=12, firstLineIndent=-8, spaceAfter=1.4))
styles.add(ParagraphStyle(name='CalloutPlan', fontName='Helvetica-Bold', fontSize=8.7, leading=12, textColor=NAVY, backColor=PALE, borderColor=colors.HexColor('#C9DAFF'), borderWidth=.6, borderPadding=8, spaceBefore=2, spaceAfter=8))
styles.add(ParagraphStyle(name='SmallPlan', fontName='Helvetica', fontSize=7.8, leading=10.2, textColor=INK, spaceAfter=1.4))


def footer(canvas, doc):
    canvas.saveState()
    w, h = letter
    canvas.setFillColor(NAVY)
    canvas.rect(0, h-.17*inch, w, .17*inch, stroke=0, fill=1)
    canvas.setStrokeColor(LINE)
    canvas.line(doc.leftMargin, .47*inch, w-doc.rightMargin, .47*inch)
    canvas.setFont('Helvetica', 7.5)
    canvas.setFillColor(MUTED)
    canvas.drawString(doc.leftMargin, .29*inch, 'LEXDRAFT  /  DATE DISPLAY MASTER PLAN')
    canvas.drawRightString(w-doc.rightMargin, .29*inch, str(doc.page))
    canvas.restoreState()


def P(text, style='BodyPlan'):
    return Paragraph(text, styles[style])


def bullets(items):
    return [P('&#8226;&nbsp; ' + item, 'BulletPlan') for item in items]

story = [
    Spacer(1, .10*inch),
    P('MASTER PLAN  /  REUSABLE WORKFLOW', 'Eyebrow'),
    P('Agreement Date Display<br/>Experience', 'TitlePlan'),
    P('A reusable, one-template-at-a-time plan for displaying a selected date in the live agreement preview as a readable long ordinal date.', 'Deck'),
    P('Example only: “25th day of September, 2026.” The preview must derive this text from the chosen date; it must never hard-code the example.', 'CalloutPlan'),
    P('1. Desired behavior', 'H1Plan'),
] + bullets([
    'Keep native date inputs and ISO YYYY-MM-DD state/persistence values.',
    'Render the selected date in English preview text as ordinal day + “day of” + full month + comma + four-digit year.',
    'Update the preview immediately when the user selects a date, including every occurrence of the same value.',
    'Handle ordinal exceptions correctly (11th–13th); empty or invalid values must not fabricate a date or show “Invalid Date”.',
    'Preserve template wording, validation, exports, save workflow, localization, and existing auto-scroll behavior.',
]) + [
    P('2. Implementation approach', 'H1Plan'),
] + bullets([
    'Inspect the named template controls, state, validation, compiler, preview markers, export path, localization, and tests. Map every date control to all preview occurrences.',
    'Use one strict shared formatter where possible; inspect shared/legalDate.ts first. Parse calendar dates without timezone drift and define empty/invalid behavior.',
    'Format at the selected template preview/compiler boundary. Keep stored values ISO. If preview and export share a compiler, preserve the existing canonical/export contract.',
    'Keep data-field keys and target mappings stable so form-to-preview sync and auto-scroll still work.',
    'Do not duplicate day of when fixed sentence wording already supplies it. Use existing localization for non-English output.',
    'Limit edits to the explicitly requested template and narrowly scoped shared helpers/tests. Do not update unnamed templates.',
]) + [
    P('3. Likely affected files', 'H1Plan'),
] + bullets([
    'shared/legalDate.ts - strict parsing and long legal-date helper only if the existing utility does not meet requirements.',
    'Named template wizard - normally retain input/state; update only if its architecture needs a display boundary.',
    'Named template compiler/preview builder - format mapped values for live preview and preserve canonical storage/export.',
    'Selected-template config/types/localization only when required for mapping or language.',
    'Focused formatter and selected-template compiler tests.',
]) + [
    P('4. Tests and verification', 'H1Plan'),
] + bullets([
    'Formatter cases: ordinal suffix boundaries, month/year boundaries, leap day, empty and impossible dates, and timezone independence.',
    'Compiler cases: selected date at every mapped occurrence, immediate preview update, preserved ISO value, and expected empty/invalid behavior.',
    'Regression: export contract, localized output, fixed legal wording, preview-only scripts/controls, and field scroll targeting.',
    'Run focused tests, TypeScript, and git diff --check. Manually verify date selection updates the preview immediately on desktop/mobile and auto-scroll remains usable.',
]) + [
    P('5. Acceptance criteria', 'H1Plan'),
] + bullets([
    'The actual selected date appears immediately in the required long ordinal form.',
    'Suffixes are correct, including the 11th, 12th, and 13th exceptions; there is no timezone shift or invalid-date rollover.',
    'ISO persistence, validation, save/export workflow, legal wording, responsiveness, and scroll synchronization remain intact.',
    'Only the selected template changes; any shared utility is narrowly scoped and tested.',
]) + [
    P('6. One-template-at-a-time rollout', 'H1Plan'),
    P('When a follow-up names a template, inspect and implement this plan for that template only, add focused tests, run the stated checks, and report affected files and results. Do not batch changes across templates that have not been named.', 'BodyPlan'),
]

doc = SimpleDocTemplate(str(OUT), pagesize=letter, leftMargin=.68*inch, rightMargin=.68*inch, topMargin=.48*inch, bottomMargin=.55*inch, title='Agreement Date Display Master Implementation Plan', author='LexDraft')
doc.build(story, onFirstPage=footer, onLaterPages=footer)
print(OUT)
