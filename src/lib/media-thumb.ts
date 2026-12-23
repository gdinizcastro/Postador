// Miniatura das publicações já publicadas: quando o arquivo original é apagado (depois de publicar),
// guardamos só uma imagem pequena (JPEG de até 320 px) para a lista de Publicações.
// Foto: reduzida com o sharp. Vídeo: primeiro quadro com o ffmpeg (sem ffmpeg, fica só o ícone).
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";
import { dropLocalCopy, localCopy, storeFile } from "./storage";

const run = promisify(execFile);
export const THUMB_SIZE = 320;

// Nome da miniatura a partir do nome do arquivo (aleatório): abc123.mp4 -> abc123-mini.jpg
export const thumbNameOf = (fileName: string) => `${fileName.replace(/\.[a-z0-9]+$/i, "")}-mini.jpg`;

// Gera e guarda a miniatura. Devolve o nome guardado, ou null se não deu (a publicação segue sem ela).
export async function makeThumb(media: { fileName: string; kind: "IMAGE" | "VIDEO" }): Promise<string | null> {
  const name = thumbNameOf(media.fileName);
  const out = path.join(os.tmpdir(), `postador-${name}`);
  try {
    const src = await localCopy(media.fileName);
    let input: string | Buffer = src;
    if (media.kind === "VIDEO") {
      const frame = `${out}.frame.jpg`;
      try {
        // 0,5 s evita o quadro preto do começo; vídeos mais curtos caem no primeiro quadro.
        await run("ffmpeg", ["-v", "error", "-y", "-ss", "0.5", "-i", src, "-frames:v", "1", frame], { timeout: 30_000 })
          .then(() => { if (!fs.existsSync(frame)) throw new Error("sem quadro"); })
          .catch(() => run("ffmpeg", ["-v", "error", "-y", "-i", src, "-frames:v", "1", frame], { timeout: 30_000 }));
        input = fs.readFileSync(frame);
      } finally {
        fs.rmSync(frame, { force: true });
      }
    }
    await sharp(input).rotate().resize(THUMB_SIZE, THUMB_SIZE, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 72 }).toFile(out);
    await storeFile(out, name, "image/jpeg");
    return name;
  } catch (e) {
    console.error("[mídia] não foi possível gerar a miniatura", media.fileName, (e as Error).message);
    return null;
  } finally {
    fs.rmSync(out, { force: true });
    dropLocalCopy(media.fileName);
  }
}
