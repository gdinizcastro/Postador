import type { MetaFormat } from "./types";

// Formatos no Facebook e no Instagram, por tipo de mídia (usado no servidor e no formulário).
// Vídeo no feed do Instagram sai sempre como Reels.
export function allowedFormats(platform: "FACEBOOK" | "INSTAGRAM", kind: "IMAGE" | "VIDEO"): MetaFormat[] {
  if (platform === "INSTAGRAM") return kind === "VIDEO" ? ["REELS", "STORY"] : ["FEED", "STORY"];
  return kind === "VIDEO" ? ["FEED", "REELS", "STORY"] : ["FEED", "STORY"];
}

export const FORMAT_LABEL: Record<MetaFormat, string> = { FEED: "Post no feed", REELS: "Reels", STORY: "Story" };
