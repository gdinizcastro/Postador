// Worker de publicação: roda em processo separado (`npm run worker`).
// Pega os posts da fila na hora marcada e publica em cada rede de forma independente.
import { Worker } from "bullmq";
import fs from "node:fs";
import { db } from "../lib/db";
import { PUBLISH_QUEUE, redis, type PublishJob } from "../lib/queue";
import { loadAccount, mediaFile, publishTo } from "../lib/social";
import type { PublishOptions } from "../lib/social/types";

async function processPost(postId: string) {
  const post = await db.post.findUnique({
    where: { id: postId },
    include: { media: true, targets: { include: { socialAccount: true } } },
  });
  if (!post || post.status === "DONE") return;
  await db.post.update({ where: { id: postId }, data: { status: "PUBLISHING" } });

  const media = mediaFile(post.media);
  const pending = post.targets.filter((t) => t.status !== "PUBLISHED");

  // Cada destino é independente: a falha em uma rede não impede as outras.
  await Promise.all(pending.map(async (t) => {
    try {
      const acc = await loadAccount(t.socialAccount);
      const result = await publishTo(acc, media, t.captionOverride ?? post.caption, (t.options ?? {}) as PublishOptions);
      await db.postTarget.update({ where: { id: t.id },
        data: { status: "PUBLISHED", result, error: null, publishedAt: new Date(), attempts: { increment: 1 } } });
    } catch (e) {
      await db.postTarget.update({ where: { id: t.id },
        data: { status: "FAILED", error: (e as Error).message, attempts: { increment: 1 } } });
    }
  }));

  const targets = await db.postTarget.findMany({ where: { postId } });
  const ok = targets.filter((t) => t.status === "PUBLISHED").length;
  const status = ok === targets.length ? "DONE" : ok === 0 ? "FAILED" : "PARTIAL";
  await db.post.update({ where: { id: postId }, data: { status } });

  // Mídia publicada em todas as redes e sem outros posts usando: apaga do disco.
  if (status === "DONE") {
    const others = await db.post.count({ where: { mediaId: post.mediaId, status: { notIn: ["DONE"] } } });
    if (others === 0) fs.rm(media.path, { force: true }, () => {});
  }

  // Lança erro para o BullMQ tentar de novo (só os destinos que falharam são refeitos).
  if (status !== "DONE") throw new Error(`${targets.length - ok} de ${targets.length} destino(s) falharam`);
}

const worker = new Worker<PublishJob>(PUBLISH_QUEUE, (job) => processPost(job.data.postId), {
  connection: redis(),
  concurrency: 2, // VPS pequeno: poucas publicações simultâneas
});

worker.on("completed", (job) => console.log(`[worker] post ${job.data.postId} processado`));
worker.on("failed", (job, err) => console.error(`[worker] post ${job?.data.postId} falhou:`, err.message));
console.log("[worker] aguardando publicações…");

for (const sig of ["SIGINT", "SIGTERM"] as const)
  process.on(sig, async () => { await worker.close(); await db.$disconnect(); process.exit(0); });
