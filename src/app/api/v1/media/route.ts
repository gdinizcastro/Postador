import { z } from "zod";
import { readJson, route } from "@/lib/api/handler";
import { mediaFromBody, mediaFromUrl } from "@/lib/api/service";

// Foto ou vídeo: {"url": "https://…"} em JSON, ou o arquivo no corpo com o Content-Type dele (em streaming).
export const POST = route(async (ctx, req) => {
  if ((req.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) {
    const { data } = await readJson(req, z.object({ url: z.string().min(1).max(4000) }));
    return { status: 201, body: await mediaFromUrl(ctx, data.url) };
  }
  return { status: 201, body: await mediaFromBody(ctx, req) };
});
