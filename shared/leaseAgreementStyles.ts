/** Trusted, compiler-owned stylesheet for the canonical Lease Agreement HTML. */
export const LEASE_AGREEMENT_CSS = `
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
html{background:#d0d0d0;padding:24px 0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;background:transparent}
.page{width:8.268in;max-width:8.268in;min-height:11.693in;margin:0 auto;padding:.793in .784in .805in .787in;background:#fff;box-shadow:0 2px 18px rgba(0,0,0,.18);font-family:"Bookman Old Style","Book Antiqua",Georgia,serif;font-size:12pt;color:#000;line-height:1.75}
p{margin:0}.doc-title{text-align:center;font-size:12pt;font-weight:700;text-decoration:underline;margin-bottom:.133in;line-height:1.85}.lead,.whereas,.clause,.schedule-desc{text-align:justify;text-justify:inter-word;line-height:1.75;margin-bottom:6pt}.party-name,.party-detail{margin-left:.25in;text-align:left;line-height:1.7;margin-bottom:2pt}.party-name{font-weight:700}.hereinafter{line-height:1.75;margin:.133in 0}.party-divider{font-weight:700;margin:.133in 0}.section-heading,.schedule-title{font-weight:700;line-height:1.85;margin-top:.133in;margin-bottom:.133in}.schedule-title{text-align:center;text-decoration:underline}.clause-number{display:inline-block;min-width:.35in}.payment-line{margin-left:.35in;line-height:1.7;margin-bottom:3pt}.schedule-boundary,.witness-item,.signature-line{line-height:1.75;margin-bottom:4pt}.witness-label,.signature-heading{font-weight:700;line-height:1.85;margin-top:.133in;margin-bottom:4pt}.signature-heading{text-align:center}.signature-line{text-align:center;letter-spacing:.06em}.draft-var{font-weight:700}.draft-var.field-empty{display:inline-block;min-width:.55in;border-bottom:1px solid #aaa;font-weight:normal}.schedule-desc{margin-bottom:4pt}@page{size:A4;margin:20mm}@media print{html,body{background:#fff;padding:0}.page{box-shadow:none;margin:0;width:auto;max-width:none;min-height:0;padding:0}}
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

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Require the exact compiler-owned shell and stylesheet before canonical handling. */
export const isCanonicalWizardHtml = (html: unknown, policy: CanonicalWizardHtmlPolicy): html is string => {
  if (typeof html !== 'string' || !html.trim()) return false;
  const marker = new RegExp(
    `<div\\b[^>]*\\b${escapeRegExp(policy.markerAttribute)}\\s*=\\s*(['"])${escapeRegExp(policy.markerValue)}\\1[^>]*>`,
    'i',
  );
  const stylesheet = html.match(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/i)?.[1];
  return /<html\b/i.test(html) && /<head\b/i.test(html) && /<body\b/i.test(html) &&
    marker.test(html) && typeof stylesheet === 'string' && stylesheet.trim() === policy.trustedStylesheet.trim();
};
