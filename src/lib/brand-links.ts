import type { Platform } from "@/generated/prisma/enums";

// Perfis OFICIAIS do Postador nas redes (aparecem no rodapé do site).
// Só contas da marca; nunca perfis pessoais. Rede sem link fica de fora.
type BrandLink = { platform: Platform; url: string };
const ALL: BrandLink[] = [
  { platform: "INSTAGRAM", url: "https://www.instagram.com/postador.site/" },
  { platform: "FACEBOOK", url: "https://www.facebook.com/Postador.site" },
  { platform: "THREADS", url: "https://www.threads.com/@postador.site" },
  { platform: "TIKTOK", url: "https://www.tiktok.com/@postador.site" },
  { platform: "YOUTUBE", url: "" },
];
export const BRAND_LINKS = ALL.filter((l) => l.url);
