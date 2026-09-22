/**
 * src/hooks/useTranslatedDocumentValues.ts
 *
 * React hook that orchestrates the complete frontend translation pipeline.
 *
 * RESPONSIBILITY:
 *   Watches for language changes + field state changes, debounces requests,
 *   calls POST /api/translation/translate, and returns:
 *     - translatedValues: Record<string, string>  — for document compilation
 *     - translationStatus: 'idle' | 'loading' | 'ready' | 'failed'
 *     - snapshot: TranslationSnapshotMeta | null  — for integrity verification
 *     - isBlockingGeneration: boolean             — true when generation must be blocked
 *
 * PRIVACY:
 *   - Never logs field values or translated output.
 *   - Only logs metadata (language, field count, status).
 *
 * GENERATION SAFETY (Requirement #5):
 *   - isBlockingGeneration === true when:
 *       a. Language requires translation AND status === 'loading' or 'failed'
 *   - Caller must check isBlockingGeneration before initiating document generation.
 *
 * ENGLISH SHORTCUT:
 *   When language === DocumentLanguage.EN, no API call is made.
 *   translatedValues is always {} and isBlockingGeneration is always false.
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { DocumentLanguage } from '../../shared/localization/types';
import {
  filterTranslatableFields,
} from '../../shared/localization/fieldMetadata';
import { api } from '../services/api';

// ─── Types ────────────────────────────────────────────────────────────────────

export type TranslationStatus = 'idle' | 'loading' | 'ready' | 'failed';

/** Snapshot metadata returned by the server (no translated text). */
export interface TranslationSnapshotMeta {
  snapshotId: string;
  rawValuesHash: string;
  provider: string;
  timestamp: string;
  status: 'complete' | 'partial' | 'failed';
}

export interface UseTranslatedDocumentValuesResult {
  /** Pre-translated field values keyed by field name. Empty for English. */
  translatedValues: Record<string, string>;
  /** Current pipeline status. */
  translationStatus: TranslationStatus;
  /** Provenance snapshot from last successful translation. Null until first success. */
  snapshot: TranslationSnapshotMeta | null;
  /**
   * True when document generation must be blocked.
   * Generation safety: block when translation is in-flight or has failed
   * for a non-English language. Callers MUST check this before generating.
   */
  isBlockingGeneration: boolean;
  /** Human-readable status message for UI display. */
  statusMessage: string;
  /** Trigger an immediate (non-debounced) re-translation. */
  retranslate: () => void;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const DEBOUNCE_MS = 800;   // Wait 800ms after last field change before translating
const API_TIMEOUT_MS = 15_000; // 15 second timeout for the fetch call

// ─── Helper ───────────────────────────────────────────────────────────────────

/** Extract all fields that the translation service needs, from any values map. */
function extractTranslatableFields(
  templateId: string,
  values: Record<string, unknown>
): Record<string, string> {
  return filterTranslatableFields(templateId, values);
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

interface UseTranslatedDocumentValuesOptions {
  templateId: string;
  templateVersion: string;
  language: DocumentLanguage;
  /** All current wizard/form field values (raw English). */
  fieldValues: Record<string, string | number | boolean | undefined | null>;
  /** Set to false to temporarily suppress translation (e.g. while wizard loads). */
  enabled?: boolean;
}

export function useTranslatedDocumentValues({
  templateId,
  templateVersion,
  language,
  fieldValues,
  enabled = true,
}: UseTranslatedDocumentValuesOptions): UseTranslatedDocumentValuesResult {

  const [translatedValues, setTranslatedValues] = useState<Record<string, string>>({});
  const [translationStatus, setTranslationStatus] = useState<TranslationStatus>('idle');
  const [snapshot, setSnapshot] = useState<TranslationSnapshotMeta | null>(null);
  const [translationError, setTranslationError] = useState<string | null>(null);

  // Stable ref to track when we should cancel in-flight requests
  const abortControllerRef = useRef<AbortController | null>(null);
  const debounceTimerRef    = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retranslateCountRef = useRef(0); // bumped by retranslate() to force immediate fetch

  /**
   * Core translation fetcher.
   * Called after debounce fires or when retranslate() is invoked.
   */
  const runTranslation = useCallback(async (
    lang: DocumentLanguage,
    tplId: string,
    tplVersion: string,
    fields: Record<string, string>
  ) => {
    // Cancel any in-flight request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    if (Object.keys(fields).length === 0) {
      // Nothing to translate — clear state without loading indicator
      setTranslatedValues({});
      setTranslationStatus('idle');
      setTranslationError(null);
      return;
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    // Set timeout on the abort controller
    const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT_MS);

    setTranslationStatus('loading');
    setTranslationError(null);

    try {
      const data = await api.post('/translation/translate', {
        language:        lang,
        templateId:      tplId,
        templateVersion: tplVersion,
        fields,
      }, {
        signal: controller.signal,
      }) as {
        status: string;
        data: {
          language: string;
          translations: Record<string, string>;
          snapshot: TranslationSnapshotMeta;
        };
      };

      clearTimeout(timeoutId);

      if (data.status !== 'success') {
        setTranslationStatus('failed');
        setTranslationError('Translation service returned an unsuccessful response.');
        return;
      }

      const snap = data.data.snapshot;
      setSnapshot(snap);

      if (snap.status === 'complete') {
        // Provider returned actual translations — use them.
        setTranslatedValues(data.data.translations);
        setTranslationStatus('ready');
      } else {
        // Provider failed (e.g. HTTP 404 on deprecated model, API error).
        // The server fell back to raw English values in the translations map —
        // do NOT propagate those as "translated" values.
        // Keep translatedValues empty so tval() returns raw English honestly.
        setTranslatedValues({});
        setTranslationStatus('failed');
        setTranslationError('The translation service returned an incomplete result.');
      }
    } catch (err) {
      clearTimeout(timeoutId);

      if ((err as Error).name === 'AbortError') {
        // Request was cancelled — either by a newer request or by timeout.
        // Only mark as failed if it was a timeout (not a superseding request).
        // If aborted by a newer request, state will be updated by that one.
        return;
      }

      // Log metadata only
      console.warn(
        `[Translation] Network error — language=${lang} fieldCount=${Object.keys(fields).length}`
      );
      setTranslationStatus('failed');
      setTranslationError(err instanceof Error ? err.message : 'Translation request failed.');
    }
  }, []);

  /**
   * Main effect: reacts to language / field / enabled changes.
   * Implements debounce so we don't fire on every keystroke.
   */
  useEffect(() => {
    // Clear any pending debounce timer
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    // English: no-op — clear any stale translated values immediately
    if (language === DocumentLanguage.EN || !enabled) {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      setTranslatedValues({});
      setTranslationStatus('idle');
      setSnapshot(null);
      setTranslationError(null);
      return;
    }

    // Extract only translatable fields per policy registry (fail-closed)
    const fieldsToTranslate = extractTranslatableFields(templateId, fieldValues);

    // Debounce: schedule translation after user stops typing
    debounceTimerRef.current = setTimeout(() => {
      runTranslation(language, templateId, templateVersion, fieldsToTranslate);
    }, DEBOUNCE_MS);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
    // We intentionally stringify fieldValues for stable comparison.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, templateId, templateVersion, enabled, JSON.stringify(fieldValues), retranslateCountRef.current, runTranslation]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) abortControllerRef.current.abort();
      if (debounceTimerRef.current)    clearTimeout(debounceTimerRef.current);
    };
  }, []);

  /** Force an immediate (non-debounced) retranslation. */
  const retranslate = useCallback(() => {
    retranslateCountRef.current += 1;
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    const fieldsToTranslate = extractTranslatableFields(templateId, fieldValues);
    runTranslation(language, templateId, templateVersion, fieldsToTranslate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, templateId, templateVersion, fieldValues, runTranslation]);

  // ── Derived state ─────────────────────────────────────────────────────────

  const requiresTranslation = language !== DocumentLanguage.EN;

  /**
   * GENERATION SAFETY (Requirement #5):
   * Block generation when translation is required but not yet ready or has failed.
   */
  const isBlockingGeneration: boolean = Boolean(
    requiresTranslation && (
      translationStatus === 'loading' ||
      translationStatus === 'failed' ||
      Boolean(snapshot && snapshot.status !== 'complete')
    )
  );

  const statusMessage: string = (() => {
    if (!requiresTranslation) return '';
    if (snapshot && snapshot.status !== 'complete') {
      return 'Translation failed or incomplete. Final generation is disabled.';
    }
    switch (translationStatus) {
      case 'idle':    return 'Translation will begin after you enter field values.';
      case 'loading': return 'Translating field values…';
      case 'ready':   return `Field values translated to ${language === DocumentLanguage.KN ? 'Kannada' : language}.`;
      case 'failed':  return translationError || 'Translation failed. Please check your connection and retry.';
    }
  })();

  return {
    translatedValues,
    translationStatus,
    snapshot,
    isBlockingGeneration,
    statusMessage,
    retranslate,
  };
}
