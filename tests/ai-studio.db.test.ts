// Estúdio de IA: imagens e vídeos (API do Gemini mockada) e análise da concorrência (Claude mockado).
// Precisa de PostgreSQL e Redis (a fila de vídeos e análises).
import assert from "node:assert/strict";
import { after, afterEach, before, test } from "node:test";
import Anthropic from "@anthropic-ai/sdk";
import sharp from "sharp";
import { createImage, processAiCreation, requestAnalysis, requestVideo, setStudioClaudeForTests, StudioError, studioUsage } from "@/lib/ai-studio";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { LimitError } from "@/lib/limits";
import { cleanupMedia } from "@/lib/media";
import { TIERS, TRIALS } from "@/lib/plans";
import { closeAiQueue } from "@/lib/queue";
import { cleanup, mockFetch, restoreFetch, seedWorkspace } from "./helpers";

let png = "";
before(async () => {
  (env as { GEMINI_API_KEY?: string }).GEMINI_API_KEY = "chave-falsa";
  png = (await sharp({ create: { width: 8, height: 8, channels: 4, background: "#0a6cf0" } }).png().toBuffer()).toString("base64");
});
afterEach(() => { restoreFetch(); setStudioClaudeForTests(null); });
after(async () => {
  await closeAiQueue();
  await cleanup();
  await db.$disconnect();
});

const imageReply = () => ({ candidates: [{ content: { parts: [{ inlineData: { mimeType: "image/png", data: png } }] } }] });
const proAi = async () => {
  const s = await seedWorkspace({ plan: "PRO" });
  await db.workspace.update({ where: { id: s.workspace.id }, data: { tier: "PRO_AI" } });
  return s;
};

test("imagem: cria pelo Gemini, salva em JPEG na galeria e conta no limite", async () => {
  const { workspace, user } = await proAi();
  let body: Record<string, unknown> = {};
  const calls = mockFetch([[/:generateContent$/, (_u, init) => { body = JSON.parse(String(init?.body)); return imageReply(); }]]);
  const c = await createImage(workspace.id, user.id, { prompt: "café na mesa", format: "4:5", style: "produto" });
  assert.match(calls[0].url, new RegExp(`models/${env.AI_IMAGE_MODEL}:generateContent`));
  assert.deepEqual((body.generationConfig as { imageConfig: unknown }).imageConfig, { aspectRatio: "4:5" });
  assert.equal(c.status, "DONE");
  assert.equal(c.media?.mime, "image/jpeg");
  assert.ok(c.media?.keepUntil && c.media.keepUntil > new Date());
  assert.deepEqual((await studioUsage(workspace.id)).IMAGE, { used: 1, limit: TIERS.PRO_AI.aiImagesPerMonth });
  // A limpeza de mídias abandonadas não apaga a criação enquanto ela está na galeria.
  await db.media.update({ where: { id: c.media!.id }, data: { createdAt: new Date(Date.now() - 48 * 3600_000) } });
  await cleanupMedia();
  assert.ok(await db.media.findUnique({ where: { id: c.media!.id } }));
});

test("imagem: recusa da IA não conta no limite", async () => {
  const { workspace, user } = await proAi();
  mockFetch([[/:generateContent$/, () => ({ candidates: [{ finishReason: "IMAGE_SAFETY", content: { parts: [] } }] })]]);
  await assert.rejects(createImage(workspace.id, user.id, { prompt: "algo" }), StudioError);
  assert.equal((await studioUsage(workspace.id)).IMAGE.used, 0);
  const c = await db.aiCreation.findFirstOrThrow({ where: { workspaceId: workspace.id } });
  assert.equal(c.status, "FAILED");
});

test("limites: Pro tem amostra de imagens e nenhum vídeo; limite do mês trava", async () => {
  const { workspace, user } = await seedWorkspace({ plan: "PRO" });
  await assert.rejects(requestVideo(workspace.id, user.id, { prompt: "um vídeo" }), (e) => e instanceof LimitError && /Pro \+ IA/.test(e.message));
  await db.aiUsage.createMany({ data: Array.from({ length: TIERS.PRO.aiImagesPerMonth }, () => ({ workspaceId: workspace.id, mode: "IMAGE" as const })) });
  mockFetch([[/:generateContent$/, imageReply]]);
  await assert.rejects(createImage(workspace.id, user.id, { prompt: "café" }), (e) => e instanceof LimitError && /renova/.test(e.message));
  // Legendas e estúdio contam separado.
  const { aiUsageThisMonth } = await import("@/lib/ai-captions");
  assert.equal((await aiUsageThisMonth(workspace.id)).used, 0);

  const { workspace: trial } = await seedWorkspace({ plan: "TRIAL" });
  await db.workspace.update({ where: { id: trial.id }, data: { aiTrialEndsAt: new Date(Date.now() + 86_400_000) } });
  assert.equal((await studioUsage(trial.id)).VIDEO.limit, TRIALS.PRO_AI.aiVideosPerMonth);
});

test("vídeo: pedido vai para a fila e o worker salva o MP4 (entrega por URI)", async () => {
  const { workspace, user } = await proAi();
  const c = await requestVideo(workspace.id, user.id, { prompt: "bolos na vitrine", format: "9:16" });
  assert.equal(c.status, "PROCESSING");
  let body: Record<string, unknown> = {};
  mockFetch([
    [/\/interactions$/, (_u, init) => {
      body = JSON.parse(String(init?.body));
      return { id: "int1", status: "completed", steps: [{ type: "model_output", content: [{ type: "video", mime_type: "video/mp4", uri: "files/abc" }] }] };
    }],
    [/\/files\/abc:download/, () => new Response(Buffer.from("MP4FALSO"), { status: 200 })],
    [/\/files\/abc$/, () => ({ state: "ACTIVE" })],
  ]);
  await processAiCreation(c.id);
  assert.equal(body.model, env.AI_VIDEO_MODEL);
  assert.deepEqual(body.response_format, { type: "video", aspect_ratio: "9:16", resolution: "720p", delivery: "uri" });
  const done = await db.aiCreation.findUniqueOrThrow({ where: { id: c.id }, include: { media: true } });
  assert.equal(done.status, "DONE");
  assert.equal(done.media?.mime, "video/mp4");
  assert.equal(done.media?.size, 8);
});

test("vídeo: falha devolve o uso", async () => {
  const { workspace, user } = await proAi();
  const c = await requestVideo(workspace.id, user.id, { prompt: "algo" });
  mockFetch([[/\/interactions$/, () => new Response(JSON.stringify({ error: { message: "blocked by safety policy" } }), { status: 400 })]]);
  await processAiCreation(c.id);
  const failed = await db.aiCreation.findUniqueOrThrow({ where: { id: c.id } });
  assert.equal(failed.status, "FAILED");
  assert.match(failed.error ?? "", /outro jeito/);
  assert.equal((await studioUsage(workspace.id)).VIDEO.used, 0);
});

test("análise: Claude com busca na web; relatório começa no primeiro título", async () => {
  const { workspace, user } = await proAi();
  const calls: Record<string, unknown>[] = [];
  const report = "## Resumo\n" + "Eles postam todo dia. ".repeat(20);
  setStudioClaudeForTests({
    beta: { messages: { create: async (p: Record<string, unknown>) => {
      calls.push(p);
      return { stop_reason: "end_turn", content: [{ type: "text", text: "Vou pesquisar.\n" + report }] };
    } } },
  } as unknown as Anthropic);
  const c = await requestAnalysis(workspace.id, user.id, { competitor: "@doceria", network: "Instagram", business: "confeitaria" });
  await processAiCreation(c.id);
  const tools = calls[0].tools as { type: string }[];
  assert.equal(tools[0].type, "web_search_20260318");
  assert.equal(calls[0].model, env.AI_ANALYSIS_MODEL);
  const done = await db.aiCreation.findUniqueOrThrow({ where: { id: c.id } });
  assert.equal(done.status, "DONE");
  assert.equal(done.result, report.trim());
  assert.equal((await studioUsage(workspace.id)).ANALYSIS.used, 1);
});
