"""Editable, data-driven source for Manish Gowda T's resume.

Edit the RESUME dictionary below, then run this file to regenerate the PDF:
    python resume/Manish_Gowda_Resume.py

Requires ReportLab: python -m pip install reportlab
"""
from __future__ import annotations

import argparse
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import Paragraph


RESUME = {
    "name": "MANISH GOWDA T",
    "contact": "Bengaluru, Karnataka  |  tgowda4707@gmail.com  |  +91 9483724707  |  linkedin.com/in/manish-gowda-t  |  github.com/ManishGowdaT",
    "summary": (
        "Full Stack Developer with hands-on experience in Python, Flask, FastAPI, and AI-powered application development. "
        "Interested in cybersecurity, secure coding, and application security, with a strong focus on building reliable and "
        "user-friendly software. Currently developing practical knowledge of cybersecurity principles while continuing to "
        "strengthen skills in scalable web applications and data-driven solutions."
    ),
    "skills": [
        ("Languages", "Java, Python, JavaScript, C, SQL, HTML5, CSS3"),
        ("Backend", "Flask, FastAPI, RESTful APIs, SQLAlchemy, OOPs, DBMS"),
        ("Frontend", "React.js, Next.js, Bootstrap"),
        ("Database", "MySQL, PostgreSQL, MongoDB"),
        ("Cloud & DevOps", "Git, GitHub, VS Code, XAMPP, Ubuntu, Linux"),
    ],
    "internship": {
        "title": "Developer Intern | Ellipsonic",
        "status": "Present",
        "bullets": [
            "Develop responsive interfaces with React.js and Next.js, focusing on usability, performance, and maintainable component design.",
            "Build and support REST APIs with Python and Django REST Framework, including database operations, authentication, and input validation.",
            "Integrate machine learning models and third-party AI services into backend workflows, with logging, rate limiting, and asynchronous processing.",
        ],
    },
    "projects": [
        {
            "title": "OptionAlgo | Algorithmic Trading & Options Research Platform",
            "status": "",
            "stack": "React, TypeScript, Node.js, Express, Python, FastAPI, MongoDB, Angel One SmartAPI",
            "bullets": [
                "Built a multi-user trading platform integrating Angel One market data, interactive charts and strategy monitoring; implemented account-isolated sessions, encrypted credential storage and validated REST APIs.",
                "Developed Bull Put/Bear Call spread research with multi-stock scans, decimal-based payoff and volatility analytics; added ranked results, cancellable background jobs, failure isolation and automated cross-service regression tests.",
            ],
        },
        {
            "title": "LexDraft | Legal Workflow & Document Management Platform",
            "status": "",
            "stack": "React, TypeScript, Node.js, Express, PostgreSQL, Prisma, JWT",
            "bullets": [
                "Built a multi-role legal platform connecting client, lawyer and partner workspaces across matter intake, document drafting, review, approvals, e-signatures and delivery.",
                "Implemented organization-scoped access controls, versioned documents and sequential, token-based signing with explicit consent capture and auditable actions for sensitive legal workflows.",
                "Developed responsive React/TypeScript workspaces and REST APIs using Node.js, Express, PostgreSQL and Prisma, with persistent storage for generated, released and signed PDFs.",
            ],
        },
    ],
    "certifications": [
        "<b>Certifications:</b> Microsoft — Data Analytics; Oracle Academy — Java Fundamentals; Infosys Springboard — Fundamentals of DevOps.",
        "<b>Achievements:</b> Selected at the national level for Smart India Hackathon 2025; First Place, UI/UX Design Competition, Atria Institute of Technology.",
        "<b>Program selection:</b> Entrepreneurship &amp; Innovation IDE Boot Camp, selected in 2024 and 2026.",
    ],
    "education": [
        {"title": "B.E. in Information Science & Engineering", "date": "2023 – 2026 (Pursuing)", "detail": "Atria Institute of Technology, Bengaluru  |  CGPA: 8.32"},
        {"title": "Pre-University – Science (PCMB)", "date": "2021 – 2023", "detail": "MS Ramaiah Pre-University College  |  87.6%"},
    ],
}

PAGE_WIDTH, PAGE_HEIGHT = letter
LEFT = 36
RIGHT = PAGE_WIDTH - LEFT
CONTENT_WIDTH = RIGHT - LEFT
BLUE = colors.HexColor("#285A83")
DARK = colors.HexColor("#111111")
MUTED = colors.HexColor("#626262")
BODY_SIZE = 10
BODY_LEADING = 11.5


def register_fonts() -> tuple[str, str, str, str]:
    """Use Calibri for a close match on Windows; retain a portable fallback."""
    windows_fonts = Path("C:/Windows/Fonts")
    font_files = {
        "Resume": windows_fonts / "calibri.ttf",
        "Resume-Bold": windows_fonts / "calibrib.ttf",
        "Resume-Italic": windows_fonts / "calibrii.ttf",
        "Resume-BoldItalic": windows_fonts / "calibriz.ttf",
    }
    if all(path.exists() for path in font_files.values()):
        for name, path in font_files.items():
            pdfmetrics.registerFont(TTFont(name, str(path)))
        pdfmetrics.registerFontFamily("Resume", normal="Resume", bold="Resume-Bold", italic="Resume-Italic", boldItalic="Resume-BoldItalic")
        return "Resume", "Resume-Bold", "Resume-Italic", "Resume-BoldItalic"
    return "Helvetica", "Helvetica-Bold", "Helvetica-Oblique", "Helvetica-BoldOblique"


def paragraph_style(font: str, size: float = BODY_SIZE, leading: float = BODY_LEADING, color= DARK) -> ParagraphStyle:
    return ParagraphStyle(
        name="ResumeBody",
        fontName=font,
        fontSize=size,
        leading=leading,
        textColor=color,
        alignment=TA_LEFT,
        spaceBefore=0,
        spaceAfter=0,
        splitLongWords=1,
        allowWidows=0,
        allowOrphans=0,
    )


def draw_paragraph(canvas: Canvas, text: str, cursor: float, width: float, style: ParagraphStyle, x: float = LEFT) -> float:
    paragraph = Paragraph(text, style)
    _, height = paragraph.wrap(width, PAGE_HEIGHT)
    paragraph.drawOn(canvas, x, PAGE_HEIGHT - cursor - height)
    return cursor + height


def draw_section(canvas: Canvas, label: str, cursor: float, bold_font: str) -> float:
    cursor += 8
    canvas.setFillColor(BLUE)
    canvas.setFont(bold_font, 11)
    canvas.drawString(LEFT, PAGE_HEIGHT - cursor - 11, label.upper())
    rule_y = PAGE_HEIGHT - cursor - 15
    canvas.setStrokeColor(BLUE)
    canvas.setLineWidth(0.65)
    canvas.line(LEFT, rule_y, RIGHT, rule_y)
    return cursor + 20


def draw_bullet(canvas: Canvas, text: str, cursor: float, style: ParagraphStyle, x: float = LEFT + 17) -> float:
    canvas.setFillColor(DARK)
    canvas.circle(LEFT + 5.1, PAGE_HEIGHT - cursor - 5.1, 1.45, stroke=0, fill=1)
    return draw_paragraph(canvas, text, cursor, RIGHT - x, style, x=x) + 3


def draw_title_row(canvas: Canvas, title: str, status: str, cursor: float, bold_font: str, italic_font: str) -> float:
    size = 10.5
    baseline = PAGE_HEIGHT - cursor - 10.5
    canvas.setFillColor(DARK)
    canvas.setFont(bold_font, size)
    canvas.drawString(LEFT, baseline, title)
    canvas.setFillColor(MUTED)
    canvas.setFont(italic_font, size)
    canvas.drawRightString(RIGHT, baseline, status)
    return cursor + 15


def build_resume(output_path: Path) -> None:
    regular, bold, italic, _ = register_fonts()
    canvas = Canvas(str(output_path), pagesize=letter, pageCompression=1)
    canvas.setTitle("Manish Gowda T - Resume")
    canvas.setAuthor("Manish Gowda T")
    canvas.setSubject("Full Stack Developer Resume")

    # Header
    canvas.setFillColor(DARK)
    canvas.setFont(bold, 23)
    canvas.drawCentredString(PAGE_WIDTH / 2, PAGE_HEIGHT - 48, RESUME["name"])
    canvas.setFillColor(MUTED)
    canvas.setFont(regular, 9)
    canvas.drawCentredString(PAGE_WIDTH / 2, PAGE_HEIGHT - 65, RESUME["contact"])
    cursor = 68

    body = paragraph_style(regular)
    skills_style = paragraph_style(regular)
    small_body = paragraph_style(regular)
    project_stack_style = paragraph_style(italic, size=10, leading=11.5, color=MUTED)

    cursor = draw_section(canvas, "Professional Summary", cursor, bold)
    cursor = draw_paragraph(canvas, escape(RESUME["summary"]), cursor, CONTENT_WIDTH, body) + 1

    cursor = draw_section(canvas, "Technical Skills", cursor, bold)
    for label, value in RESUME["skills"]:
        cursor = draw_paragraph(canvas, f"<b>{escape(label)}:</b> {escape(value)}", cursor, CONTENT_WIDTH, skills_style) + 1.2

    cursor = draw_section(canvas, "Internship", cursor, bold)
    cursor = draw_title_row(canvas, RESUME["internship"]["title"], RESUME["internship"]["status"], cursor, bold, italic)
    for item in RESUME["internship"]["bullets"]:
        cursor = draw_bullet(canvas, escape(item), cursor, small_body)

    cursor = draw_section(canvas, "Projects", cursor, bold)
    for project in RESUME["projects"]:
        cursor = draw_title_row(canvas, project["title"], project["status"], cursor, bold, italic)
        cursor = draw_paragraph(canvas, escape(project["stack"]), cursor, CONTENT_WIDTH, project_stack_style) + 1.1
        for item in project["bullets"]:
            cursor = draw_bullet(canvas, escape(item), cursor, small_body)
        cursor += 2.2

    cursor = draw_section(canvas, "Certifications & Achievements", cursor, bold)
    for item in RESUME["certifications"]:
        cursor = draw_bullet(canvas, item, cursor, skills_style)

    cursor = draw_section(canvas, "Education", cursor, bold)
    for item in RESUME["education"]:
        # draw_title_row uses Canvas.drawString (not ReportLab's XML Paragraph),
        # so keep these values as plain text instead of XML-escaping ampersands.
        cursor = draw_title_row(canvas, item["title"], item["date"], cursor, bold, italic)
        cursor = draw_paragraph(canvas, escape(item["detail"]), cursor, CONTENT_WIDTH, paragraph_style(regular, color=MUTED)) + 3

    if cursor > PAGE_HEIGHT - LEFT:
        raise ValueError(f"Resume content would exceed the page bottom (cursor={cursor:.1f} pt). Reduce spacing or copy.")
    canvas.save()
    print(f"Generated: {output_path}")


def main() -> None:
    project_root = Path(__file__).resolve().parents[1]
    default_output = project_root / "output" / "pdf" / "Manish_Gowda_Resume_LexDraft.pdf"
    parser = argparse.ArgumentParser(description="Generate the editable Manish Gowda T resume PDF.")
    parser.add_argument("--output", type=Path, default=default_output, help="PDF output path (defaults to output/pdf in this project).")
    args = parser.parse_args()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    build_resume(args.output.resolve())


if __name__ == "__main__":
    main()
