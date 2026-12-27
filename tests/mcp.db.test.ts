// Servidor MCP: quem pode usar, tokens pessoais, datas, proteção do download por link e edição de legenda.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { after, test } from "node:test";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { mcpAllowed, mcpContextFor } from "@/lib/mcp/access";
import { isPublicAddress } from "@/lib/mcp/remote-media";
import { buildMcpServer } from "@/lib/mcp/server";
import { parseWhen } from "@/lib/when";
import { createMcpToken, deleteMcpToken, listMcpTokens, resolveMcpToken } from "@/lib/mcp/tokens";
import { NotFoundError } from "@/lib/companies";
import { createPost, PostError, updatePostCaption } from "@/lib/posts";
import { closeQueue } from "@/lib/queue";
import { cleanup, seedMedia, seedWorkspace } from "./helpers";

after(async () => {
  await cleanup();
  await closeQueue();
  await db.$disconnect();
});

test("MCP só para planos com mcp; administrador com plano ativo pode testar", () => {
  assert.equal(mcpAllowed({ plan: "PRO" }, "alguem@x.com"), false);
  assert.equal(mcpAllowed({ plan: "TRIAL" }, "alguem@x.com"), false);
  assert.equal(mcpAllowed({ plan: "PRO", tier: "PRO_AI" }, "alguem@x.com"), true);
  assert.equal(mcpAllowed({ plan: "TRIAL", aiTrialEndsAt: new Date(Date.now() + 86_400_000) }, "alguem@x.com"), true);
  const old = env.ADMIN_EMAILS;
  env.ADMIN_EMAILS = "dono@x.com";
  try {
    assert.equal(mcpAllowed({ plan: "PRO" }, "DONO@x.com"), true);
    assert.equal(mcpAllowed({ plan: "INACTIVE" }, "dono@x.com"), false);
  } finally {
    env.ADMIN_EMAILS = old;
  }
});

test("token pessoal: aparece uma vez, guarda só o hash, resolve o dono e some ao apagar", async () => {
  const a = await seedWorkspace();
  const b = await seedWorkspace();
  const t = await createMcpToken(a.user.id, a.workspace.id, "  n8n  ");
  assert.match(t.token, /^pst_/);
  assert.equal(t.name, "n8n");
  const row = await db.mcpToken.findUniqueOrThrow({ where: { id: t.id } });
  assert.notEqual(row.tokenHash, t.token);
  assert.deepEqual(await resolveMcpToken(t.token), { userId: a.user.id, workspaceId: a.workspace.id, tokenId: t.id });
  assert.equal(await resolveMcpToken("pst_inexistente"), null);
  assert.equal(await resolveMcpToken("outro"), null);
  // Outro usuário não apaga nem vê o token.
  await assert.rejects(deleteMcpToken(b.user.id, t.id), NotFoundError);
  assert.equal((await listMcpTokens(b.user.id)).length, 0);
  await deleteMcpToken(a.user.id, t.id);
  assert.equal(await resolveMcpToken(t.token), null);
  const ctx = await mcpContextFor(a.user.id);
  assert.equal(ctx?.workspaceId, a.workspace.id);
});

test("datas: sem fuso vale Brasília; vazio = agora; inválida avisa", () => {
  assert.equal(parseWhen("2027-01-10T18:30").toISOString(), "2027-01-10T21:30:00.000Z");
  assert.equal(parseWhen("2027-01-10T18:30:00Z").toISOString(), "2027-01-10T18:30:00.000Z");
  assert.ok(Math.abs(parseWhen(undefined).getTime() - Date.now()) < 5000);
  assert.ok(Math.abs(parseWhen("agora").getTime() - Date.now()) < 5000);
  assert.throws(() => parseWhen("amanhã"), PostError);
});

test("download por link recusa endereços internos", () => {
  for (const ip of ["127.0.0.1", "10.0.0.5", "192.168.1.1", "172.20.0.1", "169.254.169.254", "100.64.0.1", "::1", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "0.0.0.0"])
    assert.equal(isPublicAddress(ip), false, ip);
  for (const ip of ["8.8.8.8", "162.35.124.211", "2606:4700::1111"]) assert.equal(isPublicAddress(ip), true, ip);
});

test("editar legenda: respeita o limite do X e só enquanto agendada", async () => {
  const { user, workspace, company, accounts } = await seedWorkspace();
  const media = await seedMedia(workspace.id);
  const post = await createPost(workspace.id, {
    companyId: company.id, createdById: user.id, caption: "Oi", mediaId: media.id,
    scheduledAt: new Date(Date.now() + 86_400_000), accountIds: [accounts.X.id],
  });
  await updatePostCaption(workspace.id, post.id, "Nova legenda");
  assert.equal((await db.post.findUniqueOrThrow({ where: { id: post.id } })).caption, "Nova legenda");
  await assert.rejects(updatePostCaption(workspace.id, post.id, "x".repeat(281)), /280/);
  const other = await seedWorkspace();
  await assert.rejects(updatePostCaption(other.workspace.id, post.id, "Oi"), /não encontrada/);
  await db.post.update({ where: { id: post.id }, data: { status: "DONE" } });
  await assert.rejects(updatePostCaption(workspace.id, post.id, "Oi"), /ainda não saíram/);
});

// Chama a ferramenta direto no servidor (sem transporte). O handler recebe os argumentos já validados.
type Handler = (args: Record<string, unknown>) => Promise<{ content: { text: string }[]; isError?: boolean }>;
function tool(server: ReturnType<typeof buildMcpServer>, name: string) {
  return (server as unknown as { _registeredTools: Record<string, { handler: Handler }> })._registeredTools[name].handler;
}

test("YouTube fica de fora do MCP: não lista, não agenda e não mexe em posts do YouTube", async () => {
  const { user, workspace, company, accounts } = await seedWorkspace({ plan: "PRO", platforms: ["FACEBOOK", "YOUTUBE"] });
  const server = buildMcpServer({ userId: user.id, workspaceId: workspace.id, allowed: true });
  const contas = JSON.parse((await tool(server, "listar_contas")({ empresa_id: company.id })).content[0].text) as { rede: string }[];
  assert.deepEqual(contas.map((c) => c.rede), ["FACEBOOK"]);

  const media = await seedMedia(workspace.id, "VIDEO");
  const agendar = await tool(server, "agendar_publicacao")({
    empresa_id: company.id, midia_id: media.id, legenda: "Oi", contas: [accounts.YOUTUBE.id], data_hora: "2030-01-10T18:30",
  });
  assert.equal(agendar.isError, true);
  assert.match(agendar.content[0].text, /YouTube/);
  assert.equal(await db.post.count({ where: { companyId: company.id } }), 0);

  // Post do painel com YouTube: o MCP não edita, não cancela e não repete; nem mostra o alvo do YouTube.
  const post = await createPost(workspace.id, {
    companyId: company.id, createdById: user.id, caption: "Oi", mediaId: media.id,
    scheduledAt: new Date(Date.now() + 86_400_000), accountIds: [accounts.FACEBOOK.id, accounts.YOUTUBE.id],
  });
  for (const name of ["editar_publicacao", "cancelar_publicacao", "tentar_de_novo"]) {
    const r = await tool(server, name)({ publicacao_id: post.id, legenda: "Nova" });
    assert.equal(r.isError, true, name);
    assert.match(r.content[0].text, /YouTube/, name);
  }
  assert.equal((await db.post.findUniqueOrThrow({ where: { id: post.id } })).caption, "Oi");
  const ver = JSON.parse((await tool(server, "ver_publicacao")({ publicacao_id: post.id })).content[0].text) as { redes: { rede: string }[] };
  assert.deepEqual(ver.redes.map((r) => r.rede), ["FACEBOOK"]);
});

type Registered = { title?: string; description?: string; annotations?: Record<string, unknown>; inputSchema?: unknown };

test("regras do diretório de conectores: sem criar mídia com IA, anotações completas e descrições neutras", async () => {
  const server = buildMcpServer({ userId: "u", workspaceId: "w", allowed: true });
  const tools = (server as unknown as { _registeredTools: Record<string, Registered> })._registeredTools;
  const names = Object.keys(tools);
  assert.equal(names.length, 20);
  for (const gone of ["criar_imagem_ia", "criar_video_ia", "ver_criacao_ia"]) assert.ok(!names.includes(gone), gone);
  for (const [name, t] of Object.entries(tools)) {
    assert.equal(t.annotations?.title, t.title, `${name}: title`);
    assert.equal(typeof t.annotations?.readOnlyHint, "boolean", `${name}: readOnlyHint`);
    assert.equal(typeof t.annotations?.destructiveHint, "boolean", `${name}: destructiveHint`);
  }
  assert.equal(tools.cancelar_publicacao.annotations?.destructiveHint, true);

  // O código inteiro das ferramentas (descrições, parâmetros e respostas) não cita outra ferramenta nem dá ordens ao modelo.
  const source = await readFile(new URL("../src/lib/mcp/server.ts", import.meta.url), "utf8");
  const code = source.replace(/^\s*\/\/.*$/gm, "").replace(/registerTool\("\w+"/g, "registerTool(");
  for (const name of names) assert.ok(!new RegExp(`\\b${name}\\b`).test(code), `cita ${name}`);
  assert.doesNotMatch(code, /confirme com|mostre|depois use|consulte com|criar_(imagem|video)/i);
});

test("ver_analise só mostra análises da própria conta, nunca imagens ou vídeos do estúdio", async () => {
  const { user, workspace } = await seedWorkspace();
  const other = await seedWorkspace();
  const make = (workspaceId: string, kind: "IMAGE" | "ANALYSIS") =>
    db.aiCreation.create({ data: { workspaceId, kind, status: "DONE", prompt: "x", result: "Relatório" } });
  const [image, mine, theirs] = await Promise.all([make(workspace.id, "IMAGE"), make(workspace.id, "ANALYSIS"), make(other.workspace.id, "ANALYSIS")]);
  const ver = tool(buildMcpServer({ userId: user.id, workspaceId: workspace.id, allowed: true }), "ver_analise");
  assert.equal(JSON.parse((await ver({ analise_id: mine.id })).content[0].text).relatorio, "Relatório");
  for (const id of [image.id, theirs.id]) assert.equal((await ver({ analise_id: id })).isError, true);
});
