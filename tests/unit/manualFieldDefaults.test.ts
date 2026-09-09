import { describe, expect, it } from 'vitest';
import { inferFieldDefaults, makeSafeKey } from '../../src/components/templates/ManualPdfTemplateCreator';

const selection = (selectedText: string, lineRects = 1) => ({ page: 1, pageWidth: 600, pageHeight: 800, x: 10, y: 10, width: 100, height: 20, top: 10, left: 10, selectedText, spanIds: ['span'], lineRects: Array.from({ length: lineRects }, () => ({ x: 10, y: 10, width: 100, height: 10, text: selectedText, spanId: 'span' })) });

describe('manual field smart defaults', () => {
  it('recognizes agreement dates', () => expect(inferFieldDefaults(selection('5th day of March, 2020')).type).toBe('date'));
  it('recognizes property descriptions as multiline', () => expect(inferFieldDefaults(selection('Survey No. 63, measuring land situated at Bengaluru')).type).toBe('multiline'));
  it('recognizes address blocks', () => expect(inferFieldDefaults(selection('Residing at Main Road, Bengaluru, District', 3)).type).toBe('address'));
  it('creates deterministic unique keys', () => expect(makeSafeKey('Agreement Date', [{ id: '1', key: 'agreement_date', label: '', type: 'text', section: '', actor: '', required: false, description: '', validation: '', options: [], occurrences: [] }])).toBe('agreement_date_2'));
});
