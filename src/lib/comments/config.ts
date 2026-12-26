// Liga/desliga os comentários por rede (COMMENTS_* no .env). Desligados por padrão, porque pedir na conexão
// uma permissão que a rede ainda não aprovou atrapalha (ou bloqueia) a conexão dos clientes.
//   vazio   = desligado para todos; a conexão não pede nada novo
//   "admin" = só para os ADMIN_EMAILS (testar e gravar o vídeo da revisão); clientes não veem nada
//   "true"  = ligado para todos; quem já estava conectado precisa reconectar a conta
import { isAdminEmail } from "../admin-emails";
import { env } from "../env";
import { ACTIVE_PLATFORMS } from "../features";
import type { Platform } from "@/generated/prisma/enums";

const FLAGS = {
  FACEBOOK: "COMMENTS_META", INSTAGRAM: "COMMENTS_META", THREADS: "COMMENTS_THREADS",
  YOUTUBE: "COMMENTS_YOUTUBE", BLUESKY: "COMMENTS_BLUESKY",
} as const satisfies Partial<Record<Platform, keyof typeof env>>;

export type CommentsMode = "off" | "admin" | "on";

export function commentsMode(platform: Platform): CommentsMode {
  const flag = platform in FLAGS ? env[FLAGS[platform as keyof typeof FLAGS]] : undefined;
  return flag === "true" ? "on" : flag === "admin" ? "admin" : "off";
}

export function commentsEnabledFor(platform: Platform, email: string | null | undefined) {
  const mode = commentsMode(platform);
  return mode === "on" || (mode === "admin" && isAdminEmail(email));
}

// Redes em que esta pessoa usa comentários agora. Vazio = as telas de comentários não aparecem.
export const commentPlatforms = (email: string | null | undefined) =>
  ACTIVE_PLATFORMS.filter((p) => commentsEnabledFor(p, email));
