/**
 * server/src/services/translation/translation.provider.ts
 *
 * Abstract TranslationProvider interface.
 *
 * Any concrete implementation (Google Cloud, Azure, local model, etc.)
 * must implement this interface.  The document-generation pipeline depends
 * only on this contract — swapping providers requires no changes to
 * business logic.
 */

export interface TranslationResult {
  /** Translated text corresponding 1-to-1 with the input. */
  translatedTexts: string[];
  /** Canonical provider identifier, e.g. 'google-cloud-translation'. */
  providerId: string;
  /** ISO-8601 timestamp of when the translation was produced. */
  timestamp: string;
  /** Provider-reported model/version (if available). */
  modelVersion?: string;
}

export interface TranslationProvider {
  /** Stable identifier for this provider, used in provenance metadata. */
  readonly providerId: string;

  /**
   * Translate a single text string.
   *
   * @param text       Source text (never log this value).
   * @param targetLang BCP-47 language code, e.g. 'kn', 'hi'.
   * @param sourceLang BCP-47 source language (defaults to 'en').
   * @returns Translated text.
   * @throws  On non-retriable error after exhausting retries.
   */
  translateText(
    text: string,
    targetLang: string,
    sourceLang?: string
  ): Promise<string>;

  /**
   * Translate multiple texts in a single round-trip where the provider
   * supports batching.  The returned array is parallel to `texts`.
   *
   * @param texts      Source texts (never log these values).
   * @param targetLang BCP-47 language code.
   * @param sourceLang BCP-47 source language (defaults to 'en').
   * @returns TranslationResult with one translated text per input.
   * @throws  On non-retriable error after exhausting retries.
   */
  translateBatch(
    texts: string[],
    targetLang: string,
    sourceLang?: string
  ): Promise<TranslationResult>;
}
