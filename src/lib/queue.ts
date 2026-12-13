import { Queue } from "bullmq";
import IORedis from "ioredis";
import { env } from "./env";

export const PUBLISH_QUEUE = "publish";
export type PublishJob = { postId: string };

export const redis = () => new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null });

let queue: Queue<PublishJob> | undefined;
export function publishQueue() {
  queue ??= new Queue<PublishJob>(PUBLISH_QUEUE, { connection: redis() });
  return queue;
}

// Agenda (ou reagenda) a publicação de um post para a data marcada.
export async function enqueuePost(postId: string, scheduledAt: Date) {
  const delay = Math.max(0, scheduledAt.getTime() - Date.now());
  await publishQueue().add("publish", { postId }, {
    jobId: postId, // evita duplicar o mesmo post na fila
    delay,
    attempts: 3,
    backoff: { type: "exponential", delay: 60_000 },
    removeOnComplete: 1000,
    removeOnFail: 5000,
  });
}
