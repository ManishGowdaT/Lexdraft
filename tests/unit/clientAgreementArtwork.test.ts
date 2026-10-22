import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AgreementArtwork } from '../../src/components/client/AgreementArtwork';

describe('decorative agreement covers', () => {
  for (const [title, motif] of [['Rental Agreement', 'property'], ['Trust Deed', 'trust'], ['Gift Deed', 'gift'], ['Will', 'legacy'], ['Special Power of Attorney', 'authority'], ['Custom service', 'folio']]) {
    it(`uses ${motif} decoration for ${title} without exposing a legal preview`, () => {
      const html = renderToStaticMarkup(createElement(AgreementArtwork, { title }));
      expect(html).toContain(`agreement-art-${motif}`);
      expect(html).toContain('aria-hidden="true"');
      expect(html).not.toContain('<image');
      expect(html).not.toContain('<a ');
      expect(html).not.toContain(title);
    });
  }
});
