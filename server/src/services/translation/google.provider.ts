/**
 * server/src/services/translation/google.provider.ts
 *
 * Google Cloud Translation API v2 (REST) implementation.
 *
 * SECURITY:
 *   - API key read exclusively from env.GOOGLE_TRANSLATION_API_KEY.
 *   - NEVER logged, exposed to browser, or included in error messages.
 *
 * PRIVACY:
 *   - Source texts and translated texts are NEVER logged.
 *   - Only metadata (language, field count, duration, success) is emitted.
 *
 * RELIABILITY:
 *   - Timeout: 8 000 ms per request.
 *   - Retries: up to 2 (total 3 attempts) with exponential back-off.
 *   - Non-retriable HTTP errors (4xx) are thrown immediately.
 */

import { TranslationProvider, TranslationResult } from './translation.provider';

const GOOGLE_TRANSLATE_ENDPOINT =
  'https://translation.googleapis.com/language/translate/v2';

const TIMEOUT_MS = 8_000;
const MAX_ATTEMPTS = 3; // 1 initial + 2 retries

/** HTTP status codes that are retriable. */
const RETRIABLE_STATUSES = new Set([429, 500, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class GoogleCloudTranslationProvider implements TranslationProvider {
  readonly providerId = 'google-cloud-translation-v2';
  private readonly apiKey: string;

  constructor(apiKey: string) {
    if (!apiKey) {
      throw new Error(
        '[GoogleCloudTranslationProvider] GOOGLE_TRANSLATION_API_KEY is not configured.'
      );
    }
    this.apiKey = apiKey;
  }

  async translateText(
    text: string,
    targetLang: string,
    sourceLang = 'en'
  ): Promise<string> {
    const result = await this.translateBatch([text], targetLang, sourceLang);
    return result.translatedTexts[0] ?? text;
  }

  async translateBatch(
    texts: string[],
    targetLang: string,
    sourceLang = 'en'
  ): Promise<TranslationResult> {
    if (texts.length === 0) {
      return {
        translatedTexts: [],
        providerId: this.providerId,
        timestamp: new Date().toISOString(),
      };
    }

    let lastError: Error = new Error('Unknown translation error');

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);

      try {
        const response = await fetch(
          `${GOOGLE_TRANSLATE_ENDPOINT}?key=${this.apiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              q: texts,
              source: sourceLang,
              target: targetLang,
              format: 'text',
            }),
            signal: controller.signal,
          }
        );

        clearTimeout(timeoutId);

        if (!response.ok) {
          if (!RETRIABLE_STATUSES.has(response.status)) {
            // 4xx (except 429) — do not retry.
            throw new Error(
              `[GoogleTranslation] Non-retriable HTTP ${response.status}`
            );
          }
          lastError = new Error(
            `[GoogleTranslation] HTTP ${response.status} (attempt ${attempt})`
          );
          if (attempt < MAX_ATTEMPTS) {
            await sleep(200 * 2 ** (attempt - 1)); // 200ms, 400ms
            continue;
          }
          throw lastError;
        }

        const data = (await response.json()) as {
          data: { translations: { translatedText: string; detectedSourceLanguage?: string }[] };
        };

        const translatedTexts = data.data.translations.map(
          (t) => t.translatedText
        );

        return {
          translatedTexts,
          providerId: this.providerId,
          timestamp: new Date().toISOString(),
        };
      } catch (err) {
        clearTimeout(timeoutId);

        if ((err as Error).name === 'AbortError') {
          lastError = new Error(
            `[GoogleTranslation] Request timed out after ${TIMEOUT_MS}ms (attempt ${attempt})`
          );
        } else if (err instanceof Error && err.message.includes('Non-retriable')) {
          throw err;
        } else {
          lastError = err instanceof Error ? err : new Error(String(err));
        }

        if (attempt < MAX_ATTEMPTS) {
          await sleep(200 * 2 ** (attempt - 1));
          continue;
        }
      }
    }

    throw lastError;
  }
}

// ─── Development / test no-op provider ───────────────────────────────────────
// Used when GOOGLE_TRANSLATION_API_KEY is not set in local development.
// Returns source text unchanged so the app remains functional without credentials.

export class NoOpTranslationProvider implements TranslationProvider {
  readonly providerId = 'noop-translation';

  async translateText(text: string): Promise<string> {
    return text;
  }

  async translateBatch(texts: string[]): Promise<TranslationResult> {
    return {
      translatedTexts: texts,
      providerId: this.providerId,
      timestamp: new Date().toISOString(),
    };
  }
}

// ─── MyMemory Translation Provider ───────────────────────────────────────────
// A free, public translation API that translates English values to target language (e.g. Kannada) live.
// Accepts optional API key for higher rate limits.

export class MyMemoryTranslationProvider implements TranslationProvider {
  readonly providerId = 'mymemory-translation';
  private readonly apiKey?: string;

  constructor(apiKey?: string) {
    this.apiKey = apiKey;
  }

  async translateText(
    text: string,
    targetLang: string,
    sourceLang = 'en'
  ): Promise<string> {
    if (!text || !text.trim()) return text;

    try {
      let url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
        text
      )}&langpair=${sourceLang}|${targetLang}&de=support@lexdraft.com`;
      
      if (this.apiKey) {
        url += `&key=${encodeURIComponent(this.apiKey)}`;
      }
      
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      
      const data = (await response.json()) as {
        responseData: { translatedText: string };
        responseStatus: number;
        responseDetails?: string;
      };

      if (data.responseStatus !== 200) {
        throw new Error(data.responseDetails || `Status ${data.responseStatus}`);
      }

      return data.responseData.translatedText || text;
    } catch (err) {
      console.error(`[MyMemoryTranslation] Error translating text: "${text}"`, err);
      return text;
    }
  }

  async translateBatch(
    texts: string[],
    targetLang: string,
    sourceLang = 'en'
  ): Promise<TranslationResult> {
    if (texts.length === 0) {
      return {
        translatedTexts: [],
        providerId: this.providerId,
        timestamp: new Date().toISOString(),
      };
    }

    const promises = texts.map((text) =>
      this.translateText(text, targetLang, sourceLang)
    );

    const translatedTexts = await Promise.all(promises);

    return {
      translatedTexts,
      providerId: this.providerId,
      timestamp: new Date().toISOString(),
    };
  }
}

