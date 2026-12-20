import 'dotenv/config';
import { z } from 'zod';
import { readFileSync } from 'node:fs';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().url().optional(),
  PG_SSL_CA: z.string().optional(),
  PG_SSL_CA_FILE: z.string().optional(),
  JWT_SECRET: z.string().min(32).optional(),
  CORS_ORIGINS: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  PUBLIC_API_ORIGIN: z.string().url().optional(),
});

// dotenv files use empty placeholders in the committed example. Treat those as
// unset so defaults and optional fields behave the same as absent variables.
const normalizedProcessEnv = Object.fromEntries(
  Object.entries(process.env).map(([key, value]) => [key, value === '' ? undefined : value]),
);
const parsed = envSchema.safeParse(normalizedProcessEnv);
if (!parsed.success) {
  throw new Error(`Invalid environment configuration: ${parsed.error.issues.map((issue) => issue.path.join('.') + ' ' + issue.message).join('; ')}`);
}

export const env = parsed.data;

export function assertEmailDeliveryConfiguration(): void {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM || !env.PUBLIC_API_ORIGIN) {
    throw new Error('Email delivery needs RESEND_API_KEY, EMAIL_FROM, and PUBLIC_API_ORIGIN.');
  }
  if (env.NODE_ENV === 'production' && new URL(env.PUBLIC_API_ORIGIN).protocol !== 'https:') {
    throw new Error('PUBLIC_API_ORIGIN must use HTTPS in production.');
  }
}

export function assertAuthConfiguration(): void {
  if (!env.JWT_SECRET) throw new Error('JWT_SECRET must be set to a random secret with at least 32 characters.');
}

export function assertDatabaseConfiguration(): void {
  if (!env.DATABASE_URL) throw new Error('DATABASE_URL is required to connect to PostgreSQL.');
  if (process.env.VERCEL && env.PG_SSL_CA_FILE) {
    throw new Error('PG_SSL_CA_FILE points to a local file that is not available on Vercel. Set PG_SSL_CA to the full PEM certificate instead.');
  }
  if (env.NODE_ENV === 'production' && !env.PG_SSL_CA && !env.PG_SSL_CA_FILE) {
    throw new Error('PG_SSL_CA is required in production so PostgreSQL certificates are verified.');
  }
}

export function loadDatabaseCa(): string | undefined {
  if (env.PG_SSL_CA) return env.PG_SSL_CA;
  if (env.PG_SSL_CA_FILE) {
    return readFileSync(env.PG_SSL_CA_FILE, 'utf8');
  }
  return undefined;
}
