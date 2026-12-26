import type { BillingCycle, Platform, Plan, PlanTier } from "@/generated/prisma/enums";
import { isPlatformActive } from "./features";

// Limites por plano (grade de 14/12/2026, revista em 17/12/2026). Ajuste aqui: tudo no app lê desta tabela.
// Workspace.plan diz o ESTADO da conta (teste grátis, pago, Grátis ou sem plano) e Workspace.tier diz QUAL
// plano pago (Pro ou Pro + IA). Use sempre limitsOf(workspace) para saber os limites de uma conta.
export type PlanLimits = {
  label: string;
  priceBRL: number; // por mês, no plano mensal
  maxCompanies: number;
  maxSocialAccounts: number; // Infinity = ilimitadas
  // Agendamentos simultâneos: cada post ainda não publicado ocupa 1 vaga (para 1 ou várias redes).
  // A vaga libera quando o post é publicado (ou cancelado). Infinity = sem limite (uso justo).
  maxScheduledAtOnce: number;
  maxUploadMB: number;
  aiCaptionsPerMonth: number; // usos do assistente de legendas com IA por mês
  aiImagesPerMonth: number; // imagens criadas com IA por mês
  aiVideosPerMonth: number; // vídeos curtos (8 s) criados com IA por mês
  aiAnalysesPerMonth: number; // análises da concorrência por mês
  mcp: boolean; // servidor MCP (ChatGPT, Claude, n8n…)
  // API do Postador (src/lib/api). 0 = sem API. O limite por minuto vale também para o MCP.
  apiPostsPerMonth: number;
  automationRequestsPerMinute: number;
  canva: boolean; // botão "Editar no Canva" na nova publicação
  maxTeamMembers: number; // pessoas com acesso à conta, contando o dono (equipe só no Agência)
  approvals: boolean; // aprovação de posts pelo cliente (e-mail + WhatsApp), só no Agência
  platforms: Platform[];
  upgradeBanner: boolean; // mostra a faixa "Assine" no painel (teste, Grátis e sem plano)
};

const ALL_PLATFORMS: Platform[] = ["FACEBOOK", "INSTAGRAM", "TIKTOK", "YOUTUBE", "THREADS", "BLUESKY", "PINTEREST", "X"];

const PRO: PlanLimits = {
  label: "Pro",
  priceBRL: Number(process.env.PRO_PRICE_BRL ?? 49.9),
  maxCompanies: 3,
  maxSocialAccounts: Infinity, // contas de redes ilimitadas (uso justo)
  maxScheduledAtOnce: Infinity,
  maxUploadMB: 250,
  aiCaptionsPerMonth: 300,
  aiImagesPerMonth: 10, // amostra do estúdio de IA (o Pro + IA tem bem mais)
  aiVideosPerMonth: 0,
  aiAnalysesPerMonth: 0,
  mcp: false,
  apiPostsPerMonth: 300,
  automationRequestsPerMinute: 40,
  canva: false,
  maxTeamMembers: 1,
  approvals: false,
  platforms: ALL_PLATFORMS.filter(isPlatformActive),
  upgradeBanner: false,
};

const PRO_AI: PlanLimits = {
  ...PRO,
  label: "Pro + IA",
  priceBRL: Number(process.env.PRO_AI_PRICE_BRL ?? 155.9),
  maxCompanies: 10,
  maxUploadMB: 500,
  aiCaptionsPerMonth: 300,
  aiImagesPerMonth: 60,
  aiVideosPerMonth: 15,
  aiAnalysesPerMonth: 20,
  mcp: true,
  apiPostsPerMonth: 1000,
  automationRequestsPerMinute: 60,
  canva: true,
};

// Agência (grade de 14/12/2026): para quem cuida das redes de vários clientes.
const AGENCY: PlanLimits = {
  ...PRO_AI,
  label: "Agência",
  priceBRL: Number(process.env.AGENCY_PRICE_BRL ?? 339.9),
  maxCompanies: 15, // era 25; Gustavo reduziu para 15 em 18/12/2026
  aiCaptionsPerMonth: 500,
  aiImagesPerMonth: 100,
  aiVideosPerMonth: 25,
  aiAnalysesPerMonth: 40,
  apiPostsPerMonth: 3000,
  automationRequestsPerMinute: 120,
  maxTeamMembers: 15,
  approvals: true,
};

// Agência à venda desde 18/12/2026 (Gustavo: "pode exibir"). Para esconder de novo, AGENCY_ENABLED=false
// no ambiente do build e do servidor (páginas estáticas leem o valor na hora do build da imagem).
export const AGENCY_ENABLED = process.env.AGENCY_ENABLED !== "false";

// Planos pagos, do mais barato ao mais caro (ordem usada nas telas).
export const TIERS: Record<PlanTier, PlanLimits> = { PRO, PRO_AI, AGENCY };
// Planos à venda (telas, checkout).
export const TIER_ORDER: PlanTier[] = AGENCY_ENABLED ? ["PRO", "PRO_AI", "AGENCY"] : ["PRO", "PRO_AI"];
export const isTierForSale = (t: PlanTier) => TIER_ORDER.includes(t);

// Testes grátis: tudo do plano, mas com menos IA (custo por uso) . O X usa créditos comprados à parte (x-credits.ts).
const trialOf = (p: PlanLimits, ai: Partial<PlanLimits>): PlanLimits => ({
  ...p, ...ai, label: `Teste grátis do ${p.label}`, upgradeBanner: true,
});
const API_TRIAL = { apiPostsPerMonth: 30, automationRequestsPerMinute: 30 };
export const TRIALS: Record<PlanTier, PlanLimits> = {
  PRO: trialOf(PRO, { ...API_TRIAL, aiImagesPerMonth: 3 }),
  PRO_AI: trialOf(PRO_AI, { ...API_TRIAL, aiImagesPerMonth: 10, aiVideosPerMonth: 2, aiAnalysesPerMonth: 3 }),
  AGENCY: trialOf(AGENCY, { ...API_TRIAL, aiImagesPerMonth: 10, aiVideosPerMonth: 2, aiAnalysesPerMonth: 3 }),
};

// Plano Grátis (26/12/2026): sem prazo e sem cartão, para onde a conta vai quando o teste ou a assinatura acaba.
// Se a conta tiver mais redes ou agendamentos que isto, valem as primeiras: ver usableAccounts e holdExcessPosts em limits.ts.
export const FREE_LIMITS: PlanLimits = {
  ...PRO,
  label: "Grátis",
  priceBRL: 0,
  maxCompanies: 1,
  maxSocialAccounts: 2,
  maxScheduledAtOnce: 10,
  maxUploadMB: 50,
  aiCaptionsPerMonth: 0,
  aiImagesPerMonth: 0,
  apiPostsPerMonth: 20,
  automationRequestsPerMinute: 20,
  // O X cobra por post e usa créditos comprados: só nos planos pagos e no teste.
  platforms: PRO.platforms.filter((p) => p !== "X"),
  upgradeBanner: true,
};

// Sem plano (o administrador tirou o plano): vê tudo, mas não cria nem publica nada até assinar.
export const INACTIVE_LIMITS: PlanLimits = {
  label: "Sem plano",
  priceBRL: 0,
  maxCompanies: 0,
  maxSocialAccounts: 0,
  maxScheduledAtOnce: 0,
  maxUploadMB: 0,
  aiCaptionsPerMonth: 0,
  aiImagesPerMonth: 0,
  aiVideosPerMonth: 0,
  aiAnalysesPerMonth: 0,
  mcp: false,
  apiPostsPerMonth: 0,
  automationRequestsPerMinute: 20,
  canva: false,
  maxTeamMembers: 1,
  approvals: false,
  platforms: [],
  upgradeBanner: true,
};

// Dias de teste grátis por plano.
export const TRIAL_DAYS = { PRO: 14, PRO_AI: 7, AGENCY: 3 } as const;

export const trialEnd = (from = new Date(), days: number = TRIAL_DAYS.PRO) => new Date(from.getTime() + days * 86_400_000);

export type PlanState = { plan: Plan; tier?: PlanTier | null; aiTrialEndsAt?: Date | null; agencyTrialEndsAt?: Date | null };

// Qual plano pago vale agora (null = Grátis ou sem plano): o contratado (tier) ou, no teste, o Agência / Pro + IA enquanto o teste deles durar.
export function tierOf(ws: PlanState, now = new Date()): PlanTier | null {
  if (ws.plan === "INACTIVE" || ws.plan === "FREE") return null;
  if (ws.plan === "TRIAL") {
    if (ws.agencyTrialEndsAt && ws.agencyTrialEndsAt > now) return "AGENCY";
    return ws.aiTrialEndsAt && ws.aiTrialEndsAt > now ? "PRO_AI" : "PRO";
  }
  return ws.tier ?? "PRO";
}

export function limitsOf(ws: PlanState, now = new Date()): PlanLimits {
  const tier = tierOf(ws, now);
  if (!tier) return ws.plan === "FREE" ? FREE_LIMITS : INACTIVE_LIMITS;
  return ws.plan === "TRIAL" ? TRIALS[tier] : TIERS[tier];
}

// Plano anual: 12 meses pelo preço de 10 (2 meses grátis).
export const YEARLY_MONTHS_CHARGED = 10;
export const CYCLE_MONTHS: Record<BillingCycle, number> = { MONTHLY: 1, YEARLY: 12 };
export const CYCLE_LABEL: Record<BillingCycle, string> = { MONTHLY: "mensal", YEARLY: "anual" };

const round2 = (v: number) => Math.round(v * 100) / 100;
export const priceOf = (tier: PlanTier, cycle: BillingCycle) =>
  round2(TIERS[tier].priceBRL * (cycle === "YEARLY" ? YEARLY_MONTHS_CHARGED : 1));
// Quanto sai por mês no anual (para mostrar "equivale a R$ X/mês").
export const yearlyMonthlyEquivalent = (tier: PlanTier) => round2(priceOf(tier, "YEARLY") / 12);
export const yearlySavings = (tier: PlanTier) => round2(TIERS[tier].priceBRL * 12 - priceOf(tier, "YEARLY"));

// Plano que dá direito a usar o sistema (criar, agendar, publicar).
export const isActivePlan = (plan: Plan) => plan !== "INACTIVE";
// Pode comprar e usar créditos do X (o plano Grátis não publica no X).
export const canUseXCredits = (plan: Plan) => plan === "PRO" || plan === "TRIAL";

// Escolha de plano vinda de formulário/URL ("pro", "pro-ia", "agencia", "mensal", "anual").
// O Agência só é aceito quando está à venda.
export const parseTier = (v: unknown): PlanTier => {
  if (v === "PRO_AI" || v === "pro-ia" || v === "pro_ai") return "PRO_AI";
  if ((v === "AGENCY" || v === "agencia") && AGENCY_ENABLED) return "AGENCY";
  return "PRO";
};
export const parseCycle = (v: unknown): BillingCycle => (v === "YEARLY" || v === "anual" ? "YEARLY" : "MONTHLY");
const SLUGS: Record<PlanTier, string> = { PRO: "pro", PRO_AI: "pro-ia", AGENCY: "agencia" };
export const tierSlug = (t: PlanTier) => SLUGS[t];
export const cycleSlug = (c: BillingCycle) => (c === "YEARLY" ? "anual" : "mensal");

export const formatBRL = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// Resumo do plano Grátis em uma linha, para o site, o painel e os e-mails.
export const FREE_SUMMARY =
  `${FREE_LIMITS.maxCompanies} empresa, até ${FREE_LIMITS.maxSocialAccounts} contas de redes, ${FREE_LIMITS.maxScheduledAtOnce} agendamentos ao mesmo tempo e arquivos de até ${FREE_LIMITS.maxUploadMB} MB, sem IA`;

// Campos do workspace que limitsOf precisa (para usar em `select` do Prisma).
export const PLAN_SELECT = { plan: true, tier: true, aiTrialEndsAt: true, agencyTrialEndsAt: true } as const;
