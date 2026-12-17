import type { Platform, Plan } from "@/generated/prisma/enums";
import { isPlatformActive } from "./features";

// Limites por plano (grade decidida em 14/12/2026). Ajuste aqui: tudo no app lê desta tabela.
export type PlanLimits = {
  label: string;
  priceBRL: number;
  maxCompanies: number;
  maxSocialAccounts: number; // Infinity = ilimitadas
  // Agendamentos simultâneos: cada post ainda não publicado ocupa 1 vaga (para 1 ou várias redes).
  // A vaga libera quando o post é publicado (ou cancelado). Infinity = sem limite (uso justo).
  maxScheduledAtOnce: number;
  maxUploadMB: number;
  aiCaptionsPerMonth: number; // usos do assistente de legendas com IA por mês
  platforms: Platform[];
  upgradeBanner: boolean; // mostra o banner "Assine o Pro" no painel
};

export const PLANS: Record<Plan, PlanLimits> = {
  FREE: {
    label: "Grátis",
    priceBRL: 0,
    maxCompanies: 2,
    maxSocialAccounts: 3,
    maxScheduledAtOnce: 20,
    maxUploadMB: 50,
    aiCaptionsPerMonth: 10,
    // X cobra por uso da API, por isso fica só no plano pago (e hoje está desligado: X_ENABLED).
    platforms: ["FACEBOOK", "INSTAGRAM", "TIKTOK", "YOUTUBE", "THREADS", "BLUESKY", "PINTEREST"],
    upgradeBanner: true,
  },
  PRO: {
    label: "Pro",
    priceBRL: Number(process.env.PRO_PRICE_BRL ?? 39.9),
    maxCompanies: 3,
    maxSocialAccounts: Infinity, // contas de redes ilimitadas (uso justo)
    maxScheduledAtOnce: Infinity,
    maxUploadMB: 250,
    aiCaptionsPerMonth: 300,
    platforms: (["FACEBOOK", "INSTAGRAM", "TIKTOK", "YOUTUBE", "THREADS", "BLUESKY", "PINTEREST", "X"] as Platform[]).filter(isPlatformActive),
    upgradeBanner: false,
  },
};

export const formatBRL = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
