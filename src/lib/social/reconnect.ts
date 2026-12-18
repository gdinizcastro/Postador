// Contas cuja autorização deixou de valer (token expirado, revogado, ou criado por outro app,
// como na troca das chaves de teste pelas de produção). Em vez do erro cru da rede, o site
// mostra um aviso com o botão "Reconectar".
import { db } from "../db";
import { PLATFORM_LABEL } from "../format";
import type { Platform } from "@/generated/prisma/enums";

// Mensagens que as redes devolvem quando o token não serve mais.
const AUTH_ERROR = new RegExp([
  "refresh[ _]token",                 // TikTok/Pinterest/X: "Refresh token is invalid or expired"
  "invalid[_ ]grant",                 // OAuth2 (Google, X, Pinterest)
  "access[_ ]token[_ ]?(is )?(invalid|expired|revoked)",
  "token (is |has )?(invalid|expired|been revoked)",
  "invalid[_ ]?token|expired[_ ]?token", // Bluesky: ExpiredToken / InvalidToken
  "error validating access token",    // Meta (OAuthException 190)
  "session has (expired|been invalidated)",
  "user has not authorized application",
  "reconecte a conta",
].join("|"), "i");

export const isAuthError = (message: string) => AUTH_ERROR.test(message);

export class ReconnectError extends Error {
  constructor(public platform: Platform) {
    super(reconnectMessage(platform));
  }
}

export const reconnectMessage = (platform: Platform) =>
  `A conexão com o ${PLATFORM_LABEL[platform]} expirou. Reconecte a conta para voltar a publicar.`;

// Qual botão de conexão reconecta cada rede (Facebook e Instagram vêm juntos pela Meta).
const PROVIDER_SLUG: Record<Platform, string | null> = {
  FACEBOOK: "meta", INSTAGRAM: "meta", THREADS: "threads", TIKTOK: "tiktok",
  YOUTUBE: "youtube", PINTEREST: "pinterest", X: "x",
  BLUESKY: null, // conecta por formulário (senha de app) na tela Contas
};

// Link do botão "Reconectar": já abre o login da rede na empresa da conta.
export function reconnectHref(platform: Platform, companyId: string) {
  const slug = PROVIDER_SLUG[platform];
  return slug ? `/api/connect/${slug}?empresa=${encodeURIComponent(companyId)}` : "/app/contas";
}

export async function markNeedsReconnect(accountId: string) {
  await db.socialAccount.update({ where: { id: accountId }, data: { needsReconnect: true } }).catch(() => {});
}
