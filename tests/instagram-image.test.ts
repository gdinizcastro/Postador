// Foto para o Instagram: proporção entre 4:5 e 1,91:1, sempre JPEG, sem cortar a imagem.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import sharp from "sharp";
import { env } from "@/lib/env";
import { instagramFrame } from "@/lib/social/instagram-frame";
import { prepareInstagramImage } from "@/lib/social/instagram-image";
import type { MediaFile } from "@/lib/social/types";

test("instagramFrame: aumenta a largura de foto muito em pé e a altura de foto muito deitada", () => {
  assert.equal(instagramFrame(1080, 1350), null); // 4:5
  assert.equal(instagramFrame(1080, 1080), null);
  assert.equal(instagramFrame(1910, 1000), null); // 1,91:1
  assert.deepEqual(instagramFrame(1080, 1920), { width: 1536, height: 1920 }); // 9:16 → 4:5
  assert.deepEqual(instagramFrame(3000, 1000), { width: 3000, height: 1571 }); // 3:1 → 1,91:1
});

async function file(name: string, w: number, h: number, format: "png" | "jpeg"): Promise<MediaFile> {
  const p = path.join(os.tmpdir(), name);
  await sharp({ create: { width: w, height: h, channels: 3, background: "#0a6cf0" } }).toFormat(format).toFile(p);
  return { path: p, name, mime: format === "png" ? "image/png" : "image/jpeg", kind: "image", url: `https://postador.test/media/${name}` };
}

test("foto 9:16 vira 4:5 em JPEG, publicada por um link próprio e apagada depois", async () => {
  const m = await file(`ig-alta-${Date.now()}.png`, 900, 1600, "png");
  const r = await prepareInstagramImage(m);
  assert.notEqual(r.media.name, m.name);
  assert.equal(r.media.mime, "image/jpeg");
  assert.match(r.media.url, /\/media\/ig-alta-\d+-ig[0-9a-f]+\.jpg$/);
  const meta = await sharp(r.media.path).metadata();
  assert.equal(meta.format, "jpeg");
  assert.equal(meta.width, 1280);
  assert.equal(meta.height, 1600);
  const stored = path.resolve(env.UPLOAD_DIR, r.media.name);
  assert.equal(fs.existsSync(stored), true);
  await r.cleanup();
  assert.equal(fs.existsSync(stored), false);
  assert.equal(fs.existsSync(r.media.path), false);
});

test("foto JPEG que já serve segue como está; PNG que serve só vira JPEG", async () => {
  const ok = await file(`ig-ok-${Date.now()}.jpg`, 1080, 1080, "jpeg");
  const r1 = await prepareInstagramImage(ok);
  assert.equal(r1.media, ok);
  const png = await file(`ig-png-${Date.now()}.png`, 1080, 1080, "png");
  const r2 = await prepareInstagramImage(png);
  assert.equal(r2.media.mime, "image/jpeg");
  assert.equal((await sharp(r2.media.path).metadata()).width, 1080);
  await r2.cleanup();
});

test("vídeo e arquivo ilegível passam direto", async () => {
  const v: MediaFile = { path: "/nao/existe.mp4", name: "v.mp4", mime: "video/mp4", kind: "video", url: "https://x/v.mp4" };
  assert.equal((await prepareInstagramImage(v)).media, v);
  const bad = path.join(os.tmpdir(), `ruim-${Date.now()}.jpg`);
  fs.writeFileSync(bad, Buffer.alloc(100, 1));
  const b: MediaFile = { path: bad, name: "ruim.jpg", mime: "image/jpeg", kind: "image", url: "https://x/ruim.jpg" };
  assert.equal((await prepareInstagramImage(b)).media, b);
});
