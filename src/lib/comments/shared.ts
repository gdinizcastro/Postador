// Comentários: limites de cada rede (usado no servidor e nas telas).
import type { Platform } from "@/generated/prisma/enums";
import type { MetaFormat } from "../social/types";

// Caracteres por comentário. Rede fora desta lista não tem comentários no Postador:
// TikTok e Pinterest não oferecem isso na API, e o X cobra por leitura e por resposta.
export const COMMENT_MAX: Partial<Record<Platform, number>> = {
  FACEBOOK: 8000, INSTAGRAM: 2200, THREADS: 500, YOUTUBE: 10_000, BLUESKY: 300,
};

// Conta como a rede conta (grafemas no Bluesky; um emoji = 1).
export const commentLength = (platform: Platform, text: string) =>
  platform === "BLUESKY" ? [...new Intl.Segmenter("pt-BR", { granularity: "grapheme" }).segment(text)].length : [...text].length;

// Story não recebe comentário.
export const acceptsFirstComment = (platform: Platform, platforms: Platform[], format?: MetaFormat) =>
  platforms.includes(platform) && format !== "STORY";
