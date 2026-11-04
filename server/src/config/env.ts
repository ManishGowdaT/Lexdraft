import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';

// Load local variables from the server project regardless of whether the
// process is running from ts-node source or compiled server/dist output.
// In Render, process.env is injected by the platform and no .env file is
// required. Existing process variables intentionally take precedence.
const envFile = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(__dirname, '../../.env'),
  path.resolve(__dirname, '../../../../.env'),
].find((candidate) => fs.existsSync(candidate));

if (envFile) dotenv.config({ path: envFile });

const envSchema = z.object({
  DATABASE_URL: z.string().url("DATABASE_URL must be a valid PostgreSQL connection URL"),
  PORT: z.string().transform((val) => parseInt(val, 10)).prefault('5001'),
  JWT_ACCESS_SECRET: z.string().min(8, "JWT_ACCESS_SECRET must be at least 8 characters long"),
  JWT_REFRESH_SECRET: z.string().min(8, "JWT_REFRESH_SECRET must be at least 8 characters long"),
  ALLOWED_ORIGIN: z.string().default('http://localhost:5173'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  // Outbound mail is being standardized on SMTP. Keep the provider explicit
  // in deployment configuration while defaulting older environments to SMTP
  // during the staged rollout. No provider other than SMTP is accepted.
  MAIL_PROVIDER: z.literal('smtp').default('smtp'),
  SMTP_HOST: z.string().trim().min(1, 'SMTP_HOST is required'),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_SECURE: z.enum(['true', 'false']).default('false'),
  SMTP_FROM: z.string().trim().email('SMTP_FROM must be a valid email address'),
  SMTP_USER: z.string().trim().min(1, 'SMTP_USER is required'),
  SMTP_PASS: z.string().refine((value) => value.trim().length > 0, 'SMTP_PASS must not be blank'),
  TRUST_PROXY: z.string().optional().default('false'),
  RATE_LIMIT_MAX: z.string().transform((val) => parseInt(val, 10)).prefault('500'),
  RATE_LIMIT_WINDOW_MS: z.string().transform((val) => parseInt(val, 10)).prefault('900000'), // 15 mins
  FRONTEND_URL: z.string().optional(),
  // Public Client signup is closed unless a trusted receiving organization is configured.
  // Organization IDs are Prisma strings; seeded legacy tenants may use
  // non-UUID identifiers even though newly created records default to UUIDs.
  CLIENT_SIGNUP_ORGANIZATION_ID: z.string().trim().min(1).max(100).optional(),
  CLIENT_REQUESTS_ENABLED: z.enum(['true', 'false']).default('false'),
  CLIENT_INTAKE_ENABLED: z.enum(['true', 'false']).default('false'),
  CLIENT_DOCUMENTS_ENABLED: z.enum(['true', 'false']).default('false'),
  STORAGE_DRIVER: z.enum(['local', 'persistent_disk', 'database', 's3']).default('local'),
  STORAGE_PATH: z.string().optional(),
  S3_BUCKET: z.string().optional(),
  S3_REGION: z.string().optional(),
  S3_ENDPOINT: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  // PDF-template classification providers. Optional because development
  // defaults to the deterministic mock classifier.
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_API_KEY_2: z.string().optional(),
  GEMINI_API_KEY_FALLBACK: z.string().optional(),
  GEMINI_MODEL: z.string().optional(),
  GROK_API_KEY: z.string().optional(),
  XAI_API_KEY: z.string().optional(),
  GROK_MODEL: z.string().optional(),
  GROK_BASE_URL: z.string().url().optional(),
  // Translation: kept optional so dev builds work without credentials.
  // When absent, the NoOpTranslationProvider is used (returns source text unchanged).
  GOOGLE_TRANSLATION_API_KEY: z.string().optional(),
  GEMINI_TRANSLATION_API_KEY: z.string().optional(),
  MYMEMORY_API_KEY: z.string().optional(),
  ALLOW_NOOP_TRANSLATION: z.string().optional(),
  REDIS_URL: z.string().url().optional(),
  TEMPLATE_QUEUE_NAME: z.string().default('lexdraft-template-processing'),
  OCR_SERVICE_URL: z.string().url().optional(),
  OCR_SERVICE_TOKEN: z.string().min(32, 'OCR_SERVICE_TOKEN must contain at least 32 characters').optional(),
  // Live provider calls are opt-in for explicit manual testing only.
  CLASSIFICATION_MODE: z.enum(['live', 'mock']).default('mock'),
  RUN_TEMPLATE_WORKER: z.enum(['true', 'false']).default('false'),
  LIBREOFFICE_PATH: z.string().optional(),
  RAZORPAY_MODE: z.enum(['test']).default('test'),
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
}).superRefine((value, context) => {
  if (value.STORAGE_DRIVER === 's3') {
    if (!value.S3_BUCKET?.trim()) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['S3_BUCKET'], message: 'S3_BUCKET is required when STORAGE_DRIVER=s3' });
    }
    if (!value.S3_REGION?.trim()) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['S3_REGION'], message: 'S3_REGION is required when STORAGE_DRIVER=s3' });
    }

    const hasAccessKey = Boolean(value.S3_ACCESS_KEY_ID?.trim());
    const hasSecretKey = Boolean(value.S3_SECRET_ACCESS_KEY?.trim());
    if (hasAccessKey !== hasSecretKey) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['S3_ACCESS_KEY_ID'],
        message: 'Set both S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY, or neither when using an attached IAM role/default credential provider'
      });
    }
  }

  if (value.SMTP_PORT === 587 && value.SMTP_SECURE !== 'false') {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['SMTP_SECURE'],
      message: 'SMTP_SECURE must be false for port 587 (STARTTLS)'
    });
  }
  if (value.SMTP_PORT === 465 && value.SMTP_SECURE !== 'true') {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['SMTP_SECURE'],
      message: 'SMTP_SECURE must be true for port 465 (implicit TLS)'
    });
  }
  if (value.NODE_ENV === 'production' && value.OCR_SERVICE_URL && !value.OCR_SERVICE_TOKEN) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['OCR_SERVICE_TOKEN'],
      message: 'OCR_SERVICE_TOKEN is required in production when OCR_SERVICE_URL is configured'
    });
  }
});

const parseEnv = () => {
  // Accept the previous sender variable during this configuration-only phase
  // so an existing local/server environment can be validated without editing
  // its secret-bearing .env file. SMTP_FROM is canonical for new environments.
  const rawEnv = {
    ...process.env,
    SMTP_FROM: process.env.SMTP_FROM ?? process.env.SMTP_FROM_EMAIL,
  };
  const result = envSchema.safeParse(rawEnv);
  if (!result.success) {
    console.error('❌ Invalid environment configuration variables:');
    console.error(JSON.stringify(result.error.format(), null, 2));
    process.exit(1);
  }
  return result.data;
};

export const env = parseEnv();
// Reload: GeminiTranslationProvider wired — 2026-09-01
