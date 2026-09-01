/**
 * server/src/services/translation/translation.service.ts
 *
 * Orchestrates field translation:
 *   - Input validation against DocumentLanguage registry
 *   - additionalClausesList expansion (indexed keys)
 *   - Batch translation via injected TranslationProvider
 *   - Bounded LRU in-memory cache (max 2 000 entries, 60-min TTL)
 *   - Metadata-only observability (no source/translated text logged)
 *   - TranslationSnapshot production for document immutability
 *
 * PRIVACY: This service NEVER logs source texts or translated values.
 */

import { randomUUID } from 'crypto';
import { createHash } from 'crypto';
import { TranslationProvider } from './translation.provider';
import { DocumentLanguage, SUPPORTED_LANGUAGES } from '../../../../shared/localization/types';
import { filterTranslatableFields } from '../../../../shared/localization/fieldMetadata';
import { AppError } from '../../middlewares/errorHandler';

// ─── Cache ────────────────────────────────────────────────────────────────────

const CACHE_MAX_SIZE = 2_000;
const CACHE_TTL_MS   = 60 * 60 * 1_000; // 60 minutes

interface CacheEntry {
  value: string;
  expiresAt: number;
}

/** Bounded LRU cache keyed by `${targetLang}:${sha256(sourceText)}`. */
class TranslationCache {
  private readonly map = new Map<string, CacheEntry>();

  private cacheKey(lang: string, text: string): string {
    // Hash source text so credentials/PII never appear as a map key string.
    const hash = createHash('sha256').update(text).digest('hex').slice(0, 32);
    return `${lang}:${hash}`;
  }

  get(lang: string, text: string): string | undefined {
    const key   = this.cacheKey(lang, text);
    const entry = this.map.get(key);
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      this.map.delete(key);
      return undefined;
    }
    // LRU: re-insert to move to end.
    this.map.delete(key);
    this.map.set(key, entry);
    return entry.value;
  }

  set(lang: string, text: string, translated: string): void {
    const key = this.cacheKey(lang, text);
    if (this.map.size >= CACHE_MAX_SIZE) {
      // Evict oldest entry (first inserted).
      const oldest = this.map.keys().next().value;
      if (oldest) this.map.delete(oldest);
    }
    this.map.set(key, { value: translated, expiresAt: Date.now() + CACHE_TTL_MS });
  }

  /** Number of cached entries (for monitoring, not content). */
  get size(): number {
    return this.map.size;
  }
}

// ─── Snapshot ─────────────────────────────────────────────────────────────────

export interface TranslationSnapshot {
  snapshotId: string;
  language: DocumentLanguage;
  templateId: string;
  templateVersion: string;
  /** SHA-256 of sorted raw field values — used for integrity verification. */
  rawValuesHash: string;
  translations: Record<string, string>;
  provider: string;
  timestamp: string;
  status: 'complete' | 'partial' | 'failed';
}

export function hashRawValues(values: Record<string, string>): string {
  const sorted = Object.keys(values)
    .sort()
    .map((k) => `${k}=${values[k]}`)
    .join('\n');
  return createHash('sha256').update(sorted).digest('hex');
}

// ─── TranslationService ───────────────────────────────────────────────────────

export interface TranslateFieldsInput {
  templateId: string;
  templateVersion: string;
  language: DocumentLanguage;
  /** Raw English values from wizard/form state. Only translatable fields. */
  fields: Record<string, string>;
}

export interface TranslateFieldsOutput {
  translations: Record<string, string>;
  snapshot: TranslationSnapshot;
}

export class TranslationService {
  private readonly cache = new TranslationCache();
  private readonly provider: TranslationProvider;

  constructor(provider: TranslationProvider) {
    this.provider = provider;
  }

  /**
   * Validates the requested language, applies field metadata policy, hits the
   * cache for known texts, and batches uncached texts to the provider.
   *
   * Logs only metadata — never source or translated text.
   */
  async translateFields(input: TranslateFieldsInput): Promise<TranslateFieldsOutput> {
    const { templateId, templateVersion, language, fields } = input;
    const startMs = Date.now();

    // ── 1. Validate language ────────────────────────────────────────────────
    if (!SUPPORTED_LANGUAGES.includes(language)) {
      throw new Error(
        `[TranslationService] Unsupported language: "${language}". ` +
        `Supported: ${SUPPORTED_LANGUAGES.join(', ')}.`
      );
    }
    if (language === DocumentLanguage.EN) {
      // English: no translation needed — return originals immediately.
      const snapshot = this.buildSnapshot(language, templateId, templateVersion, fields, fields, 'complete');
      return { translations: { ...fields }, snapshot };
    }

    if (this.provider.providerId === 'noop-translation' && process.env.ALLOW_NOOP_TRANSLATION !== 'true') {
      throw new AppError(
        'Google Translation API key is not configured. Kannada translation is currently unavailable in this environment.',
        503
      );
    }

    // ── 2. Apply field metadata policy (fail-closed) ────────────────────────
    const translatableFields = filterTranslatableFields(templateId, fields);

    if (Object.keys(translatableFields).length === 0) {
      const snapshot = this.buildSnapshot(language, templateId, templateVersion, fields, {}, 'complete');
      return { translations: {}, snapshot };
    }

    // ── 3. Separate cache hits from cache misses ────────────────────────────
    const translations: Record<string, string> = {};
    const uncachedKeys: string[]  = [];
    const uncachedTexts: string[] = [];

    for (const [key, text] of Object.entries(translatableFields)) {
      const cached = this.cache.get(language, text);
      if (cached !== undefined) {
        translations[key] = cached;
      } else {
        uncachedKeys.push(key);
        uncachedTexts.push(text);
      }
    }

    // ── 4. Batch-translate cache misses ─────────────────────────────────────
    let status: TranslationSnapshot['status'] = 'complete';

    if (this.provider.providerId === 'noop-translation' && language === DocumentLanguage.KN) {
      status = 'failed';
    }

    if (uncachedTexts.length > 0) {
      try {
        const result = await this.provider.translateBatch(uncachedTexts, language, 'en');

        for (let i = 0; i < uncachedKeys.length; i++) {
          const key        = uncachedKeys[i];
          const translated = result.translatedTexts[i] ?? translatableFields[key];
          translations[key] = translated;
          this.cache.set(language, translatableFields[key], translated);
        }
      } catch (err) {
        // On provider failure, fall back to original values for this batch.
        for (const key of uncachedKeys) {
          translations[key] = translatableFields[key];
        }
        status = 'failed';
        // err.message contains the HTTP status + response body from the provider
        // (e.g. "[GeminiTranslation] HTTP 400: ..."). This is diagnostic API metadata,
        // NOT translated user text — safe to log.
        const reason = err instanceof Error ? err.message : String(err);
        console.error(
          `[TranslationService] Provider error — language=${language}` +
          ` fieldCount=${uncachedKeys.length} provider=${this.provider.providerId}` +
          ` reason=${reason}`
        );
      }
    }

    const durationMs = Date.now() - startMs;

    // ── 5. Metadata-only observability log ──────────────────────────────────
    console.info(
      JSON.stringify({
        event:      'translation_request',
        language,
        fieldCount: Object.keys(translatableFields).length,
        cacheHits:  Object.keys(translatableFields).length - uncachedTexts.length,
        durationMs,
        provider:   this.provider.providerId,
        success:    status !== 'failed',
        cacheSize:  this.cache.size,
      })
    );

    // ── 6. Build snapshot ───────────────────────────────────────────────────
    const snapshot = this.buildSnapshot(language, templateId, templateVersion, fields, translations, status);
    return { translations, snapshot };
  }

  private buildSnapshot(
    language: DocumentLanguage,
    templateId: string,
    templateVersion: string,
    rawFields: Record<string, string>,
    translations: Record<string, string>,
    status: TranslationSnapshot['status']
  ): TranslationSnapshot {
    return {
      snapshotId:    randomUUID(),
      language,
      templateId,
      templateVersion,
      rawValuesHash: hashRawValues(rawFields),
      translations:  { ...translations },
      provider:      this.provider.providerId,
      timestamp:     new Date().toISOString(),
      status,
    };
  }
}
