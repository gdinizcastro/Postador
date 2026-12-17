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

// Selo de cada rede no site e no painel: sigla + cor da marca (sem usar os logotipos das redes).
export const PLATFORM_BADGE: Record<Platform, { short: string; hex: string }> = {
  INSTAGRAM: { short: "IG", hex: "#D6246E" },
  FACEBOOK: { short: "FB", hex: "#1877F2" },
  TIKTOK: { short: "TT", hex: "#111111" },
  YOUTUBE: { short: "YT", hex: "#E62117" },
  PINTEREST: { short: "PI", hex: "#BD081C" },
  THREADS: { short: "TH", hex: "#333A44" },
  BLUESKY: { short: "BS", hex: "#1185FE" },
  X: { short: "X", hex: "#000000" },
};
