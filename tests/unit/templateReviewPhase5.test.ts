import { describe, expect, it } from 'vitest';
import {
  reviewMergeSchema,
  reviewOccurrenceUpdateSchema,
  reviewSplitSchema,
  reviewVariableUpdateSchema,
} from '../../server/src/schemas/templates.schemas';

const variable = { key: 'vendor_name', label: 'Vendor', type: 'text' as const, required: true, section: 'Parties', stepOrder: 0 };
const occurrence = { page: 1, x: 10, y: 20, width: 100, height: 15, sourceText: 'Vendor', reviewedByPartner: false, safeReplacementConfirmed: false };

describe('Phase 5 Partner Review validation', () => {
  it('accepts partner edits for a classified variable and occurrence', () => {
    expect(reviewVariableUpdateSchema.safeParse(variable).success).toBe(true);
    expect(reviewOccurrenceUpdateSchema.safeParse(occurrence).success).toBe(true);
  });

  it('rejects invalid coordinate mappings and empty labels', () => {
    expect(reviewOccurrenceUpdateSchema.safeParse({ ...occurrence, width: 0 }).success).toBe(false);
    expect(reviewVariableUpdateSchema.safeParse({ ...variable, label: '' }).success).toBe(false);
  });

  it('requires at least two variables for merge and two mapped parts for split', () => {
    expect(reviewMergeSchema.safeParse({ ...variable, variableIds: ['one'] }).success).toBe(false);
    expect(reviewSplitSchema.safeParse({ splits: [{ ...variable, ...occurrence }] }).success).toBe(false);
  });

  it('preserves multiline source text as one occurrence input', () => {
    expect(reviewOccurrenceUpdateSchema.safeParse({ ...occurrence, sourceText: '12 Main Street\nBengaluru' }).success).toBe(true);
  });
});
