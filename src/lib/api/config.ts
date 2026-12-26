// Quem usa a API do Postador (/api/v1). Desligada por padrão (API_ENABLED no .env):
//   vazio   = desligada para todos (as rotas respondem 404 e a tela não aparece)
//   "admin" = só para os ADMIN_EMAILS com plano ativo, em qualquer plano (testar)
//   "true"  = para todos os planos, inclusive o Grátis, cada um com o seu limite (apiPostsPerMonth em plans.ts)
import { isAdminEmail } from "../admin-emails";
import { env } from "../env";
import { isActivePlan, limitsOf, TIERS, type PlanLimits, type PlanState } from "../plans";

export const API_KEY_PREFIX = "pak_";

export const apiOn = () => env.API_ENABLED === "true" || env.API_ENABLED === "admin";

export type ApiLimits = { postsPerMonth: number; requestsPerMinute: number; mediaPerDay: number };

const toLimits = (p: PlanLimits): ApiLimits => ({
  postsPerMonth: p.apiPostsPerMonth,
  requestsPerMinute: p.automationRequestsPerMinute,
  // Arquivo enviado que não vira post fica guardado por até 24 h: evita encher o servidor.
  mediaPerDay: Math.max(Math.min(30, p.apiPostsPerMonth), Math.round(p.apiPostsPerMonth / 5)),
});

// Limites da API para esta pessoa nesta conta, ou null se ela não pode usar.
export function apiLimitsFor(ws: PlanState, email: string | null | undefined): ApiLimits | null {
  if (!apiOn() || !isActivePlan(ws.plan)) return null;
  const plan = limitsOf(ws);
  if (env.API_ENABLED === "true" && plan.apiPostsPerMonth > 0) return toLimits(plan);
  if (isAdminEmail(email)) return toLimits(plan.apiPostsPerMonth > 0 ? plan : TIERS.PRO_AI);
  return null;
}

// A tela da API aparece para esta pessoa? (com a API aberta, quem está sem plano vê o convite para assinar)
export const apiVisibleTo = (email: string | null | undefined) =>
  env.API_ENABLED === "true" || (env.API_ENABLED === "admin" && isAdminEmail(email));
