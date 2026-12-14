import type { Platform, Plan } from "@/generated/prisma/enums";
import { isPlatformActive } from "./features";

// Limites por plano. Ajuste aqui: tudo no app lê desta tabela.
export type PlanLimits = {
  label: string;
  priceBRL: number;
  maxCompanies: number;
  maxSocialAccounts: number;
  maxScheduledPerMonth: number; // Infinity = sem limite (uso justo)
  maxUploadMB: number;
  aiCaptionsPerMonth: number; // usos do assistente de legendas com IA por mês
  platforms: Platform[];
};

export const PLANS: Record<Plan, PlanLimits> = {
  FREE: {
    label: "Grátis",
    priceBRL: 0,
    maxCompanies: 1,
    maxSocialAccounts: 3,
    maxScheduledPerMonth: 15,
    maxUploadMB: 50,
    aiCaptionsPerMonth: 10,
    // X cobra por uso da API, por isso fica só no plano pago (e hoje está desligado: X_ENABLED).
    platforms: ["FACEBOOK", "INSTAGRAM", "TIKTOK", "YOUTUBE", "THREADS", "BLUESKY", "PINTEREST"],
  },
  PRO: {
    label: "Pro",
    priceBRL: Number(process.env.PRO_PRICE_BRL ?? 39.9),
    maxCompanies: 10,
    maxSocialAccounts: 30,
    maxScheduledPerMonth: Infinity,
    maxUploadMB: 500,
    aiCaptionsPerMonth: 300,
    platforms: (["FACEBOOK", "INSTAGRAM", "TIKTOK", "YOUTUBE", "THREADS", "BLUESKY", "PINTEREST", "X"] as Platform[]).filter(isPlatformActive),
  },
};

export const formatBRL = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
