// Foto para o feed do Instagram: só JPEG e proporção entre 4:5 (retrato) e 1,91:1 (paisagem).
// Fora disso o Instagram recusa ("The aspect ratio is not supported"). Aqui a imagem é ajustada
// sem cortar nada: a original fica centralizada sobre uma versão desfocada dela mesma.
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { BASE_URL, env } from "../env";
import { removeFile, storeFile } from "../storage";
import type { MediaFile } from "./types";
import { instagramFrame } from "./instagram-frame";

// Lado maior da foto ajustada (o Instagram exibe até 1440 px e recusa arquivos acima de 8 MB).
const MAX_SIDE = 2160;

// Devolve a mídia pronta para o Instagram (ou a própria, se já serve) e uma função que apaga a cópia.
export async function prepareInstagramImage(media: MediaFile): Promise<{ media: MediaFile; cleanup: () => Promise<void> }> {
  const none = { media, cleanup: async () => {} };
  if (media.kind !== "image") return none;
  const sharp = (await import("sharp")).default;
  const src = sharp(media.path).rotate(); // respeita a orientação da câmera (EXIF)
  // Arquivo que o sharp não lê: segue como está e o Instagram diz o que achar.
  const meta = await sharp(media.path).rotate().toBuffer({ resolveWithObject: true }).then((r) => r.info).catch(() => null);
  if (!meta) return none;
  const frame = instagramFrame(meta.width, meta.height);
  if (!frame && media.mime === "image/jpeg") return none;

  let out: Buffer;
  if (frame) {
    const original = await src.toBuffer();
    const background = await sharp(original).resize(frame.width, frame.height, { fit: "cover" }).blur(40).modulate({ brightness: 0.85 }).toBuffer();
    out = await sharp(background)
      .composite([{ input: original, gravity: "centre" }])
      .toBuffer()
      .then((b) => sharp(b).resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true }))
      .then((img) => img.jpeg({ quality: 90, mozjpeg: true }).toBuffer());
  } else {
    out = await src.flatten({ background: "#ffffff" }).resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 92, mozjpeg: true }).toBuffer(); // PNG → JPEG
  }
  const name = `${path.parse(media.name).name}-ig${crypto.randomBytes(3).toString("hex")}.jpg`;
  // Mesmo disco do UPLOAD_DIR (sem servidor de arquivos, storeFile só move o arquivo).
  const partsDir = path.resolve(env.UPLOAD_DIR, ".parts");
  fs.mkdirSync(partsDir, { recursive: true });
  const tmp = path.join(partsDir, name);
  fs.writeFileSync(tmp, out);
  const localCopy = path.join(os.tmpdir(), `local-${name}`);
  fs.copyFileSync(tmp, localCopy);
  await storeFile(tmp, name, "image/jpeg");
  return {
    media: { path: localCopy, name, mime: "image/jpeg", kind: "image", url: `${BASE_URL}/media/${name}` },
    cleanup: async () => {
      fs.rmSync(localCopy, { force: true });
      await removeFile(name).catch(() => {});
    },
  };
}
