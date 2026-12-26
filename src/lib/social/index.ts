import path from "node:path";
import { db } from "../db";
import { decrypt, encrypt } from "../crypto";
import { BASE_URL, env } from "../env";
import { publishFacebook, publishInstagram } from "./meta";
import { publishTikTok, tiktokRefresh } from "./tiktok";
import { publishX, xRefresh } from "./x";
import { blueskyRefresh, publishBluesky } from "./bluesky";
import { publishThreads, threadsRefresh } from "./threads";
import { publishYouTube, youtubeRefresh } from "./youtube";
import { pinterestRefresh, publishPinterest } from "./pinterest";
import { isAuthError, markNeedsReconnect, ReconnectError } from "./reconnect";
import type { ConnectedAccount, DiscoveredAccount, MediaFile, PublishOptions, PublishResult } from "./types";
import type { Media, SocialAccount } from "@/generated/prisma/client";

// filePath: cópia local para as redes lerem (ver localCopy em storage.ts).
export function mediaFile(m: Media, filePath = path.resolve(env.UPLOAD_DIR, m.fileName)): MediaFile {
  return {
    path: filePath,
    name: m.fileName,
    mime: m.mime,
    kind: m.kind === "VIDEO" ? "video" : "image",
    url: `${BASE_URL}/media/${m.fileName}`,
  };
}

type Tokens = { accessToken: string; refreshToken?: string | null; expiresAt: Date };
const DAY = 24 * 3600 * 1000;

// Como renovar o token de cada rede e com quanta antecedência.
// Threads não tem refresh token: o próprio token longo (60 dias) é renovado antes de vencer.
const REFRESHERS: Partial<Record<SocialAccount["platform"], { ahead: number; run: (a: ConnectedAccount) => Promise<Tokens> | null }>> = {
  TIKTOK: { ahead: 60_000, run: (a) => a.refreshToken ? tiktokRefresh(a.refreshToken) : null },
  X: { ahead: 60_000, run: (a) => a.refreshToken ? xRefresh(a.refreshToken) : null },
  YOUTUBE: { ahead: 60_000, run: (a) => a.refreshToken ? youtubeRefresh(a.refreshToken) : null },
  BLUESKY: { ahead: 5 * 60_000, run: (a) => a.refreshToken ? blueskyRefresh(a.serviceUrl || "https://bsky.social", a.refreshToken) : null },
  THREADS: { ahead: 7 * DAY, run: (a) => threadsRefresh(a.accessToken) },
  // Pinterest: token de 30 dias; o refresh token vence em 60, então renova com folga.
  PINTEREST: { ahead: 10 * DAY, run: (a) => a.refreshToken ? pinterestRefresh(a.refreshToken) : null },
};

// Descriptografa os tokens e renova os que estão para expirar.
export async function loadAccount(sa: SocialAccount): Promise<ConnectedAccount> {
  const acc: ConnectedAccount = {
    id: sa.id,
    platform: sa.platform,
    externalId: sa.externalId,
    name: sa.name,
    accessToken: decrypt(sa.accessTokenEnc),
    refreshToken: sa.refreshTokenEnc ? decrypt(sa.refreshTokenEnc) : null,
    expiresAt: sa.expiresAt,
    serviceUrl: sa.serviceUrl,
    destinationId: sa.destinationId,
  };
  const r = REFRESHERS[acc.platform];
  const expiring = r && acc.expiresAt && acc.expiresAt.getTime() < Date.now() + r.ahead;
  if (!expiring) return acc;
  let t: Tokens | null;
  try {
    t = await r.run(acc);
  } catch (e) {
    // Threads: se a renovação falhar mas o token ainda vale, publica com ele mesmo.
    if (acc.platform === "THREADS" && acc.expiresAt!.getTime() > Date.now()) return acc;
    // A rede não aceita mais o refresh token: só reconectando a conta.
    if (isAuthError((e as Error).message ?? "")) {
      await markNeedsReconnect(sa.id);
      throw new ReconnectError(acc.platform);
    }
    throw e;
  }
  if (!t) return acc;
  const refreshToken = t.refreshToken ?? acc.refreshToken;
  await db.socialAccount.update({
    where: { id: sa.id },
    data: { accessTokenEnc: encrypt(t.accessToken), refreshTokenEnc: refreshToken ? encrypt(refreshToken) : null, expiresAt: t.expiresAt },
  });
  return { ...acc, accessToken: t.accessToken, refreshToken, expiresAt: t.expiresAt };
}

export async function publishTo(acc: ConnectedAccount, media: MediaFile, caption: string, opts: PublishOptions = {}): Promise<PublishResult> {
  switch (acc.platform) {
    case "FACEBOOK": return publishFacebook(acc, media, caption, opts.format);
    case "INSTAGRAM": return publishInstagram(acc, media, caption, opts.format);
    case "TIKTOK": return publishTikTok(acc, media, caption, opts.tiktokPrivacy, opts.tiktok);
    case "X":
      if (caption.length > 280) throw new Error("O X aceita até 280 caracteres.");
      return publishX(acc, media, caption);
    case "BLUESKY": return publishBluesky(acc, media, caption);
    case "THREADS": return publishThreads(acc, media, caption);
    case "YOUTUBE": return publishYouTube(acc, media, caption);
    case "PINTEREST": return publishPinterest(acc, media, caption);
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
      serviceUrl: a.serviceUrl ?? null,
      needsReconnect: false,
    };
    // A pasta do Pinterest só é definida na primeira conexão; reconectar mantém a escolhida.
    const destination = a.destinationId ? { destinationId: a.destinationId, destinationName: a.destinationName ?? null } : {};
    await db.socialAccount.upsert({
      where: { companyId_platform_externalId: { companyId, platform: a.platform, externalId: a.externalId } },
      create: { companyId, platform: a.platform, externalId: a.externalId, ...data, ...destination },
      update: data,
    });
  }
}
