/**
 * server/src/routes/translation.routes.ts
 *
 * POST /api/translation/translate
 *
 * Accepts a batch of named field values, runs them through the
 * TranslationService, and returns translated values.
 *
 * Authentication:     Required (authenticate middleware).
 * Input validation:   Zod — language validated against DocumentLanguage registry.
 * Rate limiting:      A dedicated, stricter limiter (30 req/min per IP) is
 *                     applied on top of the global API limiter.
 * Request size:       express.json({ limit: '32kb' }) — enforced globally,
 *                     additionally validated here by field count.
 * Privacy:            Source/translated text is NEVER logged.
 */

import { Router, Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { authenticate } from '../middlewares/authenticate';
import { authorizeStaff } from '../middlewares/authorize';
import { AppError } from '../middlewares/errorHandler';
import { DocumentLanguage, SUPPORTED_LANGUAGES } from '../../../shared/localization/types';
import { TranslationService } from '../services/translation/translation.service';
import {
  GoogleCloudTranslationProvider,
  NoOpTranslationProvider,
  MyMemoryTranslationProvider,
  GeminiTranslationProvider,
} from '../services/translation/google.provider';
import { env } from '../config/env';

// ─── Rate limiter (translation-specific: stricter than global) ────────────────

const translationRateLimiter = rateLimit({
  windowMs: 60_000,       // 1 minute window
  max: 30,                // 30 translation requests per minute per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    message: 'Too many translation requests. Please wait a moment before trying again.',
  },
});

// ─── Singleton service instance ───────────────────────────────────────────────

const provider = env.GOOGLE_TRANSLATION_API_KEY
  ? new GoogleCloudTranslationProvider(env.GOOGLE_TRANSLATION_API_KEY)
  : env.GEMINI_TRANSLATION_API_KEY
  ? new GeminiTranslationProvider(env.GEMINI_TRANSLATION_API_KEY)
  : env.MYMEMORY_API_KEY
  ? new MyMemoryTranslationProvider(env.MYMEMORY_API_KEY)
  : new NoOpTranslationProvider();

if (!env.GOOGLE_TRANSLATION_API_KEY && !env.GEMINI_TRANSLATION_API_KEY && !env.MYMEMORY_API_KEY) {
  console.warn(
    '[Translation] No translation API credentials set. ' +
    'Using NoOpTranslationProvider — translations will return source text unchanged. ' +
    'Set GOOGLE_TRANSLATION_API_KEY, GEMINI_TRANSLATION_API_KEY, or MYMEMORY_API_KEY in server/.env.'
  );
} else if (env.GEMINI_TRANSLATION_API_KEY && !env.GOOGLE_TRANSLATION_API_KEY) {
  console.info('[Translation] Active Translation Provider: Gemini Text Translation API');
} else if (env.MYMEMORY_API_KEY && !env.GOOGLE_TRANSLATION_API_KEY && !env.GEMINI_TRANSLATION_API_KEY) {
  console.info('[Translation] Active Translation Provider: MyMemory Translation API');
}

const translationService = new TranslationService(provider);

// ─── Zod validation schema ────────────────────────────────────────────────────

const MAX_FIELD_COUNT  = 30;
const MAX_VALUE_LENGTH = 2_000; // characters per field

const TranslateRequestSchema = z.object({
  language:        z.enum(SUPPORTED_LANGUAGES as [DocumentLanguage, ...DocumentLanguage[]]),
  templateId:      z.string().min(1).max(64),
  templateVersion: z.string().min(1).max(32).default('latest'),
  fields: z
    .record(z.string(), z.string().max(MAX_VALUE_LENGTH))
    .refine(
      (f) => Object.keys(f).length <= MAX_FIELD_COUNT,
      { message: `A maximum of ${MAX_FIELD_COUNT} fields may be translated per request.` }
    ),
});

// ─── Router ───────────────────────────────────────────────────────────────────

const router = Router();

// All translation routes require authentication.
router.use(authenticate, authorizeStaff);
router.use(translationRateLimiter);

/**
 * POST /api/translation/translate
 *
 * Body:
 * {
 *   language: "kn",
 *   templateId: "tpl_house_rental",
 *   templateVersion: "1.0",
 *   fields: { propertyAddress: "...", describeProperty: "..." }
 * }
 *
 * Response:
 * {
 *   status: "success",
 *   data: {
 *     language: "kn",
 *     translations: { propertyAddress: "...", describeProperty: "..." },
 *     snapshot: { snapshotId, rawValuesHash, provider, timestamp, status }
 *   }
 * }
 */
router.post(
  '/translate',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const parsed = TranslateRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          `Validation error: ${parsed.error.issues.map((e) => e.message).join('; ')}`,
          400
        );
      }

      const { language, templateId, templateVersion, fields } = parsed.data as {
        language: DocumentLanguage;
        templateId: string;
        templateVersion: string;
        fields: Record<string, string>;
      };

      const { translations, snapshot } = await translationService.translateFields({
        templateId,
        templateVersion,
        language: language as DocumentLanguage,
        fields,
      });

      // Return snapshot metadata (without translated text) for provenance,
      // plus the translations map for document compilation.
      const { translations: _omitted, ...snapshotMeta } = snapshot;

      res.status(200).json({
        status: 'success',
        data: {
          language,
          translations,
          snapshot: snapshotMeta,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
