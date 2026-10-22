import type { IntakeField } from './types';

const supported = new Set(['text', 'multiline', 'date', 'number', 'currency', 'select', 'boolean', 'repeater', 'group']);

/** Only trusted discovery metadata can grant collection; a browser request cannot change this policy. */
export function canCollectField(field: IntakeField): boolean {
  if (!field.publishable || field.lockedReason || !supported.has(field.control)) return false;
  if (field.owner === 'client') return !field.collectionPolicy;
  return (field.owner === 'lawyer' || field.owner === 'partner')
    && field.collectionPolicy?.mode === 'partner_authorized'
    && field.collectionPolicy.policyVersion === '2026-10-22'
    && !!field.collectionPolicy.reviewReason;
}

export function needsPartnerReview(field: IntakeField): boolean {
  return canCollectField(field) && field.collectionPolicy?.mode === 'partner_authorized';
}
