from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.section import WD_SECTION
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.enum.style import WD_STYLE_TYPE
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from pathlib import Path

out = Path(r'C:\Users\Manish gowda\OneDrive\Desktop\LexDraft\Supabase_Database_Dump_and_Restore_Guide.docx')
doc = Document()
sec = doc.sections[0]
sec.top_margin = Inches(.68); sec.bottom_margin = Inches(.68); sec.left_margin = Inches(.78); sec.right_margin = Inches(.78)
styles = doc.styles
styles['Normal'].font.name='Aptos'; styles['Normal'].font.size=Pt(10); styles['Normal'].font.color.rgb=RGBColor(35,45,58)
styles['Normal'].paragraph_format.space_after=Pt(6)
for n,size in [('Title',25),('Heading 1',16),('Heading 2',12)]:
    s=styles[n]; s.font.name='Aptos Display' if n!='Heading 2' else 'Aptos'; s.font.size=Pt(size); s.font.bold=True; s.font.color.rgb=RGBColor(0,0,0); s.paragraph_format.space_before=Pt(12 if n!='Title' else 0); s.paragraph_format.space_after=Pt(5)
if 'Code Block' not in styles:
    s=styles.add_style('Code Block',WD_STYLE_TYPE.PARAGRAPH)
else: s=styles['Code Block']
s.font.name='Consolas'; s.font.size=Pt(8.5); s.font.color.rgb=RGBColor(25,40,55); s.paragraph_format.left_indent=Inches(.15); s.paragraph_format.right_indent=Inches(.1); s.paragraph_format.space_before=Pt(2); s.paragraph_format.space_after=Pt(2); s.paragraph_format.line_spacing=1.0

def shade(paragraph, fill='F1F4F7'):
    pPr=paragraph._p.get_or_add_pPr(); shd=OxmlElement('w:shd'); shd.set(qn('w:fill'),fill); pPr.append(shd)

def para(text='', style=None, boldlead=None):
    p=doc.add_paragraph(style=style)
    if boldlead and text.startswith(boldlead):
        p.add_run(boldlead).bold=True; p.add_run(text[len(boldlead):])
    else: p.add_run(text)
    return p

def code(text):
    for line in text.strip('\n').splitlines():
        p=doc.add_paragraph(style='Code Block'); p.add_run(line); shade(p)

def bullet(text):
    return para(text,'List Bullet')

def num(text):
    return para(text,'List Number')

p=doc.add_paragraph(style='Title'); p.add_run('Supabase Database Dump and Restore Guide')
p=doc.add_paragraph(); r=p.add_run('Create one SQL file and import it into a new Supabase project'); r.font.size=Pt(12); r.font.color.rgb=RGBColor(77,94,112)
para('This guide explains why the export produced three files, how they form one ordered database dump, and how to restore that dump into a new Supabase project from Windows. The files are separate because roles, database structure, and table rows are different parts of a PostgreSQL backup. They can be assembled into one SQL script, but the content must stay in the correct order.')

h=doc.add_heading('1. Why the export has three files',level=1)
para('The Supabase CLI creates separate files so each backup layer can be managed and restored in the right sequence:')
for a,b in [('roles.sql','Database roles and role grants.'),('schema.sql','Database structure such as schemas, tables, indexes, functions, and policies included by the CLI.'),('data.sql','Rows from the included tables.')]:
    p=doc.add_paragraph(style='List Bullet'); p.add_run(a+' — ').bold=True; p.add_run(b)
para('These are three components of one logical database export, not three separate databases. Combining them in this order makes one SQL file: roles first, then schema, then data. The combined file shown in your screenshot is about 2.6 MB, which is consistent with the three source files, but file size alone does not prove that every object can be restored.')

h=doc.add_heading('2. Important scope check',level=1)
para('The Supabase CLI applies filters to avoid dumping Supabase-managed internal schemas. Its documented defaults exclude schemas such as auth and storage, as well as extension-managed schemas. Therefore, the three CLI files should be treated as a dump of the application database objects the CLI includes, not automatically as a complete copy of every Supabase service.')
para('In particular, Storage file contents are stored outside PostgreSQL and are not in this SQL dump. Auth users and other Auth-managed records may also be outside the CLI dump because auth is an excluded managed schema. Edge Functions, Auth provider settings, API keys, Realtime configuration, extension enablement, and project secrets require separate transfer or setup. If your instructor expects a complete Supabase project copy, confirm these items and export them separately.')
para('If you need all database schemas, including managed Supabase schemas, use an official downloadable full backup when your project and plan provide one, or follow Supabase’s supported migration path. Do not assume that a normal CLI dump contains Auth and Storage data.')

h=doc.add_heading('3. Prepare a single restore-ready SQL file',level=1)
para('The file made with the earlier copy command joins the three files. For a restore, Supabase’s migration guide recommends disabling triggers while loading data. Rebuild the combined file with a SET command between the schema and data sections so the import remains a single SQL file and follows the recommended order.')
para('Open PowerShell and run this from the folder that contains roles.sql, schema.sql, and data.sql. This writes database_dump.sql in that folder:')
code(r'''$folder = "$HOME\Desktop\supabase-dump"
$utf8 = [System.Text.UTF8Encoding]::new($false)
$writer = [System.IO.StreamWriter]::new("$folder\database_dump.sql", $false, $utf8)
try {
    foreach ($name in @('roles.sql', 'schema.sql')) {
        $reader = [System.IO.StreamReader]::new("$folder\$name")
        try { $writer.Write($reader.ReadToEnd()); $writer.WriteLine() }
        finally { $reader.Dispose() }
    }
    $writer.WriteLine('SET session_replication_role = replica;')
    $reader = [System.IO.StreamReader]::new("$folder\data.sql")
    try { $writer.Write($reader.ReadToEnd()) }
    finally { $reader.Dispose() }
}
finally { $writer.Dispose() }
Get-Item "$folder\database_dump.sql" | Select-Object Name, Length''')
para('The SET line is placed after schema creation and before row loading. It prevents triggers from firing during the import, which can otherwise cause problems such as encrypted values being processed twice. The dump may contain sensitive application data; store and send it privately.')

h=doc.add_heading('4. Restore into a new Supabase project',level=1)
num('Create a new Supabase project and wait until its database is ready. Restore into a new/empty project rather than over a database that already contains your tables.')
num('In the new project dashboard, select Connect and copy its Session pooler connection string. Use the NEW project connection string, not the source project string. Replace the password placeholder with the new project database password.')
num('Install PostgreSQL command-line tools on Windows if psql is not available. The PostgreSQL installer includes psql; after installation, open a new PowerShell window and check psql --version.')
num('In PowerShell, move to the dump folder and set the target connection string. Keep it private and do not paste it into a shared document or chat.')
code(r'''Set-Location "$HOME\Desktop\supabase-dump"
$targetDbUrl = "postgresql://postgres.YOUR_NEW_PROJECT_REF:YOUR_NEW_PASSWORD@YOUR_NEW_POOLER_HOST:5432/postgres"''')
num('Run the restore. Stop if PowerShell or psql reports an error; ON_ERROR_STOP makes psql stop at the first SQL error instead of continuing with a partial import.')
code(r'''psql --dbname="$targetDbUrl" --single-transaction --set ON_ERROR_STOP=on --file="database_dump.sql"''')
para('A successful run returns to the PowerShell prompt without an SQL error. The single transaction makes PostgreSQL roll back the import if an error occurs, rather than leaving a partially applied dump. Some role grants or owners from a managed Supabase source can be incompatible with a new project; if the restore stops on a role or permission error, keep the error text and follow Supabase’s troubleshooting guidance instead of deleting lines at random.')

h=doc.add_heading('5. Verify the restored database',level=1)
para('Connect to the new project in Supabase Studio and check that the expected application tables and policies are present. Compare row counts for important tables between the source and target. For a stronger check, restore to a disposable test project first and compare all expected table counts before calling the transfer complete.')
para('The source can continue receiving changes after the dump is taken. Those later writes are not in this snapshot. If the source is still active and the target must match it at handoff time, take a fresh dump after coordinating a brief write freeze or use a migration method designed to capture ongoing changes.')

h=doc.add_heading('6. What to send',level=1)
para('For the included PostgreSQL objects and rows, send the single file database_dump.sql. Do not send the database password or connection string. If a complete Supabase project copy is required, package separate Storage exports and document the project settings, Auth providers, Edge Functions, secrets, extensions, and Realtime configuration that must also be moved.')

h=doc.add_heading('Official references',level=1)
for label,url in [
('Supabase Backup and Restore using the CLI','https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore'),
('Supabase CLI db dump reference','https://supabase.com/docs/reference/cli/supabase-db-dump'),
('Supabase Database Backups','https://supabase.com/docs/guides/platform/backups')]:
    p=doc.add_paragraph(style='List Bullet'); p.add_run(label+': '); p.add_run(url)

# Footer page number field
for s in doc.sections:
    fp=s.footer.paragraphs[0]; fp.alignment=WD_ALIGN_PARAGRAPH.CENTER
    rr=fp.add_run('Supabase database transfer guide  |  '); rr.font.size=Pt(8); rr.font.color.rgb=RGBColor(110,120,130)
    fld=OxmlElement('w:fldSimple'); fld.set(qn('w:instr'),'PAGE'); fp._p.append(fld)

doc.core_properties.title='Supabase Database Dump and Restore Guide'
doc.core_properties.subject='Windows instructions for combining and restoring a Supabase database dump'
doc.core_properties.author=''
doc.save(out)
print(out)
