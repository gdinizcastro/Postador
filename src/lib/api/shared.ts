// API do Postador: valores usados no servidor, no painel e no site.
import type { Platform } from "@/generated/prisma/enums";

// false = o site mostra a API como "em breve". Liberada em 26/12/2026; precisa também de API_ENABLED=true no .env.
export const API_LAUNCHED = true;

// Redes em que a API publica. As outras ficam de fora de tudo: não aparecem e posts com elas não são alterados.
// - YouTube: a política dele proíbe oferecer uma API que dê acesso às funções do YouTube (III.I.15).
// - X: o contrato restringe dar acesso à API dele a terceiros.
// O TikTok exige prévia e confirmação da pessoa a cada envio: o post espera em /app/confirmar (src/lib/confirmations.ts).
export const API_PLATFORMS: Platform[] = ["FACEBOOK", "INSTAGRAM", "TIKTOK", "THREADS", "BLUESKY", "PINTEREST"];

// Redes que ainda não aprovaram o nosso app: até aprovarem, clientes comuns podem não conseguir conectar ou publicar.
// O site, a documentação e a tela da API avisam. Tire daqui cada rede assim que for aprovada.
export const API_PENDING_REVIEW: Platform[] = ["FACEBOOK", "INSTAGRAM", "THREADS", "PINTEREST"];
