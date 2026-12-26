import os from "node:os";
import path from "node:path";

// Valores padrão para rodar os testes localmente. No CI vêm do workflow.
process.env.DATABASE_URL ??= "postgresql://postador:postador@localhost:5432/postador_test";
process.env.BETTER_AUTH_SECRET ??= "test-secret-test-secret-test-secret-123";
process.env.TOKEN_ENCRYPTION_KEY ??= Buffer.alloc(32, 7).toString("base64");
(process.env as Record<string, string>).NODE_ENV = "test";
// Publicações: mídia num diretório temporário e URL pública HTTPS (o Instagram exige).
process.env.UPLOAD_DIR ??= path.join(os.tmpdir(), "postador-test-uploads");
process.env.PUBLIC_BASE_URL ??= "https://postador.test";
// Mercado Pago: a API é sempre mockada nos testes (token falso).
process.env.MERCADOPAGO_ACCESS_TOKEN = "TEST-token-falso";
// Legendas com IA: os testes nunca chamam a API real da Claude (o cliente é mockado).
process.env.ANTHROPIC_API_KEY = "";
// O X fica escondido no site (X_ENABLED desligado), mas a integração continua testada.
process.env.X_ENABLED ??= "true";
// Login com Google: credenciais falsas; o endereço do Google é sempre mockado.
process.env.GOOGLE_CLIENT_ID = "google-teste";
process.env.GOOGLE_CLIENT_SECRET = "segredo-teste";
