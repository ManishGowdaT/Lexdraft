import { describe, expect, it } from 'vitest';
import { validateManualDocxPackage } from '../../shared/manualDocx';
import { hydrateManualDocxValues, mappedSelectionText, normalizeManualDocxFieldType, renderDocxHtml, type ManualDocxSourceMapping } from '../../src/components/templates/ManualDocxTemplateCreator';

const fields = [{
  id: 'field-1', key: 'party_address', label: 'Party address', type: 'multiline' as const,
  required: false, sourceText: 'Original address', sourceMappings: [],
}];

describe('manual DOCX package validation', () => {
  const entries = ['[Content_Types].xml', 'word/document.xml', 'word/_rels/document.xml.rels'];
  it('accepts a valid DOCX package', () => expect(validateManualDocxPackage('agreement.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 100, entries, 1000)).toBeNull());
  it('rejects wrong type, missing parts, unsafe paths, and oversized packages', () => {
    expect(validateManualDocxPackage('agreement.pdf', 'application/pdf', 100, entries, 1000)).toContain('DOCX');
    expect(validateManualDocxPackage('agreement.docx', '', 100, ['word/document.xml'], 1000)).toContain('missing');
    expect(validateManualDocxPackage('agreement.docx', '', 100, [...entries, '../secret'], 1000)).toContain('unsafe');
    expect(validateManualDocxPackage('agreement.docx', '', 100, entries, 101 * 1024 * 1024)).toContain('large');
  });

  it('replaces every token in-flow and shows an empty placeholder before entry', () => {
    expect(renderDocxHtml('<p>A {{party_address}} B {{party_address}}</p>', fields, {}))
      .toBe('<p>A <span class="text-slate-400 italic">[Party address]</span> B <span class="text-slate-400 italic">[Party address]</span></p>');
  });

  it('preserves multiline values while escaping HTML-sensitive input', () => {
    expect(renderDocxHtml('<p>{{party_address}}</p>', fields, { party_address: 'Line one\nLine <two>' }))
      .toBe('<p>Line one\nLine &lt;two&gt;</p>');
  });

  it('rebinds saved values to the hydrated field keys for live repeated replacement', () => {
    const hydrated = hydrateManualDocxValues([{ ...fields[0], key: 'saved_address' }], { saved_address: 'New address', stale_key: 'must not render' });
    expect(renderDocxHtml('<p>{{saved_address}} / {{saved_address}}</p>', [{ ...fields[0], key: 'saved_address' }], hydrated)).toBe('<p>New address / New address</p>');
    expect(hydrated).toEqual({ saved_address: 'New address' });
  });

  it('updates legacy persisted placeholder spans through the shared live preview path', () => {
    const field = { ...fields[0], key: 'date', label: 'Date', type: 'date' as const };
    expect(renderDocxHtml('<p><span class="text-slate-400 italic">[Date]</span></p>', [field], { date: '20 Jan' }))
      .toBe('<p>20 Jan</p>');
  });

  it('updates legacy persisted placeholder spans through the shared live preview path', () => {
    const field = { ...fields[0], key: 'date', label: 'Date', type: 'date' as const };
    expect(renderDocxHtml('<p><span class="text-slate-400 italic">[Date]</span></p>', [field], { date: '20 Jan' }))
      .toBe('<p>20 Jan</p>');
  });

  it('normalizes persisted field types so every supported type uses the shared binding path', () => {
    expect(['TEXT', 'MULTILINE', 'DATE', 'NUMBER', 'CURRENCY', 'SELECT', 'ADDRESS'].map(normalizeManualDocxFieldType))
      .toEqual(['text', 'multiline', 'date', 'number', 'currency', 'select', 'address']);
    expect(normalizeManualDocxFieldType('unknown')).toBe('text');
  });

  it('keeps the complete final word and punctuation across multiple runs', () => {
    const nodes = [
      { dataset: { sourcePart: 'document', paragraphId: 'p-1', runId: 'r-1-0' }, textContent: 'Sy.No.63, measuring 3 Acres 20 ' },
      { dataset: { sourcePart: 'document', paragraphId: 'p-1', runId: 'r-1-1' }, textContent: 'Guntas of land, situated at Lakkenahalli Village, Solur Hobli, Magadi Taluk, Ramanagara District,' },
    ];
    const root = { querySelectorAll: () => nodes } as unknown as ParentNode;
    const mappings: ManualDocxSourceMapping[] = nodes.map((node) => ({ ...node.dataset, startOffset: 0, endOffset: node.textContent.length }));
    expect(mappedSelectionText(root, mappings)).toBe('Sy.No.63, measuring 3 Acres 20 Guntas of land, situated at Lakkenahalli Village, Solur Hobli, Magadi Taluk, Ramanagara District,');
  });

  it('preserves paragraph breaks but does not pull text from the next paragraph', () => {
    const nodes = [
      { dataset: { sourcePart: 'document', paragraphId: 'p-1', runId: 'r-1-0' }, textContent: 'First line' },
      { dataset: { sourcePart: 'document', paragraphId: 'p-2', runId: 'r-2-0' }, textContent: 'Second line,' },
      { dataset: { sourcePart: 'document', paragraphId: 'p-3', runId: 'r-3-0' }, textContent: 'Unselected next paragraph' },
    ];
    const root = { querySelectorAll: () => nodes } as unknown as ParentNode;
    const mappings: ManualDocxSourceMapping[] = nodes.slice(0, 2).map((node) => ({ ...node.dataset, startOffset: 0, endOffset: node.textContent.length }));
    expect(mappedSelectionText(root, mappings)).toBe('First line\nSecond line,');
  });

  it('isolates table-cell/source-part mappings', () => {
    const nodes = [
      { dataset: { sourcePart: 'table-cell-a', paragraphId: 'p-1', runId: 'r-1-0' }, textContent: 'Selected cell text,' },
      { dataset: { sourcePart: 'table-cell-b', paragraphId: 'p-1', runId: 'r-1-0' }, textContent: 'Adjacent cell text,' },
    ];
    const root = { querySelectorAll: () => nodes } as unknown as ParentNode;
    expect(mappedSelectionText(root, [{ sourcePart: 'table-cell-a', paragraphId: 'p-1', runId: 'r-1-0', startOffset: 0, endOffset: 19 }])).toBe('Selected cell text,');
  });
});
