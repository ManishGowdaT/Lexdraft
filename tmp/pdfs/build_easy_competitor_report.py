from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak
from reportlab.lib.colors import HexColor
from pathlib import Path

OUT = Path('output/pdf/lexdraft-vs-competitors-easy.pdf')
OUT.parent.mkdir(parents=True, exist_ok=True)
NAVY=HexColor('#1D2D50'); BLUE=HexColor('#2463A6'); GOLD=HexColor('#D9A441'); LIGHT=HexColor('#F4F6F8'); PALE=HexColor('#EAF2FB'); GREEN=HexColor('#EAF7EF'); INK=HexColor('#263238'); MUTED=HexColor('#667085')
s=getSampleStyleSheet()
s.add(ParagraphStyle(name='Header',parent=s['Normal'],fontName='Helvetica-Bold',fontSize=9,textColor=colors.white))
s.add(ParagraphStyle(name='Title2',parent=s['Title'],fontName='Helvetica-Bold',fontSize=25,leading=30,textColor=NAVY,spaceAfter=8))
s.add(ParagraphStyle(name='Sub',parent=s['Normal'],fontSize=12,leading=16,textColor=MUTED))
s.add(ParagraphStyle(name='H1',parent=s['Heading1'],fontName='Helvetica-Bold',fontSize=19,leading=23,textColor=NAVY,spaceBefore=4,spaceAfter=9))
s.add(ParagraphStyle(name='H2',parent=s['Heading2'],fontName='Helvetica-Bold',fontSize=12,leading=15,textColor=BLUE,spaceBefore=6,spaceAfter=5))
s.add(ParagraphStyle(name='Body2',parent=s['BodyText'],fontSize=9.5,leading=13.3,textColor=INK,spaceAfter=6))
s.add(ParagraphStyle(name='Cell',parent=s['BodyText'],fontSize=8.1,leading=10.4,textColor=INK))
s.add(ParagraphStyle(name='CellBold',parent=s['BodyText'],fontName='Helvetica-Bold',fontSize=8.1,leading=10.4,textColor=NAVY))
s.add(ParagraphStyle(name='HeadCell',parent=s['BodyText'],fontName='Helvetica-Bold',fontSize=8.2,leading=10.2,textColor=colors.white))
s.add(ParagraphStyle(name='Small',parent=s['BodyText'],fontSize=7.6,leading=10,textColor=INK))

def P(t,style='Body2'): return Paragraph(t,s[style])
def bullets(items): return [P('&bull; '+x) for x in items]
def table(rows,widths=(52*mm,58*mm,58*mm)):
    data=[[P(x,'HeadCell') for x in rows[0]]]+[[P(x,'CellBold'),P(y,'Cell'),P(z,'Cell')] for x,y,z in rows[1:]]
    t=Table(data,colWidths=widths,repeatRows=1,hAlign='LEFT')
    t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),NAVY),('GRID',(0,0),(-1,-1),0.35,HexColor('#C8D2DC')),('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white,LIGHT]),('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),6),('RIGHTPADDING',(0,0),(-1,-1),6),('TOPPADDING',(0,0),(-1,-1),6),('BOTTOMPADDING',(0,0),(-1,-1),6)]))
    return t
def banner(title,text,color=PALE):
    t=Table([[P(title,'CellBold'),P(text,'Small')]],colWidths=[38*mm,130*mm])
    t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,-1),color),('BOX',(0,0),(-1,-1),0.6,BLUE),('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),7),('RIGHTPADDING',(0,0),(-1,-1),7),('TOPPADDING',(0,0),(-1,-1),7),('BOTTOMPADDING',(0,0),(-1,-1),7)]))
    return t
def footer(c,doc):
    c.saveState(); c.setFillColor(NAVY); c.rect(0,A4[1]-17*mm,A4[0],17*mm,fill=1,stroke=0); c.setFillColor(GOLD); c.rect(0,A4[1]-17*mm,A4[0],1.1*mm,fill=1,stroke=0); c.setFont('Helvetica-Bold',9); c.setFillColor(colors.white); c.drawString(14*mm,A4[1]-10.5*mm,'LexDraft Competitive Analysis'); c.setFont('Helvetica',8); c.drawRightString(196*mm,A4[1]-10.5*mm,'Easy comparison | 18 Sept 2026'); c.setFillColor(MUTED); c.setFont('Helvetica',7); c.drawString(14*mm,9*mm,'Current codebase review + public competitor websites'); c.drawRightString(196*mm,9*mm,f'Page {doc.page}'); c.restoreState()

story=[Spacer(1,35*mm),P('LexDraft vs. Lucio AI, Harvey AI & Trilegal','Title2'),P('A simple, side-by-side explanation of what each organization does best and where LexDraft is stronger.','Sub'),Spacer(1,12*mm),P('This report uses the current LexDraft source code and public competitor information accessed on 18 September 2026. It does not treat marketing claims as independently tested facts.','Body2'),banner('The simple answer','LexDraft is better for a focused Indian legal team that wants to create agreements, send them for review, get client approval, collect signatures, and track delivery in one workflow. Lucio and Harvey are better for broad AI research and enterprise knowledge work. Trilegal is a law firm, not software.',GREEN),Spacer(1,12*mm),P('Who is being compared?', 'H2'),table([
('Organization','What it is','Best known for'),
('LexDraft','Legal workflow software for Indian firms.','Guided agreements, templates, approvals, signatures, delivery, and document operations.'),
('Lucio AI','Legal AI software.','Research, drafting, Word and Outlook assistance, redlining, and playbooks.'),
('Harvey AI','Enterprise legal AI software.','Legal research, large document review, agents, knowledge, and integrations.'),
('Trilegal','Traditional full-service Indian law firm.','Human legal advice, strong expertise, major matters, people, offices, and trust.'),
]),PageBreak()]

story += [P('1. LexDraft vs. Lucio AI','H1'),P('Lucio helps lawyers do AI work inside the tools they already use. LexDraft helps an Indian legal team run a complete agreement workflow.', 'Body2'),P('Side-by-side comparison','H2'),table([
('Area','LexDraft','Lucio AI'),
('Research','LexDraft has AI document review and risk findings. It does not currently provide case-law or statute research.','Lucio publicly says it can research case law and statutes and provide citations.'),
('Drafting','LexDraft creates documents through guided Indian agreement forms and reusable templates.','Lucio drafts from documents and works directly inside Microsoft Word.'),
('Redlines','LexDraft can rewrite selected text in its editor.','Lucio publicly describes tracked redlines and negotiation edits in Word.'),
('Template creation','A Partner can upload a DOCX, select text, create fields, save the model, and generate a PDF.','Lucio publicly emphasizes drafting and review. This exact DOCX field-mapping workflow is not described on its public pages.'),
('Email','LexDraft sends workflow and client notifications.','Lucio can analyze Outlook mail, draft replies in the user\'s tone, cite email sources, and create billable narratives.'),
('Firm knowledge','LexDraft has reusable templates and fields.','Lucio publicly describes firm playbooks, preferred language, precedents, and writing-style personalization.'),
('Integrations','No Word, Outlook, or DMS connector is currently implemented.','Lucio publicly lists Word, Outlook, iManage, NetDocuments, SharePoint, OneDrive, and Dropbox connections.'),
('Full workflow','LexDraft connects drafting, Partner review, client approval, signature, delivery, renewal, and the vault.','Lucio publicly focuses more on AI work inside legal tools than on this complete delivery lifecycle.'),
])]
story += [P('Why Lucio is better','H2')] + bullets(['Lucio is better when the lawyer needs legal research with citations.','Lucio is better when the lawyer works all day in Word and Outlook.','Lucio is better when a firm wants playbooks and preferred language applied during drafting and review.','Lucio has stronger public integration and enterprise-security positioning.'])
story += [P('Why LexDraft is better','H2')] + bullets(['LexDraft is better when the work is a recurring Indian agreement, not an open-ended research question.','LexDraft is better when a source DOCX must become a reusable field template.','LexDraft is better when drafting must continue into Partner review, client approval, signature, delivery, and renewal.','LexDraft is better for a smaller team that wants a focused workflow without setting up a broad AI platform.'])
story += [banner('Winner by use case','Lucio wins for research-heavy legal work and Word/Outlook productivity. LexDraft wins for repeatable Indian agreement operations from start to finish.',GREEN),PageBreak()]

story += [P('2. LexDraft vs. Harvey AI','H1'),P('Harvey is a large enterprise legal AI platform. It is broader than LexDraft, so the fair question is which product is better for which job.', 'Body2'),P('Side-by-side comparison','H2'),table([
('Area','LexDraft','Harvey AI'),
('Research','No general case-law, statute, or legal-source search layer is currently implemented.','Harvey publicly claims 1,000+ legal sources and lists SCC Online for Indian legal content.'),
('Document review','AI review is available for an individual document/version with risk scoring and findings.','Vault is built for bulk analysis across thousands of documents and structured extraction.'),
('AI agents','LexDraft uses clear workflow states. AI review and rewrite are separate services.','Harvey publicly describes agents that plan and complete multi-step legal tasks.'),
('Structured data','LexDraft uses fields and mappings to create reusable agreement templates.','Harvey publicly describes Review Tables that extract data from document sets.'),
('Knowledge','LexDraft has templates and fields, but no general institutional RAG layer is verified.','Harvey publicly describes knowledge sources, precedents, playbooks, saved prompts, and workflows.'),
('Collaboration','LexDraft provides token-based client review and approval.','Harvey provides Spaces for clients, co-counsel, and business partners.'),
('Administration','LexDraft has roles, activity logs, and analytics.','Harvey publicly describes Command Center benchmarking, feature tracking, and AI-adoption insights.'),
('Integrations','No comparable DMS/CLM ecosystem is implemented.','Harvey publicly lists Word, Outlook, iManage, NetDocuments, SharePoint, Google Drive, Aderant, Ironclad, APIs, and mobile access.'),
('Security','Application authentication, tenant isolation, permissions, and activity logging are implemented.','Harvey publicly lists SAML SSO, audit logs, IP controls, lifecycle management, SOC 2, ISO, GDPR, CCPA, AIUC-1, and more.'),
])]
story += [P('Why Harvey is better','H2')] + bullets(['Harvey is better for legal research and cited knowledge work.','Harvey is better for reviewing very large document sets.','Harvey is better for agents, Review Tables, institutional knowledge, and enterprise integrations.','Harvey has stronger public enterprise governance and administration positioning.'])
story += [P('Why LexDraft is better','H2')] + bullets(['LexDraft is better for guided Indian Agreement of Sale, Release Deed, and House Rental workflows.','LexDraft is better for the specific upload-select-map DOCX template process.','LexDraft is better when task assignment, Partner approval, client approval, signatures, delivery, and renewal must be connected.','LexDraft may be easier for a small Indian practice that needs a clear workflow instead of enterprise configuration.'])
story += [PageBreak()]

story += [P('3. LexDraft vs. Trilegal','H1'),P('This is not a software feature contest. Trilegal is a full-service Indian law firm. LexDraft is software. The useful comparison is trust and service positioning versus automation.', 'Body2'),P('Side-by-side comparison','H2'),table([
('Area','LexDraft','Trilegal'),
('Business','Software for legal document workflow.','Human legal-services firm.'),
('Main value','Faster, repeatable agreement creation and operations.','Advice, transactions, disputes, regulatory help, and strategic legal counsel.'),
('Breadth','Focused on agreement production and related operations.','Broad practice coverage across corporate, finance, disputes, tax, real estate, technology, AI, employment, ESG, and more.'),
('Trust','Product controls, activity records, role permissions, and workflow history.','25+ years, 161 partners, 1,300+ professionals, offices, major clients, recognitions, and named leadership.'),
('Technology','The product itself automates drafting and document operations.','Technology and AI are areas of legal expertise and part of the firm\'s modern positioning.'),
('Client experience','Self-service team software.','Partner-led, bespoke legal service.'),
])]
story += [P('Why Trilegal is better','H2')] + bullets(['Trilegal is better when a client needs experienced lawyers to advise, negotiate, represent, or solve a complex legal problem.','Trilegal is better for broad practice coverage and large transactions.','Trilegal has stronger public trust signals, people, offices, recognitions, and matter credentials.'])
story += [P('Why LexDraft is better','H2')] + bullets(['LexDraft is better when the task is a repeatable agreement that should be produced quickly and consistently.','LexDraft is better when a firm needs reusable templates, version history, approvals, signatures, and delivery tracking.','LexDraft is better as an operating tool that helps lawyers manage work after the document is drafted.'])
story += [banner('Correct interpretation','Trilegal is not a rival product. It is a benchmark for Indian legal credibility and a possible future customer or partner. LexDraft should copy the clarity of Trilegal\'s trust presentation, not its business model.',GREEN),PageBreak(),P('What LexDraft should improve next','H2'),table([
('Priority','Why it matters','Simple next step'),
('Indian legal research','Lucio and Harvey are stronger here.','Add a focused, source-cited knowledge layer for LexDraft\'s agreement types.'),
('Firm playbooks','Competitors apply preferred language and precedents.','Let Partners approve preferred clauses and compare drafts against them.'),
('Production readiness','Signature, delivery, and payment paths are marked demo/mock in the current code.','Replace them with production providers in separate controlled work.'),
('Manual DOCX activation','The selection flow works, but activation remains a separate known defect.','Fix activation without changing selection or mapping behavior.'),
('Proof and trust','Trilegal shows the value of visible expertise and credibility.','Publish Indian use cases, outcomes, security details, and clear product disclaimers.'),
]),PageBreak()]

story += [P('Final answer in plain words','H1'),banner('Where LexDraft is genuinely better','LexDraft is better for a small or mid-sized Indian legal team that repeatedly creates agreements and needs one connected workflow: create, review, approve, sign, deliver, and renew.',GREEN),Spacer(1,8),banner('Where Lucio is genuinely better','Lucio is better for a lawyer who needs research, citations, Word/Outlook assistance, tracked redlines, and firm playbooks.',PALE),Spacer(1,8),banner('Where Harvey is genuinely better','Harvey is better for a large organization that needs legal research, bulk document review, agents, institutional knowledge, and enterprise integrations.',PALE),Spacer(1,8),banner('Where Trilegal is genuinely better','Trilegal is better when the client needs human legal judgment, broad Indian expertise, complex transactions, disputes, or institutional credibility.',PALE),Spacer(1,10),P('The honest LexDraft position','H2'),P('LexDraft does not currently beat Lucio or Harvey in general legal research, large-scale AI review, agents, Word/Outlook integration, or enterprise governance. It does have a real niche advantage: it connects Indian agreement creation with the operational workflow around the agreement. That is the clearest and most defensible product position today.', 'Body2'),P('Evidence used','H2'),P('LexDraft source files reviewed include the application shell, AppContext, ManualDocxTemplateCreator, template routes/controllers, AI provider/classifier, task service, signature service, client approval service, analytics service, seed data, and localization/compiler files. Public sources reviewed include the official Lucio, Harvey, and Trilegal product or firm pages.', 'Body2'),P('Public source URLs','H2')]
for u in ['https://www.lucioai.com/','https://www.lucioai.com/lucioassistant','https://www.lucioai.com/lucioforword','https://www.lucioai.com/lucioforoutlook','https://help.lucioai.com/en/articles/15286338-frequently-asked-questions-faqs','https://help.lucioai.com/en/articles/16012778-elevate-mode','https://www.harvey.ai/platform','https://www.harvey.ai/solutions/law-firms','https://help.harvey.ai/articles/getting-started-with-harvey','https://help.harvey.ai/topics/knowledge-sources','https://trilegal.com/about-the-firm/','https://trilegal.com/expertise/','https://trilegal.com/expertises/telecom-media-technology/']:
    story.append(P(u,'Small'))

doc=SimpleDocTemplate(str(OUT),pagesize=A4,rightMargin=14*mm,leftMargin=14*mm,topMargin=24*mm,bottomMargin=18*mm,title='LexDraft vs Competitors - Easy Comparison')
doc.build(story,onFirstPage=footer,onLaterPages=footer)
print(OUT.resolve())
