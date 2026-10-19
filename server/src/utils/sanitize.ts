import DOMPurify from 'isomorphic-dompurify';
import { isCanonicalWizardHtml, type CanonicalWizardHtmlPolicy } from '../../../shared/leaseAgreementStyles';

const ALLOWED_CSS_PROPERTIES = [
  'width', 'min-width',
  'border', 'border-collapse', 'border-color', 'border-style', 'border-width',
  'margin', 'margin-top', 'margin-bottom', 'margin-left', 'margin-right',
  'padding', 'padding-top', 'padding-bottom', 'padding-left', 'padding-right',
  'font-weight', 'font-style', 'text-decoration', 'text-align', 'line-height',
  'font-family', 'font-size', 'text-indent', 'vertical-align', 'letter-spacing',
  'page-break-before', 'page-break-after', 'page-break-inside', 'break-before', 'break-after', 'break-inside',
  'color', 'background-color'
];

DOMPurify.addHook('uponSanitizeAttribute', (_node, data) => {
  if (data.attrName === 'style') {
    const styles = data.attrValue.split(';');
    const cleanedStyles = styles
      .map(s => {
        const parts = s.split(':');
        if (parts.length < 2) return '';
        const property = parts[0].trim().toLowerCase();
        const value = parts.slice(1).join(':').trim();
        if (ALLOWED_CSS_PROPERTIES.includes(property)) {
          return `${property}: ${value}`;
        }
        return '';
      })
      .filter(Boolean);
    data.attrValue = cleanedStyles.join('; ');
  }
});

export const sanitizeHtml = (html: string): string => {
  if (!html) return '';
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      'p', 'strong', 'em', 'ul', 'ol', 'li', 'table', 'thead', 'tbody', 'tr', 'th', 'td',
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'br', 'span', 'div', 'section', 'main', 'b', 'i', 'u', 's', 'sub', 'sup'
    ],
    ALLOWED_ATTR: ['class', 'style', 'colspan', 'rowspan', 'start', 'value']
  }) as string;
};

/**
 * Agreement of Sale is persisted as a complete, self-contained HTML document.
 * Its DOCX-derived layout lives in the document-level <style> element, so the
 * generic fragment sanitizer must not be used for this template.  Keep the
 * same XSS protections while preserving the canonical document shell and CSS.
 */
export const sanitizeAgreementOfSaleHtml = (html: string): string => {
  if (!html) return '';
  // DOMPurify intentionally drops stylesheet contents in whole-document mode
  // even when <style> is allow-listed. Extract the known document stylesheet,
  // sanitize the DOM shell, then put the stylesheet back into the sanitized
  // <head>. The compiler emits this stylesheet; user values are HTML-escaped.
  const styleMatch = html.match(/<style\b[^>]*>([\s\S]*?)<\/style>/i);
  const stylesheet = styleMatch?.[1]?.replace(/<\/?(?:style|script)\b[^>]*>/gi, '') || '';
  const sanitized = DOMPurify.sanitize(html, {
    WHOLE_DOCUMENT: true,
    ALLOW_DATA_ATTR: true,
    ALLOWED_TAGS: [
      'html', 'head', 'meta', 'title', 'body', 'main',
      'p', 'strong', 'em', 'u', 's', 'ul', 'ol', 'li', 'table', 'thead', 'tbody', 'tr', 'th', 'td',
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'br', 'span', 'div'
    ],
    ALLOWED_ATTR: ['class', 'style', 'data-agreement-template', 'data-field']
  }) as string;
  if (!stylesheet) return sanitized;
  const styleTag = `<style>${stylesheet}</style>`;
  return sanitized.includes('</head>')
    ? sanitized.replace('</head>', `${styleTag}</head>`)
    : sanitized.replace(/<body\b/i, `${styleTag}<body`);
};

/** Preserve the complete Release Deed document shell and stylesheet. */
export const sanitizeReleaseDeedHtml = (html: string): string => {
  if (!html) return '';
  const styleMatch = html.match(/<style\b[^>]*>([\s\S]*?)<\/style>/i);
  const stylesheet = styleMatch?.[1]?.replace(/<\/?(?:style|script)\b[^>]*>/gi, '') || '';
  const sanitized = DOMPurify.sanitize(html, {
    WHOLE_DOCUMENT: true,
    ALLOW_DATA_ATTR: true,
    ALLOWED_TAGS: [
      'html', 'head', 'meta', 'title', 'body', 'main',
      'p', 'strong', 'em', 'u', 's', 'ul', 'ol', 'li', 'table', 'thead', 'tbody', 'tr', 'th', 'td',
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'br', 'span', 'div'
    ],
    ALLOWED_ATTR: ['class', 'style', 'data-release-deed-template', 'data-section', 'data-field']
  }) as string;
  if (!stylesheet) return sanitized;
  const styleTag = `<style>${stylesheet}</style>`;
  return sanitized.includes('</head>')
    ? sanitized.replace('</head>', `${styleTag}</head>`)
    : sanitized.replace(/<body\b/i, `${styleTag}<body`);
};

/** Preserve a canonical wizard document shell only with its exact trusted stylesheet. */
export const sanitizeCanonicalWizardHtml = (html: string, policy: CanonicalWizardHtmlPolicy): string => {
  if (!html) return '';
  if (!isCanonicalWizardHtml(html, policy)) return sanitizeHtml(html);

  const sanitized = DOMPurify.sanitize(html, {
    WHOLE_DOCUMENT: true,
    ALLOW_DATA_ATTR: false,
    ALLOWED_TAGS: [
      'html', 'head', 'meta', 'title', 'body', 'main', 'section',
      'p', 'strong', 'em', 'u', 's', 'ul', 'ol', 'li', 'table', 'thead', 'tbody', 'tr', 'th', 'td',
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'br', 'span', 'div'
    ],
    ALLOWED_ATTR: ['charset', 'name', 'content', 'class', 'data-field', policy.markerAttribute],
  }) as string;

  // The input stylesheet is accepted only when byte-equivalent to the compiler CSS;
  // insert that trusted constant after DOMPurify strips style element contents.
  const trustedStyleTag = `<style>${policy.trustedStylesheet}</style>`;
  return sanitized.includes('</head>')
    ? sanitized.replace('</head>', `${trustedStyleTag}</head>`)
    : sanitized;
};

/** Preserve the compiled Gift Deed shell and CSS while stripping active content. */
export const sanitizeGiftDeedHtml = (html: string): string => {
  if (!html) return '';
  const styleMatch = html.match(/<style\b[^>]*>([\s\S]*?)<\/style>/i);
  const stylesheet = styleMatch?.[1]?.replace(/<\/?(?:style|script)\b[^>]*>/gi, '') || '';
  const sanitized = DOMPurify.sanitize(html, {
    WHOLE_DOCUMENT: true, ALLOW_DATA_ATTR: true,
    ALLOWED_TAGS: ['html', 'head', 'meta', 'title', 'body', 'main', 'p', 'strong', 'em', 'u', 's', 'ul', 'ol', 'li', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'br', 'span', 'div'],
    ALLOWED_ATTR: ['class', 'style', 'data-gift-deed-template', 'data-field'],
  }) as string;
  if (!stylesheet) return sanitized;
  const styleTag = `<style>${stylesheet}</style>`;
  return sanitized.includes('</head>') ? sanitized.replace('</head>', `${styleTag}</head>`) : sanitized.replace(/<body\b/i, `${styleTag}<body`);
};

/** Preserve the canonical SPA HTML document shell and compiler stylesheet. */
export const sanitizeSpecialPowerOfAttorneyHtml = (html: string): string => {
  if (!html) return '';
  const styleMatch = html.match(/<style\b[^>]*>([\s\S]*?)<\/style>/i);
  const stylesheet = styleMatch?.[1]?.replace(/<\/?(?:style|script)\b[^>]*>/gi, '') || '';
  const sanitized = DOMPurify.sanitize(html, {
    WHOLE_DOCUMENT: true,
    ALLOW_DATA_ATTR: true,
    ALLOWED_TAGS: ['html', 'head', 'meta', 'title', 'body', 'main', 'section', 'p', 'strong', 'em', 'u', 's', 'ul', 'ol', 'li', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'br', 'span', 'div'],
    ALLOWED_ATTR: ['class', 'style', 'aria-label', 'data-special-power-of-attorney', 'data-field'],
  }) as string;
  if (!stylesheet) return sanitized;
  const styleTag = `<style>${stylesheet}</style>`;
  return sanitized.includes('</head>') ? sanitized.replace('</head>', `${styleTag}</head>`) : sanitized.replace(/<body\b/i, `${styleTag}<body`);
};
