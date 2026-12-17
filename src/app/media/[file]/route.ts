import path from "node:path";
import { readFile } from "@/lib/storage";

// Mídia pública: Instagram, TikTok e outras redes baixam os arquivos daqui antes de publicar
// (o domínio postador.site é o verificado no TikTok). Os nomes são aleatórios (não adivinháveis)
// e o arquivo é apagado depois de publicado. Vem do servidor de arquivos ou do disco (storage.ts).
const MIME: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png",
  ".mp4": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm" };

export async function GET(req: Request, ctx: RouteContext<"/media/[file]">) {
  const { file } = await ctx.params;
  if (!/^[a-zA-Z0-9_-]+\.[a-z0-9]+$/.test(file)) return new Response("Not found", { status: 404 });
  const f = await readFile(file, req.headers.get("range"));
  if (!f) return new Response("Not found", { status: 404 });
  return new Response(f.body, {
    status: f.range ? 206 : 200,
    headers: {
      "Content-Type": MIME[path.extname(file).toLowerCase()] ?? "application/octet-stream",
      "Content-Length": String(f.length),
      "Accept-Ranges": "bytes",
      ...(f.range ? { "Content-Range": f.range } : {}),
      "Cache-Control": "private, max-age=3600",
    },
  });
}
