// Servidor das mídias públicas (/media/<arquivo>): Instagram, Threads, TikTok e Pinterest baixam daqui.
// Roda junto do worker (porta MEDIA_PORT, 3001) e o Caddy manda /media/* para cá. Fica fora do Next.js
// porque o Next retira o Content-Length das respostas, e algumas redes recusam mídia sem tamanho.
import http from "node:http";
import path from "node:path";
import { Readable } from "node:stream";
import type { ReadableStream as WebReadableStream } from "node:stream/web";
import { readFile } from "../lib/storage";

const MIME: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png",
  ".mp4": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm" };

export async function handleMedia(req: http.IncomingMessage, res: http.ServerResponse) {
  const file = decodeURIComponent((req.url ?? "").split("?")[0].replace(/^\/media\//, ""));
  if ((req.method !== "GET" && req.method !== "HEAD") || !/^[a-zA-Z0-9_-]+\.[a-z0-9]+$/.test(file)) {
    res.writeHead(404).end("Not found");
    return;
  }
  const range = typeof req.headers.range === "string" ? req.headers.range : null;
  const f = await readFile(file, range);
  if (!f) {
    res.writeHead(404).end("Not found");
    return;
  }
  res.writeHead(f.range ? 206 : 200, {
    "Content-Type": MIME[path.extname(file).toLowerCase()] ?? "application/octet-stream",
    "Content-Length": String(f.length),
    "Accept-Ranges": "bytes",
    ...(f.range ? { "Content-Range": f.range } : {}),
    "Cache-Control": "private, max-age=3600",
  });
  const body = Readable.fromWeb(f.body as WebReadableStream);
  if (req.method === "HEAD") {
    body.destroy();
    res.end();
    return;
  }
  body.on("error", () => res.destroy());
  res.on("close", () => body.destroy());
  body.pipe(res);
}

export function startMediaServer(port = Number(process.env.MEDIA_PORT ?? 3001)) {
  const server = http.createServer((req, res) => {
    handleMedia(req, res).catch((e) => {
      console.error("[media] falha ao servir", req.url, e);
      if (!res.headersSent) res.writeHead(500).end("Erro");
      else res.destroy();
    });
  });
  server.listen(port, () => console.log(`[media] servindo /media na porta ${port}`));
  return server;
}
