import { Queue } from "bullmq";
import IORedis from "ioredis";
import { env } from "./env";

export const PUBLISH_QUEUE = "publish";
export type PublishJob = { postId: string };

export const redis = () => new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null });

let queue: Queue<PublishJob> | undefined;
let queueConn: IORedis | undefined;
export function publishQueue() {
  if (!queue) {
    queueConn = redis();
    queue = new Queue<PublishJob>(PUBLISH_QUEUE, { connection: queueConn });
  }
  return queue;
}

// Fecha a fila e a conexão com o Redis (testes e scripts que precisam encerrar o processo).
export async function closeQueue() {
  await queue?.close();
  queueConn?.disconnect();
  queue = queueConn = undefined;
}

export const JOB_ATTEMPTS = 3;

// Agenda (ou reagenda) a publicação de um post para a data marcada.
// Se já existe um job para o post (agendado, em espera ou que falhou), ele é substituído:
// assim reagendar e "tentar de novo" usam a mesma função.
export async function enqueuePost(postId: string, scheduledAt: Date) {
  await removePostJob(postId);
  const delay = Math.max(0, scheduledAt.getTime() - Date.now());
  await publishQueue().add("publish", { postId }, {
    jobId: postId, // evita duplicar o mesmo post na fila
    delay,
    attempts: JOB_ATTEMPTS,
    backoff: { type: "exponential", delay: 60_000 },
    removeOnComplete: 1000,
    removeOnFail: 5000,
  });
}

// Tira o post da fila. Lança erro se ele estiver sendo publicado neste momento.
export async function removePostJob(postId: string) {
  const job = await publishQueue().getJob(postId);
  if (!job) return;
  if (await job.isActive()) throw new Error("Esta publicação está sendo enviada agora. Aguarde terminar.");
  await job.remove();
}

// ---------- Estúdio de IA: vídeos e análises demoram (minutos), então rodam no worker ----------

export const AI_QUEUE = "ai";
export type AiJob = { creationId: string };

let aiQueue: Queue<AiJob> | undefined;
let aiConn: IORedis | undefined;
export function aiStudioQueue() {
  if (!aiQueue) {
    aiConn = redis();
    aiQueue = new Queue<AiJob>(AI_QUEUE, { connection: aiConn });
  }
  return aiQueue;
}

export async function enqueueAiCreation(creationId: string) {
  // Uma tentativa só: se falhar, o uso não conta no limite e a pessoa pede de novo.
  await aiStudioQueue().add("ai", { creationId }, { jobId: creationId, attempts: 1, removeOnComplete: 500, removeOnFail: 1000 });
}

export async function closeAiQueue() {
  await aiQueue?.close();
  aiConn?.disconnect();
  aiQueue = aiConn = undefined;
}
