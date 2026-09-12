import { describe, expect, it } from 'vitest';
import { replaceMappedText, replaceMappedTexts } from '../../server/src/services/manualDocxGeneration.service';

const xml = '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Agreement date</w:t></w:r><w:r><w:t> by and between</w:t></w:r></w:p></w:body></w:document>';

describe('manual DOCX OOXML generation', () => {
  it('replaces mapped source text while preserving surrounding runs and formatting', () => {
    const result = replaceMappedText(xml, [{ sourcePart: 'word/document.xml', paragraphId: 'p-0', runId: 'r-0-0', startOffset: 0, endOffset: 14 }], '8 September 2026');
    expect(result).toContain('<w:b/>');
    expect(result).toContain('8 September 2026');
    expect(result).toContain(' by and between');
    expect(result).not.toContain('Agreement date');
  });

  it('writes multiline values as Word line breaks without duplicating source text', () => {
    const result = replaceMappedText(xml, [{ sourcePart: 'word/document.xml', paragraphId: 'p-0', runId: 'r-0-0', startOffset: 0, endOffset: 14 }], 'Line one\nLine two');
    expect(result).toContain('Line one');
    expect(result).toContain('Line two');
    expect(result).toContain('<w:br/>');
    expect(result).not.toContain('Agreement date');
  });

  it('writes one canonical field value into every independently linked occurrence', () => {
    const repeatedXml = '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Old Name</w:t></w:r><w:r><w:t> and </w:t></w:r><w:r><w:t>Old Name</w:t></w:r></w:p></w:body></w:document>';
    const result = replaceMappedTexts(repeatedXml, [{
      fieldKey: 'old_name',
      value: 'New Name',
      mappings: [
        { sourcePart: 'word/document.xml', paragraphId: 'p-0', runId: 'r-0-0', startOffset: 0, endOffset: 8, occurrenceId: 'old-name-1' },
        { sourcePart: 'word/document.xml', paragraphId: 'p-0', runId: 'r-0-2', startOffset: 0, endOffset: 8, occurrenceId: 'old-name-2' },
      ],
    }]);
    expect((result.match(/New Name/g) || []).length).toBe(2);
    expect(result).toContain(' and ');
    expect(result).not.toContain('Old Name');
  });

  it('restores repeated occurrences for templates saved before occurrence IDs existed', () => {
    const repeatedXml = '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Old Name</w:t></w:r><w:r><w:t> and </w:t></w:r><w:r><w:t>Old Name</w:t></w:r></w:p></w:body></w:document>';
    const result = replaceMappedTexts(repeatedXml, [{
      fieldKey: 'old_name',
      sourceText: 'Old Name',
      value: 'New Name',
      mappings: [
        { sourcePart: 'word/document.xml', paragraphId: 'p-0', runId: 'r-0-0', startOffset: 0, endOffset: 8 },
        { sourcePart: 'word/document.xml', paragraphId: 'p-0', runId: 'r-0-2', startOffset: 0, endOffset: 8 },
      ],
    }]);
    expect((result.match(/New Name/g) || []).length).toBe(2);
    expect(result).not.toContain('Old Name');
  });
});
