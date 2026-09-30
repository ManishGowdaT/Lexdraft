import type { CanonicalWizardHtmlPolicy } from './leaseAgreementStyles';

/** Trusted, compiler-owned stylesheet for canonical Mortgage Deed HTML. */
export const MORTGAGE_DEED_CSS = `
*,*::before,*::after{box-sizing:border-box}
html{background:#e5e5e5;padding:20px 0;color:#111;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;font-family:"Bookman Old Style","Book Antiqua",Georgia,serif;font-size:11.5pt;line-height:1.65}
.mortgage-deed-page{width:210mm;min-height:297mm;margin:0 auto 20px;padding:20mm 22mm;background:#fff;box-shadow:0 2px 12px #0002}
.stamp-paper-space{display:flex;align-items:center;justify-content:center;width:100%;aspect-ratio:763 / 321;margin:0 0 24pt;border:1px solid #c8d0d8;color:#666;font:600 10pt Cambria,serif;text-align:center;page-break-inside:avoid;break-inside:avoid}
p{margin:0 0 8pt;text-align:justify;text-justify:inter-word}
.document-title{text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:14pt}
.party-block{margin:0 0 8pt 28mm;text-align:left}
.party-block p{text-align:left;text-justify:auto}
.address-line{margin:0;text-align:left;min-height:1.65em}
.boundary-block{break-inside:avoid;page-break-inside:avoid;margin:8pt 0 12pt 12mm}
.boundary-row{display:grid;grid-template-columns:30mm 4mm minmax(0,1fr);align-items:baseline;margin:0 0 7pt;text-align:left;break-inside:avoid;page-break-inside:avoid}
.boundary-label{grid-column:1}
.boundary-colon{grid-column:2;text-align:center}
.boundary-value{grid-column:3;display:block;margin:0;min-width:0;min-height:1.6em;overflow-wrap:anywhere}
.deed-heading,.schedule-heading,.witness-heading{text-align:center;font-weight:bold;margin:14pt 0}
.witness-row{text-align:left;text-justify:auto}
.schedule-subheading{text-align:center;margin-bottom:8pt}
.draft-var{font-weight:bold;overflow-wrap:anywhere}
.draft-var.field-empty{display:inline-block;min-width:18mm;border-bottom:1px solid #777;font-weight:normal;vertical-align:baseline}
@page{size:A4;margin:20mm}
@media print{html{padding:0;background:white}.mortgage-deed-page{width:auto;min-height:0;margin:0;padding:0;box-shadow:none;break-after:page;page-break-after:always}.mortgage-deed-page:last-child{break-after:auto;page-break-after:auto}}
`;

export const MORTGAGE_DEED_HTML_POLICY: CanonicalWizardHtmlPolicy = {
  markerAttribute: 'data-mortgage-deed-template',
  markerValue: 'simple-mortgage-deed',
  trustedStylesheet: MORTGAGE_DEED_CSS,
};
