"use server";

import { redirect } from "next/navigation";
import { withQuery } from "@/lib/action-result";
import { createImage, requestAnalysis, requestVideo, StudioError, type ImageFormat, type ImageStyle, type VideoFormat } from "@/lib/ai-studio";
import { db } from "@/lib/db";
import { LimitError } from "@/lib/limits";
import { requirePermission } from "@/lib/session";

const str = (f: FormData, k: string) => String(f.get(k) ?? "");
// Fotos enviadas no formulário (um campo de arquivo vazio chega como arquivo de 0 bytes).
const files = async (f: FormData, k: string) =>
  Promise.all(f.getAll(k).filter((v): v is File => v instanceof File && v.size > 0).map(async (v) => Buffer.from(await v.arrayBuffer())));

async function run(aba: string, fn: () => Promise<unknown>, ok: string) {
  try {
    await fn();
  } catch (e) {
    if (e instanceof StudioError || e instanceof LimitError) redirect(withQuery("/app/ia", { aba, erro: e.message }));
    throw e;
  }
  redirect(withQuery("/app/ia", { aba, ok }));
}

export async function createImageAction(form: FormData) {
  const { user, workspace } = await requirePermission("publish", "/app/ia");
  const refs = await files(form, "refs");
  await run("imagens", () => createImage(workspace.id, user.id, {
    prompt: str(form, "prompt"), style: str(form, "style") as ImageStyle, format: str(form, "format") as ImageFormat,
    refs,
  }), "Imagem criada! Ela está no topo da galeria.");
}

export async function requestVideoAction(form: FormData) {
  const { user, workspace } = await requirePermission("publish", "/app/ia");
  const [photo] = await files(form, "photo");
  await run("videos", () => requestVideo(workspace.id, user.id, { prompt: str(form, "prompt"), format: str(form, "format") as VideoFormat, photo }),
    "Pedido recebido. O vídeo fica pronto em alguns minutos; esta página atualiza sozinha.");
}

export async function requestAnalysisAction(form: FormData) {
  const { user, workspace } = await requirePermission("publish", "/app/ia");
  await run("concorrencia", () => requestAnalysis(workspace.id, user.id, {
    competitor: str(form, "competitor"), network: str(form, "network"), business: str(form, "business"),
  }), "Análise começou. Leva de 1 a 3 minutos; esta página atualiza sozinha.");
}

// Tira uma criação da galeria (a mídia é apagada pela limpeza normal, se nenhum post usar).
export async function deleteCreationAction(form: FormData) {
  const { workspace } = await requirePermission("publish", "/app/ia");
  const c = await db.aiCreation.findFirst({ where: { id: str(form, "id"), workspaceId: workspace.id } });
  const aba = str(form, "aba") || "imagens";
  if (c && c.status !== "PROCESSING") {
    await db.aiCreation.delete({ where: { id: c.id } });
    if (c.mediaId) await db.media.update({ where: { id: c.mediaId }, data: { keepUntil: new Date() } }).catch(() => {});
  }
  redirect(withQuery("/app/ia", { aba }));
}
