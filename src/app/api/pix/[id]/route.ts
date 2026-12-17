import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { refreshPixPayment } from "@/lib/pix";

// Situação de uma cobrança Pix do próprio usuário. A tela do QR Code pergunta a cada poucos
// segundos; enquanto está pendente, conferimos direto no Mercado Pago (não depende do aviso).
export async function GET(req: Request, ctx: RouteContext<"/api/pix/[id]">) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return Response.json({ error: "Faça login de novo." }, { status: 401 });
  const { id } = await ctx.params;
  const pix = await db.pixPayment.findFirst({
    where: { id, workspace: { memberships: { some: { userId: session.user.id } } } },
  });
  if (!pix) return Response.json({ error: "Cobrança não encontrada." }, { status: 404 });
  let status = pix.status;
  // No máximo uma consulta ao Mercado Pago a cada 4 segundos por cobrança.
  if (status === "PENDING" && Date.now() - pix.updatedAt.getTime() > 4000) {
    try {
      await db.pixPayment.update({ where: { id }, data: { updatedAt: new Date() } });
      status = (await refreshPixPayment(id))?.status ?? status;
    } catch (e) {
      console.error("[pix] falha ao conferir cobrança", id, e);
    }
  }
  return Response.json({ status });
}
