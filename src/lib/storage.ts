// Onde as mídias ficam guardadas até serem publicadas.
// - Com S3_BUCKET: no servidor de arquivos (Garage, API compatível com S3), no VPS de arquivos.
// - Sem S3_BUCKET: no disco do próprio servidor (UPLOAD_DIR), como antes (dev e testes).
// O envio chega primeiro num arquivo temporário local (para contar o tamanho e cortar o que passa
// do limite) e depois sobe para o servidor de arquivos. Na hora de publicar, o worker baixa uma
// cópia local temporária (as redes leem do disco) e apaga depois.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { Upload } from "@aws-sdk/lib-storage";
import { env } from "./env";

export const usesS3 = () => !!env.S3_BUCKET;

let client: S3Client | null = null;
export function s3() {
  client ??= new S3Client({
    endpoint: env.S3_ENDPOINT,
    region: env.S3_REGION,
    forcePathStyle: true, // Garage/MinIO: bucket no caminho (https://host/bucket/arquivo)
    credentials: { accessKeyId: env.S3_ACCESS_KEY_ID ?? "", secretAccessKey: env.S3_SECRET_ACCESS_KEY ?? "" },
  });
  return client;
}
// Só para os testes trocarem o cliente.
export const setS3ClientForTests = (c: S3Client | null) => { client = c; };

const localPath = (fileName: string) => path.resolve(env.UPLOAD_DIR, fileName);
const tmpDir = () => path.join(os.tmpdir(), "postador-midia");

// Guarda um arquivo que já está no disco (temporário do envio) com o nome definitivo.
export async function storeFile(tempPath: string, fileName: string, mime: string) {
  if (!usesS3()) {
    fs.mkdirSync(env.UPLOAD_DIR, { recursive: true });
    fs.renameSync(tempPath, localPath(fileName));
    return;
  }
  try {
    await new Upload({
      client: s3(),
      params: { Bucket: env.S3_BUCKET, Key: fileName, Body: fs.createReadStream(tempPath), ContentType: mime },
      partSize: 16 * 1024 * 1024, // vídeos grandes sobem em partes de 16 MB
      queueSize: 2,
    }).done();
  } finally {
    fs.rmSync(tempPath, { force: true });
  }
}

export async function removeFile(fileName: string) {
  if (!usesS3()) return fs.rmSync(localPath(fileName), { force: true });
  await s3().send(new DeleteObjectCommand({ Bucket: env.S3_BUCKET, Key: fileName }));
}

// Lê o arquivo para servir em /media (Instagram, TikTok e outras redes baixam daqui).
// range: cabeçalho Range do pedido ("bytes=0-1023"), repassado para vídeos.
export async function readFile(fileName: string, range?: string | null): Promise<
  { body: ReadableStream; size: number; length: number; range?: string } | null
> {
  if (!usesS3()) {
    const full = localPath(fileName);
    if (!fs.existsSync(full)) return null;
    const size = fs.statSync(full).size;
    const m = range?.match(/^bytes=(\d*)-(\d*)$/);
    if (m && (m[1] || m[2])) {
      const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
      const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
      if (start > end || start >= size) return null;
      return { body: Readable.toWeb(fs.createReadStream(full, { start, end })) as ReadableStream, size, length: end - start + 1, range: `bytes ${start}-${end}/${size}` };
    }
    return { body: Readable.toWeb(fs.createReadStream(full)) as ReadableStream, size, length: size };
  }
  try {
    const r = await s3().send(new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: fileName, ...(range ? { Range: range } : {}) }));
    const length = Number(r.ContentLength ?? 0);
    const size = r.ContentRange ? Number(r.ContentRange.split("/")[1]) : length;
    return { body: r.Body!.transformToWebStream(), size, length, range: r.ContentRange };
  } catch (e) {
    const name = (e as { name?: string }).name;
    if (name === "NoSuchKey" || name === "NotFound" || name === "InvalidRange") return null;
    throw e;
  }
}

export async function fileExists(fileName: string) {
  if (!usesS3()) return fs.existsSync(localPath(fileName));
  try {
    await s3().send(new HeadObjectCommand({ Bucket: env.S3_BUCKET, Key: fileName }));
    return true;
  } catch {
    return false;
  }
}

// Caminho no disco para as redes lerem o arquivo. No servidor de arquivos, baixa uma cópia temporária.
export async function localCopy(fileName: string) {
  if (!usesS3()) return localPath(fileName);
  fs.mkdirSync(tmpDir(), { recursive: true });
  const dest = path.join(tmpDir(), fileName);
  if (fs.existsSync(dest)) return dest;
  const r = await s3().send(new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: fileName }));
  const part = `${dest}.${process.pid}.part`;
  try {
    await pipeline(r.Body as Readable, fs.createWriteStream(part));
    fs.renameSync(part, dest);
  } catch (e) {
    fs.rmSync(part, { force: true });
    throw e;
  }
  return dest;
}

// Apaga a cópia temporária (só existe quando a mídia mora no servidor de arquivos).
export function dropLocalCopy(fileName: string) {
  if (usesS3()) fs.rmSync(path.join(tmpDir(), fileName), { force: true });
}
