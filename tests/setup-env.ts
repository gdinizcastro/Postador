// Valores padrão para rodar os testes localmente. No CI vêm do workflow.
process.env.DATABASE_URL ??= "postgresql://postador:postador@localhost:5432/postador_test";
process.env.BETTER_AUTH_SECRET ??= "test-secret-test-secret-test-secret-123";
process.env.TOKEN_ENCRYPTION_KEY ??= Buffer.alloc(32, 7).toString("base64");
(process.env as Record<string, string>).NODE_ENV = "test";
