// Atende os pedidos da Meta quando alguém remove o app ou pede exclusão dos dados.
import crypto from "node:crypto";
import { db } from "./db";

const META_PLATFORMS = ["FACEBOOK", "INSTAGRAM"] as const;

// Remove as Páginas e contas do Instagram conectadas por esse usuário da Meta,
// em todas as empresas (os destinos de publicação dessas contas vão junto).
export async function removeMetaUserAccounts(providerUserId: string) {
  const r = await db.socialAccount.deleteMany({
    where: { providerUserId, platform: { in: [...META_PLATFORMS] } },
  });
  return r.count;
}

export async function handleMetaDataDeletion(providerUserId: string) {
  const code = crypto.randomBytes(9).toString("base64url");
  const req = await db.dataDeletionRequest.create({ data: { code, provider: "meta", providerUserId } });
  const deletedCount = await removeMetaUserAccounts(providerUserId);
  await db.dataDeletionRequest.update({
    where: { id: req.id },
    data: { status: "COMPLETED", deletedCount, completedAt: new Date() },
  });
  return { code, deletedCount };
}

export function findDeletionRequest(code: string) {
  return db.dataDeletionRequest.findUnique({ where: { code } });
}
