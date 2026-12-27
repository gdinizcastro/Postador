// Ferramentas do servidor MCP do Postador. Cada chamada roda com o workspace de quem autorizou
// e passa pelas mesmas regras do painel (limites do plano, validações por rede, isolamento).
//
// Regras do diretório de conectores da Anthropic (conferidas em tests/mcp.db.test.ts):
//  - nada aqui cria imagem, vídeo ou áudio com IA; o estúdio de IA fica só no painel;
//  - toda ferramenta traz title, readOnlyHint e destructiveHint nas anotações;
//  - descrições e respostas dizem o que a ferramenta faz, sem instruir o modelo nem citar outras ferramentas.
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { db } from "../db";
import { BASE_URL } from "../env";
import { countOpenPosts, LimitError } from "../limits";
import { NotFoundError, createCompany, listCompanies, renameCompany } from "../companies";
import { createIdea, listIdeas } from "../ideas";
import { enabledProviders } from "../social/providers";
import { INACTIVE_LIMITS, PLAN_SELECT, limitsOf } from "../plans";
import { confirmUrl } from "../confirmations";
import { cancelPost, createPost, PostError, reschedulePost, retryPost, updatePostCaption } from "../posts";
import { MEDIA_TYPES, saveUpload } from "../media";
import { Readable } from "node:stream";
import { ANALYSIS_NETWORKS, StudioError, requestAnalysis, studioUsage } from "../ai-studio";
import { PERIODS, insightsReport, interactions, type Period } from "../insights/report";
import { REFRESH_MINUTES, refreshCompanyInsights } from "../insights/collect";
import type { Platform } from "@/generated/prisma/enums";
import { parseWhen } from "../when";
import { downloadToMedia } from "./remote-media";
import { AUTOMATION_SUSPENDED_MESSAGE, MCP_UPGRADE_MESSAGE, type McpContext } from "./access";

const BASE64_MAX_MB = 15;

// O YouTube fica de fora do MCP (política dos Serviços de API do YouTube): nenhum assistente de IA
// ou automação lê dados do YouTube nem envia, edita, cancela ou repete posts no YouTube por aqui.
// Vídeos no YouTube só saem pelo painel, com a pessoa revisando e confirmando cada um.
export const MCP_EXCLUDED_PLATFORMS: Platform[] = ["YOUTUBE"];
const MCP_PLATFORMS = ["FACEBOOK", "INSTAGRAM", "THREADS", "TIKTOK", "PINTEREST", "BLUESKY", "X"] as const;
const YOUTUBE_OFF = "O YouTube não está disponível pelo MCP. Para publicar no YouTube, use o painel do Postador: " +
  `${BASE_URL}/app`;
const notExcluded = { notIn: MCP_EXCLUDED_PLATFORMS };

// Recusa publicações que envolvem o YouTube (agendar, editar, cancelar ou tentar de novo).
async function assertNoExcludedTargets(workspaceId: string, postId: string) {
  const n = await db.postTarget.count({
    where: { postId, post: { company: { workspaceId } }, socialAccount: { platform: { in: MCP_EXCLUDED_PLATFORMS } } },
  });
  if (n) throw new PostError(YOUTUBE_OFF);
}

type ToolResult = { content: { type: "text"; text: string }[]; isError?: boolean };
const ok = (data: unknown): ToolResult => ({ content: [{ type: "text", text: JSON.stringify(data, null, 2) }] });
const fail = (message: string): ToolResult => ({ content: [{ type: "text", text: message }], isError: true });

// Erros esperados viram mensagem para a IA mostrar à pessoa; o resto sobe (vira erro interno).
async function run(ctx: McpContext, fn: () => Promise<unknown>): Promise<ToolResult> {
  if (!ctx.allowed) return fail(ctx.suspended ? AUTOMATION_SUSPENDED_MESSAGE : MCP_UPGRADE_MESSAGE);
  try {
    return ok(await fn());
  } catch (e) {
    if (e instanceof PostError || e instanceof LimitError || e instanceof NotFoundError || e instanceof StudioError) return fail(e.message);
    console.error("[mcp] erro na ferramenta", e);
    return fail("Erro interno do Postador. Tente de novo em instantes.");
  }
}

const fmtBR = (d: Date) => d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });

async function workspacePlan(workspaceId: string) {
  const ws = await db.workspace.findUniqueOrThrow({ where: { id: workspaceId }, select: { ...PLAN_SELECT, trialEndsAt: true } });
  return { ...ws, limits: limitsOf(ws) };
}

async function postSummary(workspaceId: string, postId: string) {
  const p = await db.post.findFirst({
    where: { id: postId, company: { workspaceId } },
    include: {
      company: { select: { id: true, name: true } },
      media: { select: { kind: true } },
      targets: {
        where: { socialAccount: { platform: notExcluded } },
        include: { socialAccount: { select: { id: true, platform: true, name: true } } },
      },
    },
  });
  if (!p) throw new PostError("Publicação não encontrada.");
  const confirmar = p.targets.some((t) => t.needsConfirmation && t.status !== "PUBLISHED");
  return {
    id: p.id,
    empresa: p.company,
    status: p.status,
    data_hora: p.scheduledAt.toISOString(),
    data_hora_brasilia: fmtBR(p.scheduledAt),
    legenda: p.caption,
    midia: p.media.kind,
    redes: p.targets.map((t) => ({
      conta_id: t.socialAccount.id,
      rede: t.socialAccount.platform,
      conta: t.socialAccount.name,
      status: t.needsConfirmation && t.status !== "PUBLISHED" ? "AGUARDANDO_CONFIRMACAO" : t.status,
      link: t.url ?? undefined,
      erro: t.error ?? undefined,
      legenda_propria: t.captionOverride ?? undefined,
      formato: (t.options as { format?: string } | null)?.format,
    })),
    ...(confirmar ? {
      confirmar_tiktok: confirmUrl(p.id),
      aviso: "O post do TikTok só sai depois que o dono da conta abre o link de confirmar_tiktok, escolhe quem pode ver e confirma.",
    } : {}),
    painel: `${BASE_URL}/app/publicacoes`,
  };
}

async function companyOf(workspaceId: string, companyId: string) {
  const c = await db.company.findFirst({ where: { id: companyId, workspaceId }, select: { id: true, name: true } });
  if (!c) throw new NotFoundError("Empresa não encontrada.");
  return c;
}

// Só análises de concorrente: imagens e vídeos criados no painel não aparecem pelo MCP.
async function analysisSummary(workspaceId: string, id: string) {
  const c = await db.aiCreation.findFirst({ where: { id, workspaceId, kind: "ANALYSIS" } });
  if (!c) throw new NotFoundError("Análise não encontrada.");
  return {
    analise_id: c.id,
    status: { PROCESSING: "em andamento", DONE: "pronta", FAILED: "erro" }[c.status] ?? c.status,
    relatorio: c.result ?? undefined,
    erro: c.error ?? undefined,
    prazo: c.status === "PROCESSING" ? "A análise leva de 1 a 3 minutos." : undefined,
  };
}

export function buildMcpServer(ctx: McpContext) {
  const server = new McpServer(
    { name: "postador", title: "Postador.site", version: "1.0.0", websiteUrl: BASE_URL },
    {
      instructions:
        "Postador.site agenda e publica foto ou vídeo com legenda em Facebook, Instagram, TikTok, Threads, " +
        "Bluesky e Pinterest. O YouTube não está disponível por aqui (só pelo painel do Postador). Cada empresa (marca) tem " +
        "as próprias contas de redes, publicações, ideias e estatísticas. Datas em ISO 8601; sem fuso, vale o horário de Brasília.",
    },
  );
  const ws = ctx.workspaceId;
  const readOnly = { readOnlyHint: true, destructiveHint: false, openWorldHint: false } as const;

  server.registerTool("listar_empresas", {
    title: "Listar empresas",
    description: "Lista as empresas (marcas) da conta no Postador, com o número de redes conectadas em cada uma.",
    annotations: { title: "Listar empresas", ...readOnly },
  }, () => run(ctx, async () => (await listCompanies(ws)).map((c) => ({ id: c.id, nome: c.name, contas_conectadas: c._count.accounts }))));

  server.registerTool("listar_contas", {
    title: "Listar contas de redes sociais",
    description: "Lista as contas de redes sociais conectadas a uma empresa. Traz o id, a rede e o nome de cada conta.",
    inputSchema: z.object({ empresa_id: z.string().describe("id da empresa") }),
    annotations: { title: "Listar contas de redes sociais", ...readOnly },
  }, ({ empresa_id }) => run(ctx, async () => {
    const company = await db.company.findFirst({ where: { id: empresa_id, workspaceId: ws } });
    if (!company) throw new NotFoundError("Empresa não encontrada.");
    const accounts = await db.socialAccount.findMany({
      where: { companyId: company.id, platform: notExcluded },
      orderBy: [{ platform: "asc" }, { name: "asc" }],
      select: { id: true, platform: true, name: true, subtitle: true, destinationName: true },
    });
    return accounts.map((a) => ({ id: a.id, rede: a.platform, nome: a.name, detalhe: a.subtitle ?? undefined, pasta_pinterest: a.destinationName ?? undefined }));
  }));

  server.registerTool("criar_empresa", {
    title: "Criar empresa",
    description: "Cria uma empresa (marca) nova na conta, respeitando o limite de empresas do plano. Devolve o id.",
    inputSchema: z.object({ nome: z.string().min(2).max(80).describe("nome da empresa") }),
    annotations: { title: "Criar empresa", readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  }, ({ nome }) => run(ctx, async () => {
    const c = await createCompany(ws, nome);
    return { empresa_id: c.id, nome: c.name, redes: "Nenhuma rede conectada ainda." };
  }));

  server.registerTool("renomear_empresa", {
    title: "Renomear empresa",
    description: "Troca o nome de uma empresa.",
    inputSchema: z.object({ empresa_id: z.string(), nome: z.string().min(2).max(80) }),
    annotations: { title: "Renomear empresa", readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, ({ empresa_id, nome }) => run(ctx, async () => {
    const c = await renameCompany(ws, empresa_id, nome);
    return { empresa_id: c.id, nome: c.name };
  }));

  server.registerTool("conectar_rede", {
    title: "Link para conectar rede social",
    description:
      "Devolve os links para conectar contas de redes sociais a uma empresa. A conexão exige login da pessoa " +
      "na própria rede (Facebook, TikTok etc.): o link abre no navegador, com a pessoa já logada no Postador.",
    inputSchema: z.object({ empresa_id: z.string() }),
    annotations: { title: "Link para conectar rede social", ...readOnly },
  }, ({ empresa_id }) => run(ctx, async () => {
    const company = await db.company.findFirst({ where: { id: empresa_id, workspaceId: ws }, select: { id: true, name: true } });
    if (!company) throw new NotFoundError("Empresa não encontrada.");
    const { limits } = await workspacePlan(ws);
    const empresa = encodeURIComponent(company.id);
    const redes = enabledProviders()
      .filter((p) => p.platforms.some((pl) => limits.platforms.includes(pl) && !MCP_EXCLUDED_PLATFORMS.includes(pl)) && p.configured() && !p.pendingApproval?.())
      .map((p) => ({ rede: p.label, link: `${BASE_URL}/api/connect/${p.slug}?empresa=${empresa}` }));
    return {
      empresa: company.name,
      redes,
      outras_redes: `${BASE_URL}/app/contas (Bluesky e as demais redes, com a empresa "${company.name}" selecionada no topo)`,
    };
  }));

  server.registerTool("listar_ideias", {
    title: "Listar ideias do mural",
    description: "Lista os rascunhos (post-its) do mural de ideias de uma empresa.",
    inputSchema: z.object({ empresa_id: z.string() }),
    annotations: { title: "Listar ideias do mural", ...readOnly },
  }, ({ empresa_id }) => run(ctx, async () =>
    (await listIdeas(ws, empresa_id)).map((i) => ({ id: i.id, texto: i.text, cor: i.color }))));

  server.registerTool("ver_plano", {
    title: "Ver plano e limites",
    description: "Mostra o plano da conta, os limites (empresas, tamanho de arquivo, agendamentos) e o uso atual.",
    annotations: { title: "Ver plano e limites", ...readOnly },
  }, () => run(ctx, async () => {
    const { plan, trialEndsAt, limits } = await workspacePlan(ws);
    const [empresas, agendadas] = await Promise.all([db.company.count({ where: { workspaceId: ws } }), countOpenPosts(ws)]);
    const lim = (n: number) => (Number.isFinite(n) ? n : "ilimitado");
    return {
      plano: limits.label,
      teste_ate: plan === "TRIAL" && trialEndsAt ? fmtBR(trialEndsAt) : undefined,
      empresas: { usadas: empresas, limite: lim(limits.maxCompanies) },
      agendadas_agora: { usadas: agendadas, limite: lim(limits.maxScheduledAtOnce) },
      tamanho_maximo_arquivo_mb: limits.maxUploadMB,
      redes_do_plano: limits.platforms.filter((p) => !MCP_EXCLUDED_PLATFORMS.includes(p)),
    };
  }));

  server.registerTool("enviar_midia", {
    title: "Enviar foto ou vídeo",
    description:
      "Envia a foto ou o vídeo da publicação e devolve o midia_id. " +
      "Aceita um link público (url) ou o arquivo em base64 (até 15 MB). Formatos: JPEG, PNG, MP4, MOV, WEBM.",
    inputSchema: z.object({
      url: z.string().optional().describe("link público http(s) do arquivo"),
      base64: z.string().optional().describe("conteúdo do arquivo em base64 (alternativa ao url)"),
      tipo: z.enum(Object.keys(MEDIA_TYPES) as [string, ...string[]]).optional()
        .describe("tipo do arquivo (obrigatório com base64; com url é detectado)"),
    }),
    annotations: { title: "Enviar foto ou vídeo", readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  }, ({ url, base64, tipo }) => run(ctx, async () => {
    const { limits } = await workspacePlan(ws);
    const maxBytes = limits.maxUploadMB * 1024 * 1024;
    if (!limits.maxUploadMB) throw new LimitError(INACTIVE_LIMITS.label + ": assine um plano para enviar arquivos.");
    let media;
    if (url) media = await downloadToMedia({ workspaceId: ws, url, maxBytes, mime: tipo });
    else if (base64) {
      if (!tipo) throw new LimitError("Informe o tipo do arquivo (ex.: image/jpeg).");
      const buf = Buffer.from(base64.replace(/^data:[^,]*,/, ""), "base64");
      if (buf.length > BASE64_MAX_MB * 1024 * 1024) throw new LimitError(`Em base64 o limite é ${BASE64_MAX_MB} MB; para arquivos maiores, envie um link.`);
      media = await saveUpload({ workspaceId: ws, mime: tipo, body: Readable.from([buf]), maxBytes });
    } else throw new LimitError("Envie url ou base64.");
    return { midia_id: media.id, tipo: media.kind === "VIDEO" ? "video" : "foto", tamanho_kb: Math.round(media.size / 1024) };
  }));

  server.registerTool("agendar_publicacao", {
    title: "Agendar publicação",
    description:
      "Agenda (ou publica agora) uma foto ou vídeo com legenda em uma ou mais contas da mesma empresa. " +
      "Cada rede é publicada de forma independente. Sem data_hora, publica agora. " +
      "No TikTok, o post só sai depois que o dono da conta confirma no painel; a resposta traz o link dessa confirmação.",
    inputSchema: z.object({
      empresa_id: z.string(),
      midia_id: z.string().describe("id da foto ou do vídeo já enviado"),
      legenda: z.string().min(1),
      contas: z.array(z.string()).min(1).describe("ids das contas de redes sociais da empresa"),
      data_hora: z.string().optional().describe("ISO 8601, ex.: 2026-12-20T18:30 (Brasília). Vazio = agora"),
      legendas_por_conta: z.record(z.string(), z.string()).optional().describe("legenda diferente por conta: { conta_id: legenda }"),
      formato_facebook: z.enum(["FEED", "REELS", "STORY"]).optional(),
      formato_instagram: z.enum(["FEED", "REELS", "STORY"]).optional().describe("vídeo no feed sai como REELS"),
    }),
    annotations: { title: "Agendar publicação", readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  }, (a) => run(ctx, async () => {
    const excluded = await db.socialAccount.count({ where: { id: { in: a.contas }, platform: { in: MCP_EXCLUDED_PLATFORMS } } });
    if (excluded) throw new PostError(YOUTUBE_OFF);
    const post = await createPost(ws, {
      companyId: a.empresa_id,
      createdById: ctx.userId,
      caption: a.legenda,
      mediaId: a.midia_id,
      scheduledAt: parseWhen(a.data_hora),
      accountIds: a.contas,
      captionOverrides: a.legendas_por_conta,
      confirmTikTok: true,
      formats: { ...(a.formato_facebook ? { FACEBOOK: a.formato_facebook } : {}), ...(a.formato_instagram ? { INSTAGRAM: a.formato_instagram } : {}) },
    });
    return postSummary(ws, post.id);
  }));

  server.registerTool("listar_publicacoes", {
    title: "Listar publicações",
    description: "Lista publicações agendadas, publicadas ou com erro (mais recentes primeiro), com o status de cada rede.",
    inputSchema: z.object({
      empresa_id: z.string().optional(),
      status: z.enum(["SCHEDULED", "PUBLISHING", "DONE", "PARTIAL", "FAILED"]).optional()
        .describe("SCHEDULED=agendada, DONE=publicada, PARTIAL=saiu em parte das redes, FAILED=erro"),
      de: z.string().optional().describe("data inicial ISO"),
      ate: z.string().optional().describe("data final ISO"),
      limite: z.number().int().min(1).max(50).optional(),
    }),
    annotations: { title: "Listar publicações", ...readOnly },
  }, (a) => run(ctx, async () => {
    const posts = await db.post.findMany({
      where: {
        company: { workspaceId: ws, ...(a.empresa_id ? { id: a.empresa_id } : {}) },
        ...(a.status ? { status: a.status } : {}),
        // Só publicações com alguma rede fora do YouTube (as do YouTube ficam no painel).
        targets: { some: { socialAccount: { platform: notExcluded } } },
        ...(a.de || a.ate ? { scheduledAt: { ...(a.de ? { gte: parseWhen(a.de) } : {}), ...(a.ate ? { lte: parseWhen(a.ate) } : {}) } } : {}),
      },
      orderBy: { scheduledAt: "desc" },
      take: a.limite ?? 20,
      select: { id: true },
    });
    return Promise.all(posts.map((p) => postSummary(ws, p.id)));
  }));

  server.registerTool("ver_publicacao", {
    title: "Ver publicação",
    description: "Mostra o status de uma publicação em cada rede, com link quando publicada e o motivo quando deu erro.",
    inputSchema: z.object({ publicacao_id: z.string() }),
    annotations: { title: "Ver publicação", ...readOnly },
  }, ({ publicacao_id }) => run(ctx, () => postSummary(ws, publicacao_id)));

  server.registerTool("editar_publicacao", {
    title: "Editar publicação agendada",
    description: "Troca a legenda e/ou o horário de uma publicação que ainda não saiu. Com legenda nova, o TikTok precisa ser confirmado de novo no painel.",
    inputSchema: z.object({
      publicacao_id: z.string(),
      legenda: z.string().optional(),
      data_hora: z.string().optional().describe("novo horário ISO 8601 (Brasília se sem fuso)"),
    }),
    annotations: { title: "Editar publicação agendada", readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, (a) => run(ctx, async () => {
    if (!a.legenda && !a.data_hora) throw new PostError("Informe a nova legenda ou o novo horário.");
    await assertNoExcludedTargets(ws, a.publicacao_id);
    if (a.legenda) await updatePostCaption(ws, a.publicacao_id, a.legenda, undefined, true);
    if (a.data_hora) await reschedulePost(ws, a.publicacao_id, parseWhen(a.data_hora));
    return postSummary(ws, a.publicacao_id);
  }));

  server.registerTool("cancelar_publicacao", {
    title: "Cancelar publicação",
    description: "Cancela e apaga uma publicação que ainda não saiu em nenhuma rede. Não dá para desfazer.",
    inputSchema: z.object({ publicacao_id: z.string() }),
    annotations: { title: "Cancelar publicação", readOnlyHint: false, destructiveHint: true, openWorldHint: false },
  }, ({ publicacao_id }) => run(ctx, async () => {
    await assertNoExcludedTargets(ws, publicacao_id);
    await cancelPost(ws, publicacao_id);
    return { cancelada: true, publicacao_id };
  }));

  server.registerTool("tentar_de_novo", {
    title: "Tentar publicar de novo",
    description: "Tenta publicar de novo as redes que deram erro numa publicação (as que já saíram não são repetidas).",
    inputSchema: z.object({ publicacao_id: z.string() }),
    annotations: { title: "Tentar publicar de novo", readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  }, ({ publicacao_id }) => run(ctx, async () => {
    await assertNoExcludedTargets(ws, publicacao_id);
    await retryPost(ws, publicacao_id);
    return postSummary(ws, publicacao_id);
  }));

  server.registerTool("salvar_ideia", {
    title: "Salvar rascunho no mural de ideias",
    description: "Guarda um rascunho de post (texto) no mural de ideias da empresa, para usar depois no painel.",
    inputSchema: z.object({ empresa_id: z.string(), texto: z.string().min(1) }),
    annotations: { title: "Salvar rascunho no mural de ideias", readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  }, ({ empresa_id, texto }) => run(ctx, async () => {
    const idea = await createIdea(ws, empresa_id, texto);
    return { ideia_id: idea.id, mural: `${BASE_URL}/app/ideias` };
  }));

  server.registerTool("ver_estatisticas", {
    title: "Ver estatísticas (Insights)",
    description:
      "Mostra os números de uma empresa no período: seguidores e variação, visualizações, interações, taxa de " +
      "engajamento, posts publicados, resumo por rede, os 5 melhores posts e o melhor horário para postar.",
    inputSchema: z.object({
      empresa_id: z.string(),
      periodo_dias: z.union([z.literal(7), z.literal(30), z.literal(90)]).optional().describe("7, 30 (padrão) ou 90"),
      rede: z.enum(MCP_PLATFORMS).optional(),
    }),
    annotations: { title: "Ver estatísticas (Insights)", ...readOnly },
  }, (a) => run(ctx, async () => {
    const company = await companyOf(ws, a.empresa_id);
    const period: Period = PERIODS.includes(a.periodo_dias as Period) ? (a.periodo_dias as Period) : 30;
    const r = await insightsReport(company.id, period, a.rede as Platform | undefined, new Date(), MCP_EXCLUDED_PLATFORMS);
    return {
      empresa: company.name,
      periodo_dias: period,
      seguidores: r.followers,
      variacao_seguidores: r.followersDelta,
      visualizacoes: r.views,
      interacoes: r.interactions,
      taxa_engajamento: r.engagementRate == null ? null : `${(r.engagementRate * 100).toFixed(2)}%`,
      publicados: r.published,
      por_rede: r.networks.map((n) => ({ rede: n.platform, seguidores: n.followers, posts: n.posts, visualizacoes: n.views, interacoes: n.interactions })),
      melhores_posts: r.topPosts.map((p) => ({
        rede: p.platform, conta: p.accountName, publicado: fmtBR(p.publishedAt), link: p.url ?? undefined,
        legenda: p.caption.slice(0, 140), visualizacoes: p.metrics?.views ?? null, interacoes: interactions(p.metrics),
      })),
      melhor_horario: r.bestTime
        ? { dia: r.bestTime.weekday, das: `${r.bestTime.from}h`, ate: `${r.bestTime.to}h`, media_interacoes: r.bestTime.avg, posts: r.bestTime.posts }
        : "ainda sem dados suficientes (precisa de 5 posts com números)",
      contas: r.accounts.map((c) => ({ conta: c.name, rede: c.platform, cobertura: c.coverage, aviso: c.insightsError ?? undefined })),
      atualizado_em: r.lastUpdate ? fmtBR(r.lastUpdate) : null,
      painel: `${BASE_URL}/app/insights`,
    };
  }));

  server.registerTool("atualizar_estatisticas", {
    title: "Atualizar estatísticas agora",
    description: `Busca agora os números nas redes da empresa (no máximo a cada ${REFRESH_MINUTES} minutos).`,
    inputSchema: z.object({ empresa_id: z.string() }),
    annotations: { title: "Atualizar estatísticas agora", readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  }, ({ empresa_id }) => run(ctx, async () => {
    const company = await companyOf(ws, empresa_id);
    const r = await refreshCompanyInsights(company.id, new Date(), MCP_EXCLUDED_PLATFORMS);
    return r.skipped
      ? { atualizado: false, motivo: `Os números foram atualizados há menos de ${REFRESH_MINUTES} minutos.` }
      : { atualizado: true, contas_atualizadas: r.done };
  }));

  server.registerTool("ver_uso_ia", {
    title: "Ver uso das análises de concorrente",
    description: "Mostra quantas análises de concorrente com IA o plano permite no mês e quantas já foram usadas.",
    annotations: { title: "Ver uso das análises de concorrente", ...readOnly },
  }, () => run(ctx, async () => {
    const u = await studioUsage(ws);
    return { plano: u.label, analises: u.ANALYSIS };
  }));

  server.registerTool("analisar_concorrente", {
    title: "Analisar concorrente com IA",
    description:
      "Pede à IA uma análise de um concorrente (o que posta, frequência, pontos fortes, ideias para você), com busca na web. " +
      "Leva de 1 a 3 minutos e devolve na hora o analise_id, que identifica o relatório. Conta no limite mensal do plano.",
    inputSchema: z.object({
      concorrente: z.string().min(2).max(200).describe("nome, @ ou site do concorrente"),
      rede: z.enum(ANALYSIS_NETWORKS).optional().describe("padrão: Instagram"),
      seu_negocio: z.string().max(600).optional().describe("o que a sua empresa faz, para as sugestões"),
    }),
    annotations: { title: "Analisar concorrente com IA", readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  }, (a) => run(ctx, async () => {
    const c = await requestAnalysis(ws, ctx.userId, { competitor: a.concorrente, network: a.rede, business: a.seu_negocio });
    return analysisSummary(ws, c.id);
  }));

  server.registerTool("ver_analise", {
    title: "Ver análise de concorrente",
    description: "Mostra se uma análise de concorrente já ficou pronta e, quando pronta, traz o relatório.",
    inputSchema: z.object({ analise_id: z.string().describe("id da análise") }),
    annotations: { title: "Ver análise de concorrente", ...readOnly },
  }, ({ analise_id }) => run(ctx, () => analysisSummary(ws, analise_id)));

  return server;
}
