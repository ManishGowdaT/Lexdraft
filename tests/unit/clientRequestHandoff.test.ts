import { describe, expect, it } from 'vitest';
import { buildClientRequestTaskHandoff } from '../../server/src/services/client-request-handoff';

describe('Client request Lawyer handoff', () => {
  it('keeps existing template variable mapping intact and sends intake-only answers as readable task notes', () => {
    const handoff = buildClientRequestTaskHandoff([
      { id: 'template-field', label: 'Grantor name', sourceKey: 'grantorName' },
      { id: 'intake-field', label: 'Purpose of request' }
    ], { 'template-field': 'A. Client', 'intake-field': 'Prepare a simple will', ignored: 'never forward' });

    expect(JSON.parse(handoff.requirements)).toEqual({ grantorName: 'A. Client' });
    expect(handoff.intakeNotes).toBe('Client basic intake:\nPurpose of request: Prepare a simple will');
    expect(handoff.requirements).not.toContain('intake-field');
    expect(handoff.intakeNotes).not.toContain('never forward');
  });

  it('preserves the existing empty requirements mapping when no template fields were selected', () => {
    expect(buildClientRequestTaskHandoff([{ id: 'field', label: 'Name' }], {})).toEqual({ requirements: '{}', intakeNotes: '' });
  });
});
