import DOMPurify from 'isomorphic-dompurify';

const ALLOWED_CSS_PROPERTIES = [
  'width', 'min-width',
  'border', 'border-collapse', 'border-color', 'border-style', 'border-width',
  'margin', 'margin-top', 'margin-bottom', 'margin-left', 'margin-right',
  'padding', 'padding-top', 'padding-bottom', 'padding-left', 'padding-right',
  'font-weight', 'font-style', 'text-decoration', 'text-align', 'line-height',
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
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'br', 'span', 'div'
    ],
    ALLOWED_ATTR: ['class', 'style']
  }) as string;
};
