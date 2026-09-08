import { ExtractedCandidate } from './pdf-extraction/types';
import { ClassifiedVariable } from './ai/classify.types';

export type GroupedClassification = {
  classification: ClassifiedVariable;
  candidates: ExtractedCandidate[];
};

/** Groups repeated regions under the AI's semantic key without changing coordinates. */
export function groupClassifications(
  candidates: ExtractedCandidate[],
  classifications: ClassifiedVariable[],
): GroupedClassification[] {
  const candidateById = new Map(candidates.map((candidate) => [candidate.candidateId, candidate]));
  const groups = new Map<string, GroupedClassification>();
  const keyCounts = new Map<string, number>();
  for (const classification of classifications) {
    const candidate = candidateById.get(classification.candidateId);
    if (!candidate) throw new Error(`Classifier returned an ungrounded candidate: ${classification.candidateId}`);
    const baseKey = classification.key || `field${candidate.candidateId.replace(/\W/g, '')}`;
    const existing = groups.get(baseKey);
    if (existing && canReuseLogicalField(existing.candidates[0], candidate)) {
      existing.candidates.push(candidate);
      continue;
    }
    const count = (keyCounts.get(baseKey) || 0) + 1;
    keyCounts.set(baseKey, count);
    const key = count === 1 && !groups.has(baseKey) ? baseKey : `${baseKey}${count}`;
    const role = roleContext(candidate);
    const label = count > 1 && role && !new RegExp(role, 'i').test(classification.label)
      ? `${classification.label} (${role})`
      : classification.label;
    groups.set(key, { classification: { ...classification, key, label }, candidates: [candidate] });
  }
  return [...groups.values()];
}

function canReuseLogicalField(first: ExtractedCandidate, next: ExtractedCandidate): boolean {
  const firstRole = roleContext(first);
  const nextRole = roleContext(next);
  if (firstRole && nextRole && firstRole !== nextRole) return false;
  const firstText = normalize(first.text);
  const nextText = normalize(next.text);
  if (firstText === nextText) return true;
  // Different values may repeat only when the bounded context provides the
  // same role/label. Otherwise fail closed and keep separate fields.
  return Boolean(firstRole && nextRole && firstRole === nextRole);
}

function roleContext(candidate: ExtractedCandidate): string {
  const context = `${candidate.text} ${candidate.surroundingContext || ''}`.toLowerCase();
  if (/purchaser|buyer|second\s+part/.test(context)) return 'Purchaser';
  if (/vendor|seller|first\s+part/.test(context)) return 'Vendor';
  if (/tenant|lessee/.test(context)) return 'Tenant';
  if (/landlord|lessor/.test(context)) return 'Landlord';
  return '';
}

function normalize(value: string): string {
  return value.replace(/\s+/g, ' ').trim().toLowerCase();
}
