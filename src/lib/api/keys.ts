// Chaves da API ("pak_..."). A chave só aparece uma vez, ao ser criada; no banco fica apenas o hash SHA-256.
import crypto from "node:crypto";
import { monthStart } from "../ai-captions";
import { db } from "../db";
import { NotFoundError } from "../companies";
import { LimitError } from "../limits";
import { API_KEY_PREFIX } from "./config";

export const MAX_API_KEYS = 10;

const hash = (key: string) => crypto.createHash("sha256").update(key).digest("hex");

export async function createApiKey(workspaceId: string, userId: string, input: { name?: unknown; companyId?: string | null; readOnly?: boolean }) {
  const name = String(input.name ?? "").replace(/\s+/g, " ").trim().slice(0, 60) || "Chave";
  if (input.companyId && !(await db.company.findFirst({ where: { id: input.companyId, workspaceId }, select: { id: true } })))
    throw new NotFoundError("Empresa não encontrada.");
  if ((await db.apiKey.count({ where: { workspaceId, revokedAt: null } })) >= MAX_API_KEYS)
    throw new LimitError(`Você pode ter até ${MAX_API_KEYS} chaves. Apague uma que não usa mais.`);
  const key = API_KEY_PREFIX + crypto.randomBytes(30).toString("base64url");
  const row = await db.apiKey.create({
    data: { workspaceId, userId, name, companyId: input.companyId || null, readOnly: !!input.readOnly, keyHash: hash(key), lastChars: key.slice(-4) },
  });
  return { id: row.id, name: row.name, key };
}

// Chaves ativas da conta, com quantos posts cada uma criou no mês.
export function listApiKeys(workspaceId: string) {
  return db.apiKey.findMany({
    where: { workspaceId, revokedAt: null },
    orderBy: { createdAt: "desc" },
    select: {
      id: true, name: true, lastChars: true, readOnly: true, lastUsedAt: true, createdAt: true,
      company: { select: { name: true } }, user: { select: { name: true } },
      _count: { select: { posts: { where: { createdAt: { gte: monthStart() } } } } },
    },
  });
}

export async function revokeApiKey(workspaceId: string, id: string) {
  const { count } = await db.apiKey.updateMany({ where: { id, workspaceId, revokedAt: null }, data: { revokedAt: new Date() } });
  if (!count) throw new NotFoundError("Chave não encontrada.");
}

export async function findApiKey(key: string) {
  if (!key.startsWith(API_KEY_PREFIX) || key.length > 200) return null;
  const row = await db.apiKey.findUnique({ where: { keyHash: hash(key) } });
  if (!row || row.revokedAt) return null;
  // Marca o último uso no máximo uma vez por minuto (evita uma escrita por chamada).
  if (!row.lastUsedAt || Date.now() - row.lastUsedAt.getTime() > 60_000)
    await db.apiKey.update({ where: { id: row.id }, data: { lastUsedAt: new Date() } });
  return row;
}

export const apiPostsThisMonth = (workspaceId: string) =>
  db.apiPost.count({ where: { workspaceId, createdAt: { gte: monthStart() } } });
