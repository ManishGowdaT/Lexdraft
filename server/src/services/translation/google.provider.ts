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

// ─── Gemini Translation Provider ─────────────────────────────────────────────
// Uses the Gemini text-generation API (NOT the live audio API) to translate
// legal field text values from English to the target language (e.g. Kannada).
// Batches multiple fields in one prompt to minimise round-trips.

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
// gemini-3.5-flash-lite: confirmed available with this API key (free tier quota not exhausted).
// gemini-3.6-flash only allows 20 req/day on free tier — too restrictive for live translation.
export const GEMINI_TRANSLATE_MODEL = 'gemini-3.5-flash-lite';
// Fallback model tried if primary returns 429 (rate-limited / quota exhausted).
const GEMINI_FALLBACK_MODEL = 'gemini-3.6-flash';
// Server-side abort timeout — shorter than the frontend's 15 s to ensure
// the Gemini call is cancelled before the client gives up waiting.
const GEMINI_TIMEOUT_MS = 12_000;

const LANG_NAMES: Record<string, string> = {
  kn: 'Kannada',
  hi: 'Hindi',
  ta: 'Tamil',
  te: 'Telugu',
  ml: 'Malayalam',
  mr: 'Marathi',
};

export class GeminiTranslationProvider implements TranslationProvider {
  readonly providerId = 'gemini-translation';
  private readonly apiKey: string;
  private readonly primaryModel: string;

  constructor(apiKey: string, model = GEMINI_TRANSLATE_MODEL) {
    if (!apiKey) {
      throw new Error('[GeminiTranslationProvider] API key is not configured.');
    }
    this.apiKey        = apiKey;
    this.primaryModel  = model;
  }

  async translateText(
    text: string,
    targetLang: string,
    sourceLang = 'en'
  ): Promise<string> {
    const result = await this.translateBatch([text], targetLang, sourceLang);
    return result.translatedTexts[0] ?? text;
  }

  /**
   * Calls the Gemini generateContent REST endpoint for the given model.
   * Returns the raw response text (a bare JSON array when responseSchema is enforced).
   * Throws with .httpStatus set on the error for 4xx/5xx responses.
   */
  private async callGeminiModel(model: string, prompt: string): Promise<string> {
    const endpoint = `${GEMINI_API_BASE}/${model}:generateContent?key=${this.apiKey}`;

    const controller = new AbortController();
    const timeoutId  = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

    let response: Response;
    try {
      response = await fetch(endpoint, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature:      0.1,
            maxOutputTokens:  2048,
            // Force the model to always emit a bare JSON array of strings,
            // eliminating the intermittent parse failure seen when Gemini
            // returns a JSON object instead of an array.
            responseMimeType: 'application/json',
            responseSchema: {
              type:  'ARRAY',
              items: { type: 'STRING' },
            },
          },
        }),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeoutId);
    }

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      const err  = new Error(`[GeminiTranslation] HTTP ${response.status}: ${body.slice(0, 300)}`);
      (err as any).httpStatus = response.status;
      throw err;
    }

    const data = (await response.json()) as {
      candidates?: Array<{ content: { parts: Array<{ text: string }> } }>;
      error?: { message: string };
    };

    if (data.error) {
      throw new Error(`[GeminiTranslation] API error: ${data.error.message}`);
    }

    return data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  }

  async translateBatch(
    texts: string[],
    targetLang: string,
    _sourceLang = 'en'
  ): Promise<TranslationResult> {
    if (texts.length === 0) {
      return { translatedTexts: [], providerId: this.providerId, timestamp: new Date().toISOString() };
    }

    const targetLangName = LANG_NAMES[targetLang] ?? targetLang;
    const prompt =
      `You are a professional legal-document translator.\n` +
      `Translate each of the following ${texts.length} English string(s) to ${targetLangName}.\n` +
      `Return a JSON array of ${texts.length} translated string(s) in the same order.\n\n` +
      `Input:\n${JSON.stringify(texts)}\n\nOutput:`;

    // ── Model cascade: primary → fallback on 429 (quota / rate-limit). ───────
    let raw: string;
    try {
      raw = await this.callGeminiModel(this.primaryModel, prompt);
    } catch (primaryErr: any) {
      if (primaryErr?.httpStatus === 429 && GEMINI_FALLBACK_MODEL !== this.primaryModel) {
        console.warn(
          `[GeminiTranslation] Primary model ${this.primaryModel} rate-limited (429). ` +
          `Retrying with fallback model ${GEMINI_FALLBACK_MODEL}.`
        );
        raw = await this.callGeminiModel(GEMINI_FALLBACK_MODEL, prompt);
      } else {
        throw primaryErr;
      }
    }

    // ── Parse response as JSON array. ─────────────────────────────────────────
    // Primary path (schema-enforced): raw is a bare JSON array.
    // Safety net: regex-extract if model wraps with surrounding text.
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      const m = raw.match(/\[[\s\S]*\]/);
      if (!m) {
        throw new Error(
          `[GeminiTranslation] Response is not a JSON array. Raw (120 chars): ${raw.slice(0, 120)}`
        );
      }
      parsed = JSON.parse(m[0]);
    }

    if (!Array.isArray(parsed)) {
      throw new Error(
        `[GeminiTranslation] Expected array, got ${typeof parsed}. Raw: ${raw.slice(0, 120)}`
      );
    }

    if (parsed.length !== texts.length) {
      throw new Error(
        `[GeminiTranslation] Array length mismatch: expected ${texts.length}, ` +
        `got ${parsed.length}`
      );
    }

    return {
      translatedTexts: parsed as string[],
      providerId: this.providerId,
      timestamp:  new Date().toISOString(),
    };
  }
}

