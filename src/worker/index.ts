// Worker de publicação: roda em processo separado (`npm run worker`).
// Pega os posts da fila na hora marcada e publica em cada rede de forma independente.
import { Worker } from "bullmq";
import { expireEndedSubscriptions, resyncSubscriptions } from "../lib/billing";
import { db } from "../lib/db";
import { env } from "../lib/env";
import { JOB_ATTEMPTS, PUBLISH_QUEUE, redis, type PublishJob } from "../lib/queue";
import { processPost, reconcile } from "./process-post";

const worker = new Worker<PublishJob>(
  PUBLISH_QUEUE,
  (job) => processPost(job.data.postId, { lastAttempt: job.attemptsMade + 1 >= (job.opts.attempts ?? JOB_ATTEMPTS) }),
  {
    connection: redis(),
    concurrency: 2, // VPS pequeno: poucas publicações simultâneas
    lockDuration: 10 * 60_000, // vídeos grandes e o processamento do Instagram/TikTok podem demorar
  },
);

worker.on("completed", (job) => console.log(`[worker] post ${job.data.postId} processado`));
worker.on("failed", (job, err) => console.error(`[worker] post ${job?.data.postId} falhou:`, err.message));

reconcile()
  .then((r) => console.log(`[worker] aguardando publicações… (${r.requeued} recolocada(s) na fila, ${r.orphans} upload(s) abandonado(s) apagado(s))`))
  .catch((e) => console.error("[worker] falha ao conferir a fila:", e));

// Assinaturas canceladas: volta para o Grátis quando acaba o período já pago.
const expire = () =>
  (env.MERCADOPAGO_ACCESS_TOKEN ? resyncSubscriptions() : Promise.resolve(0))
    .catch((e) => console.error("[worker] falha ao conferir assinaturas:", e))
    .then(() => expireEndedSubscriptions())
    .then((n) => n && console.log(`[worker] ${n} assinatura(s) encerrada(s): plano Grátis`))
    .catch((e) => console.error("[worker] falha ao encerrar assinaturas:", e));
expire();
const expireTimer = setInterval(expire, 60 * 60_000);

for (const sig of ["SIGINT", "SIGTERM"] as const)
  process.on(sig, async () => { clearInterval(expireTimer); await worker.close(); await db.$disconnect(); process.exit(0); });
