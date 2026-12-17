// Mídia das publicações: guardada (servidor de arquivos ou disco, ver storage.ts) até ser publicada e depois apagada.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { db } from "./db";
import { env } from "./env";
import { LimitError } from "./limits";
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
export async function releaseMedia(mediaId: string) {
  const media = await db.media.findUnique({ where: { id: mediaId } });
  if (!media) return;
  const [pending, total] = await Promise.all([
    db.post.count({ where: { mediaId, status: { not: "DONE" } } }),
    db.post.count({ where: { mediaId } }),
  ]);
  if (pending > 0) return;
  await removeFile(media.fileName);
  if (total === 0) await db.media.delete({ where: { id: mediaId } });
}
