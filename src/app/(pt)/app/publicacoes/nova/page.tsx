import Link from "next/link";
import { Flash } from "@/components/Flash";
import { NewPostForm } from "@/components/posts/NewPostForm";
import { canvaConfigured, isCanvaConnected } from "@/lib/canva";
import { canvaBlockReason } from "@/lib/canva-access";
import { suggestedTimeForDay } from "@/lib/calendar";
import { commentPlatforms } from "@/lib/comments/config";
import { db } from "@/lib/db";
import { aiConfigured, aiUsageThisMonth } from "@/lib/ai-captions";
import { ACTIVE_PLATFORMS } from "@/lib/features";
import { xCreditBalance } from "@/lib/x-credits";
import { usableAccounts } from "@/lib/limits";
import { FREE_LIMITS, limitsOf } from "@/lib/plans";
import { companyWhere, getActiveCompany, requirePermission } from "@/lib/session";

export const metadata = { title: "Nova publicação" };

export default async function NovaPublicacaoPage({ searchParams }: PageProps<"/app/publicacoes/nova">) {
  const ctx = await requirePermission("publish", "/app/publicacoes");
  const { workspace, user } = ctx;
  const sp = await searchParams;
  const empresa = sp.empresa;
  // Vindo do calendário (?data=2026-12-20): já sugere um horário naquele dia.
  const initialScheduledAt = suggestedTimeForDay(sp.data)?.toISOString();
  const active = await getActiveCompany(ctx);
  // Vindo do mural (?ideia=...): a ideia vira o rascunho da legenda, na empresa dela.
  const idea = typeof sp.ideia === "string"
    ? await db.idea.findFirst({ where: { id: sp.ideia, company: companyWhere(ctx) }, select: { text: true, companyId: true } })
    : null;
  // Volta do Canva (?canva=...): a imagem editada e o rascunho de antes (empresa, legenda).
  const canvaDraft = typeof sp.canva === "string"
    ? await db.canvaDesign.findFirst({ where: { id: sp.canva, userId: user.id, workspaceId: workspace.id } })
    : null;
  // Vindo do estúdio de IA (?midia=...): a imagem ou o vídeo criado já entra no post.
  const mediaId = canvaDraft ? canvaDraft.resultMediaId ?? canvaDraft.sourceMediaId : typeof sp.midia === "string" ? sp.midia : null;
  const media = mediaId
    ? await db.media.findFirst({ where: { id: mediaId, workspaceId: workspace.id, expiredAt: null }, select: { fileName: true, mime: true } })
    : null;
  // Compartilhada da galeria do celular para o app (?origem=compartilhado; ver mobile/).
  const shared = sp.origem === "compartilhado";
  const mediaName = canvaDraft ? (canvaDraft.resultMediaId ? "editado-no-canva.jpg" : `foto${media?.mime === "image/png" ? ".png" : ".jpg"}`)
    : shared ? `compartilhado.${media?.mime.split("/")[1]?.replace("quicktime", "mov").replace("jpeg", "jpg") ?? "jpg"}`
    : `criado-com-ia${media?.mime === "video/mp4" ? ".mp4" : ".jpg"}`;
  const all = await db.company.findMany({
    where: companyWhere(ctx),
    orderBy: { name: "asc" },
    include: { accounts: { where: { platform: { in: ACTIVE_PLATFORMS } }, select: { id: true, platform: true, name: true, subtitle: true }, orderBy: { platform: "asc" } } },
  });
  // Plano Grátis com mais redes ou empresas que o limite (sobraram do teste ou do plano pago): só aparecem as que publicam.
  const usable = await usableAccounts(workspace.id, workspace);
  const accountsOut = usable ? all.reduce((n, c) => n + c.accounts.filter((a) => !usable.has(a.id)).length, 0) : 0;
  const companies = usable && accountsOut
    ? all.map((c) => ({ ...c, accounts: c.accounts.filter((a) => usable.has(a.id)) })).filter((c) => c.accounts.length > 0)
    : all;
  const hasX = companies.some((c) => c.accounts.some((a) => a.platform === "X"));
  const aiUsage = await aiUsageThisMonth(workspace.id);
  return (
    <div className="max-w-6xl">
      <Link href="/app/publicacoes" className="text-sm text-black/60 hover:text-brand">← Publicações</Link>
      <h1 className="mt-2 text-2xl font-black tracking-tight">Nova publicação</h1>
      <Flash ok={sp.ok} erro={sp.erro} />
      {accountsOut > 0 && (
        <p data-compra="" className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          O plano {FREE_LIMITS.label} publica em até {FREE_LIMITS.maxSocialAccounts} contas de {FREE_LIMITS.maxCompanies} empresa, por isso {accountsOut === 1 ? "1 conta conectada não aparece" : `${accountsOut} contas conectadas não aparecem`} aqui.{" "}
          <Link href="/app/contas" className="font-semibold underline">Trocar as contas</Link> ou <Link href="/app/plano" className="font-semibold underline">ver planos</Link>
        </p>
      )}
      {companies.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-black/15 bg-white p-8 text-center text-sm text-black/60">
          <Link href="/app/empresas" className="text-brand">Cadastre uma empresa</Link> e conecte as contas das redes antes de publicar.
        </p>
      ) : (
        <NewPostForm
          companies={companies}
          initialCompanyId={canvaDraft?.companyId ?? idea?.companyId ?? (typeof empresa === "string" ? empresa : active?.id)}
          initialCaption={canvaDraft ? canvaDraft.caption ?? undefined : idea?.text}
          initialMedia={media ? { url: `/media/${media.fileName}`, mime: media.mime, name: mediaName } : undefined}
          canva={canvaConfigured() ? {
            blockReason: canvaBlockReason(workspace),
            connected: await isCanvaConnected(user.id),
            draftId: canvaDraft?.id,
            // A foto do post veio do Canva: "Editar no Canva" reabre o mesmo design (camadas editáveis).
            reopen: !!canvaDraft?.resultMediaId,
          } : undefined}
          initialScheduledAt={initialScheduledAt}
          commentPlatforms={commentPlatforms(user.email)}
          xCreditsAvailable={hasX ? (await xCreditBalance(workspace.id)).available : 0}
          maxUploadMB={limitsOf(workspace).maxUploadMB}
          ai={{ enabled: aiConfigured(), used: aiUsage.used, limit: aiUsage.limit, plan: aiUsage.plan }}
        />
      )}
    </div>
  );
}
