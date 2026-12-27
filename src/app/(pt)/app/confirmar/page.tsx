import Link from "next/link";
import { ConfirmTikTok } from "@/components/posts/ConfirmTikTok";
import { isWaitingApproval } from "@/lib/approvals";
import { awaitingConfirmation } from "@/lib/confirmations";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { companyWhere, requirePermission } from "@/lib/session";

export const metadata = { title: "Confirmar posts" };

const PAGE = 10; // cada post consulta a conta no TikTok ao abrir

// Posts do TikTok pedidos pela API ou por um assistente de IA, à espera da confirmação da pessoa.
export default async function ConfirmarPage({ searchParams }: PageProps<"/app/confirmar">) {
  const ctx = await requirePermission("publish", "/app/publicacoes");
  const { post: postId } = await searchParams;
  const where = awaitingConfirmation(companyWhere(ctx));
  const only = typeof postId === "string" ? postId : null;
  const [targets, total] = await Promise.all([
    db.postTarget.findMany({
      where: only ? { AND: [where, { postId: only }] } : where,
      include: { socialAccount: { select: { id: true, name: true } }, post: { include: { company: { select: { name: true } }, media: { select: { fileName: true, kind: true } } } } },
      orderBy: { post: { scheduledAt: "asc" } },
      take: PAGE,
    }),
    db.postTarget.count({ where }),
  ]);
  const now = new Date();
  return (
    <div className="max-w-5xl">
      <Link href="/app/publicacoes" className="text-sm text-black/60 hover:text-brand">← Publicações</Link>
      <h1 className="mt-2 text-2xl font-black tracking-tight">Confirmar posts do TikTok</h1>
      <p className="mt-1 text-sm text-black/65">
        Estes posts vieram da sua automação ou do seu assistente de IA. O TikTok pede que você veja o post e escolha quem pode ver antes do envio.
      </p>
      {targets.length === 0 && (
        <p className="mt-6 rounded-2xl border border-dashed border-black/15 bg-white p-8 text-center text-sm text-black/60">
          {only ? "Este post já foi confirmado ou não existe mais." : "Nenhum post esperando a sua confirmação."}
        </p>
      )}
      <div className="mt-6 space-y-6">
        {targets.map((t) => {
          const late = t.post.status !== "SCHEDULED" || t.post.scheduledAt <= now;
          const waiting = isWaitingApproval(t.post.approvalStatus);
          return (
            <ConfirmTikTok key={t.id} targetId={t.id} account={t.socialAccount} company={t.post.company.name}
              caption={t.captionOverride ?? t.post.caption} src={`/media/${t.post.media.fileName}`} isVideo={t.post.media.kind === "VIDEO"}
              when={late ? `Estava marcado para ${formatDateTime(t.post.scheduledAt)}` : `Sai em ${formatDateTime(t.post.scheduledAt)}`}
              submitLabel={waiting ? "Confirmar" : late ? "Confirmar e publicar agora" : "Confirmar e agendar"}
              needsApproval={t.post.approvalStatus !== "NONE"} />
          );
        })}
      </div>
      {total > targets.length && (
        <p className="mt-6 text-sm text-black/65">
          {only ? <Link href="/app/confirmar" className="font-semibold text-brand">Ver todos os {total} posts esperando confirmação</Link>
            : `Mostrando ${targets.length} de ${total}. Os próximos aparecem conforme você confirma.`}
        </p>
      )}
    </div>
  );
}
