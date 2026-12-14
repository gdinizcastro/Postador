import type { Platform } from "@/generated/prisma/enums";

// O servidor roda em UTC; os clientes são do Brasil. Datas no painel sempre neste fuso.
export const APP_TIMEZONE = "America/Sao_Paulo";

export const formatDateTime = (d: Date) =>
  d.toLocaleString("pt-BR", { timeZone: APP_TIMEZONE, dateStyle: "short", timeStyle: "short" });

export const PLATFORM_LABEL: Record<Platform, string> = {
  FACEBOOK: "Facebook", INSTAGRAM: "Instagram", TIKTOK: "TikTok", X: "X",
  BLUESKY: "Bluesky", THREADS: "Threads", YOUTUBE: "YouTube", PINTEREST: "Pinterest",
};

export const PLATFORM_COLOR: Record<Platform, string> = {
  FACEBOOK: "bg-blue-50 text-blue-800",
  INSTAGRAM: "bg-pink-50 text-pink-800",
  TIKTOK: "bg-neutral-100 text-neutral-800",
  X: "bg-neutral-900 text-white",
  BLUESKY: "bg-sky-50 text-sky-800",
  THREADS: "bg-neutral-800 text-white",
  YOUTUBE: "bg-red-50 text-red-800",
  PINTEREST: "bg-rose-50 text-rose-800",
};
