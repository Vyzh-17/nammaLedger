import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(5000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required').default('mongodb://127.0.0.1:27017/famcalc'),
  SESSION_SECRET: z
    .string()
    .min(32, 'SESSION_SECRET must be at least 32 characters')
    .default('dev-session-secret-minimum-32-chars-change-in-prod'),
  PASSWORD_RESET_SECRET: z
    .string()
    .min(32, 'PASSWORD_RESET_SECRET must be at least 32 characters')
    .default('dev-password-reset-secret-min-32-chars-change-prod'),
  FRONTEND_URL: z.string().default('http://localhost:5173'),
  COOKIE_DOMAIN: z.string().optional().default(''),
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(7),
  INVITATION_TTL_HOURS: z.coerce.number().int().min(1).max(720).default(72),
  PASSWORD_RESET_TTL_MINUTES: z.coerce.number().int().min(5).max(1440).default(30),
  EMAIL_VERIFICATION_TTL_HOURS: z.coerce.number().int().min(1).max(168).default(24),
  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: z
    .string()
    .optional()
    .default('false')
    .transform((v) => v === 'true'),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  EMAIL_FROM: z.string().optional().default('nammaLedger <noreply@nammaledger.local>'),
  SEED_ADMIN_NAME: z.string().optional().default('Admin'),
  SEED_ADMIN_EMAIL: z.string().optional().default(''),
  SEED_ADMIN_PASSWORD: z.string().optional().default(''),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

if (parsed.data.NODE_ENV === 'production') {
  if (
    parsed.data.SESSION_SECRET.startsWith('dev-') ||
    parsed.data.PASSWORD_RESET_SECRET.startsWith('dev-')
  ) {
    console.error('FATAL: Default dev secrets cannot be used in production.');
    process.exit(1);
  }
}

export const env = parsed.data;

export const allowedOrigins = env.FRONTEND_URL.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
