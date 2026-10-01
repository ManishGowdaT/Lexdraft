/** Trusted, compiler-owned stylesheet for the canonical Lease Agreement HTML. */
export const LEASE_AGREEMENT_CSS = `
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
html{background:#d0d0d0;padding:24px 0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;background:transparent}
.page{width:8.268in;max-width:8.268in;min-height:11.693in;margin:0 auto;padding:.793in .784in .805in .787in;background:#fff;box-shadow:0 2px 18px rgba(0,0,0,.18);font-family:"Bookman Old Style","Book Antiqua",Georgia,serif;font-size:12pt;color:#000;line-height:1.75}
.stamp-paper-space{display:flex;align-items:center;justify-content:center;width:100%;aspect-ratio:763 / 321;margin:0 0 24pt;border:1px solid #c8d0d8;color:#666;font:600 10pt Cambria,serif;text-align:center;page-break-inside:avoid;break-inside:avoid}
p{margin:0}.doc-title{text-align:center;font-size:12pt;font-weight:700;text-decoration:underline;margin-bottom:.133in;line-height:1.85}.lead,.whereas,.clause,.schedule-desc{text-align:justify;text-justify:inter-word;line-height:1.75;margin-bottom:6pt}.party-name,.party-detail{margin-left:.25in;text-align:left;line-height:1.7;margin-bottom:2pt}.party-name{font-weight:700}.hereinafter{line-height:1.75;margin:.133in 0}.party-divider{font-weight:700;margin:.133in 0}.section-heading,.schedule-title{font-weight:700;line-height:1.85;margin-top:.133in;margin-bottom:.133in}.schedule-title{text-align:center;text-decoration:underline}.clause-number{display:inline-block;min-width:.35in}.payment-line{margin-left:.35in;line-height:1.7;margin-bottom:3pt}.schedule-boundary,.witness-item,.signature-line{line-height:1.75;margin-bottom:4pt}.witness-label,.signature-heading{font-weight:700;line-height:1.85;margin-top:.133in;margin-bottom:4pt}.signature-heading{text-align:center}.signature-line{text-align:center;letter-spacing:.06em}.draft-var{font-weight:700}.draft-var.field-empty{display:inline-block;min-width:.55in;border-bottom:1px solid #aaa;font-weight:normal}.custom-clause-text{white-space:pre-wrap}.schedule-desc{margin-bottom:4pt}@page{size:A4;margin:20mm}@media print{html,body{background:#fff;padding:0}.page{box-shadow:none;margin:0;width:auto;max-width:none;min-height:0;padding:0}}
`;

export interface CanonicalWizardHtmlPolicy {
  markerAttribute: `data-${string}`;
  markerValue: string;
  trustedStylesheet: string;
}

export const LEASE_AGREEMENT_HTML_POLICY: CanonicalWizardHtmlPolicy = {
  markerAttribute: 'data-lease-agreement-template',
  markerValue: 'lease-agreement',
  trustedStylesheet: LEASE_AGREEMENT_CSS,
};

/** Trusted, compiler-owned stylesheet for canonical Will HTML. */
export const WILL_CSS = `
*{box-sizing:border-box}html,body{margin:0;padding:0;background:#fff;color:#111}
body{font-family:"Times New Roman",Times,serif;font-size:12pt;line-height:1.55}
.will-document{width:100%;max-width:210mm;margin:0 auto;padding:20mm}
.stamp-paper-space{display:flex;align-items:center;justify-content:center;width:100%;aspect-ratio:763 / 321;margin:0 0 24pt;border:1px solid #c8d0d8;color:#666;font:600 10pt Cambria,serif;text-align:center;page-break-inside:avoid;break-inside:avoid}
.will-title{text-align:center;font-size:14pt;font-weight:700;margin:0 0 18pt}
.will-paragraph,.beneficiary,.recital,.schedule-description,.boundary,.attestation{margin:0 0 9pt;text-align:justify;white-space:normal}
.beneficiary{padding-left:18pt;text-indent:-18pt}
.section-heading{text-align:center;font-weight:700;margin:16pt 0 10pt}
.witness-name{text-align:left;margin:0 0 9pt}
.draft-var{font-weight:700;white-space:pre-wrap}
.draft-var.field-empty{display:inline-block;min-width:.55in;border-bottom:1px solid #aaa;font-weight:400}
.will-fixed{font-weight:400}
@page{size:A4;margin:0}
@media print{html,body{background:#fff}.will-document{margin:0;padding:20mm;max-width:none}}
`;

export const WILL_HTML_POLICY: CanonicalWizardHtmlPolicy = {
  markerAttribute: 'data-will-template',
  markerValue: 'will',
  trustedStylesheet: WILL_CSS,
};

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Require the exact compiler-owned shell and stylesheet before canonical handling. */
export const isCanonicalWizardHtml = (html: unknown, policy: CanonicalWizardHtmlPolicy): html is string => {
  if (typeof html !== 'string' || !html.trim()) return false;
  const marker = new RegExp(
    `<[a-z][a-z0-9:-]*\\b[^>]*\\b${escapeRegExp(policy.markerAttribute)}\\s*=\\s*(['"])${escapeRegExp(policy.markerValue)}\\1[^>]*>`,
    'i',
  );
  const stylesheet = html.match(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/i)?.[1];
  return /<html\b/i.test(html) && /<head\b/i.test(html) && /<body\b/i.test(html) &&
    marker.test(html) && typeof stylesheet === 'string' && stylesheet.trim() === policy.trustedStylesheet.trim();
};
