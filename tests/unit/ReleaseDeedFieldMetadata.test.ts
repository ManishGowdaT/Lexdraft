import { describe, expect, it } from 'vitest';
import {
  filterTranslatableFields,
  getFieldPolicy,
  isFieldTranslatable,
} from '../../shared/localization/fieldMetadata';

describe('Release Deed field translation policy', () => {
  it('resolves both flattened and compiler repeater key conventions', () => {
    expect(getFieldPolicy('tpl_release_deed', 'releasors__0__name')).toBe('transliterate');
    expect(getFieldPolicy('tpl_release_deed', 'releasors.0.name')).toBe('transliterate');
    expect(getFieldPolicy('tpl_release_deed', 'releasors__1__address')).toBe('translate');
    expect(getFieldPolicy('tpl_release_deed', 'releasors.1.address')).toBe('translate');
  });

  it('fails closed for unknown fields and preserves controlled tokens', () => {
    expect(getFieldPolicy('tpl_release_deed', 'unknownField')).toBe('preserve');
    expect(getFieldPolicy('tpl_release_deed', 'releaseeRelationPrefix')).toBe('preserve');
    expect(isFieldTranslatable('tpl_release_deed', 'releasors__0__id')).toBe(false);
  });

  it('filters only approved populated fields', () => {
    expect(filterTranslatableFields('tpl_release_deed', {
      'releasors__0__name': 'Ravi Kumar',
      'releasors__0__address': 'Bengaluru',
      releaseeRelationPrefix: 'S/o',
      monetaryAmount: '100000',
      unknownField: 'must stay out',
    })).toEqual({
      'releasors__0__name': 'Ravi Kumar',
      'releasors__0__address': 'Bengaluru',
    });
  });
});
