import { BASE_URL } from "../env";

// Endereço do servidor MCP do Postador (é também o "resource" dos tokens OAuth).
export const MCP_RESOURCE = `${BASE_URL}/mcp`;
// "postador" = acesso às ferramentas do MCP; os outros são do login (OpenID) e da renovação do token.
export const MCP_SCOPES = ["openid", "profile", "email", "offline_access", "postador"] as const;
// Prefixo dos tokens pessoais (n8n, Cursor, scripts). O resto do token é aleatório.
export const PERSONAL_TOKEN_PREFIX = "pst_";
