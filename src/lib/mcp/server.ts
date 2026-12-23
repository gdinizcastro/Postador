// Ferramentas do servidor MCP do Postador. Cada chamada roda com o workspace de quem autorizou
// e passa pelas mesmas regras do painel (limites do plano, validações por rede, isolamento).
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { db } from "../db";
import { BASE_URL } from "../env";
import { countOpenPosts, LimitError } from "../limits";
import { NotFoundError, createCompany, listCompanies, renameCompany } from "../companies";
import { createIdea, listIdeas } from "../ideas";
import { enabledProviders } from "../social/providers";
import { INACTIVE_LIMITS, PLAN_SELECT, limitsOf } from "../plans";
import { cancelPost, createPost, PostError, reschedulePost, retryPost, updatePostCaption } from "../posts";
import { MEDIA_TYPES, saveUpload } from "../media";
import { Readable } from "node:stream";
import fs from "node:fs/promises";
import { dropLocalCopy, localCopy } from "../storage";
import { IMAGE_FORMATS, IMAGE_STYLES, VIDEO_FORMATS, ANALYSIS_NETWORKS, MAX_IMAGE_REFS, StudioError, createImage, requestAnalysis,
  requestVideo, studioUsage, type ImageFormat, type ImageStyle, type VideoFormat } from "../ai-studio";
import { PERIODS, insightsReport, interactions, type Period } from "../insights/report";
import { REFRESH_MINUTES, refreshCompanyInsights } from "../insights/collect";
import type { Platform } from "@/generated/prisma/enums";
import { downloadToMedia } from "./remote-media";
import { MCP_UPGRADE_MESSAGE, type McpContext } from "./access";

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
  if (!ctx.allowed) return fail(MCP_UPGRADE_MESSAGE);
  try {
    return ok(await fn());
  } catch (e) {
    if (e instanceof PostError || e instanceof LimitError || e instanceof NotFoundError || e instanceof StudioError) return fail(e.message);
    console.error("[mcp] erro na ferramenta", e);
    return fail("Erro interno do Postador. Tente de novo em instantes.");
  }
}

// Data ISO 8601. Sem fuso, vale o horário de Brasília (-03:00, sem horário de verão).
export function parseWhen(raw?: string | null): Date {
  if (!raw || !raw.trim() || raw.trim().toLowerCase() === "agora") return new Date();
  const s = raw.trim();
  const withZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(s) || !s.includes("T") ? s : `${s}-03:00`;
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(withZone) ? `${withZone}T09:00:00-03:00` : withZone);
  if (Number.isNaN(d.getTime())) throw new PostError(`Data inválida: "${raw}". Use o formato 2026-12-20T18:30 (horário de Brasília).`);
  return d;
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
      status: t.status,
      link: t.url ?? undefined,
      erro: t.error ?? undefined,
      legenda_propria: t.captionOverride ?? undefined,
      formato: (t.options as { format?: string } | null)?.format,
    })),
    painel: `${BASE_URL}/app/publicacoes`,
  };
}

async function companyOf(workspaceId: string, companyId: string) {
  const c = await db.company.findFirst({ where: { id: companyId, workspaceId }, select: { id: true, name: true } });
  if (!c) throw new NotFoundError("Empresa não encontrada.");
  return c;
}

// Fotos já enviadas (enviar_midia ou criar_imagem_ia) usadas como referência no estúdio de IA.
async function photoBuffers(workspaceId: string, ids: string[]) {
  const out: Buffer[] = [];
  for (const id of ids) {
    const m = await db.media.findFirst({ where: { id, workspaceId }, select: { fileName: true, kind: true } });
    if (!m) throw new NotFoundError(`Mídia ${id} não encontrada.`);
    if (m.kind !== "IMAGE") throw new StudioError("A referência precisa ser uma foto, não um vídeo.");
    try {
      out.push(await fs.readFile(await localCopy(m.fileName)));
    } finally {
      dropLocalCopy(m.fileName);
    }
  }
  return out;
}

async function creationSummary(workspaceId: string, id: string) {
  const c = await db.aiCreation.findFirst({ where: { id, workspaceId }, include: { media: { select: { id: true, fileName: true, kind: true } } } });
  if (!c) throw new NotFoundError("Criação não encontrada.");
  const status = { PROCESSING: "criando", DONE: "pronta", FAILED: "erro" }[c.status] ?? c.status;
  return {
    criacao_id: c.id,
    tipo: { IMAGE: "imagem", VIDEO: "video", ANALYSIS: "analise" }[c.kind] ?? c.kind,
    status,
    midia_id: c.media?.id,
    link: c.media ? `${BASE_URL}/media/${c.media.fileName}` : undefined,
    relatorio: c.result ?? undefined,
    erro: c.error ?? undefined,
    dica: c.status === "PROCESSING" ? "Ainda criando. Consulte de novo com ver_criacao_ia em 1 ou 2 minutos." :
      c.media ? "Use o midia_id em agendar_publicacao." : undefined,
  };
}

export function buildMcpServer(ctx: McpContext) {
  const server = new McpServer(
    { name: "postador", title: "Postador.site", version: "1.0.0", websiteUrl: BASE_URL },
    {
      instructions:
        "Postador.site agenda e publica foto ou vídeo com legenda em Facebook, Instagram, TikTok, Threads, " +
        "Bluesky e Pinterest. O YouTube não está disponível por aqui (só pelo painel do Postador). Fluxo: listar_empresas (ou criar_empresa) → conectar_rede se faltar conta → listar_contas → enviar_midia (link público ou base64) → " +
        "agendar_publicacao. Para criar a mídia com IA: criar_imagem_ia ou criar_video_ia. Números: ver_estatisticas. Datas em ISO 8601; sem fuso, vale o horário de Brasília. Sempre confirme com a pessoa " +
        "a legenda, as contas e o horário antes de agendar.",
    },
  );
  const ws = ctx.workspaceId;
  const readOnly = { readOnlyHint: true, openWorldHint: false } as const;

  server.registerTool("listar_empresas", {
    title: "Listar empresas",
    description: "Lista as empresas (marcas) da conta no Postador, com o número de redes conectadas em cada uma.",
    annotations: readOnly,
  }, () => run(ctx, async () => (await listCompanies(ws)).map((c) => ({ id: c.id, nome: c.name, contas_conectadas: c._count.accounts }))));

  server.registerTool("listar_contas", {
    title: "Listar contas de redes sociais",
    description: "Lista as contas de redes sociais conectadas a uma empresa. Use os ids em agendar_publicacao.",
    inputSchema: z.object({ empresa_id: z.string().describe("id da empresa (de listar_empresas)") }),
    annotations: readOnly,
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
    annotations: { destructiveHint: false, openWorldHint: false },
  }, ({ nome }) => run(ctx, async () => {
    const c = await createCompany(ws, nome);
    return { empresa_id: c.id, nome: c.name, proximo_passo: "Conecte as redes com conectar_rede (a pessoa abre o link no navegador)." };
  }));

  server.registerTool("renomear_empresa", {
    title: "Renomear empresa",
    description: "Troca o nome de uma empresa.",
    inputSchema: z.object({ empresa_id: z.string(), nome: z.string().min(2).max(80) }),
    annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, ({ empresa_id, nome }) => run(ctx, async () => {
    const c = await renameCompany(ws, empresa_id, nome);
    return { empresa_id: c.id, nome: c.name };
  }));

  server.registerTool("conectar_rede", {
    title: "Link para conectar rede social",
    description:
      "Devolve os links para conectar contas de redes sociais a uma empresa. A conexão exige login da pessoa " +
      "na própria rede (Facebook, TikTok etc.), então não dá para fazer só pela IA: mostre o link para a pessoa " +
      "abrir no navegador, já logada no Postador. Depois use listar_contas para ver as contas conectadas.",
    inputSchema: z.object({ empresa_id: z.string() }),
    annotations: readOnly,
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
    annotations: readOnly,
  }, ({ empresa_id }) => run(ctx, async () =>
    (await listIdeas(ws, empresa_id)).map((i) => ({ id: i.id, texto: i.text, cor: i.color }))));

  server.registerTool("ver_plano", {
    title: "Ver plano e limites",
    description: "Mostra o plano da conta, os limites (empresas, tamanho de arquivo, agendamentos) e o uso atual.",
    annotations: readOnly,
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
      "Envia a foto ou o vídeo da publicação e devolve o midia_id para usar em agendar_publicacao. " +
      "Passe um link público (url) ou o arquivo em base64 (até 15 MB). Formatos: JPEG, PNG, MP4, MOV, WEBM.",
    inputSchema: z.object({
      url: z.string().optional().describe("link público http(s) do arquivo"),
      base64: z.string().optional().describe("conteúdo do arquivo em base64 (alternativa ao url)"),
      tipo: z.enum(Object.keys(MEDIA_TYPES) as [string, ...string[]]).optional()
        .describe("tipo do arquivo (obrigatório com base64; com url é detectado)"),
    }),
    annotations: { openWorldHint: true },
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
      "Cada rede é publicada de forma independente. Sem data_hora, publica agora. Confirme com a pessoa antes.",
    inputSchema: z.object({
      empresa_id: z.string(),
      midia_id: z.string().describe("de enviar_midia"),
      legenda: z.string().min(1),
      contas: z.array(z.string()).min(1).describe("ids das contas (de listar_contas)"),
      data_hora: z.string().optional().describe("ISO 8601, ex.: 2026-12-20T18:30 (Brasília). Vazio = agora"),
      legendas_por_conta: z.record(z.string(), z.string()).optional().describe("legenda diferente por conta: { conta_id: legenda }"),
      formato_facebook: z.enum(["FEED", "REELS", "STORY"]).optional(),
      formato_instagram: z.enum(["FEED", "REELS", "STORY"]).optional().describe("vídeo no feed sai como REELS"),
      privacidade_tiktok: z.enum(["PUBLIC_TO_EVERYONE", "MUTUAL_FOLLOW_FRIENDS", "FOLLOWER_OF_CREATOR", "SELF_ONLY"]).optional()
        .describe("obrigatório se houver conta do TikTok: pergunte à pessoa"),
    }),
    annotations: { destructiveHint: false, openWorldHint: true },
  }, (a) => run(ctx, async () => {
    const excluded = await db.socialAccount.count({ where: { id: { in: a.contas }, platform: { in: MCP_EXCLUDED_PLATFORMS } } });
    if (excluded) throw new PostError(YOUTUBE_OFF);
    const tiktok = await db.socialAccount.count({ where: { id: { in: a.contas }, platform: "TIKTOK", company: { workspaceId: ws } } });
    if (tiktok && !a.privacidade_tiktok)
      throw new PostError("Para o TikTok, pergunte à pessoa quem pode ver o vídeo e informe privacidade_tiktok.");
    const post = await createPost(ws, {
      companyId: a.empresa_id,
      createdById: ctx.userId,
      caption: a.legenda,
      mediaId: a.midia_id,
      scheduledAt: parseWhen(a.data_hora),
      accountIds: a.contas,
      captionOverrides: a.legendas_por_conta,
      options: a.privacidade_tiktok ? { tiktokPrivacy: a.privacidade_tiktok } : undefined,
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
    annotations: readOnly,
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
    annotations: readOnly,
  }, ({ publicacao_id }) => run(ctx, () => postSummary(ws, publicacao_id)));

  server.registerTool("editar_publicacao", {
    title: "Editar publicação agendada",
    description: "Troca a legenda e/ou o horário de uma publicação que ainda não saiu.",
    inputSchema: z.object({
      publicacao_id: z.string(),
      legenda: z.string().optional(),
      data_hora: z.string().optional().describe("novo horário ISO 8601 (Brasília se sem fuso)"),
    }),
    annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, (a) => run(ctx, async () => {
    if (!a.legenda && !a.data_hora) throw new PostError("Informe a nova legenda ou o novo horário.");
    await assertNoExcludedTargets(ws, a.publicacao_id);
    if (a.legenda) await updatePostCaption(ws, a.publicacao_id, a.legenda);
    if (a.data_hora) await reschedulePost(ws, a.publicacao_id, parseWhen(a.data_hora));
    return postSummary(ws, a.publicacao_id);
  }));

  server.registerTool("cancelar_publicacao", {
    title: "Cancelar publicação",
    description: "Cancela e apaga uma publicação que ainda não saiu em nenhuma rede. Confirme com a pessoa antes.",
    inputSchema: z.object({ publicacao_id: z.string() }),
    annotations: { destructiveHint: true, openWorldHint: false },
  }, ({ publicacao_id }) => run(ctx, async () => {
    await assertNoExcludedTargets(ws, publicacao_id);
    await cancelPost(ws, publicacao_id);
    return { cancelada: true, publicacao_id };
  }));

  server.registerTool("tentar_de_novo", {
    title: "Tentar publicar de novo",
    description: "Tenta publicar de novo as redes que deram erro numa publicação (as que já saíram não são repetidas).",
    inputSchema: z.object({ publicacao_id: z.string() }),
    annotations: { destructiveHint: false, openWorldHint: true },
  }, ({ publicacao_id }) => run(ctx, async () => {
    await assertNoExcludedTargets(ws, publicacao_id);
    await retryPost(ws, publicacao_id);
    return postSummary(ws, publicacao_id);
  }));

  server.registerTool("salvar_ideia", {
    title: "Salvar rascunho no mural de ideias",
    description: "Guarda um rascunho de post (texto) no mural de ideias da empresa, para usar depois no painel.",
    inputSchema: z.object({ empresa_id: z.string(), texto: z.string().min(1) }),
    annotations: { destructiveHint: false, openWorldHint: false },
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
    annotations: readOnly,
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
    description: `Busca agora os números nas redes da empresa (no máximo a cada ${REFRESH_MINUTES} minutos). Depois use ver_estatisticas.`,
    inputSchema: z.object({ empresa_id: z.string() }),
    annotations: { destructiveHint: false, openWorldHint: true },
  }, ({ empresa_id }) => run(ctx, async () => {
    const company = await companyOf(ws, empresa_id);
    const r = await refreshCompanyInsights(company.id, new Date(), MCP_EXCLUDED_PLATFORMS);
    return r.skipped
      ? { atualizado: false, motivo: `Os números foram atualizados há menos de ${REFRESH_MINUTES} minutos.` }
      : { atualizado: true, contas_atualizadas: r.done };
  }));

  server.registerTool("ver_uso_ia", {
    title: "Ver uso do estúdio de IA",
    description: "Mostra quantas imagens, vídeos e análises de concorrência com IA o plano permite no mês e quantas já foram usadas.",
    annotations: readOnly,
  }, () => run(ctx, async () => {
    const u = await studioUsage(ws);
    return { plano: u.label, imagens: u.IMAGE, videos: u.VIDEO, analises: u.ANALYSIS };
  }));

  server.registerTool("criar_imagem_ia", {
    title: "Criar imagem com IA",
    description:
      "Cria uma imagem com a IA do Postador a partir de uma descrição (leva de 5 a 20 segundos) e devolve o midia_id, " +
      "pronto para agendar_publicacao. Conta no limite mensal do plano. Opcional: até 4 fotos de referência " +
      "(midia_id de enviar_midia), por exemplo o produto ou a pessoa que deve aparecer.",
    inputSchema: z.object({
      descricao: z.string().min(3).describe("o que a imagem deve mostrar"),
      estilo: z.enum(Object.keys(IMAGE_STYLES) as [ImageStyle, ...ImageStyle[]]).optional().describe("padrão: foto"),
      formato: z.enum(Object.keys(IMAGE_FORMATS) as [ImageFormat, ...ImageFormat[]]).optional().describe("1:1 (padrão), 4:5, 9:16 ou 16:9"),
      fotos_referencia: z.array(z.string()).max(MAX_IMAGE_REFS).optional().describe("midia_ids de fotos de referência"),
    }),
    annotations: { destructiveHint: false, openWorldHint: true },
  }, (a) => run(ctx, async () => {
    const refs = a.fotos_referencia?.length ? await photoBuffers(ws, a.fotos_referencia) : undefined;
    const c = await createImage(ws, ctx.userId, { prompt: a.descricao, style: a.estilo, format: a.formato, refs });
    return creationSummary(ws, c.id);
  }));

  server.registerTool("criar_video_ia", {
    title: "Criar vídeo com IA",
    description:
      "Pede um vídeo curto (8 s, sem som) à IA do Postador. Fica pronto em alguns minutos: consulte com ver_criacao_ia. " +
      "Opcional: uma foto (midia_id de enviar_midia) que vira o primeiro quadro e ganha movimento. Conta no limite mensal.",
    inputSchema: z.object({
      descricao: z.string().min(3).describe("o que o vídeo deve mostrar"),
      formato: z.enum(Object.keys(VIDEO_FORMATS) as [VideoFormat, ...VideoFormat[]]).optional().describe("9:16 (padrão) ou 16:9"),
      foto_id: z.string().optional().describe("midia_id de uma foto para animar"),
    }),
    annotations: { destructiveHint: false, openWorldHint: true },
  }, (a) => run(ctx, async () => {
    const [photo] = a.foto_id ? await photoBuffers(ws, [a.foto_id]) : [];
    const c = await requestVideo(ws, ctx.userId, { prompt: a.descricao, format: a.formato, photo });
    return creationSummary(ws, c.id);
  }));

  server.registerTool("analisar_concorrente", {
    title: "Analisar concorrente com IA",
    description:
      "Pede à IA uma análise de um concorrente (o que posta, frequência, pontos fortes, ideias para você), com busca na web. " +
      "Leva de 1 a 3 minutos: consulte com ver_criacao_ia. Conta no limite mensal.",
    inputSchema: z.object({
      concorrente: z.string().min(2).max(200).describe("nome, @ ou site do concorrente"),
      rede: z.enum(ANALYSIS_NETWORKS).optional().describe("padrão: Instagram"),
      seu_negocio: z.string().max(600).optional().describe("o que a sua empresa faz, para as sugestões"),
    }),
    annotations: { destructiveHint: false, openWorldHint: true },
  }, (a) => run(ctx, async () => {
    const c = await requestAnalysis(ws, ctx.userId, { competitor: a.concorrente, network: a.rede, business: a.seu_negocio });
    return creationSummary(ws, c.id);
  }));

  server.registerTool("ver_criacao_ia", {
    title: "Ver criação de IA",
    description: "Mostra se uma imagem, vídeo ou análise de IA já ficou pronta. Pronta, traz o midia_id (ou o relatório da análise).",
    inputSchema: z.object({ criacao_id: z.string() }),
    annotations: readOnly,
  }, ({ criacao_id }) => run(ctx, () => creationSummary(ws, criacao_id)));

  return server;
}
