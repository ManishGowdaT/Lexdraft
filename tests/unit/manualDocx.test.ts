import { describe, expect, it } from 'vitest';
import { validateManualDocxPackage } from '../../shared/manualDocx';
import { elementsByLocalName, hydrateManualDocxValues, mappedSelectionText, normalizeManualDocxFieldType, renderDocxHtml, type ManualDocxSourceMapping } from '../../src/components/templates/ManualDocxTemplateCreator';
import { replaceMappedTexts } from '../../server/src/services/manualDocxGeneration.service';
import { normalizeManualDocxModel } from '../../server/src/services/manualDocxPersistence.service';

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

  it('uses empty formatting collections when optional Word XML nodes are absent', () => {
    expect(elementsByLocalName(undefined, ['pPr', 'pStyle', 'rPr', 'spacing', 'ind', 'jc', 'numPr', 'tabs'])).toEqual([]);
    expect(mappedSelectionText(undefined, [])).toBe('');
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

  it('preserves occurrence IDs when normalizing a saved Manual DOCX model', () => {
    const model = normalizeManualDocxModel([
      { ...fields[0], sourceMappings: [{ sourcePart: 'word/document.xml', paragraphId: 'p-0', runId: 'r-0-0', startOffset: 0, endOffset: 4, occurrenceId: 'occurrence-1' }] },
    ], [{ html: '<p>{{saved_address}}</p>', text: 'saved_address', sourcePart: 'word/document.xml' }], undefined);
    expect(model.fields[0].sourceMappings[0].occurrenceId).toBe('occurrence-1');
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

  it('inserts a multiline field once across mapped paragraphs', () => {
    const xml = '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'
      + '<w:p><w:r><w:t>Owner line one</w:t></w:r></w:p>'
      + '<w:p><w:r><w:t>Owner line two</w:t></w:r></w:p>'
      + '</w:body></w:document>';
    const mappings = [0, 1].map((paragraph) => ({ sourcePart: 'word/document.xml', paragraphId: `p-${paragraph}`, runId: `r-${paragraph}-0`, startOffset: 0, endOffset: 14 }));
    const result = replaceMappedTexts(xml, [{ fieldKey: 'owner', mappings, value: 'Bengaluru' }]);
    expect((result.match(/Bengaluru/g) || []).length).toBe(1);
    expect(result).not.toContain('Owner line one');
    expect(result).not.toContain('Owner line two');
  });

  it('applies multiple fields from original offsets without cross-field corruption', () => {
    const xml = '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'
      + '<w:p><w:r><w:t>First source</w:t></w:r><w:r><w:t>Second source</w:t></w:r></w:p>'
      + '</w:body></w:document>';
    const result = replaceMappedTexts(xml, [
      { fieldKey: 'first', mappings: [{ sourcePart: 'word/document.xml', paragraphId: 'p-0', runId: 'r-0-0', startOffset: 0, endOffset: 12 }], value: 'A much longer first value' },
      { fieldKey: 'second', mappings: [{ sourcePart: 'word/document.xml', paragraphId: 'p-0', runId: 'r-0-1', startOffset: 0, endOffset: 13 }], value: 'B' },
    ]);
    expect(result).toContain('A much longer first value');
    expect(result).toContain('>B</w:t>');
    expect(result).not.toContain('First source');
    expect(result).not.toContain('Second source');
  });
});
