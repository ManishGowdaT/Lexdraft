import { createOcrControl } from './document-autofill/ocrProcessingControl';
import { OCR_EXTRACTION_TIMEOUT_MS } from '../../../shared/ocrRequestPolicy';
import { timeOcrSync } from './document-autofill/ocrTelemetry';
import type { IntakeField } from '../../../shared/clientIntake/types';
import type { AgreementKey } from '../../../shared/clientIntake/types';
import { AppError } from '../middlewares/errorHandler';
import { extractDocumentSource } from './document-autofill/documentExtractionPipeline.service';
import { mapDocumentCandidates, type ConfirmedPartyMappingTarget } from './document-autofill/partyMapping.service';
export type { IntakeExtractionSuggestion } from './document-autofill/partyMapping.service';

function fail(message: string, status = 422): never { throw new AppError(message, status); }

/** Compatibility adapter: keeps the client endpoint contract while delegating to the shared schema-aware mapper. */
export async function extractClientIntakeDocument(input: { buffer: Buffer; filename: string; mimeType: string; fields: IntakeField[]; answers: Record<string, unknown>; agreement?: AgreementKey | 'studio'; partyTarget?: ConfirmedPartyMappingTarget; signal?: AbortSignal }) {
  const control = createOcrControl(OCR_EXTRACTION_TIMEOUT_MS, input.signal);
  try {
    control.check();
    const extracted = await extractDocumentSource({ buffer: input.buffer, filename: input.filename, mimeType: input.mimeType, signal: control.signal });
    control.check();
    const { suggestions } = timeOcrSync('mapping', () => mapDocumentCandidates({ fields: input.fields, document: extracted, answers: input.answers,
      ...(input.agreement && input.agreement !== 'studio' ? { agreement: input.agreement } : {}), ...(input.partyTarget ? { partyTarget: input.partyTarget } : {}) }));
    control.check();
    const warning = extracted.warnings.join(' ');
    return { suggestions, matchedCount: suggestions.length, message: suggestions.length ? warning || undefined
      : warning || 'Readable text was found, but no values could be safely matched to this party’s available fields. Try a clearer identity document or enter the details manually.' };
  } catch (error) {
    control.check();
    if (error instanceof AppError) throw error;
    fail('We could not safely read this document. Try a clearer or supported file, or enter the details manually.');
  } finally { control.dispose(); }
}
