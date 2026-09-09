import { ExtractedCandidate } from '../pdf-extraction/types';

export type ClassificationVariableType = 'text' | 'number' | 'date' | 'currency' | 'address' | 'multiline';

export interface ClassifiedVariable {
  candidateId: string;
  key: string;
  label: string;
  type: ClassificationVariableType;
  required: boolean;
  section: string;
  confidence: number;
}

export interface ClassificationResult {
  variables: ClassifiedVariable[];
  unresolvedCandidates: ExtractedCandidate[];
  sections: Array<{ id: string; title: string; stepOrder: number; variableKeys: string[] }>;
  provider: string;
  model: string;
  fallbackUsed: boolean;
  totalCandidates: number;
  classifiedCount: number;
  unresolvedCount: number;
}

export interface ClassificationProvider {
  readonly name: string;
  readonly model: string;
  classify(candidates: ExtractedCandidate[], documentTitle?: string): Promise<ClassifiedVariable[]>;
}
