import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  DATABASE_URL: z.string().optional().default(''),
  JWT_SECRET: z.string().optional().default(''),
  JWT_EXPIRES_IN: z.string().default('7d'),
  GROQ_API_KEY: z.string().optional().default(''),
  GROQ_MODEL: z.string().default('llama-3.1-8b-instant'),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  SIMULATOR_INTERVAL_MS: z.coerce.number().int().min(100).default(3000),
  SIMULATOR_AUTOSTART: z
    .string()
    .optional()
    .transform((v) => v !== 'false'),
  SIMULATOR_SEED: z.coerce.number().int().default(42),
  ADMIN_NAME: z.string().default('Match Admin'),
  ADMIN_EMAIL: z.string().email().default('admin@krikbuzz.live'),
  ADMIN_PASSWORD: z.string().optional().default(''),
});

const parsed = envSchema.parse(process.env);

const isProd = parsed.NODE_ENV === 'production';

if (isProd && !parsed.JWT_SECRET) {
  throw new Error('JWT_SECRET environment variable must be set in production.');
}

if (isProd && parsed.JWT_SECRET.length < 16) {
  throw new Error('JWT_SECRET must be at least 16 characters long in production.');
}

export const env = {
  ...parsed,
  JWT_SECRET: parsed.JWT_SECRET || 'dev-only-krikbuzz-live-jwt-secret-change-me',
  CLIENT_ORIGINS: parsed.CLIENT_ORIGIN.split(',')
    .map((o) => o.trim())
    .filter(Boolean),
};
