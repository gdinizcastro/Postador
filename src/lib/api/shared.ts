// API do Postador: valores usados no servidor, no painel e no site.
import type { Platform } from "@/generated/prisma/enums";

// Enquanto a API não abre para os clientes, o site mostra "em breve". Ao abrir (API_ENABLED=true no .env), mude para true.
export const API_LAUNCHED = false;

// Redes em que a API publica. As outras ficam de fora de tudo: não aparecem e posts com elas não são alterados.
// - YouTube: a política dele proíbe oferecer uma API que dê acesso às funções do YouTube (III.I.15).
// - X: o contrato restringe dar acesso à API dele a terceiros.
// O TikTok exige prévia e confirmação da pessoa a cada envio: o post espera em /app/confirmar (src/lib/confirmations.ts).
export const API_PLATFORMS: Platform[] = ["FACEBOOK", "INSTAGRAM", "TIKTOK", "THREADS", "BLUESKY", "PINTEREST"];
