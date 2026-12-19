// Estúdio de IA: imagens e vídeos (API do fal.ai mockada) e análise da concorrência (Claude mockado).
// Precisa de PostgreSQL e Redis (a fila de vídeos e análises).
import assert from "node:assert/strict";
import { after, afterEach, before, test } from "node:test";
import Anthropic from "@anthropic-ai/sdk";
import sharp from "sharp";
import { createImage, imagePrompt, processAiCreation, videoPrompt, wantsText, requestAnalysis, requestVideo, setStudioClaudeForTests, StudioError, studioUsage } from "@/lib/ai-studio";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { LimitError } from "@/lib/limits";
import { cleanupMedia } from "@/lib/media";
import { TIERS, TRIALS } from "@/lib/plans";
import { closeAiQueue } from "@/lib/queue";
import { cleanup, mockFetch, restoreFetch, seedWorkspace } from "./helpers";

let png = "";
before(async () => {
  (env as { FAL_KEY?: string }).FAL_KEY = "chave-falsa";
  png = (await sharp({ create: { width: 8, height: 8, channels: 4, background: "#0a6cf0" } }).png().toBuffer()).toString("base64");
});
afterEach(() => { restoreFetch(); setStudioClaudeForTests(null); });
after(async () => {
  await closeAiQueue();
  await cleanup();
  await db.$disconnect();
});

const imageReply = () => ({ images: [{ url: "https://fal.media/files/img.jpg" }], has_nsfw_concepts: [false] });
const imageFile: [RegExp, () => Response] = [/fal\.media\/files\/img\.jpg/, () => new Response(Buffer.from(png, "base64"), { status: 200 })];
const IMAGE_RE = /fal\.run\/fal-ai\/flux-2$/;
const proAi = async () => {
  const s = await seedWorkspace({ plan: "PRO" });
  await db.workspace.update({ where: { id: s.workspace.id }, data: { tier: "PRO_AI" } });
  return s;
};

test("imagem: cria pelo FLUX no fal.ai, salva em JPEG na galeria e conta no limite", async () => {
  const { workspace, user } = await proAi();
  let body: Record<string, unknown> = {};
  let auth = "";
  const calls = mockFetch([[IMAGE_RE, (_u, init) => { body = JSON.parse(String(init?.body)); auth = String((init?.headers as Record<string, string>).Authorization); return imageReply(); }], imageFile]);
  const c = await createImage(workspace.id, user.id, { prompt: "café na mesa", format: "4:5", style: "produto" });
  assert.equal(calls[0].url, `https://fal.run/${env.AI_IMAGE_MODEL}`);
  assert.equal(auth, "Key chave-falsa");
  assert.deepEqual(body.image_size, { width: 896, height: 1120 });
  assert.equal(body.output_format, "jpeg");
  assert.equal(c.status, "DONE");
  assert.equal(c.media?.mime, "image/jpeg");
  assert.ok(c.media?.keepUntil && c.media.keepUntil > new Date());
  assert.deepEqual((await studioUsage(workspace.id)).IMAGE, { used: 1, limit: TIERS.PRO_AI.aiImagesPerMonth });
  // A limpeza de mídias abandonadas não apaga a criação enquanto ela está na galeria.
  await db.media.update({ where: { id: c.media!.id }, data: { createdAt: new Date(Date.now() - 48 * 3600_000) } });
  await cleanupMedia();
  assert.ok(await db.media.findUnique({ where: { id: c.media!.id } }));
});

test("imagem com fotos de referência: usa o FLUX 2 Edit com as fotos em /media", async () => {
  const { workspace, user } = await proAi();
  let body: Record<string, unknown> = {};
  const big = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: "#ff8800" } }).jpeg().toBuffer();
  const calls = mockFetch([[/fal\.run\/fal-ai\/flux-2\/edit$/, (_u, init) => { body = JSON.parse(String(init?.body)); return imageReply(); }], imageFile]);
  const c = await createImage(workspace.id, user.id, { prompt: "este bolo numa mesa de festa", refs: [big, Buffer.from(png, "base64")] });
  assert.equal(calls[0].url, `https://fal.run/${env.AI_IMAGE_EDIT_MODEL}`);
  const urls = body.image_urls as string[];
  assert.equal(urls.length, 2);
  assert.match(urls[0], /^https:\/\/postador\.test\/media\/[\w-]+\.jpg$/);
  assert.match(String(body.prompt), /reference photos/);
  assert.equal(c.status, "DONE");
  // A foto foi reduzida e guardada como mídia temporária (sem keepUntil: a limpeza normal apaga).
  const ref = await db.media.findFirstOrThrow({ where: { fileName: urls[0].split("/").pop() } });
  assert.equal(ref.keepUntil, null);
  const meta = await sharp((await import("node:fs")).readFileSync(`${process.env.UPLOAD_DIR}/${ref.fileName}`)).metadata();
  assert.equal(meta.width, 1536);
  assert.equal((await studioUsage(workspace.id)).IMAGE.used, 1);
});

test("imagem: mais de 4 fotos ou foto inválida não gasta o limite", async () => {
  const { workspace, user } = await proAi();
  const one = Buffer.from(png, "base64");
  await assert.rejects(createImage(workspace.id, user.id, { prompt: "x", refs: [one, one, one, one, one] }), /no máximo 4/);
  mockFetch([[/fal\.run/, imageReply], imageFile]);
  await assert.rejects(createImage(workspace.id, user.id, { prompt: "x", refs: [Buffer.from("não é imagem")] }), /JPG, PNG ou WebP/);
  assert.equal((await studioUsage(workspace.id)).IMAGE.used, 0);
});

test("prompt: sem pedir texto, a IA é proibida de escrever; com aspas, escreve só o pedido", () => {
  const carro = imagePrompt("Um carro vermelho esportivo", "foto", "1:1");
  assert.match(carro, /^Um carro vermelho esportivo\n/);
  assert.match(carro, /Do not add any text/);
  const placa = imagePrompt("vitrine de bolos com o letreiro 'Doces da Ana'", "foto", "1:1");
  assert.doesNotMatch(placa, /Do not add any text/);
  assert.match(placa, /Only write the text/);
  assert.equal(wantsText("um cachorro correndo na praia"), false);
  assert.equal(wantsText("post com a frase Promoção de Natal"), true);
  assert.match(videoPrompt("bolos girando"), /Do not add any text.*video/);
});

test("imagem: recusa da IA não conta no limite", async () => {
  const { workspace, user } = await proAi();
  mockFetch([[IMAGE_RE, () => ({ images: [{ url: "https://fal.media/files/img.jpg" }], has_nsfw_concepts: [true] })], imageFile]);
  await assert.rejects(createImage(workspace.id, user.id, { prompt: "algo" }), StudioError);
  assert.equal((await studioUsage(workspace.id)).IMAGE.used, 0);
  const c = await db.aiCreation.findFirstOrThrow({ where: { workspaceId: workspace.id } });
  assert.equal(c.status, "FAILED");
});

test("limites: Pro tem amostra de imagens e nenhum vídeo; limite do mês trava", async () => {
  const { workspace, user } = await seedWorkspace({ plan: "PRO" });
  await assert.rejects(requestVideo(workspace.id, user.id, { prompt: "um vídeo" }), (e) => e instanceof LimitError && /Pro \+ IA/.test(e.message));
  await db.aiUsage.createMany({ data: Array.from({ length: TIERS.PRO.aiImagesPerMonth }, () => ({ workspaceId: workspace.id, mode: "IMAGE" as const })) });
  mockFetch([[IMAGE_RE, imageReply], imageFile]);
  await assert.rejects(createImage(workspace.id, user.id, { prompt: "café" }), (e) => e instanceof LimitError && /renova/.test(e.message));
  // Legendas e estúdio contam separado.
  const { aiUsageThisMonth } = await import("@/lib/ai-captions");
  assert.equal((await aiUsageThisMonth(workspace.id)).used, 0);

  const { workspace: trial } = await seedWorkspace({ plan: "TRIAL" });
  await db.workspace.update({ where: { id: trial.id }, data: { aiTrialEndsAt: new Date(Date.now() + 86_400_000) } });
  assert.equal((await studioUsage(trial.id)).VIDEO.limit, TRIALS.PRO_AI.aiVideosPerMonth);
});

test("vídeo: pedido vai para a fila e o worker salva o MP4 do Kling", async () => {
  const { workspace, user } = await proAi();
  const c = await requestVideo(workspace.id, user.id, { prompt: "bolos na vitrine", format: "9:16" });
  assert.equal(c.status, "PROCESSING");
  let body: Record<string, unknown> = {};
  const q = "https://queue.fal.run/fal-ai/kling-video/requests/req1";
  const calls = mockFetch([
    [/queue\.fal\.run\/fal-ai\/kling-video\/o3\/standard\/text-to-video$/, (_u, init) => {
      body = JSON.parse(String(init?.body));
      return { request_id: "req1", status_url: `${q}/status`, response_url: q };
    }],
    [/requests\/req1\/status$/, () => ({ status: "COMPLETED" })],
    [/requests\/req1$/, () => ({ video: { url: "https://fal.media/files/v.mp4" } })],
    [/fal\.media\/files\/v\.mp4/, () => new Response(Buffer.from("MP4FALSO"), { status: 200 })],
  ]);
  await processAiCreation(c.id);
  assert.equal(calls[0].url, `https://queue.fal.run/${env.AI_VIDEO_MODEL}`);
  assert.deepEqual(body, { prompt: body.prompt, duration: "8", aspect_ratio: "9:16", generate_audio: false });
  const done = await db.aiCreation.findUniqueOrThrow({ where: { id: c.id }, include: { media: true } });
  assert.equal(done.status, "DONE");
  assert.equal(done.media?.mime, "video/mp4");
  assert.equal(done.media?.size, 8);
});

test("vídeo com foto: Kling imagem→vídeo começa na foto cortada no formato", async () => {
  const { workspace, user } = await proAi();
  const photo = await sharp({ create: { width: 1200, height: 1200, channels: 3, background: "#22aa55" } }).png().toBuffer();
  const c = await requestVideo(workspace.id, user.id, { prompt: "o bolo girando", format: "9:16", photo });
  let body: Record<string, unknown> = {};
  const q = "https://queue.fal.run/fal-ai/kling-video/requests/req2";
  const calls = mockFetch([
    [/queue\.fal\.run\/fal-ai\/kling-video\/o3\/standard\/image-to-video$/, (_u, init) => {
      body = JSON.parse(String(init?.body));
      return { request_id: "req2", status_url: `${q}/status`, response_url: q };
    }],
    [/requests\/req2\/status$/, () => ({ status: "COMPLETED" })],
    [/requests\/req2$/, () => ({ video: { url: "https://fal.media/files/v.mp4" } })],
    [/fal\.media\/files\/v\.mp4/, () => new Response(Buffer.from("MP4FALSO"), { status: 200 })],
  ]);
  await processAiCreation(c.id);
  assert.equal(calls[0].url, `https://queue.fal.run/${env.AI_VIDEO_IMAGE_MODEL}`);
  assert.match(String(body.image_url), /^https:\/\/postador\.test\/media\/[\w-]+\.jpg$/);
  assert.equal(body.aspect_ratio, undefined);
  assert.equal(body.duration, "8");
  const ref = await db.media.findFirstOrThrow({ where: { fileName: String(body.image_url).split("/").pop() } });
  const meta = await sharp((await import("node:fs")).readFileSync(`${process.env.UPLOAD_DIR}/${ref.fileName}`)).metadata();
  assert.deepEqual([meta.width, meta.height], [1080, 1920]);
  assert.equal((await db.aiCreation.findUniqueOrThrow({ where: { id: c.id } })).status, "DONE");
});

test("vídeo: falha devolve o uso", async () => {
  const { workspace, user } = await proAi();
  const c = await requestVideo(workspace.id, user.id, { prompt: "algo" });
  mockFetch([[/queue\.fal\.run/, () => new Response(JSON.stringify({ detail: "Content flagged by safety checker" }), { status: 422 })]]);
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
