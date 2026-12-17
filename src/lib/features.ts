import type { Platform } from "@/generated/prisma/enums";

// Liga/desliga redes sem apagar o código da integração.
// X (Twitter) fica desligado por padrão: a API cobra por uso. Para religar, X_ENABLED=true no .env.
// Lido direto de process.env para funcionar também em páginas estáticas (site público, termos).
// Atenção: páginas estáticas leem o valor na hora do build da imagem.
export const X_ENABLED = process.env.X_ENABLED === "true";

const ALL_PLATFORMS: Platform[] = ["FACEBOOK", "INSTAGRAM", "TIKTOK", "YOUTUBE", "THREADS", "BLUESKY", "PINTEREST", "X"];

// Redes visíveis e aceitas no app.
export const ACTIVE_PLATFORMS: Platform[] = ALL_PLATFORMS.filter((p) => p !== "X" || X_ENABLED);

export const isPlatformActive = (p: Platform) => ACTIVE_PLATFORMS.includes(p);

// Lista das redes para textos do site: "Facebook, Instagram e TikTok".
const NAMES: Record<Platform, string> = {
  FACEBOOK: "Facebook", INSTAGRAM: "Instagram", TIKTOK: "TikTok", X: "X", BLUESKY: "Bluesky", THREADS: "Threads", YOUTUBE: "YouTube", PINTEREST: "Pinterest",
};
export const networksText = (order: Platform[] = ACTIVE_PLATFORMS) => {
  const names = order.filter(isPlatformActive).map((p) => NAMES[p]);
  return names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} e ${names.at(-1)}`;
};
