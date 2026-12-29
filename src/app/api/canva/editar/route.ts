import { CanvaError, createCanvaDraft, openCanvaDesign } from "@/lib/canva";
import { canvaBlockReason } from "@/lib/canva-access";
import { isCanvaFormat } from "@/lib/canva-shared";
import { isNativeAppUA } from "@/lib/native-app-shared";
import { findVisibleCompany, permissionError, requireWorkspace } from "@/lib/session";

// "Editar no Canva" na nova publicação. Corpo JSON: { companyId, caption, mediaId?, format?, reopenId? }.
// Devolve { url } para o navegador abrir: o editor do Canva ou, sem conta conectada, a conexão.
export async function POST(req: Request) {
  const ctx = await requireWorkspace();
  const denied = permissionError(ctx, "publish") ?? canvaBlockReason(ctx.workspace);
  if (denied) return Response.json({ error: denied }, { status: 403 });
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" && v ? v : null);
  const company = await findVisibleCompany(ctx, str(b.companyId));

  let draftId: string;
  let url: string | null = null;
  try {
    const draft = await createCanvaDraft({
      workspaceId: ctx.workspace.id, userId: ctx.user.id, companyId: company?.id ?? null,
      caption: typeof b.caption === "string" ? b.caption.slice(0, 10_000) : null,
      sourceMediaId: str(b.mediaId), format: isCanvaFormat(b.format) ? b.format : undefined, reopenId: str(b.reopenId),
    });
    draftId = draft.id;
    // No app de celular o Canva abre sempre pelo navegador (dentro do app o login do Canva não funciona
    // direito): /api/canva/conectar vai para lá e, se a conta já está conectada, segue para o editor.
    if (!isNativeAppUA(req.headers.get("user-agent"))) url = await openCanvaDesign(draft.id, ctx.user.id);
  } catch (e) {
    if (e instanceof CanvaError) return Response.json({ error: e.message }, { status: 400 });
    console.error("[canva] falha ao abrir o editor:", e);
    return Response.json({ error: `O Canva não abriu: ${(e as Error).message}` }, { status: 502 });
  }
  const back = `/app/publicacoes/nova?canva=${draftId}`;
  return Response.json({
    draftId,
    url: url ?? `/api/canva/conectar?${new URLSearchParams({ pedido: draftId, volta: back })}`,
  });
}
