import type { Platform } from "@/generated/prisma/enums";

// O servidor roda em UTC; os clientes são do Brasil. Datas no painel sempre neste fuso.
export const APP_TIMEZONE = "America/Sao_Paulo";

export const formatDateTime = (d: Date) =>
  d.toLocaleString("pt-BR", { timeZone: APP_TIMEZONE, dateStyle: "short", timeStyle: "short" });

export const PLATFORM_LABEL: Record<Platform, string> = {
  FACEBOOK: "Facebook", INSTAGRAM: "Instagram", TIKTOK: "TikTok", X: "X",
  BLUESKY: "Bluesky", THREADS: "Threads", YOUTUBE: "YouTube", PINTEREST: "Pinterest",
};
