import path from "node:path";
import { db } from "../db";
import { decrypt, encrypt } from "../crypto";
import { BASE_URL, env } from "../env";
import { publishFacebook, publishInstagram } from "./meta";
import { publishTikTok, tiktokRefresh } from "./tiktok";
import { publishX, xRefresh } from "./x";
import type { ConnectedAccount, DiscoveredAccount, MediaFile, PublishOptions, PublishResult } from "./types";
import type { Media, SocialAccount } from "@/generated/prisma/client";

export function mediaFile(m: Media): MediaFile {
  return {
    path: path.resolve(env.UPLOAD_DIR, m.fileName),
    name: m.fileName,
    mime: m.mime,
    kind: m.kind === "VIDEO" ? "video" : "image",
    url: `${BASE_URL}/media/${m.fileName}`,
  };
}

// Descriptografa os tokens e renova os que estão para expirar (TikTok e X).
export async function loadAccount(sa: SocialAccount): Promise<ConnectedAccount> {
  const acc: ConnectedAccount = {
    id: sa.id,
    platform: sa.platform,
    externalId: sa.externalId,
    accessToken: decrypt(sa.accessTokenEnc),
    refreshToken: sa.refreshTokenEnc ? decrypt(sa.refreshTokenEnc) : null,
    expiresAt: sa.expiresAt,
  };
  const expiring = acc.expiresAt && acc.expiresAt.getTime() < Date.now() + 60_000;
  if (expiring && acc.refreshToken && (acc.platform === "TIKTOK" || acc.platform === "X")) {
    const t = acc.platform === "TIKTOK" ? await tiktokRefresh(acc.refreshToken) : await xRefresh(acc.refreshToken);
    await db.socialAccount.update({
      where: { id: sa.id },
      data: { accessTokenEnc: encrypt(t.accessToken), refreshTokenEnc: encrypt(t.refreshToken), expiresAt: t.expiresAt },
    });
    Object.assign(acc, t);
  }
  return acc;
}

export async function publishTo(acc: ConnectedAccount, media: MediaFile, caption: string, opts: PublishOptions = {}): Promise<PublishResult> {
  switch (acc.platform) {
    case "FACEBOOK": return publishFacebook(acc, media, caption);
    case "INSTAGRAM": return publishInstagram(acc, media, caption);
    case "TIKTOK": return publishTikTok(acc, media, caption, opts.tiktokPrivacy, opts.tiktok);
    case "X":
      if (caption.length > 280) throw new Error("O X aceita até 280 caracteres.");
      return publishX(acc, media, caption);
  }
}

// Salva (ou atualiza) as contas encontradas no OAuth dentro de uma empresa.
export async function saveDiscoveredAccounts(companyId: string, found: DiscoveredAccount[]) {
  for (const a of found) {
    const data = {
      name: a.name,
      subtitle: a.subtitle,
      providerUserId: a.providerUserId ?? null,
      accessTokenEnc: encrypt(a.accessToken),
      refreshTokenEnc: a.refreshToken ? encrypt(a.refreshToken) : null,
      expiresAt: a.expiresAt ?? null,
    };
    await db.socialAccount.upsert({
      where: { companyId_platform_externalId: { companyId, platform: a.platform, externalId: a.externalId } },
      create: { companyId, platform: a.platform, externalId: a.externalId, ...data },
      update: data,
    });
  }
}
