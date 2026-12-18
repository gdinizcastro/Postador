import Link from "next/link";
import { NewPostForm } from "@/components/posts/NewPostForm";
import { suggestedTimeForDay } from "@/lib/calendar";
import { db } from "@/lib/db";
import { aiConfigured, aiUsageThisMonth } from "@/lib/ai-captions";
import { ACTIVE_PLATFORMS } from "@/lib/features";
import { limitsOf } from "@/lib/plans";
import { companyWhere, getActiveCompany, requirePermission } from "@/lib/session";

export const metadata = { title: "Nova publicação" };

export default async function NovaPublicacaoPage({ searchParams }: PageProps<"/app/publicacoes/nova">) {
  const ctx = await requirePermission("publish", "/app/publicacoes");
  const { workspace } = ctx;
  const sp = await searchParams;
  const empresa = sp.empresa;
  // Vindo do calendário (?data=2026-12-20): já sugere um horário naquele dia.
  const initialScheduledAt = suggestedTimeForDay(sp.data)?.toISOString();
  const active = await getActiveCompany(ctx);
  // Vindo do mural (?ideia=...): a ideia vira o rascunho da legenda, na empresa dela.
  const idea = typeof sp.ideia === "string"
    ? await db.idea.findFirst({ where: { id: sp.ideia, company: companyWhere(ctx) }, select: { text: true, companyId: true } })
    : null;
  // Vindo do estúdio de IA (?midia=...): a imagem ou o vídeo criado já entra no post.
  const media = typeof sp.midia === "string"
    ? await db.media.findFirst({ where: { id: sp.midia, workspaceId: workspace.id, expiredAt: null }, select: { fileName: true, mime: true } })
    : null;
  const companies = await db.company.findMany({
    where: companyWhere(ctx),
    orderBy: { name: "asc" },
    include: { accounts: { where: { platform: { in: ACTIVE_PLATFORMS } }, select: { id: true, platform: true, name: true, subtitle: true }, orderBy: { platform: "asc" } } },
  });
  const aiUsage = await aiUsageThisMonth(workspace.id);
  return (
    <div className="max-w-6xl">
      <Link href="/app/publicacoes" className="text-sm text-black/60 hover:text-brand">← Publicações</Link>
      <h1 className="mt-2 text-2xl font-black tracking-tight">Nova publicação</h1>
      {companies.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-black/15 bg-white p-8 text-center text-sm text-black/60">
          <Link href="/app/empresas" className="text-brand">Cadastre uma empresa</Link> e conecte as contas das redes antes de publicar.
        </p>
      ) : (
        <NewPostForm
          companies={companies}
          initialCompanyId={idea?.companyId ?? (typeof empresa === "string" ? empresa : active?.id)}
          initialCaption={idea?.text}
          initialMedia={media ? { url: `/media/${media.fileName}`, mime: media.mime, name: `criado-com-ia${media.mime === "video/mp4" ? ".mp4" : ".jpg"}` } : undefined}
          initialScheduledAt={initialScheduledAt}
          maxUploadMB={limitsOf(workspace).maxUploadMB}
          ai={{ enabled: aiConfigured(), used: aiUsage.used, limit: aiUsage.limit, plan: aiUsage.plan }}
        />
      )}
    </div>
  );
}
