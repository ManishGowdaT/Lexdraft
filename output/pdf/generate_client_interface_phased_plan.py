"""Generate the phase execution PDF from the adjacent Markdown plan.
Requires reportlab. Run: python generate_client_interface_phased_plan.py
Only writes CLIENT_INTERFACE_PHASED_IMPLEMENTATION_PLAN.pdf.
"""
from pathlib import Path
import re
from xml.sax.saxutils import escape
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from reportlab.graphics.shapes import Drawing, Rect, String, Line, Polygon

HERE=Path(__file__).resolve().parent
SOURCE=HERE/'CLIENT_INTERFACE_PHASED_IMPLEMENTATION_PLAN.md'
OUTPUT=HERE/'CLIENT_INTERFACE_PHASED_IMPLEMENTATION_PLAN.pdf'
INK=colors.HexColor('#172B3A'); BLUE=colors.HexColor('#2580C0')
styles=getSampleStyleSheet()
styles.add(ParagraphStyle(name='PlanBody',fontName='Helvetica',fontSize=9.2,leading=13.2,textColor=INK,spaceAfter=7))
styles.add(ParagraphStyle(name='PlanTitle',fontName='Helvetica-Bold',fontSize=25,leading=31,textColor=INK,spaceAfter=18))
styles.add(ParagraphStyle(name='PlanHeading',fontName='Helvetica-Bold',fontSize=18,leading=23,textColor=INK,spaceAfter=13,keepWithNext=True))
styles.add(ParagraphStyle(name='PlanTable',fontName='Helvetica',fontSize=7.7,leading=10.5,textColor=INK,spaceAfter=2))
styles.add(ParagraphStyle(name='PlanTableHead',parent=styles['PlanTable'],fontName='Helvetica-Bold',textColor=colors.white))

def format_inline(text):
    text = text.translate(str.maketrans({'—':'-', '–':'-', '‑':'-', '→':'->', '’':"'", '‘':"'", '“':'"', '”':'"', '•':'-'}))
    safe = escape(text)
    safe = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', safe)
    safe = re.sub(r'`([^`]+)`', r'<font name="Courier">\1</font>', safe)
    return safe

def para(text,style='PlanBody'):
    return Paragraph(format_inline(text),styles[style])

def md_table(lines):
    rows=[[c.strip() for c in line.strip().strip('|').split('|')] for line in lines]
    rows=[row for row in rows if not all(re.fullmatch(r'[:\- ]+',c) for c in row)]
    data=[[para(c,'PlanTableHead' if i==0 else 'PlanTable') for c in row] for i,row in enumerate(rows)]
    n=len(data[0]); widths=([140,355] if n==2 else [116,210,169] if n==3 else [128,113,119,135])
    t=Table(data,colWidths=widths,repeatRows=1,hAlign='LEFT')
    t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),INK),('VALIGN',(0,0),(-1,-1),'TOP'),('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white,colors.HexColor('#F1F5F7')]),('LEFTPADDING',(0,0),(-1,-1),7),('RIGHTPADDING',(0,0),(-1,-1),7),('TOPPADDING',(0,0),(-1,-1),6),('BOTTOMPADDING',(0,0),(-1,-1),6),('LINEBELOW',(0,0),(-1,-1),.25,colors.HexColor('#DCE3E8'))]))
    return t

class Pages(canvas.Canvas):
    def __init__(self,*a,**k): super().__init__(*a,**k); self.states=[]
    def showPage(self): self.states.append(dict(self.__dict__)); self._startPage()
    def save(self):
        total=len(self.states)
        for state in self.states:
            self.__dict__.update(state)
            self.setFillColor(colors.HexColor('#5F6C75')); self.setFont('Helvetica',8)
            self.drawString(50,815,'LEXDRAFT | CLIENT INTERFACE REVISED IMPLEMENTATION PLAN')
            self.setStrokeColor(colors.HexColor('#DCE3E8')); self.line(50,805,545,805)
            self.drawString(50,26,'Design only | Authenticated CLIENT -> Partner -> Lawyer | 3 October 2026')
            self.drawRightString(545,26,f'{self._pageNumber} / {total}')
            super().showPage()
        super().save()

def main():
    story=[]; lines=SOURCE.read_text(encoding='utf-8').splitlines(); i=0; heading_count=0
    while i<len(lines):
        line=lines[i].strip()
        if not line: i+=1; continue
        if line.startswith('# '): story.append(para(line[2:],'PlanTitle'))
        elif line.startswith('## '):
            if heading_count: story.append(PageBreak())
            heading_count+=1
            story.append(para(line[3:],'PlanHeading'))
        elif line.startswith('|'):
            block=[]
            while i<len(lines) and lines[i].strip().startswith('|'):
                block.append(lines[i]); i+=1
            story.extend([md_table(block),Spacer(1,10)]); continue
        else:
            if line.endswith(':') and len(line)<100:
                story.append(Paragraph('<b>'+format_inline(line)+'</b>',styles['PlanBody']))
            else: story.append(para(line))
        i+=1
    story.extend([PageBreak(),para('Architecture and authorization diagram','PlanHeading'),diagram(False),Spacer(1,15),para('One project, backend and database. Public routes expose only an allowlisted catalogue. The authenticated Client surface is distinct from the unchanged Partner/Lawyer workspaces. Every Client API action resolves current identity and tenant, then checks request ownership, matter grant, actor authority, lifecycle state and exact released version.'),PageBreak(),para('Client journey and alternate flows','PlanHeading'),diagram(True),Spacer(1,15),para('Request acceptance and Lawyer task creation are one transaction. Changes return to the existing staff revision workflow and require a newly released version. Account access alone does not authorize approval, signing or payment. Failed or uncertain external operations are reconciled before completion.')])
    SimpleDocTemplate(str(OUTPUT),pagesize=A4,leftMargin=50,rightMargin=50,topMargin=55,bottomMargin=47,title='LexDraft Client Interface Revised Implementation Plan',author='LexDraft project planning',subject='Authenticated CLIENT request intake, atomic Partner conversion, RBAC, phased implementation and rollback').build(story,canvasmaker=Pages)
    print(OUTPUT)

def diagram(journey):
    d=Drawing(495,580)
    def box(x,y,w,h,lines,fill='#EDF4FA',stroke=None,font=8.5):
        d.add(Rect(x,y,w,h,rx=6,ry=6,fillColor=colors.HexColor(fill),strokeColor=stroke or BLUE,strokeWidth=1))
        gap=12
        total=(len(lines)-1)*gap
        first=y+h/2+total/2-3
        for i,line in enumerate(lines): d.add(String(x+w/2,first-i*gap,line,textAnchor='middle',fontName='Helvetica-Bold' if i==0 else 'Helvetica',fontSize=font,fillColor=INK))
    def arrow(x,y,x2,y2,color=BLUE):
        d.add(Line(x,y,x2,y2,strokeColor=color,strokeWidth=1.3))
        if y2<y: pts=[x2,y2,x2-4,y2+7,x2+4,y2+7]
        elif x2>x: pts=[x2,y2,x2-7,y2-4,x2-7,y2+4]
        else: pts=[x2,y2,x2+7,y2-4,x2+7,y2+4]
        d.add(Polygon(pts,fillColor=color,strokeColor=color))
    if journey:
        rows=[
            ['1  Browse supported catalogue'],
            ['2  Register CLIENT / verify / login'],
            ['3  Select service / submit basic intake'],
            ['4  Partner reviews: request info / reject / accept'],
            ['5  Atomic accept: Client + Matter + grants + Lawyer task'],
            ['6  Lawyer uses existing drafting and review workflow'],
            ['7  Staff releases exact document version'],
            ['8  Designated Client approver: approve or request changes'],
            ['9  Bound signer / payer uses existing secure workflow'],
            ['10  Fulfillment / delivery / completion / history']
        ]
        for i,lines in enumerate(rows):
            y=535-i*48; box(25,y,445,34,lines,fill='#EDF4FA',font=8.2)
            if i<len(rows)-1: arrow(247,y,247,y-14)
        box(20,18,145,43,['ALTERNATES','Info request / resubmit'],fill='#FFF7E6',stroke=colors.HexColor('#D39A2E'),font=7.7)
        box(175,18,145,43,['REVIEW CHANGE','New staff version / release'],fill='#FFF7E6',stroke=colors.HexColor('#D39A2E'),font=7.7)
        box(330,18,145,43,['EXPIRED / FAILED','Reauth / reconcile safely'],fill='#FFF7E6',stroke=colors.HexColor('#D39A2E'),font=7.7)
    else:
        box(20,500,140,48,['PUBLIC VISITOR','Safe catalogue'],fill='#EFF8F1',stroke=colors.HexColor('#42915B'))
        box(177,500,140,48,['CLIENT','Protected dashboard'],fill='#EDF4FA')
        box(335,500,140,48,['BOSS / EMPLOYEE','Existing staff apps'],fill='#F5F1FA',stroke=colors.HexColor('#8063A8'))
        box(55,405,385,52,['ONE PROJECT / ONE BACKEND','Role-aware routes + server-derived principal'],fill='#F1F5F7',stroke=colors.HexColor('#75838D'))
        for x in [90,247,405]: arrow(x,500,x if x==247 else 247,457)
        box(55,305,385,58,['AUTHORIZATION GATE','Role + organization + owner/grant + actor + state'],fill='#EAF3FB')
        arrow(247,405,247,363)
        box(55,205,385,58,['DOMAIN SERVICES','Request conversion / existing Lawyer workflow / exact release'],fill='#EAF3FB')
        arrow(247,305,247,263)
        box(55,105,385,58,['ONE DATABASE + PRIVATE STORAGE','Client, Matter, grants, versions, signatures, payments, delivery'],fill='#F1F5F7',stroke=colors.HexColor('#75838D'))
        arrow(247,205,247,163)
        box(88,20,319,48,['AUDIT + OUTBOX','Atomic lifecycle events / safe notification retries'],fill='#FFF7E6',stroke=colors.HexColor('#D39A2E'))
        arrow(247,105,247,68)
    return d

if __name__=='__main__': main()

