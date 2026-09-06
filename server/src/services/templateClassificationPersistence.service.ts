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
  for (const classification of classifications) {
    const candidate = candidateById.get(classification.candidateId);
    if (!candidate) throw new Error(`Classifier returned an ungrounded candidate: ${classification.candidateId}`);
    const existing = groups.get(classification.key);
    if (existing) existing.candidates.push(candidate);
    else groups.set(classification.key, { classification, candidates: [candidate] });
  }
  return [...groups.values()];
}
