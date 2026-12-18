// Tokens pessoais do MCP, para ferramentas que não fazem login OAuth (n8n, Cursor, scripts).
// O token só aparece uma vez, ao ser criado; no banco fica apenas o hash SHA-256.
import crypto from "node:crypto";
import { db } from "../db";
import { LimitError } from "../limits";
import { NotFoundError } from "../companies";
import { PERSONAL_TOKEN_PREFIX } from "./config";

export const MAX_TOKENS_PER_USER = 10;

const hash = (token: string) => crypto.createHash("sha256").update(token).digest("hex");

export async function createMcpToken(userId: string, workspaceId: string, rawName: unknown) {
  const name = String(rawName ?? "").replace(/\s+/g, " ").trim().slice(0, 60) || "Token";
  if ((await db.mcpToken.count({ where: { userId } })) >= MAX_TOKENS_PER_USER)
    throw new LimitError(`Você pode ter até ${MAX_TOKENS_PER_USER} tokens. Apague um que não usa mais.`);
  const token = PERSONAL_TOKEN_PREFIX + crypto.randomBytes(30).toString("base64url");
  const row = await db.mcpToken.create({
    data: { userId, workspaceId, name, tokenHash: hash(token), lastChars: token.slice(-4) },
  });
  return { ...row, token };
}

export function listMcpTokens(userId: string) {
  return db.mcpToken.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: { id: true, name: true, lastChars: true, lastUsedAt: true, createdAt: true },
  });
}

export async function deleteMcpToken(userId: string, tokenId: string) {
  const { count } = await db.mcpToken.deleteMany({ where: { id: tokenId, userId } });
  if (!count) throw new NotFoundError("Token não encontrado.");
}

// Confere um token recebido no cabeçalho Authorization. Devolve o dono ou null.
export async function resolveMcpToken(token: string) {
  if (!token.startsWith(PERSONAL_TOKEN_PREFIX) || token.length > 200) return null;
  const row = await db.mcpToken.findUnique({ where: { tokenHash: hash(token) } });
  if (!row) return null;
  // Marca o último uso no máximo uma vez por minuto (evita uma escrita por chamada).
  if (!row.lastUsedAt || Date.now() - row.lastUsedAt.getTime() > 60_000)
    await db.mcpToken.update({ where: { id: row.id }, data: { lastUsedAt: new Date() } });
  return { userId: row.userId, workspaceId: row.workspaceId, tokenId: row.id };
}

// Conectores OAuth (ChatGPT, Claude...) que a pessoa autorizou.
export async function listAuthorizedClients(userId: string) {
  const consents = await db.oauthConsent.findMany({
    where: { userId },
    include: { client: { select: { clientId: true, name: true, uri: true } } },
    orderBy: { updatedAt: "desc" },
  });
  return consents.map((c) => ({ clientId: c.clientId, name: c.client.name || "Aplicativo sem nome", uri: c.client.uri, since: c.createdAt }));
}

// Desconecta um conector: apaga a autorização e os tokens dele. O token de acesso já emitido
// é um JWT conferido localmente e para de valer quando expira (até 1 hora).
export async function revokeAuthorizedClient(userId: string, clientId: string) {
  await db.$transaction([
    db.oauthAccessToken.deleteMany({ where: { userId, clientId } }),
    db.oauthRefreshToken.deleteMany({ where: { userId, clientId } }),
    db.oauthConsent.deleteMany({ where: { userId, clientId } }),
  ]);
}
