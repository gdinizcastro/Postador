// Legendas com IA: API da Claude mockada (nada sai para a internet). Precisa de PostgreSQL.
import assert from "node:assert/strict";
import { after, afterEach, test } from "node:test";
import Anthropic from "@anthropic-ai/sdk";
import { AiError, fitX, generateCaption, normalizeHashtags, setClaudeClientForTests, supportsServerFallback, X_MAX_CHARS } from "@/lib/ai-captions";
import { db } from "@/lib/db";
import { LimitError } from "@/lib/limits";
import { TIERS, TRIALS } from "@/lib/plans";
import { cleanup, seedWorkspace } from "./helpers";

type Output = { main: string; perPlatform: { platform: string; text: string }[] };
type Reply = Output | Error | { stop_reason: string; parsed_output: Output | null };

// Cliente falso: guarda os pedidos e devolve as respostas da fila, na ordem.
function fakeClaude(...replies: Reply[]) {
  const calls: Record<string, unknown>[] = [];
  const client = {
    beta: {
      messages: {
        parse: async (params: Record<string, unknown>) => {
          calls.push(params);
          const r = replies.shift();
          if (!r) throw new Error("resposta não mockada");
          if (r instanceof Error) throw r;
          const { stop_reason, parsed_output } = "stop_reason" in r ? r : { stop_reason: "end_turn", parsed_output: r };
          return { stop_reason, parsed_output, usage: { input_tokens: 120, output_tokens: 80 }, content: [] };
        },
      },
    },
  };
  setClaudeClientForTests(client as unknown as Anthropic);
  return calls;
}

afterEach(() => setClaudeClientForTests(null));
after(async () => {
  await cleanup();
  await db.$disconnect();
});

const usageOf = (workspaceId: string) => db.aiUsage.findMany({ where: { workspaceId } });

test("gera legenda geral e por rede, com o Haiku, esforço baixo e saída estruturada", async () => {
  const { workspace, user } = await seedWorkspace({ plan: "PRO" });
  const calls = fakeClaude({
    main: "Bolo de pote de morango fresquinho!",
    perPlatform: [
      { platform: "INSTAGRAM", text: "Bolo de pote de morango 🍓\n\n#bolodepote #doces #confeitaria" },
      { platform: "X", text: "Bolo de pote de morango hoje! #bolodepote" },
      { platform: "TIKTOK", text: "não foi pedido" },
    ],
  });
  const r = await generateCaption(workspace.id, user.id, {
    mode: "GENERATE", brief: "bolo de pote de morango", tone: "divertido", platforms: ["INSTAGRAM", "X"],
  });

  assert.equal(r.main, "Bolo de pote de morango fresquinho!");
  assert.match(r.perPlatform.INSTAGRAM!, /#bolodepote/);
  assert.equal(r.perPlatform.X, "Bolo de pote de morango hoje! #bolodepote");
  assert.equal(r.perPlatform.TIKTOK, undefined, "ignora rede que não foi escolhida");
  assert.deepEqual([r.used, r.limit], [1, TIERS.PRO.aiCaptionsPerMonth]);

  const req = calls[0] as { model: string; fallbacks: unknown; betas: string[]; output_config: { effort: string; format: { type: string } }; messages: { content: string }[] };
  assert.equal(req.model, "claude-haiku-5-5");
  assert.equal(req.fallbacks, undefined, "Haiku 5.5 não aceita fallback do servidor");
  assert.equal(req.betas, undefined);
  assert.equal(req.output_config.effort, "low");
  assert.equal(req.output_config.format.type, "json_schema");
  assert.match(req.messages[0].content, /bolo de pote de morango/);
  assert.match(req.messages[0].content, /divertido/);
  assert.match(req.messages[0].content, /280 caracteres/);
  assert.match(req.messages[0].content, /3 a 5 hashtags/);

  const [u] = await usageOf(workspace.id);
  assert.deepEqual([u.mode, u.inputTokens, u.outputTokens, u.userId], ["GENERATE", 120, 80, user.id]);
});

test("versão do X nunca passa de 280 caracteres", async () => {
  const { workspace, user } = await seedWorkspace();
  const long = "Promoção imperdível de verão ".repeat(20);
  fakeClaude({ main: long, perPlatform: [{ platform: "X", text: long }] });
  const r = await generateCaption(workspace.id, user.id, { mode: "ADAPT", caption: "Promoção de verão", platforms: ["X"] });
  assert.ok([...r.perPlatform.X!].length <= X_MAX_CHARS);
  assert.ok(r.perPlatform.X!.endsWith("…"));
  assert.equal(fitX("curto"), "curto");
});

test("corrigir ortografia devolve só a legenda principal", async () => {
  const { workspace, user } = await seedWorkspace();
  const calls = fakeClaude({ main: "Promoção válida até sábado.", perPlatform: [{ platform: "X", text: "x" }] });
  const r = await generateCaption(workspace.id, user.id, { mode: "FIX", caption: "Promoçao valida ate sabado", platforms: ["X"] });
  assert.equal(r.main, "Promoção válida até sábado.");
  assert.deepEqual(r.perPlatform, {});
  assert.match((calls[0] as { messages: { content: string }[] }).messages[0].content, /Promoçao valida ate sabado/);
});

test("limite mensal de legendas; erro da API não gasta uso", async () => {
  const { workspace, user } = await seedWorkspace({ plan: "TRIAL" });
  const limit = TRIALS.PRO.aiCaptionsPerMonth;
  const ok = { main: "ok", perPlatform: [] };

  // Uma falha da API (ex.: 500) não conta.
  fakeClaude(new Anthropic.InternalServerError(500, { error: { message: "x" } }, "x", new Headers()));
  await assert.rejects(
    generateCaption(workspace.id, user.id, { mode: "FIX", caption: "oi", platforms: [] }),
    (e) => e instanceof AiError && /Tente de novo/.test(e.message),
  );
  assert.equal((await usageOf(workspace.id)).length, 0);

  // Já gastou quase tudo no mês: o último uso passa, o seguinte não.
  await db.aiUsage.createMany({ data: Array.from({ length: limit - 1 }, () => ({ workspaceId: workspace.id, mode: "FIX" as const })) });
  fakeClaude(ok);
  await generateCaption(workspace.id, user.id, { mode: "FIX", caption: "oi", platforms: [] });

  const calls = fakeClaude(ok);
  await assert.rejects(
    generateCaption(workspace.id, user.id, { mode: "FIX", caption: "oi", platforms: [] }),
    (e) => e instanceof LimitError && /renova no dia 1º/.test(e.message),
  );
  assert.equal(calls.length, 0, "não chama a API depois do limite");
  assert.equal((await usageOf(workspace.id)).length, limit);
});

test("sem plano não usa as legendas com IA", async () => {
  const { workspace, user } = await seedWorkspace({ plan: "INACTIVE" });
  const calls = fakeClaude({ main: "ok", perPlatform: [] });
  await assert.rejects(
    generateCaption(workspace.id, user.id, { mode: "FIX", caption: "oi", platforms: [] }),
    (e) => e instanceof LimitError && /Assine o Pro/.test(e.message),
  );
  assert.equal(calls.length, 0);
});

test("usos do mês passado não contam no limite", async () => {
  const { workspace, user } = await seedWorkspace({ plan: "TRIAL" });
  const lastMonth = new Date();
  lastMonth.setMonth(lastMonth.getMonth() - 1, 1);
  await db.aiUsage.createMany({
    data: Array.from({ length: TRIALS.PRO.aiCaptionsPerMonth }, () => ({ workspaceId: workspace.id, mode: "FIX" as const, createdAt: lastMonth })),
  });
  fakeClaude({ main: "ok", perPlatform: [] });
  const r = await generateCaption(workspace.id, user.id, { mode: "FIX", caption: "oi", platforms: [] });
  assert.equal(r.used, 1);
});

test("recusa e resposta incompleta viram mensagem amigável e não contam no limite", async () => {
  const { workspace, user } = await seedWorkspace();
  fakeClaude({ stop_reason: "refusal", parsed_output: null }, { stop_reason: "max_tokens", parsed_output: null });
  await assert.rejects(generateCaption(workspace.id, user.id, { mode: "FIX", caption: "oi", platforms: [] }), /não conseguiu/);
  await assert.rejects(generateCaption(workspace.id, user.id, { mode: "FIX", caption: "oi", platforms: [] }), /incompleta/);
  assert.equal((await usageOf(workspace.id)).length, 0, "recusa não gasta uso");
});

test("valida o pedido antes de chamar a API", async () => {
  const { workspace, user } = await seedWorkspace();
  const calls = fakeClaude();
  await assert.rejects(generateCaption(workspace.id, user.id, { mode: "GENERATE", brief: "  ", platforms: [] }), /sobre o que é o post/);
  await assert.rejects(generateCaption(workspace.id, user.id, { mode: "ADAPT", caption: "oi", platforms: [] }), /pelo menos uma conta/);
  await assert.rejects(generateCaption(workspace.id, user.id, { mode: "FIX", caption: "a".repeat(3001), platforms: [] }), /3000/);
  assert.equal(calls.length, 0);
});

test("sem ANTHROPIC_API_KEY o assistente fica desativado", async () => {
  const { workspace, user } = await seedWorkspace();
  await assert.rejects(
    generateCaption(workspace.id, user.id, { mode: "FIX", caption: "oi", platforms: [] }),
    (e) => e instanceof AiError && /não está configurado/.test(e.message),
  );
});

test("fallback do servidor só vai para modelos que aceitam", () => {
  assert.equal(supportsServerFallback("claude-haiku-5-5"), false);
  assert.equal(supportsServerFallback("claude-sonnet-5-5"), true);
  assert.equal(supportsServerFallback("claude-opus-5-5"), true);
});

test("sugere hashtags: limpa, tira repetidas e as que já estão na legenda, e conta 1 uso", async () => {
  const { workspace, user } = await seedWorkspace({ plan: "PRO" });
  const calls = fakeClaude({ main: "#BoloDePote #confeitária #bolodepote #doces, #12 #docesartesanais", perPlatform: [] });
  const r = await generateCaption(workspace.id, user.id, {
    mode: "HASHTAGS", caption: "Bolo de pote de morango hoje! #doces", platforms: ["INSTAGRAM"],
  });
  assert.deepEqual(r.hashtags, ["#bolodepote", "#confeitaria", "#docesartesanais"]);
  assert.equal(r.main, "#bolodepote #confeitaria #docesartesanais");
  assert.deepEqual(r.perPlatform, {});
  assert.match((calls[0] as { messages: { content: string }[] }).messages[0].content, /Bolo de pote de morango/);
  const [u] = await usageOf(workspace.id);
  assert.equal(u.mode, "HASHTAGS");
});

test("hashtags: sem legenda pede o texto; resposta vazia não gasta uso", async () => {
  const { workspace, user } = await seedWorkspace({ plan: "PRO" });
  await assert.rejects(
    generateCaption(workspace.id, user.id, { mode: "HASHTAGS", caption: " ", platforms: [] }),
    (e) => e instanceof AiError && /legenda primeiro/.test(e.message),
  );
  fakeClaude({ main: "# ## !!", perPlatform: [] });
  await assert.rejects(
    generateCaption(workspace.id, user.id, { mode: "HASHTAGS", caption: "Promoção", platforms: [] }),
    (e) => e instanceof AiError && /não encontrou hashtags/.test(e.message),
  );
  assert.equal((await usageOf(workspace.id)).length, 0);
  assert.equal(normalizeHashtags("#a #ok").join(), "#ok", "ignora hashtag curta demais");
});
