from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase import pdfmetrics
from reportlab.lib.colors import HexColor
from pathlib import Path

OUT = Path('output/pdf/lexdraft-competitive-analysis.pdf')
OUT.parent.mkdir(parents=True, exist_ok=True)

NAVY = HexColor('#102A43')
BLUE = HexColor('#1F5A94')
LIGHT = HexColor('#F2F6FA')
PALE = HexColor('#E8F1F8')
INK = HexColor('#243B53')
MUTED = HexColor('#627D98')
GREEN = HexColor('#E8F5EE')
AMBER = HexColor('#FFF4D6')

styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name='CoverTitle', parent=styles['Title'], fontName='Helvetica-Bold', fontSize=25, leading=31, textColor=NAVY, alignment=TA_CENTER, spaceAfter=12))
styles.add(ParagraphStyle(name='CoverSub', parent=styles['Normal'], fontSize=12, leading=18, textColor=MUTED, alignment=TA_CENTER))
styles.add(ParagraphStyle(name='H1x', parent=styles['Heading1'], fontName='Helvetica-Bold', fontSize=18, leading=23, textColor=NAVY, spaceBefore=6, spaceAfter=10))
styles.add(ParagraphStyle(name='H2x', parent=styles['Heading2'], fontName='Helvetica-Bold', fontSize=12, leading=16, textColor=BLUE, spaceBefore=8, spaceAfter=5))
styles.add(ParagraphStyle(name='Bodyx', parent=styles['BodyText'], fontSize=9.4, leading=13.2, textColor=INK, spaceAfter=6))
styles.add(ParagraphStyle(name='Smallx', parent=styles['BodyText'], fontSize=7.8, leading=10.2, textColor=INK, spaceAfter=3))
styles.add(ParagraphStyle(name='Tinyx', parent=styles['BodyText'], fontSize=6.8, leading=8.5, textColor=MUTED))
styles.add(ParagraphStyle(name='TableHead', parent=styles['BodyText'], fontName='Helvetica-Bold', fontSize=8.2, leading=10.2, textColor=colors.white, alignment=TA_LEFT))
styles.add(ParagraphStyle(name='TableCell', parent=styles['BodyText'], fontSize=7.7, leading=10.2, textColor=INK))
styles.add(ParagraphStyle(name='TableCellBold', parent=styles['BodyText'], fontName='Helvetica-Bold', fontSize=7.8, leading=10.2, textColor=NAVY))

def P(text, style='Bodyx'):
    return Paragraph(text, styles[style])

def bullets(items):
    return [P('&bull; ' + x, 'Bodyx') for x in items]

def side_table(rows, widths=(54*mm, 54*mm, 54*mm)):
    data = [[P(a, 'TableHead'), P(b, 'TableHead'), P(c, 'TableHead')] for a,b,c in rows[:1]]
    for a,b,c in rows[1:]:
        data.append([P(a, 'TableCellBold'), P(b, 'TableCell'), P(c, 'TableCell')])
    t = Table(data, colWidths=list(widths), repeatRows=1, hAlign='LEFT')
    t.setStyle(TableStyle([
        ('BACKGROUND',(0,0),(-1,0),NAVY), ('TEXTCOLOR',(0,0),(-1,0),colors.white),
        ('VALIGN',(0,0),(-1,-1),'TOP'), ('GRID',(0,0),(-1,-1),0.35,HexColor('#C9D6E2')),
        ('BACKGROUND',(0,1),(-1,-1),colors.white), ('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white,LIGHT]),
        ('LEFTPADDING',(0,0),(-1,-1),6), ('RIGHTPADDING',(0,0),(-1,-1),6),
        ('TOPPADDING',(0,0),(-1,-1),6), ('BOTTOMPADDING',(0,0),(-1,-1),6),
    ]))
    return t

def callout(title, text, color=PALE):
    t = Table([[P(title, 'TableCellBold'), P(text, 'Smallx')]], colWidths=[38*mm, 124*mm])
    t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,-1),color),('BOX',(0,0),(-1,-1),0.5,BLUE),('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),8),('RIGHTPADDING',(0,0),(-1,-1),8),('TOPPADDING',(0,0),(-1,-1),7),('BOTTOMPADDING',(0,0),(-1,-1),7)]))
    return t

def footer(canvas, doc):
    canvas.saveState()
    canvas.setStrokeColor(HexColor('#D9E2EC'))
    canvas.line(18*mm, 14*mm, 192*mm, 14*mm)
    canvas.setFont('Helvetica', 7)
    canvas.setFillColor(MUTED)
    canvas.drawString(18*mm, 9*mm, 'LexDraft Competitive Analysis | Public-source research')
    canvas.drawRightString(192*mm, 9*mm, f'Page {doc.page}')
    canvas.restoreState()

story = []
story += [Spacer(1, 30*mm), P('LexDraft Competitive Analysis', 'CoverTitle'), P('Simple side-by-side comparison of LexDraft, Lucio AI, Harvey AI, and Trilegal', 'CoverSub'), Spacer(1, 12*mm), P('Prepared from the current LexDraft codebase and public websites accessed on 17 September 2026.', 'CoverSub'), Spacer(1, 25*mm), callout('Important framing', 'Lucio and Harvey are legal AI software products. Trilegal is a traditional Indian law firm. Trilegal is compared by positioning and services, not by software feature parity.', PALE), PageBreak()]

story += [P('Executive summary', 'H1x'), P('LexDraft is strongest when a legal team needs repeatable Indian agreement production and an operational workflow from template to client delivery. Lucio is stronger for lawyers who want legal AI inside Word and Outlook. Harvey is stronger for enterprise-scale research, document review, knowledge management, and agentic workflows. Trilegal is not a product competitor; it is a benchmark for Indian legal credibility, breadth, and client-facing trust.', 'Bodyx')]
story += [side_table([
    ('Decision area','LexDraft is better when...','The other organization is better when...'),
    ('Indian agreements','The team needs guided House Rental, Agreement of Sale, or Release Deed workflows.','The team needs broad legal research or a large international practice platform.'),
    ('Template operations','The team needs manual DOCX field selection, reusable templates, and Partner review.','The team needs playbooks, precedent search, Word redlines, or large-scale contract analysis.'),
    ('Firm workflow','The team needs tasks, approvals, signatures, delivery, renewal, and a document vault together.','The team needs multi-document AI agents, DMS integrations, or enterprise adoption analytics.'),
    ('Client trust','The product needs clear Indian legal workflow, role controls, and operational execution.','The organization needs the credibility signals of a large established law firm.'),
])]
story += [Spacer(1,8), P('Top conclusions', 'H2x')] + bullets([
    'LexDraft should compete on Indian legal workflow depth, not on raw AI scale.',
    'The largest product gap is the lack of legal research and citation-backed knowledge search.',
    'The most valuable near-term additions are firm playbooks, Indian legal knowledge, production signature and payment integrations, and stronger analytics.',
    'Lucio and Harvey have stronger public enterprise positioning and broader integrations.',
    'Trilegal shows how Indian legal expertise, people, offices, matters, recognitions, and knowledge publishing build trust.'
]) + [PageBreak()]

story += [P('Section 1: LexDraft vs. Lucio AI', 'H1x'), P('Lucio is a direct software comparison. Lucio focuses on legal intelligence in the lawyer\'s existing work, especially Assistant, Word, Outlook, legal sources, and firm playbooks.', 'Bodyx'), P('Side-by-side capability comparison', 'H2x')]
story += [side_table([
    ('Capability','LexDraft','Lucio AI'),
    ('Primary focus','Indian legal agreement creation and firm operations.','Legal research, review, drafting, redlining, negotiation, and email intelligence.'),
    ('Research','AI document review and risk analysis are implemented. Legal case-law and statute research is not implemented.','Publicly claims research across case law and statutes with source citations.'),
    ('Drafting','Guided agreement wizards, reusable templates, and a browser editor.','AI drafting grounded in documents, including Word-native drafting.'),
    ('Redlining','Selected-text rewrite is available in the editor.','Publicly claims tracked redlines, clause revisions, and negotiation support inside Word.'),
    ('Template creation','Manual DOCX upload, text selection, field mapping, persistence, and PDF generation.','Public pages emphasize drafting and review; this exact template-authoring flow is not publicly described.'),
    ('Email workflow','Transactional email notifications and client links.','Outlook analysis, reply drafting, tone personalization, citations, and billable narratives.'),
    ('Knowledge/playbooks','Reusable templates and fields. No automatic firm-playbook comparison layer is verified.','Firm playbooks, preferred language, precedents, and user writing style are central claims.'),
    ('Integrations','No equivalent DMS or Word/Outlook connector is currently implemented.','Word, Outlook, iManage, NetDocuments, SharePoint, OneDrive, Dropbox, and other integrations are publicly listed.'),
    ('Workflow lifecycle','Tasks, approvals, signatures, delivery, renewal, and vault are connected.','Strong AI work lifecycle; the public pages do not describe LexDraft-style delivery and renewal operations.'),
])]
story += [PageBreak(), P('Where Lucio is better', 'H2x')] + bullets([
    'Lucio is better for legal research with citations.',
    'Lucio is better for lawyers who live inside Word and Outlook.',
    'Lucio is better for firm playbooks and precedent-aware drafting.',
    'Lucio is better for broad multi-document analysis and larger file-to-deliverable workflows.',
    'Lucio has stronger public enterprise-security and integration positioning.'
])
story += [P('Where LexDraft is better', 'H2x')] + bullets([
    'LexDraft is better for structured Indian agreement workflows.',
    'LexDraft is better for turning a source DOCX into a field-driven reusable template through visual selection.',
    'LexDraft is better when the workflow must continue from drafting to Partner review, client approval, signature, delivery, and renewal.',
    'LexDraft is better for a smaller Indian legal team that wants a focused operational product instead of a broad AI platform.'
])
story += [callout('Practical conclusion', 'Choose LexDraft for repeatable Indian agreement operations. Choose Lucio when legal research, Word/Outlook work, and playbook-aware AI drafting are the main priorities.', GREEN), PageBreak()]

story += [P('Section 2: LexDraft vs. Harvey AI', 'H1x'), P('Harvey is a direct software comparison, but it operates at a much larger enterprise AI platform scope. The fair comparison is capability category, not raw scale.', 'Bodyx'), P('Side-by-side capability comparison', 'H2x')]
story += [side_table([
    ('Capability','LexDraft','Harvey AI'),
    ('Primary focus','Indian legal document production and operational workflow.','Enterprise legal AI for research, drafting, review, knowledge, agents, collaboration, and administration.'),
    ('Legal research','No general case-law/statute research layer is implemented.','Publicly claims 1,000+ legal data sources and premium primary-law sources, including SCC Online for Indian content.'),
    ('Document review','Individual document/version AI review with risk scoring and findings.','Vault review across thousands or tens of thousands of documents, with bulk analysis and structured extraction.'),
    ('Agents','Workflow states are deterministic; AI review/rewrite are separate services.','Agents plan work, execute multi-step tasks, and return cited review-ready results.'),
    ('Structured extraction','Template fields and mappings are supported.','Review Tables extract and organize information from document sets.'),
    ('Knowledge','Reusable templates and fields. No general institutional RAG layer is verified.','Knowledge sources, precedents, playbooks, saved prompts, workflows, and examples.'),
    ('Collaboration','Tokenized client review and approval.','Spaces for controlled collaboration with clients, co-counsel, and business partners.'),
    ('Administration','Role controls, activity logs, and analytics.','Command Center with usage benchmarking, feature tracking, and agentic insights.'),
    ('Integrations','No comparable DMS/CLM ecosystem is implemented.','Word, Outlook, iManage, NetDocuments, SharePoint, Google Drive, Aderant, Ironclad, APIs, and mobile access.'),
    ('Security positioning','Application-level authentication, tenant isolation, authorization, and logs are implemented.','Publicly lists SAML SSO, audit logs, IP controls, lifecycle management, SOC 2, ISO, GDPR, CCPA, AIUC-1, and related controls.'),
])]
story += [PageBreak(), P('Where Harvey is better', 'H2x')] + bullets([
    'Harvey is better for enterprise legal research and cited knowledge work.',
    'Harvey is better for high-volume review across large document sets.',
    'Harvey is better for agentic multi-step workflows and Review Tables.',
    'Harvey is better for institutional knowledge, playbooks, collaboration Spaces, and enterprise integrations.',
    'Harvey has stronger public governance, security, and AI-adoption administration positioning.'
])
story += [P('Where LexDraft is better', 'H2x')] + bullets([
    'LexDraft is better for focused Indian agreement wizards with structured questions and conditional sections.',
    'LexDraft is better for the specific manual DOCX selection and field-mapping workflow.',
    'LexDraft is better when the same product must manage tasks, Partner approval, client approval, signatures, delivery, and renewal.',
    'LexDraft may be easier for a smaller Indian practice that needs a narrow workflow with less enterprise configuration.'
])
story += [callout('Practical conclusion', 'Choose LexDraft for focused Indian document operations. Choose Harvey for enterprise-scale legal research, document intelligence, agents, knowledge management, and integrations.', GREEN), PageBreak()]

story += [P('Section 3: LexDraft vs. Trilegal', 'H1x'), P('Trilegal is a full-service Indian law firm. It does not sell a comparable legal workflow product on its website. This section compares positioning, trust, and service capability rather than software features.', 'Bodyx')]
story += [side_table([
    ('Dimension','LexDraft','Trilegal'),
    ('Business type','Legal workflow software for firms and legal teams.','Traditional full-service Indian law firm.'),
    ('Value delivered','Reusable documents, structured generation, review, approvals, signatures, delivery, and operational tracking.','Human legal advice, representation, transactions, regulatory guidance, disputes, and strategic counsel.'),
    ('Breadth','Focused on agreement production and legal operations.','Broad practice coverage across corporate, finance, disputes, tax, real estate, technology, AI, competition, employment, ESG, and more.'),
    ('Trust signals','Role controls, activity records, product workflow, and firm operations.','25+ years, 161 partners, 1,300+ professionals, multiple offices, major clients, recognitions, governance, and published matters.'),
    ('Technology story','Product itself automates legal document operations.','Technology and AI appear as legal practice areas and as part of the firm\'s modern legal-service positioning.'),
    ('Client relationship','Self-service and team workflow software.','Partner-led professional relationship and bespoke legal service.'),
    ('Best lesson for LexDraft','Make the product\'s Indian legal specialization and outcomes more visible.','Demonstrates how expertise, people, sectors, matters, offices, and knowledge content build credibility.'),
])]
story += [Spacer(1,8), P('What LexDraft can learn from Trilegal', 'H2x')] + bullets([
    'Show the Indian legal problems the product handles best.',
    'Publish clear practice-area and sector pages.',
    'Show customer outcomes, workflow results, and trusted use cases.',
    'Make people, governance, security, and product accountability visible.',
    'Build a knowledge repository around Indian legal operations and document practice.',
    'Use clear disclaimers about AI output, mock services, and the boundary between software and legal advice.'
])
story += [P('What LexDraft provides that Trilegal does not provide as a website product', 'H2x')] + bullets([
    'Reusable templates and guided agreement generation.',
    'Manual DOCX field mapping.',
    'Document version control and workflow status.',
    'Client approval links and signature workflow.',
    'Delivery tracking, activity logging, and operational analytics.'
])
story += [callout('Practical conclusion', 'Trilegal is a services benchmark and a potential customer or partner profile, not a feature competitor. LexDraft should learn from its trust presentation while preserving its own software advantage.', GREEN), PageBreak()]

story += [P('Strategic priorities for LexDraft', 'H1x'), P('The following priorities are based on the size of each gap and the amount of existing LexDraft infrastructure that can support the improvement.', 'Bodyx'), side_table([
    ('Priority','Why it matters','Recommended direction'),
    ('1. Indian legal knowledge','Lucio and Harvey are stronger in citation-backed research.','Add a narrow, source-cited knowledge layer for the agreement types LexDraft already supports.'),
    ('2. Firm playbooks','Competitors apply preferred language and precedents.','Allow Partners to approve preferred clauses and compare generated clauses against them.'),
    ('3. Production integrations','Mock signature, delivery, and test payment paths reduce production readiness.','Replace demo components with verified production providers in separate, controlled workstreams.'),
    ('4. Manual DOCX activation','The selection flow is valuable but activation remains separately defective.','Fix activation without changing selection or mapping behavior.'),
    ('5. Evidence-backed analytics','Competitors emphasize adoption and operational insight.','Calculate KPIs from actual document, task, approval, revision, and reuse data.'),
    ('6. Market positioning','Trilegal demonstrates the importance of trust and specialization.','Create clear Indian practice, sector, security, and outcome messaging.'),
])]
story += [Spacer(1,10), P('Current-state caution', 'H2x'), P('LexDraft should not claim parity with enterprise legal AI platforms until legal research, knowledge retrieval, large-scale document review, production signatures, production delivery/payment, and enterprise certifications are actually implemented and verified. The current product has a credible focused niche, but its public positioning should match the implemented state.', 'Bodyx'), PageBreak()]

story += [P('Sources and evidence', 'H1x'), P('Competitor claims below are public website claims. They are not independent performance verification. LexDraft claims are based on the current repository inventory completed before this report.', 'Bodyx'), P('Lucio AI', 'H2x')]
for s in [
    'https://www.lucioai.com/', 'https://www.lucioai.com/lucioassistant', 'https://www.lucioai.com/lucioforword', 'https://www.lucioai.com/lucioforoutlook', 'https://help.lucioai.com/en/articles/15286338-frequently-asked-questions-faqs', 'https://help.lucioai.com/en/articles/16012778-elevate-mode', 'https://www.lucioai.com/policy/product-terms-of-use']:
    story.append(P(s, 'Smallx'))
story += [P('Harvey AI', 'H2x')]
for s in [
    'https://www.harvey.ai/', 'https://www.harvey.ai/platform', 'https://www.harvey.ai/solutions/law-firms', 'https://help.harvey.ai/articles/getting-started-with-harvey', 'https://help.harvey.ai/topics/knowledge-sources', 'https://www.harvey.ai/legal']:
    story.append(P(s, 'Smallx'))
story += [P('Trilegal', 'H2x')]
for s in ['https://trilegal.com/about-the-firm/', 'https://trilegal.com/expertise/', 'https://trilegal.com/expertises/telecom-media-technology/', 'https://trilegal.com/offices/mumbai/']:
    story.append(P(s, 'Smallx'))
story += [P('LexDraft code evidence', 'H2x')]
for s in [
    'C:/Users/Manish gowda/OneDrive/Desktop/LexDraft/src/App.tsx',
    'C:/Users/Manish gowda/OneDrive/Desktop/LexDraft/src/context/AppContext.tsx',
    'C:/Users/Manish gowda/OneDrive/Desktop/LexDraft/src/components/templates/ManualDocxTemplateCreator.tsx',
    'C:/Users/Manish gowda/OneDrive/Desktop/LexDraft/server/src/routes/templates.routes.ts',
    'C:/Users/Manish gowda/OneDrive/Desktop/LexDraft/server/src/services/ai/ai.provider.ts',
    'C:/Users/Manish gowda/OneDrive/Desktop/LexDraft/server/src/services/ai/classify.ts',
    'C:/Users/Manish gowda/OneDrive/Desktop/LexDraft/server/src/services/tasks.service.ts',
    'C:/Users/Manish gowda/OneDrive/Desktop/LexDraft/server/src/services/signature.service.ts',
    'C:/Users/Manish gowda/OneDrive/Desktop/LexDraft/server/src/services/client-approval.service.ts',
    'C:/Users/Manish gowda/OneDrive/Desktop/LexDraft/server/src/services/analytics.service.ts',
    'C:/Users/Manish gowda/OneDrive/Desktop/LexDraft/server/prisma/seed.ts',
    'C:/Users/Manish gowda/OneDrive/Desktop/LexDraft/shared/localization/houseRental.ts']:
    story.append(P(s, 'Smallx'))
story += [Spacer(1,8), P('Access date for public websites: 17 September 2026. Report generated from the current workspace state after the three staged research gates.', 'Tinyx')]

doc = SimpleDocTemplate(str(OUT), pagesize=A4, rightMargin=18*mm, leftMargin=18*mm, topMargin=17*mm, bottomMargin=20*mm, title='LexDraft Competitive Analysis')
doc.build(story, onFirstPage=footer, onLaterPages=footer)
print(OUT.resolve())
