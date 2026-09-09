import { describe, expect, it } from 'vitest';
import { normalizeManualDocxModel } from '../../server/src/services/manualDocxPersistence.service';

const mapping = [{ sourcePart: 'word/document.xml', paragraphId: 'p-4', runId: 'r-4-2', startOffset: 3, endOffset: 18 }];
const fields = [{ id: 'field-1', key: 'execution_date', label: 'Execution date', type: 'date', required: true, sourceText: '5th day of March, 2020', sourceMappings: mapping, section: 'Agreement', description: 'Date signed by the parties.', options: [], stepOrder: 0 }];
const blocks = [{ html: '<p>On {{execution_date}}</p>', text: 'On 5th day of March, 2020', sourcePart: 'word/document.xml' }];

describe('manual DOCX persisted model', () => {
  it('round-trips fields, order, token mappings, blocks, and preview configuration', () => {
    const model = normalizeManualDocxModel(fields, blocks, { width: 816, height: 1056, top: 72, right: 72, bottom: 72, left: 72 });
    const reloaded = JSON.parse(JSON.stringify(model));
    expect(reloaded.fields).toEqual(model.fields);
    expect(reloaded.fields[0].sourceMappings[0]).toEqual(mapping[0]);
    expect(reloaded.blocks).toEqual(blocks);
    expect(reloaded.previewConfig.width).toBe(816);
  });

  it('rejects duplicate or unsafe field definitions without accepting partial state', () => {
    expect(() => normalizeManualDocxModel([fields[0], { ...fields[0], id: 'field-2' }], blocks, undefined)).toThrow('unique');
    expect(() => normalizeManualDocxModel([{ ...fields[0], sourceMappings: [{ ...mapping[0], endOffset: 2 }] }], blocks, undefined)).toThrow('offsets');
  });

  it('uses bounded defaults for older payloads without preview configuration', () => {
    const model = normalizeManualDocxModel(fields, blocks, undefined);
    expect(model.previewConfig).toEqual({ width: 793.7, height: 1122.5, top: 96, right: 96, bottom: 96, left: 96 });
  });
});
