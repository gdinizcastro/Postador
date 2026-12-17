import type { Platform } from "@/generated/prisma/enums";

// Perfis OFICIAIS do Postador nas redes (aparecem no rodapé do site).
// Só contas da marca; nunca perfis pessoais. Rede sem link fica de fora.
type BrandLink = { platform: Platform; url: string };
const ALL: BrandLink[] = [
  { platform: "INSTAGRAM", url: "" },
  { platform: "FACEBOOK", url: "" },
  { platform: "THREADS", url: "https://www.threads.com/@postador.site" },
  { platform: "TIKTOK", url: "" },
  { platform: "YOUTUBE", url: "" },
];
export const BRAND_LINKS = ALL.filter((l) => l.url);
