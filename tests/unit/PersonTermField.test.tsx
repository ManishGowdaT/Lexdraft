import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PersonTermField } from '../../src/components/agreements/PersonTermField';
import { PERSON_HONORIFIC_OPTIONS, RELATION_PREFIX_OPTIONS_DOTTED } from '../../src/config/agreements/personFieldOptions';

const inputClass = 'field';

describe('separate person term control', () => {
  it('renders a known honorific selection without combining the relationship prefix', () => {
    const markup = renderToStaticMarkup(<>
      <PersonTermField id="honorific" value="Sri." options={PERSON_HONORIFIC_OPTIONS} onChange={() => undefined} className={inputClass} />
      <PersonTermField id="relation-prefix" value="S/o." options={RELATION_PREFIX_OPTIONS_DOTTED} onChange={() => undefined} className={inputClass} />
      <span data-value="relation-name">T. Govindappa</span>
    </>);
    expect(markup).toContain('id="honorific"');
    expect(markup).toContain('id="relation-prefix"');
    expect(markup).toContain('data-value="relation-name">T. Govindappa');
    expect(markup).toContain('<option value="Sri." selected="">Sri.</option>');
    expect(markup).toContain('<option value="S/o." selected="">S/o.</option>');
  });

  it('shows a stored non-preset legacy value in the custom input without rewriting it', () => {
    const markup = renderToStaticMarkup(<PersonTermField
      id="honorific"
      value="Adv."
      options={PERSON_HONORIFIC_OPTIONS}
      onChange={() => undefined}
      className={inputClass}
    />);
    expect(markup).toContain('value="__person_term_custom__" selected=""');
    expect(markup).toContain('value="Adv."');
    expect(markup).toContain('Other / Custom');
  });
});
