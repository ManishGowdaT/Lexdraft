import type { CanonicalWizardHtmlPolicy } from './leaseAgreementStyles';

/** Trusted stylesheet used by the Trust Deed compiler and canonical HTML sanitizer. */
export const TRUST_DEED_CSS = `
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
html{background:#d0d0d0;padding:24px 0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;background:transparent}
.page{width:8.268in;max-width:8.268in;min-height:11.693in;margin:0 auto;padding:.793in .784in .805in .8014in;background:#fff;box-shadow:0 2px 18px rgba(0,0,0,.18);font-family:"Bookman Old Style","Book Antiqua",Georgia,serif;font-size:12pt;color:#000;line-height:1.85}
.stamp-paper-space{display:flex;align-items:center;justify-content:center;width:100%;aspect-ratio:763 / 321;margin:0 0 24pt;border:1px solid #c8d0d8;color:#666;font:600 10pt Cambria,serif;text-align:center;page-break-inside:avoid;break-inside:avoid}
p{margin:0}.doc-title{text-align:center;font-size:12pt;font-weight:700;text-decoration:underline;margin-bottom:.44in;line-height:1.85}.lead,.recital,.clause,.static-clause{text-align:justify;text-justify:inter-word;line-height:1.817;margin-bottom:6pt}.by-label,.section-heading,.signature-heading{line-height:1.85;margin-top:.133in;margin-bottom:.133in}.by-label{line-height:1.15;margin-top:3.5pt;margin-bottom:2pt}.lead{line-height:1.15;margin-bottom:0}.party-number{line-height:1.15;margin-bottom:1pt}.party-number.first-author-number{margin-bottom:1.65pt}.party-name{margin:0 0 3pt;text-align:left;font-weight:700;line-height:1.15}.party-detail{margin:0 0 3pt;text-align:left;line-height:1.15}.party-detail.author-one-relation{margin-bottom:0}.party-detail.author-one-address{position:relative;top:-.65pt;margin-bottom:4pt}.party-detail.author-two-address{position:relative;top:-.65pt}.draft-var.author-address-one{display:inline-block;width:3.167in;min-width:3.167in;max-width:3.167in;vertical-align:baseline}.draft-var.author-address-two{display:inline-block;width:2.832in;min-width:2.832in;max-width:2.832in;margin-right:1.2pt;vertical-align:baseline}.section-heading{font-weight:700}.clause-number{display:inline-block;min-width:.35in}.signature-heading{text-align:center;font-weight:700}.signature-line{line-height:1.85;margin-bottom:4pt}.line-number{display:inline-block;min-width:.25in}.draft-var{font-weight:700}.draft-var.field-empty{display:inline-block;min-width:.55in;border-bottom:1px solid #aaa;font-weight:normal;height:1.3em;vertical-align:baseline}.office-address{white-space:normal}.signature-line .draft-var{min-width:2.2in}.field-active{background:rgba(99,102,241,.15);outline:2px solid rgba(99,102,241,.35);border-radius:2px}@page{size:A4;margin:20mm}@media print{html,body{background:#fff;padding:0}.page{box-shadow:none;margin:0;width:auto;max-width:none;min-height:0;padding:0 0 0 .014in}}
`;

export const TRUST_DEED_HTML_POLICY: CanonicalWizardHtmlPolicy = {
  markerAttribute: 'data-trust-deed-template',
  markerValue: 'trust-deed',
  trustedStylesheet: TRUST_DEED_CSS,
};
