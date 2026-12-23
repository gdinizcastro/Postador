// Mídia das publicações: guardada (servidor de arquivos ou disco, ver storage.ts) até ser publicada e depois apagada.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { db } from "./db";
import { env } from "./env";
import { LimitError } from "./limits";
import { makeThumb } from "./media-thumb";
import { removeFile, storeFile } from "./storage";

// Formatos aceitos. O Instagram só publica foto em JPEG; PNG serve para Facebook, Threads, Bluesky, X e TikTok.
// O YouTube só recebe vídeo; o Pinterest não aceita WEBM.
export const MEDIA_TYPES: Record<string, { ext: string; kind: "IMAGE" | "VIDEO" }> = {
  "image/jpeg": { ext: ".jpg", kind: "IMAGE" },
  "image/png": { ext: ".png", kind: "IMAGE" },
  "video/mp4": { ext: ".mp4", kind: "VIDEO" },
  "video/quicktime": { ext: ".mov", kind: "VIDEO" },
  "video/webm": { ext: ".webm", kind: "VIDEO" },
};

export const mediaPath = (fileName: string) => path.resolve(env.UPLOAD_DIR, fileName);

// Grava o corpo da requisição direto no disco (sem segurar o arquivo inteiro na memória),
// interrompendo se passar do limite do plano.
export async function saveUpload(opts: {
  workspaceId: string;
  mime: string;
  body: ReadableStream<Uint8Array> | Readable;
  maxBytes: number;
}) {
  const type = MEDIA_TYPES[opts.mime];
  if (!type) throw new LimitError("Formato não suportado. Envie JPEG, PNG, MP4, MOV ou WEBM.");
  const fileName = crypto.randomBytes(18).toString("base64url") + type.ext;
  // Primeiro num arquivo temporário (conta o tamanho e corta o que passa do limite).
  const partsDir = path.resolve(env.UPLOAD_DIR, ".parts");
  fs.mkdirSync(partsDir, { recursive: true });
  const full = path.join(partsDir, fileName);

  let size = 0;
  const limiter = new Transform({
    transform(chunk: Buffer, _enc, cb) {
      size += chunk.length;
      if (size > opts.maxBytes)
        return cb(new LimitError(`Arquivo maior que o limite do plano (${Math.round(opts.maxBytes / 1024 / 1024)} MB).`));
      cb(null, chunk);
    },
  });
  const source = opts.body instanceof Readable
    ? opts.body
    : Readable.fromWeb(opts.body as import("node:stream/web").ReadableStream<Uint8Array>);
  try {
    await pipeline(source, limiter, fs.createWriteStream(full));
  } catch (e) {
    fs.rmSync(full, { force: true });
    throw e;
  }
  if (size === 0) {
    fs.rmSync(full, { force: true });
    throw new LimitError("Arquivo vazio.");
  }
  await storeFile(full, fileName, opts.mime);
  return db.media.create({
    data: { workspaceId: opts.workspaceId, fileName, mime: opts.mime, kind: type.kind, size },
  });
}

// Apaga o arquivo quando nenhuma publicação ainda pendente precisa dele.
// Posts concluídos (DONE) não precisam mais; agendados ou com erro (para tentar de novo) precisam.
// Sem nenhum post apontando para a mídia (ex.: post cancelado), apaga também o registro.
// Com post publicado, guarda antes uma miniatura pequena para a lista de Publicações.
export async function releaseMedia(mediaId: string) {
  const media = await db.media.findUnique({ where: { id: mediaId } });
  if (!media) return;
  const [pending, total] = await Promise.all([
    db.post.count({ where: { mediaId, status: { not: "DONE" } } }),
    db.post.count({ where: { mediaId } }),
  ]);
  if (pending > 0) return;
  if (total > 0 && !media.thumbName && !media.expiredAt) {
    const thumbName = await makeThumb(media);
    if (thumbName) await db.media.update({ where: { id: mediaId }, data: { thumbName } });
  }
  await removeFile(media.fileName);
  if (total === 0) {
    if (media.thumbName) await removeFile(media.thumbName).catch(() => {});
    await db.media.delete({ where: { id: mediaId } });
  }
}

// Prazos de limpeza: upload que nunca virou post (24 h) e mídia de post com erro parado (30 dias).
export const ORPHAN_MEDIA_HOURS = 24;
export const FAILED_MEDIA_DAYS = 30;
export const EXPIRED_MEDIA_MESSAGE =
  `A mídia desta publicação foi apagada ${FAILED_MEDIA_DAYS} dias depois do erro. Crie uma nova publicação para enviar de novo.`;

// De hora em hora (worker): apaga uploads abandonados e a mídia de posts com erro sem nova tentativa há 30 dias.
// O post com erro continua no histórico; só o arquivo sai (Media.expiredAt marca isso).
export async function cleanupMedia(now = new Date()) {
  const orphans = await db.media.findMany({
    where: {
      posts: { none: {} }, createdAt: { lt: new Date(now.getTime() - ORPHAN_MEDIA_HOURS * 3600_000) },
      // Criações do estúdio de IA ficam na galeria até keepUntil.
      OR: [{ keepUntil: null }, { keepUntil: { lt: now } }],
    },
    select: { id: true },
  });
  for (const m of orphans) await releaseMedia(m.id);

  const cutoff = new Date(now.getTime() - FAILED_MEDIA_DAYS * 86400_000);
  const stale = await db.media.findMany({
    where: {
      expiredAt: null,
      posts: {
        some: { status: { in: ["FAILED", "PARTIAL"] } },
        every: { status: { in: ["DONE", "FAILED", "PARTIAL"] }, updatedAt: { lt: cutoff } },
      },
    },
    select: { id: true, fileName: true, kind: true, thumbName: true },
  });
  for (const m of stale) {
    const thumbName = m.thumbName ?? await makeThumb(m);
    await removeFile(m.fileName);
    await db.media.update({ where: { id: m.id }, data: { expiredAt: now, thumbName } });
  }
  return orphans.length + stale.length;
}
