import fs from "node:fs";
import path from "node:path";
import { env } from "@/lib/env";

// Mídia pública: Instagram e TikTok baixam os arquivos daqui antes de publicar.
// Os nomes são aleatórios (não adivinháveis) e o arquivo é apagado depois de publicado.
// Em produção o Caddy pode servir /media direto do volume, sem passar pelo Node.
const MIME: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png",
  ".mp4": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm" };

export async function GET(_req: Request, ctx: RouteContext<"/media/[file]">) {
  const { file } = await ctx.params;
  if (!/^[a-zA-Z0-9_-]+\.[a-z0-9]+$/.test(file)) return new Response("Not found", { status: 404 });
  const full = path.resolve(env.UPLOAD_DIR, file);
  if (!fs.existsSync(full)) return new Response("Not found", { status: 404 });
  const stat = fs.statSync(full);
  const stream = fs.createReadStream(full) as unknown as ReadableStream;
  return new Response(stream, { headers: {
    "Content-Type": MIME[path.extname(file).toLowerCase()] ?? "application/octet-stream",
    "Content-Length": String(stat.size),
  } });
}
