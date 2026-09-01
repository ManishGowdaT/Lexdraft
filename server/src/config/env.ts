import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

// Load environmental variables from .env file
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const envSchema = z.object({
  DATABASE_URL: z.string().url("DATABASE_URL must be a valid PostgreSQL connection URL"),
  PORT: z.string().transform((val) => parseInt(val, 10)).default('5000'),
  JWT_ACCESS_SECRET: z.string().min(8, "JWT_ACCESS_SECRET must be at least 8 characters long"),
  JWT_REFRESH_SECRET: z.string().min(8, "JWT_REFRESH_SECRET must be at least 8 characters long"),
  ALLOWED_ORIGIN: z.string().default('http://localhost:5173'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  TRUST_PROXY: z.string().optional().default('false'),
  RATE_LIMIT_MAX: z.string().transform((val) => parseInt(val, 10)).default('500'),
  RATE_LIMIT_WINDOW_MS: z.string().transform((val) => parseInt(val, 10)).default('900000'), // 15 mins
  FRONTEND_URL: z.string().optional(),
  STORAGE_DRIVER: z.enum(['local', 'persistent_disk', 's3']).default('local'),
  STORAGE_PATH: z.string().optional(),
  S3_BUCKET: z.string().optional(),
  S3_REGION: z.string().optional(),
  S3_ENDPOINT: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  // Translation: kept optional so dev builds work without credentials.
  // When absent, the NoOpTranslationProvider is used (returns source text unchanged).
  GOOGLE_TRANSLATION_API_KEY: z.string().optional(),
  GEMINI_TRANSLATION_API_KEY: z.string().optional(),
  MYMEMORY_API_KEY: z.string().optional(),
  ALLOW_NOOP_TRANSLATION: z.string().optional(),
});

const parseEnv = () => {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    console.error('❌ Invalid environment configuration variables:');
    console.error(JSON.stringify(result.error.format(), null, 2));
    process.exit(1);
  }
  return result.data;
};

export const env = parseEnv();
// Reload: GeminiTranslationProvider wired — 2026-09-01
