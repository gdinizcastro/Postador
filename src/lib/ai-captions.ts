// Assistente de legendas com IA (API da Claude): gerar a partir de uma descrição, adaptar por rede
// e corrigir ortografia. Cada uso conta no limite mensal do plano (src/lib/plans.ts).
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { db } from "./db";
import { env } from "./env";
import { INACTIVE_MESSAGE, LimitError } from "./limits";
import { limitsOf, PLAN_SELECT } from "./plans";
import type { AiCaptionMode, Platform } from "@/generated/prisma/enums";

export class AiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiError";
  }
}

export const X_MAX_CHARS = 280;
export const BLUESKY_MAX_CHARS = 300;
export const THREADS_MAX_CHARS = 500;
const MAX_INPUT_CHARS = 3000;

export const TONES = {
  descontraido: "descontraído e próximo",
  profissional: "profissional e confiável",
  divertido: "divertido, com bom humor",
  inspirador: "inspirador e positivo",
  promocional: "promocional, com senso de urgência e chamada para ação",
} as const;
export type Tone = keyof typeof TONES;

export type CaptionRequest = {
  mode: AiCaptionMode;
  brief?: string; // GENERATE: sobre o que é o post (HASHTAGS: usado se não houver legenda)
  tone?: Tone;
  caption?: string; // ADAPT, FIX e HASHTAGS: legenda atual
  platforms: Platform[]; // redes escolhidas (para GENERATE e ADAPT)
};

export type CaptionResult = {
  main: string;
  perPlatform: Partial<Record<Platform, string>>;
  hashtags?: string[]; // só no modo HASHTAGS
};

export const MAX_HASHTAGS = 15;

const PLATFORM_RULES: Record<Platform, string> = {
  FACEBOOK: "Facebook: pode ser um pouco mais longo e conversado; no máximo 2 hashtags.",
  INSTAGRAM: "Instagram: primeira linha forte (aparece antes do \"mais\"), emojis com moderação, chamada para ação e de 3 a 5 hashtags relevantes no final.",
  TIKTOK: "TikTok: curto e direto, linguagem jovem, de 3 a 5 hashtags relevantes no final.",
  X: `X: no máximo ${X_MAX_CHARS} caracteres CONTANDO hashtags e emojis; no máximo 1 ou 2 hashtags.`,
  BLUESKY: `Bluesky: no máximo ${BLUESKY_MAX_CHARS} caracteres CONTANDO hashtags e emojis; tom de conversa, no máximo 2 hashtags.`,
  THREADS: `Threads: no máximo ${THREADS_MAX_CHARS} caracteres; tom de conversa, que puxe respostas; no máximo 1 hashtag (o Threads só usa uma).`,
  PINTEREST: "Pinterest: a PRIMEIRA LINHA vira o título do pin (até 100 caracteres, descritiva e com palavras que as pessoas buscam); depois uma descrição de 2 a 3 frases com palavras-chave, no máximo 800 caracteres no total e de 2 a 4 hashtags no final.",
  YOUTUBE: "YouTube: a PRIMEIRA LINHA vira o título do vídeo (até 100 caracteres, chamativa e com a palavra-chave); depois uma descrição de 2 a 4 frases e de 3 a 5 hashtags no final.",
};

const SYSTEM = `Você escreve legendas para redes sociais de pequenas empresas brasileiras.
Escreva sempre em português do Brasil, com ortografia e acentuação corretas.
Não invente fatos que não estejam no pedido (preços, datas, endereços, promoções). Se faltar informação, escreva sem ela.
Responda apenas com o JSON pedido, sem comentários.`;

const OutputSchema = z.object({
  main: z.string(),
  perPlatform: z.array(z.object({ platform: z.enum(["FACEBOOK", "INSTAGRAM", "TIKTOK", "X", "BLUESKY", "THREADS", "YOUTUBE", "PINTEREST"]), text: z.string() })),
});

function buildPrompt(req: CaptionRequest): string {
  const platforms = [...new Set(req.platforms)];
  const rules = platforms.map((p) => `- ${PLATFORM_RULES[p]}`).join("\n");
  const tone = req.tone ? TONES[req.tone] : TONES.descontraido;
  switch (req.mode) {
    case "GENERATE":
      return [
        `Escreva uma legenda para um post. Tom: ${tone}.`,
        `Sobre o post:\n<descricao>\n${req.brief}\n</descricao>`,
        `Em "main", coloque uma legenda geral que funcione em qualquer rede.`,
        platforms.length
          ? `Em "perPlatform", coloque uma versão adaptada para cada uma destas redes, seguindo as regras:\n${rules}`
          : `Deixe "perPlatform" vazio.`,
      ].join("\n\n");
    case "ADAPT":
      return [
        `Adapte a legenda abaixo para cada rede, mantendo a mensagem, as informações e o tom originais.`,
        `<legenda>\n${req.caption}\n</legenda>`,
        `Em "main", repita a legenda original com a ortografia corrigida.`,
        `Em "perPlatform", coloque uma versão para cada uma destas redes, seguindo as regras:\n${rules}`,
      ].join("\n\n");
    case "FIX":
      return [
        `Corrija ortografia, acentuação, pontuação e concordância da legenda abaixo.`,
        `Não mude o sentido, o tom, os emojis, as hashtags nem a ordem das frases; só corrija os erros.`,
        `<legenda>\n${req.caption}\n</legenda>`,
        `Coloque a legenda corrigida em "main" e deixe "perPlatform" vazio.`,
      ].join("\n\n");
    case "HASHTAGS": {
      const where = platforms.length ? ` Redes onde o post vai sair: ${platforms.join(", ")}.` : "";
      return [
        `Sugira hashtags para o post abaixo.${where}`,
        `<post>\n${req.caption?.trim() || req.brief}\n</post>`,
        `Regras: de 10 a ${MAX_HASHTAGS} hashtags em português do Brasil (pode usar termos em inglês muito populares no Brasil), sem acentos, sem espaços e sem pontuação dentro da hashtag, todas em minúsculas.`,
        `Misture hashtags bem específicas do assunto com algumas mais amplas do nicho e, se fizer sentido, da cidade ou região citada. Não repita hashtags que já estão no texto. Não use hashtags genéricas demais (ex.: #love, #instagood, #follow, #fyp).`,
        `Coloque as hashtags em "main", separadas por um espaço, cada uma começando com #, da mais relevante para a menos relevante. Deixe "perPlatform" vazio.`,
      ].join("\n\n");
    }
    default:
      throw new AiError("Pedido inválido.");
  }
}

// Garante o limite da rede mesmo se o modelo passar: corta na última palavra inteira.
export function fitChars(text: string, max: number): string {
  const chars = [...text.trim()];
  if (chars.length <= max) return text.trim();
  const cut = chars.slice(0, max - 1).join("");
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}
export const fitX = (text: string) => fitChars(text, X_MAX_CHARS);

const MAX_CHARS: Partial<Record<Platform, number>> = { X: X_MAX_CHARS, BLUESKY: BLUESKY_MAX_CHARS, THREADS: THREADS_MAX_CHARS };

// Limpa a lista da IA: tira acentos e símbolos, repetidas e as que já estão na legenda.
export function normalizeHashtags(raw: string, caption = ""): string[] {
  const already = new Set((caption.match(/#[\p{L}\p{N}_]+/gu) ?? []).map((t) => t.toLowerCase()));
  const out: string[] = [];
  for (const word of raw.split(/[\s,;]+/)) {
    const clean = word.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9_]/g, "");
    if (clean.length < 2 || /^\d+$/.test(clean)) continue;
    const tag = `#${clean}`;
    if (already.has(tag) || out.includes(tag)) continue;
    out.push(tag);
    if (out.length >= MAX_HASHTAGS) break;
  }
  return out;
}

function validate(req: CaptionRequest) {
  const text = req.mode === "GENERATE" ? req.brief : req.mode === "HASHTAGS" ? req.caption?.trim() || req.brief : req.caption;
  if (!text?.trim()) throw new AiError(
    req.mode === "GENERATE" ? "Conte em poucas palavras sobre o que é o post."
      : req.mode === "HASHTAGS" ? "Escreva a legenda primeiro, para a IA saber do que se trata o post."
        : "Escreva a legenda primeiro.");
  if (text.length > MAX_INPUT_CHARS) throw new AiError(`O texto passa de ${MAX_INPUT_CHARS} caracteres.`);
  if (req.mode === "ADAPT" && req.platforms.length === 0) throw new AiError("Escolha pelo menos uma conta para adaptar.");
  if (req.tone && !(req.tone in TONES)) throw new AiError("Tom inválido.");
}

// Fallback do servidor em caso de recusa: só alguns modelos aceitam (o Haiku 5.5 não).
const FALLBACK_MODELS = ["claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5", "claude-fable-5-2", "claude-fable-5-1"];
export const supportsServerFallback = (model: string) => FALLBACK_MODELS.includes(model);

// ---------- cliente (trocável nos testes) ----------

type ClaudeClient = Pick<Anthropic, "beta">;
let clientOverride: ClaudeClient | null = null;
let cachedClient: Anthropic | null = null;

export function setClaudeClientForTests(client: ClaudeClient | null) {
  clientOverride = client;
}

function claude(): ClaudeClient {
  if (clientOverride) return clientOverride;
  if (!env.ANTHROPIC_API_KEY) throw new AiError("O assistente de legendas ainda não está configurado.");
  cachedClient ??= new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, timeout: 60_000, maxRetries: 2 });
  return cachedClient;
}

export const aiConfigured = () => !!clientOverride || !!env.ANTHROPIC_API_KEY;

// ---------- limite mensal ----------

export function monthStart() {
  const d = new Date();
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  return d;
}

// Usos do estúdio de IA (imagem, vídeo, análise) têm limites próprios e não contam nas legendas.
export const STUDIO_MODES: AiCaptionMode[] = ["IMAGE", "VIDEO", "ANALYSIS"];
const captionModes = { mode: { notIn: STUDIO_MODES } };

export async function aiUsageThisMonth(workspaceId: string) {
  const ws = await db.workspace.findUniqueOrThrow({ where: { id: workspaceId }, select: PLAN_SELECT });
  const used = await db.aiUsage.count({ where: { workspaceId, createdAt: { gte: monthStart() }, ...captionModes } });
  return { used, limit: limitsOf(ws).aiCaptionsPerMonth, plan: ws.plan };
}

// Reserva um uso antes de chamar a API (evita estourar o limite com cliques em paralelo).
async function reserve(workspaceId: string, userId: string | null, mode: AiCaptionMode) {
  const row = await db.aiUsage.create({ data: { workspaceId, userId, mode } });
  const { used, limit, plan } = await aiUsageThisMonth(workspaceId);
  if (used > limit) {
    await db.aiUsage.delete({ where: { id: row.id } });
    throw new LimitError(
      plan === "INACTIVE"
        ? INACTIVE_MESSAGE
        : limit === 0 ? "As legendas com IA fazem parte dos planos pagos. Veja os planos para liberar."
        : `Você usou as ${limit} legendas com IA do mês. O limite renova no dia 1º.`,
    );
  }
  if (env.AI_GLOBAL_MONTHLY_LIMIT) {
    const total = await db.aiUsage.count({ where: { createdAt: { gte: monthStart() }, ...captionModes } });
    if (total > env.AI_GLOBAL_MONTHLY_LIMIT) {
      await db.aiUsage.delete({ where: { id: row.id } });
      throw new AiError("O assistente de legendas está temporariamente indisponível. Tente novamente mais tarde.");
    }
  }
  return row;
}

// ---------- chamada ----------

export async function generateCaption(
  workspaceId: string,
  userId: string | null,
  req: CaptionRequest,
): Promise<CaptionResult & { used: number; limit: number }> {
  validate(req);
  const client = claude();
  const usage = await reserve(workspaceId, userId, req.mode);
  let response;
  try {
    const fallback = supportsServerFallback(env.AI_MODEL)
      ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
      : {};
    response = await client.beta.messages.parse({
      model: env.AI_MODEL,
      max_tokens: 8000,
      // Tarefa simples: esforço baixo deixa a resposta rápida e barata.
      output_config: { effort: "low", format: betaZodOutputFormat(OutputSchema) },
      // Se o modelo recusar por engano, a API tenta outro modelo na mesma chamada (quando o modelo aceita).
      ...fallback,
      system: SYSTEM,
      messages: [{ role: "user", content: buildPrompt(req) }],
    });
  } catch (e) {
    await db.aiUsage.delete({ where: { id: usage.id } }); // falha nossa/da API não conta no limite
    if (e instanceof Anthropic.RateLimitError) throw new AiError("Muitos pedidos agora. Tente de novo em instantes.");
    if (e instanceof Anthropic.AuthenticationError) throw new AiError("O assistente de legendas está com a chave inválida. Avise o suporte.");
    if (e instanceof Anthropic.APIError) throw new AiError("Não foi possível gerar a legenda agora. Tente de novo.");
    throw e;
  }

  // Recusa ou resposta incompleta: o cliente não recebe nada, então o uso não conta no limite
  // (os tokens continuam registrados só no Console da Claude).
  const out = response.parsed_output;
  if (response.stop_reason === "refusal" || !out || response.stop_reason === "max_tokens") {
    await db.aiUsage.delete({ where: { id: usage.id } });
    throw new AiError(response.stop_reason === "refusal"
      ? (req.mode === "HASHTAGS" ? "A IA não conseguiu sugerir hashtags para esse post." : "A IA não conseguiu escrever essa legenda. Tente descrever de outro jeito.")
      : "A resposta da IA veio incompleta. Tente de novo.");
  }

  // Hashtags: se nada aproveitável sobrar depois da limpeza, também não conta no limite.
  const hashtags = req.mode === "HASHTAGS" ? normalizeHashtags(out.main, req.caption) : null;
  if (hashtags && !hashtags.length) {
    await db.aiUsage.delete({ where: { id: usage.id } });
    throw new AiError("A IA não encontrou hashtags para esse post. Tente de novo.");
  }

  await db.aiUsage.update({
    where: { id: usage.id },
    data: { inputTokens: response.usage.input_tokens, outputTokens: response.usage.output_tokens },
  });

  const { used, limit } = await aiUsageThisMonth(workspaceId);
  if (hashtags) return { main: hashtags.join(" "), perPlatform: {}, hashtags, used, limit };

  const allowed = new Set(req.mode === "FIX" ? [] : req.platforms);
  const perPlatform: Partial<Record<Platform, string>> = {};
  for (const { platform, text } of out.perPlatform) {
    if (!allowed.has(platform) || !text.trim()) continue;
    const max = MAX_CHARS[platform];
    perPlatform[platform] = max ? fitChars(text, max) : text.trim();
  }
  return { main: out.main.trim(), perPlatform, used, limit };
}
