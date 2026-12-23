// Miniatura das publicações já publicadas: guardada quando o arquivo é apagado, e apagada com o registro.
// Precisa de PostgreSQL (DATABASE_URL, com `prisma migrate deploy`). O vídeo precisa do ffmpeg instalado.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { after, test } from "node:test";
import sharp from "sharp";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { releaseMedia } from "@/lib/media";
import { thumbNameOf } from "@/lib/media-thumb";
import { cleanup, fileExists, seedWorkspace } from "./helpers";

after(async () => {
  await cleanup();
  await db.$disconnect();
});

const hasFfmpeg = (() => { try { execFileSync("ffmpeg", ["-version"], { stdio: "ignore" }); return true; } catch { return false; } })();

async function realMedia(workspaceId: string, kind: "IMAGE" | "VIDEO") {
  fs.mkdirSync(env.UPLOAD_DIR, { recursive: true });
  const fileName = `t${crypto.randomBytes(8).toString("hex")}${kind === "IMAGE" ? ".jpg" : ".mp4"}`;
  const full = path.resolve(env.UPLOAD_DIR, fileName);
  if (kind === "IMAGE") await sharp({ create: { width: 1200, height: 1500, channels: 3, background: "#c33" } }).jpeg().toFile(full);
  else execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=blue:s=720x1280:d=1", "-pix_fmt", "yuv420p", full]);
  return db.media.create({ data: { workspaceId, fileName, mime: kind === "IMAGE" ? "image/jpeg" : "video/mp4", kind, size: fs.statSync(full).size } });
}

async function publishedPost(kind: "IMAGE" | "VIDEO") {
  const s = await seedWorkspace({ platforms: ["FACEBOOK"] });
  const media = await realMedia(s.workspace.id, kind);
  const post = await db.post.create({
    data: { companyId: s.company.id, createdById: s.user.id, caption: "oi", mediaId: media.id, scheduledAt: new Date(), status: "DONE" },
  });
  return { media, post };
}

test("foto publicada: o arquivo sai e fica uma miniatura de até 320 px", async () => {
  const { media, post } = await publishedPost("IMAGE");
  await releaseMedia(media.id);
  const m = await db.media.findUniqueOrThrow({ where: { id: media.id } });
  assert.equal(m.thumbName, thumbNameOf(media.fileName));
  assert.equal(fileExists(media.fileName), false);
  assert.equal(fileExists(m.thumbName!), true);
  const meta = await sharp(path.resolve(env.UPLOAD_DIR, m.thumbName!)).metadata();
  assert.equal(meta.format, "jpeg");
  assert.equal(meta.height, 320);
  assert.equal(meta.width, 256);

  // Sem nenhum post (ex.: empresa apagada), a miniatura vai junto com o registro.
  await db.post.delete({ where: { id: post.id } });
  await releaseMedia(media.id);
  assert.equal(await db.media.findUnique({ where: { id: media.id } }), null);
  assert.equal(fileExists(m.thumbName!), false);
});

test("vídeo publicado: miniatura do primeiro quadro", { skip: !hasFfmpeg && "sem ffmpeg" }, async () => {
  const { media } = await publishedPost("VIDEO");
  await releaseMedia(media.id);
  const m = await db.media.findUniqueOrThrow({ where: { id: media.id } });
  assert.ok(m.thumbName);
  assert.equal(fileExists(media.fileName), false);
  const meta = await sharp(path.resolve(env.UPLOAD_DIR, m.thumbName!)).metadata();
  assert.deepEqual([meta.width, meta.height], [180, 320]);
});

test("arquivo que não é imagem de verdade: publica sem miniatura, sem erro", async () => {
  const s = await seedWorkspace({ platforms: ["FACEBOOK"] });
  fs.mkdirSync(env.UPLOAD_DIR, { recursive: true });
  const fileName = `t${crypto.randomBytes(8).toString("hex")}.jpg`;
  fs.writeFileSync(path.resolve(env.UPLOAD_DIR, fileName), Buffer.alloc(64, 1));
  const media = await db.media.create({ data: { workspaceId: s.workspace.id, fileName, mime: "image/jpeg", kind: "IMAGE", size: 64 } });
  await db.post.create({ data: { companyId: s.company.id, createdById: s.user.id, caption: "oi", mediaId: media.id, scheduledAt: new Date(), status: "DONE" } });
  await releaseMedia(media.id);
  assert.equal((await db.media.findUniqueOrThrow({ where: { id: media.id } })).thumbName, null);
  assert.equal(fileExists(fileName), false);
});
