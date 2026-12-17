// Fila e agendamento: worker publicando com as APIs das redes mockadas, retry, cancelar e reagendar.
// Precisa de PostgreSQL (DATABASE_URL, com `prisma migrate deploy`) e Redis (REDIS_URL).
import assert from "node:assert/strict";
import { after, afterEach, test } from "node:test";
import { db } from "@/lib/db";
import { LimitError } from "@/lib/limits";
import type { Plan } from "@/generated/prisma/enums";
import { cleanupMedia, releaseMedia, saveUpload } from "@/lib/media";
import { cancelPost, createPost, PostError, reschedulePost, retryPost } from "@/lib/posts";
import { closeQueue, publishQueue } from "@/lib/queue";
import { processPost, reconcile, RetryableError } from "@/worker/process-post";
import { Readable } from "node:stream";
import { decrypt } from "@/lib/crypto";
import { loadAccount } from "@/lib/social";
import { apiError, cleanup, fileExists, happyRoutes, mockFetch, restoreFetch, seedMedia, seedWorkspace } from "./helpers";

const createdPosts: string[] = [];
afterEach(restoreFetch);
after(async () => {
  for (const id of createdPosts) await (await publishQueue().getJob(id))?.remove().catch(() => {});
  await cleanup();
  await closeQueue();
  await db.$disconnect();
});

async function newPost(opts: { platforms?: ("FACEBOOK" | "INSTAGRAM" | "TIKTOK" | "X")[]; when?: Date; plan?: Plan } = {}) {
  const s = await seedWorkspace({ plan: opts.plan, platforms: opts.platforms });
  const media = await seedMedia(s.workspace.id);
  const post = await createPost(s.workspace.id, {
    companyId: s.company.id, createdById: s.user.id, caption: "Promoção de sábado", mediaId: media.id,
    scheduledAt: opts.when ?? new Date(Date.now() + 3600_000), accountIds: Object.values(s.accounts).map((a) => a.id),
  });
  createdPosts.push(post.id);
  return { ...s, media, post };
}
const targetsOf = (postId: string) =>
  db.postTarget.findMany({ where: { postId }, include: { socialAccount: true } });

test("agendar coloca o post na fila com atraso até a hora marcada", async () => {
  const when = new Date(Date.now() + 2 * 3600_000);
  const { post } = await newPost({ when });
  const job = await publishQueue().getJob(post.id);
  assert.ok(job, "job criado");
  assert.equal(await job.getState(), "delayed");
  assert.ok(Math.abs(job.opts.delay! - 2 * 3600_000) < 10_000);
});

test("worker publica em todas as redes, guarda os links e apaga a mídia", async () => {
  const { post, media } = await newPost();
  const calls = mockFetch(happyRoutes());
  await processPost(post.id, { lastAttempt: false });

  const p = await db.post.findUniqueOrThrow({ where: { id: post.id } });
  assert.equal(p.status, "DONE");
  const urls = Object.fromEntries((await targetsOf(post.id)).map((t) => [t.socialAccount.platform, t.url]));
  assert.deepEqual(urls, {
    FACEBOOK: "https://www.facebook.com/facebook-1_99",
    INSTAGRAM: "https://www.instagram.com/p/ABC/",
    TIKTOK: null, // TikTok não devolve link
    X: "https://x.com/i/web/status/tw1",
  });
  assert.equal(fileExists(media.fileName), false, "mídia apagada depois de publicar");
  // Facebook e Instagram em chamadas separadas (nunca o "compartilhar no Instagram").
  assert.ok(calls.some((c) => c.url.includes("facebook-1/photos")));
  assert.ok(calls.some((c) => c.url.includes("instagram-1/media")));
});

test("falha numa rede não impede as outras; tenta de novo só a que falhou", async () => {
  const { post, media } = await newPost({ platforms: ["FACEBOOK", "X"] });
  mockFetch([[/api\.x\.com\/2\/tweets/, () => apiError("Token expirado", 401)], ...happyRoutes()]);

  // Tentativa automática intermediária: X continua pendente, com o motivo guardado.
  await assert.rejects(processPost(post.id, { lastAttempt: false }), RetryableError);
  let t = await targetsOf(post.id);
  const x = () => t.find((v) => v.socialAccount.platform === "X")!;
  const fb = () => t.find((v) => v.socialAccount.platform === "FACEBOOK")!;
  assert.equal(fb().status, "PUBLISHED");
  assert.equal(x().status, "PENDING");
  assert.equal(x().error, "Token expirado");
  assert.equal((await db.post.findUniqueOrThrow({ where: { id: post.id } })).status, "SCHEDULED");

  // Última tentativa: X vira FAILED, post PARCIAL, mídia guardada para o retry.
  const calls = mockFetch([[/api\.x\.com\/2\/tweets/, () => apiError("Token expirado", 401)], ...happyRoutes()]);
  await assert.rejects(processPost(post.id, { lastAttempt: true }), /1 de 2/);
  assert.ok(!calls.some((c) => c.url.includes("facebook")), "Facebook não é publicado de novo");
  t = await targetsOf(post.id);
  assert.equal(x().status, "FAILED");
  assert.equal(x().attempts, 2);
  assert.equal((await db.post.findUniqueOrThrow({ where: { id: post.id } })).status, "PARTIAL");
  assert.equal(fileExists(media.fileName), true);

  // Tentar de novo (botão do painel): volta para a fila e, desta vez, dá certo.
  const ws = (await db.company.findUniqueOrThrow({ where: { id: post.companyId } })).workspaceId;
  await retryPost(ws, post.id, x().id);
  assert.equal(await (await publishQueue().getJob(post.id))!.getState(), "waiting");
  t = await targetsOf(post.id);
  assert.equal(x().status, "PENDING");
  assert.equal(x().error, null);

  mockFetch(happyRoutes());
  await processPost(post.id, { lastAttempt: false });
  t = await targetsOf(post.id);
  assert.equal(x().status, "PUBLISHED");
  assert.equal((await db.post.findUniqueOrThrow({ where: { id: post.id } })).status, "DONE");
  assert.equal(fileExists(media.fileName), false);
});

test("erro que não se resolve sozinho (proporção da foto) vira erro na hora, sem novas tentativas", async () => {
  const { post } = await newPost({ platforms: ["INSTAGRAM"] });
  mockFetch([[/instagram-1\/media$/, () => apiError("The aspect ratio is not supported.")], ...happyRoutes()]);
  await assert.rejects(processPost(post.id, { lastAttempt: false }), /1 de 1/);
  const [t] = await targetsOf(post.id);
  assert.equal(t.status, "FAILED");
  assert.equal((await db.post.findUniqueOrThrow({ where: { id: post.id } })).status, "FAILED");
});

test("tudo falhando na última tentativa: post FAILED", async () => {
  const { post } = await newPost({ platforms: ["FACEBOOK"] });
  mockFetch([[/photos/, () => apiError("(#200) Permissão negada")]]);
  await assert.rejects(processPost(post.id, { lastAttempt: true }));
  assert.equal((await db.post.findUniqueOrThrow({ where: { id: post.id } })).status, "FAILED");
  const [t] = await targetsOf(post.id);
  assert.equal(t.error, "(#200) Permissão negada");
});

test("cancelar tira da fila e apaga post e mídia", async () => {
  const { post, media, workspace } = await newPost();
  await cancelPost(workspace.id, post.id);
  assert.equal(await publishQueue().getJob(post.id), undefined);
  assert.equal(await db.post.findUnique({ where: { id: post.id } }), null);
  assert.equal(await db.media.findUnique({ where: { id: media.id } }), null);
  assert.equal(fileExists(media.fileName), false);
});

test("não cancela o que já saiu em alguma rede", async () => {
  const { post, workspace } = await newPost({ platforms: ["FACEBOOK", "X"] });
  mockFetch([[/tweets/, () => apiError("falhou")], ...happyRoutes()]);
  await processPost(post.id, { lastAttempt: true }).catch(() => {});
  await assert.rejects(cancelPost(workspace.id, post.id), PostError);
});

test("reagendar muda a data e o atraso na fila", async () => {
  const { post, workspace } = await newPost();
  const when = new Date(Date.now() + 5 * 3600_000);
  await reschedulePost(workspace.id, post.id, when);
  assert.equal((await db.post.findUniqueOrThrow({ where: { id: post.id } })).scheduledAt.getTime(), when.getTime());
  const job = await publishQueue().getJob(post.id);
  assert.ok(Math.abs(job!.opts.delay! - 5 * 3600_000) < 10_000);
});

test("um cliente não mexe na publicação de outro", async () => {
  const { post } = await newPost();
  const other = await seedWorkspace();
  await assert.rejects(cancelPost(other.workspace.id, post.id), PostError);
  await assert.rejects(retryPost(other.workspace.id, post.id), PostError);
  await assert.rejects(reschedulePost(other.workspace.id, post.id, new Date()), PostError);
});

test("validações ao agendar: X até 280 caracteres e conta de outra empresa", async () => {
  const s = await seedWorkspace({ plan: "PRO", platforms: ["FACEBOOK", "X"] });
  const media = await seedMedia(s.workspace.id);
  const base = { companyId: s.company.id, createdById: s.user.id, mediaId: media.id, scheduledAt: new Date(Date.now() + 3600_000) };
  await assert.rejects(createPost(s.workspace.id, { ...base, caption: "a".repeat(281), accountIds: [s.accounts.X.id] }), /280/);
  const other = await seedWorkspace({ platforms: ["FACEBOOK"] });
  await assert.rejects(createPost(s.workspace.id, { ...base, caption: "oi", accountIds: [other.accounts.FACEBOOK.id] }), PostError);
});

test("sem plano: não agenda; post já agendado fica retido (nada publicado nem apagado) até assinar", async () => {
  const { workspace, post, media } = await newPost({ plan: "TRIAL", platforms: ["FACEBOOK"] });
  await db.workspace.update({ where: { id: workspace.id }, data: { plan: "INACTIVE" } });

  // Não cria post novo.
  await assert.rejects(newPost({ plan: "INACTIVE", platforms: ["FACEBOOK"] }), (e) => e instanceof LimitError && /Assine o Pro/.test(e.message));

  // Na hora marcada, o worker não chama nenhuma rede: o post fica como não publicado, com o motivo.
  const calls = mockFetch(happyRoutes());
  await processPost(post.id, { lastAttempt: false });
  assert.equal(calls.length, 0);
  assert.equal((await db.post.findUniqueOrThrow({ where: { id: post.id } })).status, "FAILED");
  const [t] = await targetsOf(post.id);
  assert.equal(t.status, "FAILED");
  assert.match(t.error ?? "", /teste grátis ou a assinatura terminou/);
  assert.ok(await db.media.findUnique({ where: { id: media.id } }), "mídia guardada");
  await assert.rejects(retryPost(workspace.id, post.id), LimitError);

  // Assinou: "Tentar de novo" volta a funcionar.
  await db.workspace.update({ where: { id: workspace.id }, data: { plan: "PRO" } });
  await retryPost(workspace.id, post.id);
  assert.equal((await db.post.findUniqueOrThrow({ where: { id: post.id } })).status, "SCHEDULED");
});

test("validações ao agendar: Bluesky até 300, Threads até 500, YouTube só vídeo", async () => {
  const s = await seedWorkspace({ plan: "TRIAL", platforms: ["BLUESKY", "THREADS", "YOUTUBE"] });
  const image = await seedMedia(s.workspace.id);
  const video = await seedMedia(s.workspace.id, "VIDEO");
  const base = { companyId: s.company.id, createdById: s.user.id, scheduledAt: new Date(Date.now() + 3600_000) };
  await assert.rejects(createPost(s.workspace.id, { ...base, mediaId: image.id, caption: "a".repeat(301), accountIds: [s.accounts.BLUESKY.id] }), /300/);
  await assert.rejects(createPost(s.workspace.id, { ...base, mediaId: image.id, caption: "a".repeat(501), accountIds: [s.accounts.THREADS.id] }), /500/);
  await assert.rejects(createPost(s.workspace.id, { ...base, mediaId: image.id, caption: "oi", accountIds: [s.accounts.YOUTUBE.id] }), /só aceita vídeo/);
  // O teste grátis aceita essas redes; emojis contam como 1 no Bluesky.
  const p = await createPost(s.workspace.id, { ...base, mediaId: video.id, caption: "👍🏽".repeat(300),
    accountIds: [s.accounts.BLUESKY.id, s.accounts.YOUTUBE.id] });
  createdPosts.push(p.id);
});

test("Threads: token perto de vencer é renovado antes de publicar", async () => {
  const s = await seedWorkspace({ platforms: ["THREADS"] });
  await db.socialAccount.update({ where: { id: s.accounts.THREADS.id }, data: { expiresAt: new Date(Date.now() + 3 * 24 * 3600_000) } });
  const calls = mockFetch([[/refresh_access_token\?grant_type=th_refresh_token/, () => ({ access_token: "novo", expires_in: 5184000 })]]);
  const acc = await loadAccount(await db.socialAccount.findUniqueOrThrow({ where: { id: s.accounts.THREADS.id } }));
  assert.equal(calls.length, 1);
  assert.equal(acc.accessToken, "novo");
  const saved = await db.socialAccount.findUniqueOrThrow({ where: { id: s.accounts.THREADS.id } });
  assert.equal(decrypt(saved.accessTokenEnc), "novo");
  assert.ok(saved.expiresAt!.getTime() > Date.now() + 59 * 24 * 3600_000);
});

test("upload: grava no disco, recusa formato estranho e arquivo acima do limite", async () => {
  const s = await seedWorkspace();
  const m = await saveUpload({ workspaceId: s.workspace.id, mime: "image/jpeg", body: Readable.from([Buffer.alloc(500)]), maxBytes: 1000 });
  assert.equal(m.size, 500);
  assert.equal(fileExists(m.fileName), true);
  await assert.rejects(saveUpload({ workspaceId: s.workspace.id, mime: "application/pdf", body: Readable.from([Buffer.alloc(5)]), maxBytes: 1000 }), LimitError);
  await assert.rejects(saveUpload({ workspaceId: s.workspace.id, mime: "image/jpeg", body: Readable.from([Buffer.alloc(600), Buffer.alloc(600)]), maxBytes: 1000 }), LimitError);
  await releaseMedia(m.id); // sem post usando: apaga arquivo e registro
  assert.equal(fileExists(m.fileName), false);
});

test("na partida, o worker recoloca na fila posts agendados que sumiram do Redis", async () => {
  const { post } = await newPost();
  await (await publishQueue().getJob(post.id))!.remove();
  await reconcile();
  assert.ok(await publishQueue().getJob(post.id));
});

test("limpeza: mídia de post com erro parado há 30 dias sai; o post fica e não dá para tentar de novo", async () => {
  const { workspace, media, post } = await newPost();
  await db.post.update({ where: { id: post.id }, data: { status: "FAILED" } });
  await db.postTarget.updateMany({ where: { postId: post.id }, data: { status: "FAILED", error: "token vencido" } });
  await (await publishQueue().getJob(post.id))?.remove();

  await cleanupMedia(new Date(Date.now() + 29 * 86400_000)); // ainda no prazo
  assert.equal(fileExists(media.fileName), true);

  await cleanupMedia(new Date(Date.now() + 31 * 86400_000));
  assert.equal(fileExists(media.fileName), false);
  const m = await db.media.findUniqueOrThrow({ where: { id: media.id } });
  assert.ok(m.expiredAt);
  assert.ok(await db.post.findUnique({ where: { id: post.id } }));
  await assert.rejects(retryPost(workspace.id, post.id), PostError);
});

test("limpeza: não apaga mídia de post agendado nem upload recente", async () => {
  const { media } = await newPost({ when: new Date(Date.now() + 60 * 86400_000) });
  const s = await seedWorkspace();
  const fresh = await seedMedia(s.workspace.id);
  await cleanupMedia(new Date(Date.now() + 31 * 86400_000 - 60_000 * 60 * 24 * 30)); // ~1 dia depois: só órfãos > 24 h
  assert.equal(fileExists(media.fileName), true);
  await cleanupMedia(new Date(Date.now() + 31 * 86400_000));
  assert.equal(fileExists(media.fileName), true); // post ainda agendado
  assert.equal(fileExists(fresh.fileName), false); // upload abandonado
});

test("formatos: Story no Instagram (sem legenda) e Reels no Facebook; Reels com foto é recusado", async () => {
  const s = await seedWorkspace({ platforms: ["FACEBOOK", "INSTAGRAM"] });
  const photo = await seedMedia(s.workspace.id);
  const base = { companyId: s.company.id, createdById: s.user.id, caption: "Novidade", scheduledAt: new Date(Date.now() + 3600_000) };
  await assert.rejects(createPost(s.workspace.id, { ...base, mediaId: photo.id, accountIds: [s.accounts.FACEBOOK.id], formats: { FACEBOOK: "REELS" } }), /Reels só aceita vídeo/);

  // Story no Instagram com foto
  const story = await createPost(s.workspace.id, { ...base, mediaId: photo.id, accountIds: [s.accounts.INSTAGRAM.id], formats: { INSTAGRAM: "STORY" } });
  createdPosts.push(story.id);
  const bodies: string[] = [];
  mockFetch([[/instagram-1\/media$/, (_u, init) => { bodies.push(String(init?.body)); return { id: "container1" }; }], ...happyRoutes()]);
  await processPost(story.id, { lastAttempt: false });
  assert.match(bodies[0], /media_type=STORIES/);
  assert.doesNotMatch(bodies[0], /caption=/);
  assert.match((await targetsOf(story.id))[0].result ?? "", /Story publicado no Instagram/);

  // Reels no Facebook com vídeo: start → rupload → finish
  const video = await seedMedia(s.workspace.id, "VIDEO");
  const reel = await createPost(s.workspace.id, { ...base, mediaId: video.id, accountIds: [s.accounts.FACEBOOK.id], formats: { FACEBOOK: "REELS" } });
  createdPosts.push(reel.id);
  const calls = mockFetch([
    [/facebook-1\/video_reels/, (_u, init) => (String(init?.body).includes("upload_phase=start")
      ? { video_id: "v1", upload_url: "https://rupload.facebook.com/video-upload/v23.0/v1" } : { success: true })],
    [/rupload\.facebook\.com/, () => ({ success: true })],
    [/graph\.facebook\.com\/v[\d.]+\/v1\?/, () => ({ status: { video_status: "upload_complete", uploading_phase: { status: "complete" }, processing_phase: { status: "not_started" } } })],
  ]);
  await processPost(reel.id, { lastAttempt: false });
  const [t] = await targetsOf(reel.id);
  assert.equal(t.status, "PUBLISHED");
  assert.equal(t.url, "https://www.facebook.com/reel/v1");
  assert.equal(calls.filter((c) => c.url.includes("video_reels")).length, 2);
  assert.ok(calls.some((c) => c.url.includes("rupload.facebook.com")));
});
