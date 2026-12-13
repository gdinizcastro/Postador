import { z } from "zod";

// Validação central das variáveis de ambiente (falha cedo se faltar algo essencial).
const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().default("redis://localhost:6379"),
  PUBLIC_BASE_URL: z.string().url().default("http://localhost:3000"),
  BETTER_AUTH_SECRET: z.string().min(32),
  // Chave de 32 bytes em base64 para criptografar tokens das redes: `openssl rand -base64 32`
  TOKEN_ENCRYPTION_KEY: z.string().min(40),
  UPLOAD_DIR: z.string().default("./uploads"),

  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),

  META_APP_ID: z.string().optional(),
  META_APP_SECRET: z.string().optional(),
  TIKTOK_CLIENT_KEY: z.string().optional(),
  TIKTOK_CLIENT_SECRET: z.string().optional(),
  X_CLIENT_ID: z.string().optional(),
  X_CLIENT_SECRET: z.string().optional(),

  MERCADOPAGO_ACCESS_TOKEN: z.string().optional(),
  MERCADOPAGO_WEBHOOK_SECRET: z.string().optional(),
  PRO_PRICE_BRL: z.coerce.number().default(39.9),
});

export const env = schema.parse(process.env);
export const BASE_URL = env.PUBLIC_BASE_URL.replace(/\/+$/, "");
