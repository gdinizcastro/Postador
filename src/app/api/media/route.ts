import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { saveUpload } from "@/lib/media";
import { INACTIVE_MESSAGE, LimitError } from "@/lib/limits";
import { PLANS, isActivePlan } from "@/lib/plans";

// Upload da mídia de uma publicação. O corpo é o arquivo bruto (Content-Type = tipo do arquivo),
// gravado em disco em streaming para não estourar a memória do VPS com vídeos grandes.
// Devolve o id da mídia, que vai junto ao criar o post.
export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return Response.json({ error: "Faça login de novo." }, { status: 401 });
  const membership = await db.membership.findFirst({
    where: { userId: session.user.id }, include: { workspace: true }, orderBy: { createdAt: "asc" },
  });
  if (!membership) return Response.json({ error: "Usuário sem workspace." }, { status: 403 });
  if (!req.body) return Response.json({ error: "Arquivo vazio." }, { status: 400 });

  if (!isActivePlan(membership.workspace.plan)) return Response.json({ error: INACTIVE_MESSAGE }, { status: 403 });
  const maxBytes = PLANS[membership.workspace.plan].maxUploadMB * 1024 * 1024;
  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > maxBytes)
    return Response.json({ error: `Arquivo maior que o limite do plano (${PLANS[membership.workspace.plan].maxUploadMB} MB).` }, { status: 413 });

  try {
    const media = await saveUpload({
      workspaceId: membership.workspaceId,
      mime: (req.headers.get("content-type") || "").split(";")[0].trim().toLowerCase(),
      body: req.body,
      maxBytes,
    });
    return Response.json({ id: media.id, kind: media.kind, mime: media.mime });
  } catch (e) {
    if (e instanceof LimitError) return Response.json({ error: e.message }, { status: 400 });
    throw e;
  }
}
