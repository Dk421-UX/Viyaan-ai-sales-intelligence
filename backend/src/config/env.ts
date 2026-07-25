import dotenv from "dotenv";
import path from "path";

// Load from current working directory
dotenv.config();
// Also load from backend/.env if running from workspace root
dotenv.config({ path: path.resolve(process.cwd(), "backend/.env") });
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  API_PORT: z.coerce.number().int().positive().default(4000),
  API_VERSION: z.string().default("v1"),
  FRONTEND_ORIGIN: z.string().default("http://localhost:3000,http://127.0.0.1:3000"),
  SUPABASE_URL: z.string().url(),
  SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  GROQ_API_KEY: z.string().optional(),
  GROQ_MODEL: z.string().default("llama-3.3-70b-versatile"),
  DEFAULT_AI_PROVIDER: z.enum(["groq"]).default("groq"),
  INTERNAL_SESSION_SECRET: z.string().min(32).optional(),
  AI_TIMEOUT_MS: z.coerce.number().int().positive().default(20_000),
  AI_MAX_RETRIES: z.coerce.number().int().min(0).max(5).default(2),
  SEED_DEFAULT_USER: z.coerce.boolean().default(false),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info")
});

export type AppEnv = z.infer<typeof envSchema>;

export const env: AppEnv = envSchema.parse(process.env);

if (!env.INTERNAL_SESSION_SECRET && env.NODE_ENV === "production") {
  console.warn("WARNING: INTERNAL_SESSION_SECRET is not set. Falling back to SUPABASE_SERVICE_ROLE_KEY for internal session signing.");
}

if (!env.GROQ_API_KEY && env.NODE_ENV !== "test") {
  console.warn("⚠️ WARNING: GROQ_API_KEY is not set in environment variables! Groq AI features will require an API key.");
}
