// Worker de publicação: roda em processo separado (`npm run worker`).
// Pega os posts da fila na hora marcada e publica em cada rede de forma independente.
import { Worker } from "bullmq";
import { expireEndedSubscriptions, expireTrials, resyncSubscriptions, sendTrialReminders } from "../lib/billing";
import { expirePixPeriods, resyncPixPayments, sendPixReminders } from "../lib/pix";
import { closePayouts, releaseCommissions, resyncReferralPayments } from "../lib/affiliates";
import { resyncXRecharges } from "../lib/x-credits";
import { db } from "../lib/db";
import { cleanupCanvaDesigns } from "../lib/canva";
import { cleanupMedia } from "../lib/media";
import { holdExcessPosts } from "../lib/limits";
import { sendFirstComments } from "../lib/comments";
import { collectAllInsights } from "../lib/insights/collect";
import { env } from "../lib/env";
import { AI_QUEUE, JOB_ATTEMPTS, PUBLISH_QUEUE, redis, type AiJob, type PublishJob } from "../lib/queue";
import { failStuckCreations, processAiCreation } from "../lib/ai-studio";
import { startMediaServer } from "./media-server";
import { processPost, reconcile } from "./process-post";
import { cleanupFilteredTickets } from "../lib/tickets";
import { sendApprovalReminders } from "../lib/approvals";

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

// Estúdio de IA: vídeos e análises da concorrência (um por vez; podem levar minutos).
const aiWorker = new Worker<AiJob>(AI_QUEUE, (job) => processAiCreation(job.data.creationId), {
  connection: redis(),
  concurrency: 1,
  lockDuration: 20 * 60_000,
});
aiWorker.on("failed", (job, err) => console.error(`[worker] criação de IA ${job?.data.creationId} falhou:`, err.message));

const mediaServer = startMediaServer();

reconcile()
  .then((r) => console.log(`[worker] aguardando publicações… (${r.requeued} recolocada(s) na fila, ${r.orphans} upload(s) abandonado(s) apagado(s))`))
  .catch((e) => console.error("[worker] falha ao conferir a fila:", e));

// De hora em hora: confere assinaturas e cobranças Pix no Mercado Pago, encerra o que venceu
// (cartão cancelado, Pix não renovado, teste grátis), manda os avisos de 3 dias antes
// e apaga mídias que ninguém vai mais usar.
const run = (what: string, fn: () => Promise<number>) =>
  fn()
    .then((n) => n && console.log(`[worker] ${what}: ${n}`))
    .catch((e) => console.error(`[worker] falha em ${what}:`, e));
const expire = async () => {
  if (env.MERCADOPAGO_ACCESS_TOKEN) {
    await run("assinaturas conferidas", resyncSubscriptions);
    await run("cobranças Pix conferidas", () => resyncPixPayments());
    await run("recargas de créditos do X conferidas", resyncXRecharges);
    // Afiliados: pagamentos dos indicados, comissões que passaram dos 7 dias e fechamento do dia 10.
    await run("pagamentos de clientes indicados registrados", () => resyncReferralPayments());
    await run("comissões de afiliados liberadas", () => releaseCommissions());
  }
  await run("pagamentos a afiliados fechados", () => closePayouts());
  await run("assinaturas encerradas", () => expireEndedSubscriptions());
  await run("avisos de renovação do Pix enviados", () => sendPixReminders());
  await run("períodos Pix encerrados", () => expirePixPeriods());
  await run("avisos de fim do teste enviados", () => sendTrialReminders());
  await run("testes grátis encerrados", () => expireTrials());
  await run("agendamentos acima do plano Grátis retidos", () => holdExcessPosts());
  await run("mídias antigas apagadas", () => cleanupMedia());
  await run("rascunhos antigos do Canva apagados", () => cleanupCanvaDesigns());
  await run("tickets filtrados antigos apagados", () => cleanupFilteredTickets());
  await run("criações de IA travadas encerradas", () => failStuckCreations());
};
// Lembretes de aprovação ao cliente (24 h e 2 h antes): a cada 5 minutos.
const approvals = () => run("lembretes de aprovação enviados", () => sendApprovalReminders());
const approvalsTimer = setInterval(approvals, 5 * 60_000);
// Primeiro comentário automático: novas tentativas dos que falharam, a cada minuto.
const firstCommentsTimer = setInterval(() => run("comentários automáticos enviados", () => sendFirstComments()), 60_000);
expire();
const expireTimer = setInterval(expire, 60 * 60_000);

// Insights: métricas das contas e das publicações a cada 6 horas (a primeira, 2 min após subir).
const insights = () => run("contas com métricas atualizadas", () => collectAllInsights());
const insightsFirst = setTimeout(insights, 2 * 60_000);
const insightsTimer = setInterval(insights, 6 * 60 * 60_000);

for (const sig of ["SIGINT", "SIGTERM"] as const)
  process.on(sig, async () => { clearInterval(expireTimer); clearInterval(approvalsTimer); clearInterval(firstCommentsTimer); clearTimeout(insightsFirst); clearInterval(insightsTimer); mediaServer.close(); await worker.close(); await aiWorker.close(); await db.$disconnect(); process.exit(0); });
