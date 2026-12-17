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
// story: no Story qualquer proporção serve (o Instagram ajusta à tela); só converte PNG para JPEG.
export async function prepareInstagramImage(media: MediaFile, { story = false } = {}): Promise<{ media: MediaFile; cleanup: () => Promise<void> }> {
  const none = { media, cleanup: async () => {} };
  if (media.kind !== "image") return none;
  const sharp = (await import("sharp")).default;
  sharp.cache(false); // o worker tem pouca memória: não guarda imagens já processadas
  // Reduz primeiro (lado maior até 2160 px), respeitando a orientação da câmera (EXIF): fotos
  // enormes não pesam na memória do worker no resto do ajuste.
  const reduced = await sharp(media.path, { limitInputPixels: 100_000_000 })
    .rotate()
    .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true })
    .toBuffer({ resolveWithObject: true })
    .catch(() => null);
  // Arquivo que o sharp não lê: segue como está e o Instagram diz o que achar.
  if (!reduced) return none;
  const frame = story ? null : instagramFrame(reduced.info.width, reduced.info.height);
  if (!frame && media.mime === "image/jpeg") return none;

  let out: Buffer;
  if (frame) {
    // Fundo: a própria foto ampliada e desfocada (feita pequena e ampliada, que gasta bem menos).
    const background = await sharp(reduced.data)
      .resize(Math.ceil(frame.width / 8), Math.ceil(frame.height / 8), { fit: "cover" })
      .blur(6)
      .modulate({ brightness: 0.85 })
      .resize(frame.width, frame.height)
      .toBuffer();
    out = await sharp(background)
      .composite([{ input: reduced.data, gravity: "centre" }])
      .jpeg({ quality: 90, mozjpeg: true })
      .toBuffer();
  } else {
    out = await sharp(reduced.data).flatten({ background: "#ffffff" }).jpeg({ quality: 92, mozjpeg: true }).toBuffer(); // PNG → JPEG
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
