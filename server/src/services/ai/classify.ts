import { GoogleGenAI } from '@google/genai';
import { ExtractedCandidate } from '../pdf-extraction/types';
import {
  ClassifiedVariable,
  ClassificationProvider,
  ClassificationResult,
  ClassificationVariableType,
} from './classify.types';

const VARIABLE_TYPES: ReadonlySet<ClassificationVariableType> = new Set([
  'text', 'number', 'date', 'currency', 'address', 'multiline'
]);

const CLASSIFICATION_ITEM_SCHEMA = {
  type: 'object',
  properties: {
    candidateId: { type: 'string' },
    key: { type: 'string' },
    label: { type: 'string' },
    type: { type: 'string', enum: ['text', 'number', 'date', 'currency', 'address', 'multiline'] },
    required: { type: 'boolean' },
    section: { type: 'string' },
    confidence: { type: 'number' },
  },
  required: ['candidateId', 'key', 'label', 'type', 'required', 'section', 'confidence'],
  additionalProperties: false,
} as const;

const GEMINI_SCHEMA = {
  type: 'array',
  items: CLASSIFICATION_ITEM_SCHEMA,
} as const;

// Grok's strict JSON-schema transport requires an object at the root. The
// public contract remains the same array of classifications after normalization.
const GROK_SCHEMA = {
  type: 'object',
  properties: { classifications: GEMINI_SCHEMA },
  required: ['classifications'],
  additionalProperties: false,
} as const;

export class GeminiClassifier implements ClassificationProvider {
  readonly name = 'gemini';
  readonly model: string;

  constructor(private readonly apiKey: string, model?: string) {
    this.model = model || process.env.GEMINI_MODEL || 'gemini-3.6-flash';
  }

  async classify(candidates: ExtractedCandidate[], documentTitle?: string): Promise<ClassifiedVariable[]> {
    const ai = new GoogleGenAI({ apiKey: this.apiKey });
    const response: any = await ai.models.generateContent({
      model: this.model,
      contents: buildClassificationPrompt(candidates, documentTitle),
      config: {
        temperature: 0.1,
        responseMimeType: 'application/json',
        responseSchema: toGeminiSchema(GEMINI_SCHEMA),
      },
    });
    return parseProviderPayload(response?.text || '');
  }
}

export class GroqClassifier implements ClassificationProvider {
  readonly name = 'groq';
  readonly model: string;
  private readonly baseUrl: string;

  constructor(private readonly apiKey: string, model?: string, baseUrl?: string) {
    this.model = model || process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
    this.baseUrl = baseUrl || process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1';
  }

  async classify(candidates: ExtractedCandidate[], documentTitle?: string): Promise<ClassifiedVariable[]> {
    const response = await fetch(`${this.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({
        model: this.model,
        messages: [
          { role: 'system', content: 'Return only the requested structured classification. Never infer coordinates.' },
          { role: 'user', content: buildClassificationPrompt(candidates, documentTitle) },
        ],
        temperature: 0.1,
        response_format: {
          type: 'json_schema',
          json_schema: { name: 'lexdraft_classifications', strict: true, schema: GROK_SCHEMA },
        },
      }),
    });
    if (!response.ok) throw new Error(`Grok API error ${response.status}`);
    const data = await response.json() as any;
    return parseProviderPayload(data?.choices?.[0]?.message?.content || '');
  }
}

/** Safe development classifier. It never reads provider keys or makes a network call. */
export class MockClassificationProvider implements ClassificationProvider {
  readonly name = 'mock';
  readonly model = 'deterministic-v1';

  async classify(candidates: ExtractedCandidate[]): Promise<ClassifiedVariable[]> {
    const keyCounts = new Map<string, number>();
    return candidates.map((candidate) => {
      const label = candidate.text.replace(/\s+/g, ' ').trim().slice(0, 120) || 'Detected field';
      const baseKey = toCamelCase(label) || `field${candidate.candidateId.replace(/\W/g, '')}`;
      const count = (keyCounts.get(baseKey) || 0) + 1;
      keyCounts.set(baseKey, count);
      const key = count === 1 ? baseKey : `${baseKey}${count}`;
      return {
        candidateId: candidate.candidateId,
        key,
        label,
        type: candidate.text.includes('\n') ? 'multiline' : 'text',
        required: true,
        section: 'General',
        confidence: 0.5,
      };
    });
  }
}

export function buildClassificationPrompt(candidates: ExtractedCandidate[], documentTitle?: string): string {
  const input = candidates.map((candidate) => ({
    candidateId: candidate.candidateId,
    extractedText: candidate.text,
    page: candidate.page,
    geometry: candidate.bbox,
    surroundingContext: candidate.surroundingContext || '',
    lineMetrics: candidate.lineMetrics || [],
  }));
  return `You are classifying candidate text regions extracted from a legal document${documentTitle ? ` (${documentTitle})` : ''}.
Each candidate has already been merged into a single semantic block by the extraction system — it may contain multiple lines.
You are given bounded context and source geometry only to distinguish nearby
fields and party blocks. Geometry is grounding metadata, not a value to infer
or return.

CRITICAL: Treat each candidate as ONE indivisible field. Do not split a candidate into multiple fields. The boundary was decided before you saw it. Your only job is to name and type the complete block you are given.

Return ONLY a JSON array. Do not invent candidates that were not provided.
Do not return coordinates, page numbers, or positions. Always return the exact
candidateId for the field being classified.

For each candidate, return:
{
  "candidateId": string,
  "key": string,
  "label": string,
  "type": "text" | "number" | "date" | "currency" | "address" | "multiline",
  "required": boolean,
  "section": string,
  "confidence": number
}

Use "multiline" when the candidate's extracted text contains multiple lines. If a candidate is clearly fixed boilerplate, omit it.
The ordered, de-duplicated section values become wizard steps; preserve their first-appearance order.

INPUT CANDIDATES:
${JSON.stringify(input, null, 2)}`;
}

export function validateClassificationResponse(
  response: unknown,
  candidates: ExtractedCandidate[]
): ClassifiedVariable[] {
  if (!Array.isArray(response)) throw new Error('Grounding violation: classifier response is not an array.');
  if (response.length > candidates.length) throw new Error('Grounding violation: classifier returned more items than candidates.');
  const candidateIds = new Set(candidates.map((candidate) => candidate.candidateId));
  const seen = new Set<string>();
  return response.map((item: any) => {
    if (!item || typeof item !== 'object') throw new Error('Grounding violation: classification item is not an object.');
    const forbidden = ['page', 'x', 'y', 'width', 'height', 'bbox', 'boundingBox', 'coordinates', 'position'];
    if (Object.keys(item).some((key) => forbidden.includes(key))) throw new Error('Grounding violation: classifier returned coordinate-like fields.');
    const candidateId = String(item.candidateId || '').trim();
    if (!candidateIds.has(candidateId)) throw new Error(`Grounding violation: unknown candidateId "${candidateId}".`);
    if (seen.has(candidateId)) throw new Error(`Grounding violation: duplicate candidateId "${candidateId}".`);
    seen.add(candidateId);
    const type = String(item.type || 'text') as ClassificationVariableType;
    if (!VARIABLE_TYPES.has(type)) throw new Error(`Classification returned unsupported variable type "${type}".`);
    const confidence = Number(item.confidence);
    if (!Number.isFinite(confidence) || confidence < 0 || confidence > 1) throw new Error('Classification confidence must be between 0 and 1.');
    return {
      candidateId,
      key: toCamelCase(String(item.key || '')),
      label: String(item.label || '').trim(),
      type,
      required: Boolean(item.required),
      section: String(item.section || '').trim(),
      confidence,
    };
  });
}

export async function classifyCandidates(
  candidates: ExtractedCandidate[],
  documentTitle?: string,
  options: { forcedProvider?: 'gemini' | 'grok' | 'groq'; providers?: ClassificationProvider[] } = {}
): Promise<ClassificationResult> {
  if (!candidates.length) return emptyResult();
  const providers = options.providers || defaultProviders(options.forcedProvider);
  if (!providers.length) throw new Error('No AI classification provider is configured.');
  let selected: ClassificationProvider | undefined;
  let classifications: ClassifiedVariable[] | undefined;
  const providerErrors: string[] = [];
  for (const provider of providers) {
    try {
      const response = await provider.classify(candidates, documentTitle);
      classifications = validateClassificationResponse(response, candidates);
      selected = provider;
      break;
    } catch (error) {
      providerErrors.push(`${provider.name}: ${String((error as Error)?.message || error)}`);
    }
  }
  if (!selected || !classifications) {
    throw new Error(`AI classification failed after provider fallback: ${providerErrors.join(' | ')}`);
  }
  const classifiedIds = new Set(classifications.map((item) => item.candidateId));
  const variables = classifications.map((item) => ({ ...item, stepOrder: 0 }));
  const sectionOrder: string[] = [];
  for (const item of variables) {
    if (!sectionOrder.includes(item.section)) sectionOrder.push(item.section);
  }
  const sections = sectionOrder.map((title, stepOrder) => ({
    id: toCamelCase(title) || `section${stepOrder + 1}`,
    title,
    stepOrder,
    variableKeys: variables.filter((item) => item.section === title).map((item) => item.key),
  }));
  return {
    variables: variables.map((item) => ({ ...item, stepOrder: sections.find((section) => section.title === item.section)?.stepOrder ?? 0 })),
    unresolvedCandidates: candidates.filter((candidate) => !classifiedIds.has(candidate.candidateId)),
    sections,
    provider: selected.name,
    model: selected.model,
    fallbackUsed: selected.name !== providers[0].name,
    totalCandidates: candidates.length,
    classifiedCount: classifications.length,
    unresolvedCount: candidates.length - classifications.length,
  };
}

function defaultProviders(forcedProvider?: 'gemini' | 'grok' | 'groq'): ClassificationProvider[] {
  // Keep the dedicated classification keys first. The translation key is a
  // compatible Gemini credential and is used only as a final credential
  // fallback when no dedicated second classification key is configured.
  const geminiKeys = [
    process.env.GEMINI_API_KEY,
    process.env.GEMINI_API_KEY_2,
    process.env.GEMINI_API_KEY_FALLBACK,
    process.env.GEMINI_TRANSLATION_API_KEY,
  ]
    .map((key) => key?.trim())
    .filter((key): key is string => Boolean(key));
  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (forcedProvider === 'gemini') return geminiKeys.map((key) => new GeminiClassifier(key));
  if (forcedProvider === 'grok' || forcedProvider === 'groq') return groqKey ? [new GroqClassifier(groqKey)] : [];
  if ((process.env.CLASSIFICATION_MODE || 'mock') !== 'live') return [new MockClassificationProvider()];
  const providers: ClassificationProvider[] = [];
  geminiKeys.forEach((key) => providers.push(new GeminiClassifier(key)));
  if (groqKey) providers.push(new GroqClassifier(groqKey));
  return providers;
}

function parseProviderPayload(raw: string): ClassifiedVariable[] {
  const parsed = JSON.parse(raw.replace(/^```json\s*/i, '').replace(/\s*```$/i, '').trim());
  if (Array.isArray(parsed)) return parsed as ClassifiedVariable[];
  if (Array.isArray(parsed?.classifications)) return parsed.classifications as ClassifiedVariable[];
  throw new Error('Classifier returned an invalid structured payload.');
}

function toGeminiSchema(value: any): any {
  if (!value || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(toGeminiSchema);
  return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, key === 'type' && typeof entry === 'string' ? entry.toUpperCase() : toGeminiSchema(entry)]));
}

function toCamelCase(value: string): string {
  const words = value.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[^a-zA-Z0-9\s_-]/g, ' ').trim().split(/[\s_-]+/).filter(Boolean);
  return words.length ? words[0].toLowerCase() + words.slice(1).map((word) => word[0].toUpperCase() + word.slice(1).toLowerCase()).join('') : '';
}

function emptyResult(): ClassificationResult {
  return { variables: [], unresolvedCandidates: [], sections: [], provider: 'none', model: 'none', fallbackUsed: false, totalCandidates: 0, classifiedCount: 0, unresolvedCount: 0 };
}
