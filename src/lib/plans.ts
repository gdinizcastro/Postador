import type { Platform, Plan } from "@/generated/prisma/enums";
import { isPlatformActive } from "./features";

// Limites por plano (grade de 14/12/2026, revista em 17/12/2026). Ajuste aqui: tudo no app lê desta tabela.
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
  upgradeBanner: boolean; // mostra a faixa "Assine o Pro" no painel (teste e sem plano)
  mcp: boolean; // servidor MCP (/mcp): só Pro + IA e Agência
};

const ALL_PLATFORMS: Platform[] = ["FACEBOOK", "INSTAGRAM", "TIKTOK", "YOUTUBE", "THREADS", "BLUESKY", "PINTEREST", "X"];

const PRO: PlanLimits = {
  label: "Pro",
  priceBRL: Number(process.env.PRO_PRICE_BRL ?? 39.9),
  maxCompanies: 3,
  maxSocialAccounts: Infinity, // contas de redes ilimitadas (uso justo)
  maxScheduledAtOnce: Infinity,
  maxUploadMB: 250,
  aiCaptionsPerMonth: 300,
  platforms: ALL_PLATFORMS.filter(isPlatformActive),
  upgradeBanner: false,
  mcp: false,
};

// Não existe mais plano Grátis (decisão de 17/12/2026): só o teste grátis do Pro, sem cartão.
export const PLANS: Record<Plan, PlanLimits> = {
  // Teste grátis: tudo do Pro, por TRIAL_DAYS.PRO dias. Mostra a faixa com os dias que faltam.
  // O X fica fora do teste porque a API dele é paga por uso.
  TRIAL: { ...PRO, label: "Teste grátis do Pro", upgradeBanner: true, platforms: PRO.platforms.filter((p) => p !== "X") },
  PRO,
  // Sem plano (teste ou assinatura acabou): vê tudo, mas não cria nem publica nada até assinar.
  INACTIVE: {
    label: "Sem plano",
    priceBRL: 0,
    maxCompanies: 0,
    maxSocialAccounts: 0,
    maxScheduledAtOnce: 0,
    maxUploadMB: 0,
    aiCaptionsPerMonth: 0,
    platforms: [],
    upgradeBanner: true,
    mcp: false,
  },
};

// Dias de teste grátis por plano (Pro + IA e Agência entram quando esses planos existirem).
export const TRIAL_DAYS = { PRO: 14, PRO_AI: 7, AGENCY: 3 } as const;

export const trialEnd = (from = new Date(), days: number = TRIAL_DAYS.PRO) => new Date(from.getTime() + days * 86_400_000);

// Plano que dá direito a usar o sistema (criar, agendar, publicar).
export const isActivePlan = (plan: Plan) => plan !== "INACTIVE";

export const formatBRL = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
