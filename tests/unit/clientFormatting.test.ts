import { describe, expect, it } from 'vitest';
import { clientDate, clientDateTime, clientMatterReference, clientServiceDescription, clientStatusLabel } from '../../src/components/client/clientFormatting';

describe('client display helpers preserve data contracts', () => {
  it('suppresses raw placeholder references without inventing identifiers', () => {
    for (const value of ['ANA', '000', '', null, ' N/A ', 'LD-000']) expect(clientMatterReference(value)).toBe('Shared agreement');
    expect(clientMatterReference(' LD-001 ')).toBe('Reference LD-001');
    expect(clientMatterReference('CASE/2026/12')).toBe('Reference CASE/2026/12');
  });
  it('uses a truthful fallback for obvious catalog scaffolding', () => {
    const fallback = clientServiceDescription('');
    expect(clientServiceDescription(' THIS IS Rental Agreement ')).toBe(fallback);
    expect(clientServiceDescription(null)).toBe(fallback);
    expect(clientServiceDescription('Review a proposed tenancy with your legal team.')).toBe('Review a proposed tenancy with your legal team.');
  });
  it('formats safe dates and viewer-local times consistently', () => {
    expect(clientDate('2026-10-21T12:00:00Z')).toBe('21 Oct 2026');
    expect(clientDateTime('2026-10-21T12:00:00Z')).toMatch(/21 Oct 2026, \d{2}:\d{2}/);
    expect(clientDateTime('invalid')).toBe('Not shared');
    expect(clientDate(undefined)).toBe('Not shared');
  });
  it('uses sentence case without changing status values', () => {
    expect(clientStatusLabel('UNDER_REVIEW')).toBe('Under review');
    expect(clientStatusLabel('')).toBe('Not shared');
  });
});
