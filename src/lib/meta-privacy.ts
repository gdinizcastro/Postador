// Atende os pedidos da Meta quando alguém remove o app ou pede exclusão dos dados.
import crypto from "node:crypto";
import { db } from "./db";

import type { Platform } from "@/generated/prisma/enums";

// O Threads tem App ID/Secret e ids de usuário próprios, por isso é tratado à parte.
export type MetaProvider = "meta" | "threads";
const PLATFORMS: Record<MetaProvider, Platform[]> = { meta: ["FACEBOOK", "INSTAGRAM"], threads: ["THREADS"] };

// Remove as contas conectadas por esse usuário da Meta (Páginas e Instagram, ou Threads),
// em todas as empresas (os destinos de publicação dessas contas vão junto).
export async function removeMetaUserAccounts(providerUserId: string, provider: MetaProvider = "meta") {
  const r = await db.socialAccount.deleteMany({
    where: { providerUserId, platform: { in: PLATFORMS[provider] } },
  });
  return r.count;
}

export async function handleMetaDataDeletion(providerUserId: string, provider: MetaProvider = "meta") {
  const code = crypto.randomBytes(9).toString("base64url");
  const req = await db.dataDeletionRequest.create({ data: { code, provider, providerUserId } });
  const deletedCount = await removeMetaUserAccounts(providerUserId, provider);
  await db.dataDeletionRequest.update({
    where: { id: req.id },
    data: { status: "COMPLETED", deletedCount, completedAt: new Date() },
  });
  return { code, deletedCount };
}

export function findDeletionRequest(code: string) {
  return db.dataDeletionRequest.findUnique({ where: { code } });
}
