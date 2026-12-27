import Link from "next/link";
import { LocalDateTimeInput } from "@/components/posts/LocalDateTimeInput";
import type { Platform, Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { formatDateTime, PLATFORM_LABEL } from "@/lib/format";
import { PlatformIcon } from "@/components/PlatformIcon";
import { CompanyFilter, PlatformFilter } from "@/components/Filters";
import { IconAlert, IconCalendar, IconChat, IconCheck, IconClock, IconExternal, IconImage, IconPlane, IconRetry, IconTrash, IconVideo } from "@/components/site/icons";
import { Flash } from "@/components/Flash";
import { companyWhere, getActiveCompany, requireWorkspace } from "@/lib/session";
import { can } from "@/lib/team-shared";
import { cancelAction, rescheduleAction, resendApprovalAction, retryAction, retryFirstCommentAction, updateCaptionAction } from "./actions";
import { APPROVAL_HELD_MESSAGE } from "@/lib/approvals";
import { commentPlatforms } from "@/lib/comments/config";
import { acceptsFirstComment } from "@/lib/comments/shared";
import { ACTIVE_PLATFORMS } from "@/lib/features";
import type { PublishOptions } from "@/lib/social/types";
import { reconnectHref } from "@/lib/social/reconnect";
import { ConfirmBanner } from "@/components/posts/ConfirmBanner";
import { PostMediaThumb } from "@/components/posts/PostMediaThumb";

export const metadata = { title: "Publicações" };

const TABS = [
  { id: "agendadas", label: "Agendadas", Icon: IconCalendar, on: "bg-brand text-white", badge: "bg-white/25" },
  { id: "publicadas", label: "Publicadas", Icon: IconCheck, on: "bg-[#14915A] text-white", badge: "bg-white/25" },
  { id: "erros", label: "Com erro", Icon: IconAlert, on: "bg-[#E5484D] text-white", badge: "bg-white/25" },
] as const;
type Tab = (typeof TABS)[number]["id"];
const PLATFORMS: Platform[] = ACTIVE_PLATFORMS;

const btn = "inline-flex items-center gap-1.5 rounded-lg border border-black/15 px-3 py-1.5 text-xs font-semibold hover:border-brand hover:text-brand";
const field = "rounded-lg border border-black/15 px-2 py-1 text-xs outline-none focus:border-brand";

function Chip({ platform, name }: { platform: Platform; name?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-paper py-0.5 pl-0.5 pr-2.5 text-xs font-medium ring-1 ring-black/8">
      <PlatformIcon platform={platform} size="xs" className="rounded-full" />
      {name ?? PLATFORM_LABEL[platform]}
    </span>
  );
}

// Mídia da publicação para a miniatura. Post concluído (ou com erro parado há 30 dias) já teve o
// arquivo apagado: aí vale a miniatura pequena guardada na hora (still), se houver.
function mediaThumb(post: { status: string; media: { fileName: string; kind: "IMAGE" | "VIDEO"; expiredAt: Date | null; thumbName: string | null } }) {
  const gone = post.status === "DONE" || !!post.media.expiredAt;
  if (!gone) return { src: `/media/${post.media.fileName}`, kind: post.media.kind };
  return { src: post.media.thumbName ? `/media/${post.media.thumbName}` : null, kind: post.media.kind, still: true };
}

const snippet = (s: string) => (s.length > 140 ? s.slice(0, 140) + "…" : s);

// Situação da aprovação do cliente (plano Agência).
type ApprovalInfo = { approvalStatus: string; approvalBy: string | null; approvalNote: string | null };
function ApprovalBadge({ p }: { p: ApprovalInfo }) {
  if (p.approvalStatus === "NONE") return null;
  if (p.approvalStatus === "APPROVED")
    return <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800"><IconCheck className="size-3.5" /> Aprovado{p.approvalBy ? ` por ${p.approvalBy}` : ""}</p>;
  if (p.approvalStatus === "CHANGES_REQUESTED")
    return <p className="mt-2 rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900"><strong>{p.approvalBy ?? "O cliente"} pediu ajuste:</strong> {p.approvalNote}</p>;
  return <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900"><IconClock className="size-3.5" /> Esperando aprovação do cliente</p>;
}

export default async function PublicacoesPage({ searchParams }: PageProps<"/app/publicacoes">) {
  const ctx = await requireWorkspace();
  const canEdit = can(ctx.role, "publish");
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const tab: Tab = (TABS.find((t) => t.id === one(sp.aba))?.id ?? "agendadas");
  // Sem filtro na URL, mostra a empresa escolhida no seletor do topo; "todas" mostra todas.
  const companyParam = one(sp.empresa) || (await getActiveCompany(ctx))?.id;
  const platform = PLATFORMS.find((p) => p === one(sp.rede));

  const companies = await db.company.findMany({ where: companyWhere(ctx), orderBy: { name: "asc" } });
  const company = companies.find((c) => c.id === companyParam);

  // Filtro comum: só destinos deste workspace, da empresa e da rede escolhidas.
  const targetWhere: Prisma.PostTargetWhereInput = {
    post: { company: { ...companyWhere(ctx), ...(company ? { id: company.id } : {}) } },
    ...(platform ? { socialAccount: { platform } } : {}),
  };
  const [nScheduled, nPublished, nFailed] = await Promise.all([
    db.post.count({ where: { status: { in: ["SCHEDULED", "PUBLISHING"] }, targets: { some: { ...targetWhere, status: "PENDING" } } } }),
    db.postTarget.count({ where: { ...targetWhere, status: "PUBLISHED" } }),
    db.postTarget.count({ where: { ...targetWhere, status: "FAILED" } }),
  ]);
  const counts: Record<Tab, number> = { agendadas: nScheduled, publicadas: nPublished, erros: nFailed };

  const href = (over: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { aba: tab, empresa: company?.id ?? "todas", rede: platform, ...over };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    return `/app/publicacoes?${p}`;
  };
  const back = href({});

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-black tracking-tight">Publicações</h1>
        <Link href={`/app/publicacoes/nova${company ? `?empresa=${company.id}` : ""}`}
          className="cta inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-dark">
          <IconPlane /> Nova publicação
        </Link>
      </div>

      <Flash ok={sp.ok} erro={sp.erro} />

      <ConfirmBanner ctx={ctx} />

      {/* Abas */}
      <nav className="mt-6 flex flex-wrap gap-2">
        {TABS.map(({ id, label, Icon, on, badge }) => (
          <Link key={id} href={href({ aba: id })} aria-current={tab === id ? "page" : undefined}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold ${tab === id ? on : "bg-white text-black/70 ring-1 ring-black/10 hover:text-ink"}`}>
            <Icon className="size-4" /> {label}
            <span className={`rounded-full px-2 text-xs ${tab === id ? badge : id === "erros" && counts.erros > 0 ? "bg-red-100 text-red-800" : "bg-black/5"}`}>{counts[id]}</span>
          </Link>
        ))}
      </nav>

      {/* Filtros: rede e empresa */}
      <div className="mt-4 space-y-3">
        <PlatformFilter platforms={PLATFORMS} active={platform} hrefFor={(p) => href({ rede: p })} />
        <CompanyFilter companies={companies} activeId={company?.id} hrefFor={(id) => href({ empresa: id })} />
      </div>

      <div className="mt-4">
        {tab === "agendadas" && <Scheduled targetWhere={targetWhere} back={back} canEdit={canEdit} comments={commentPlatforms(ctx.user.email)} />}
        {tab === "publicadas" && <Published targetWhere={targetWhere} back={back} canEdit={canEdit} />}
        {tab === "erros" && <Failed targetWhere={targetWhere} back={back} canEdit={canEdit} />}
      </div>
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-black/15 bg-white p-8 text-center text-sm text-black/60">{children}</p>;
}

async function Scheduled({ targetWhere, back, canEdit, comments }: { targetWhere: Prisma.PostTargetWhereInput; back: string; canEdit: boolean; comments: Platform[] }) {
  // Nos destinos do próprio post, só o filtro de rede importa.
  const accountFilter: Prisma.PostTargetWhereInput = targetWhere.socialAccount ? { socialAccount: targetWhere.socialAccount } : {};
  const posts = await db.post.findMany({
    where: { status: { in: ["SCHEDULED", "PUBLISHING"] }, targets: { some: { ...targetWhere, status: "PENDING" } } },
    include: { company: true, media: true, targets: { where: { ...accountFilter, status: "PENDING" }, include: { socialAccount: true } } },
    orderBy: { scheduledAt: "asc" },
    take: 200,
  });
  if (posts.length === 0) return <Empty>Nada agendado por aqui.</Empty>;
  return (
    <ul className="space-y-3">
      {posts.map((p) => {
        const retrying = p.targets.filter((t) => t.error);
        const firstComment = p.targets.find((t) => t.firstComment)?.firstComment;
        const canComment = p.targets.some((t) => acceptsFirstComment(t.socialAccount.platform, comments, (t.options as PublishOptions | null)?.format));
        return (
          <li key={p.id} className="rounded-2xl border border-black/10 bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <PostMediaThumb {...mediaThumb(p)} alt={snippet(p.caption)} />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center text-sm font-semibold">
                  <IconCalendar className="mr-1.5 size-4 text-brand" />
                  {p.status === "PUBLISHING" ? "Publicando agora…" : formatDateTime(p.scheduledAt)}
                  <span className="ml-2 inline-flex items-center gap-1 font-normal text-black/50">{p.company.name} · {p.media.kind === "VIDEO" ? <><IconVideo className="size-3.5" /> Vídeo</> : <><IconImage className="size-3.5" /> Foto</>}</span>
                </p>
                <p className="mt-1 whitespace-pre-line text-sm text-black/80">{snippet(p.caption)}</p>
                {firstComment && <p className="mt-1.5 flex items-start gap-1.5 text-xs text-black/60"><IconChat className="mt-px size-3.5 flex-none" /> <span><strong>Primeiro comentário:</strong> {snippet(firstComment)}</span></p>}
                <ApprovalBadge p={p} />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {p.targets.map((t) => <Chip key={t.id} platform={t.socialAccount.platform} name={t.socialAccount.name} />)}
                </div>
                {p.targets.some((t) => t.needsConfirmation) && (
                  <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-amber-900">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 font-semibold"><IconClock className="size-3.5" /> O TikTok espera a sua confirmação</span>
                    {canEdit && <Link href={`/app/confirmar?post=${p.id}`} className="font-semibold text-brand underline">Ver e confirmar</Link>}
                  </p>
                )}
                {retrying.map((t) => (
                  <p key={t.id} className="mt-2 text-xs text-amber-800">
                    {PLATFORM_LABEL[t.socialAccount.platform]} falhou ({t.error}). Nova tentativa automática em instantes.
                  </p>
                ))}
              </div>
              {canEdit && p.status === "SCHEDULED" && (
                <div className="flex flex-col items-end gap-2">
                  <form action={rescheduleAction} className="flex items-center gap-1.5">
                    <input type="hidden" name="postId" value={p.id} />
                    <input type="hidden" name="back" value={back} />
                    <LocalDateTimeInput name="scheduledAt" defaultValue={p.scheduledAt.toISOString()} className={field} required />
                    <button className={btn}><IconCalendar className="size-3.5" /> Reagendar</button>
                  </form>
                  <form action={cancelAction}>
                    <input type="hidden" name="postId" value={p.id} />
                    <input type="hidden" name="back" value={back} />
                    <button className={`${btn} hover:border-red-600 hover:text-red-700`}><IconTrash className="size-3.5" /> Cancelar</button>
                  </form>
                  {p.approvalStatus !== "NONE" && (
                    <form action={resendApprovalAction}>
                      <input type="hidden" name="postId" value={p.id} />
                      <input type="hidden" name="back" value={back} />
                      <button className={btn}><IconRetry className="size-3.5" /> Reenviar para aprovação</button>
                    </form>
                  )}
                </div>
              )}
            </div>
            {canEdit && p.status === "SCHEDULED" && (
              <details className="mt-3 text-sm">
                <summary className="cursor-pointer text-xs font-semibold text-black/60 hover:text-brand">Editar legenda{canComment ? " e primeiro comentário" : ""}{p.approvalStatus !== "NONE" ? " (o cliente recebe o pedido de aprovação de novo)" : ""}</summary>
                <form action={updateCaptionAction} className="mt-2 flex flex-col gap-2">
                  <input type="hidden" name="postId" value={p.id} />
                  <input type="hidden" name="back" value={back} />
                  <textarea name="caption" required rows={4} defaultValue={p.caption} className="w-full rounded-lg border border-black/15 px-3 py-2 outline-none focus:border-brand" />
                  {canComment && (
                    <label className="text-xs font-semibold text-black/60">Primeiro comentário (vazio = não comenta)
                      <textarea name="firstComment" rows={2} defaultValue={firstComment ?? ""} className="mt-1 w-full rounded-lg border border-black/15 px-3 py-2 text-sm font-normal text-ink outline-none focus:border-brand" />
                    </label>
                  )}
                  <button className={`${btn} self-start`}>{canComment ? "Salvar" : "Salvar legenda"}</button>
                </form>
              </details>
            )}
          </li>
        );
      })}
    </ul>
  );
}

async function Published({ targetWhere, back, canEdit }: { targetWhere: Prisma.PostTargetWhereInput; back: string; canEdit: boolean }) {
  const targets = await db.postTarget.findMany({
    where: { ...targetWhere, status: "PUBLISHED" },
    include: { socialAccount: true, post: { include: { company: true, media: true } } },
    orderBy: { publishedAt: "desc" },
    take: 200,
  });
  if (targets.length === 0) return <Empty>Nenhuma publicação concluída ainda.</Empty>;
  return (
    <ul className="divide-y divide-black/5 rounded-2xl border border-black/10 bg-white">
      {targets.map((t) => (
        <li key={t.id} className="flex flex-wrap items-center gap-4 p-4">
          <PostMediaThumb {...mediaThumb(t.post)} alt={snippet(t.captionOverride ?? t.post.caption)} />
          <span className="relative">
            <PlatformIcon platform={t.socialAccount.platform} size="lg" />
            <span className="absolute -bottom-1 -right-1 flex size-5 items-center justify-center rounded-full bg-[#1E9E5A] text-white ring-2 ring-white"><IconCheck className="size-3" /></span>
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{snippet(t.captionOverride ?? t.post.caption)}</p>
            <p className="text-xs text-black/50">{t.socialAccount.name} · {t.post.company.name} · {t.publishedAt ? formatDateTime(t.publishedAt) : ""}{t.result ? ` · ${t.result}` : ""}</p>
            {t.firstCommentStatus === "PUBLISHED" && <p className="mt-0.5 flex items-center gap-1 text-xs text-[#14915A]"><IconChat className="size-3.5" /> Primeiro comentário publicado</p>}
            {t.firstCommentStatus === "PENDING" && <p className="mt-0.5 flex items-center gap-1 text-xs text-black/55"><IconClock className="size-3.5 flex-none" /> Primeiro comentário a caminho{t.firstCommentError ? `. Última tentativa: ${t.firstCommentError}` : ""}</p>}
            {t.firstCommentStatus === "FAILED" && (
              <form action={retryFirstCommentAction} className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#B42318]">
                <input type="hidden" name="postId" value={t.postId} />
                <input type="hidden" name="targetId" value={t.id} />
                <input type="hidden" name="back" value={back} />
                <span>O post saiu, mas o primeiro comentário não: {t.firstCommentError}</span>
                {canEdit && <button className="inline-flex items-center gap-1 font-semibold underline"><IconRetry className="size-3.5" /> Tentar comentar de novo</button>}
              </form>
            )}
          </div>
          {t.url
            ? <a href={t.url} target="_blank" rel="noreferrer" className={btn}><IconExternal className="size-3.5" /> Ver na rede</a>
            : <span className="text-xs text-black/40">sem link</span>}
        </li>
      ))}
    </ul>
  );
}

async function Failed({ targetWhere, back, canEdit }: { targetWhere: Prisma.PostTargetWhereInput; back: string; canEdit: boolean }) {
  const targets = await db.postTarget.findMany({
    where: { ...targetWhere, status: "FAILED" },
    include: { socialAccount: true, post: { include: { company: true, media: true, targets: { select: { status: true } } } } },
    orderBy: { post: { scheduledAt: "desc" } },
    take: 200,
  });
  if (targets.length === 0) return <Empty>Nenhum erro. Tudo certo!</Empty>;
  return (
    <ul className="space-y-3">
      {targets.map((t) => {
        const canCancel = t.post.status !== "PUBLISHING" && !t.post.targets.some((x) => x.status === "PUBLISHED");
        // Retido por falta de aprovação: aprovado depois, a agência escolhe a nova data.
        const heldForApproval = t.error === APPROVAL_HELD_MESSAGE;
        const waiting = t.post.approvalStatus === "PENDING" || t.post.approvalStatus === "CHANGES_REQUESTED";
        return (
          <li key={t.id} className="rounded-2xl border border-red-200 bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <PostMediaThumb {...mediaThumb(t.post)} alt={snippet(t.captionOverride ?? t.post.caption)} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <PlatformIcon platform={t.socialAccount.platform} size="sm" />
                  <span className="text-sm font-semibold">{t.socialAccount.name}</span>
                  <span className="text-xs text-black/50">{t.post.company.name} · marcada para {formatDateTime(t.post.scheduledAt)} · {t.attempts} tentativa(s)</span>
                </div>
                <p className="mt-2 text-sm text-black/80">{snippet(t.captionOverride ?? t.post.caption)}</p>
                <p className="mt-2 flex gap-2 rounded-lg bg-red-50 p-2.5 text-sm text-red-800"><IconAlert className="mt-0.5 size-4 flex-none" /><span><strong>Motivo:</strong> {t.error ?? "desconhecido"}</span></p>
                {heldForApproval && <ApprovalBadge p={t.post} />}
              </div>
              {canEdit && <div className="flex flex-col items-end gap-2">
                {t.socialAccount.needsReconnect && (
                  <a href={reconnectHref(t.socialAccount.platform, t.socialAccount.companyId)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-600">Reconectar conta</a>
                )}
                {t.needsConfirmation ? (
                  <Link href={`/app/confirmar?post=${t.postId}`} className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-dark"><IconCheck className="size-3.5" /> Ver e confirmar</Link>
                ) : waiting ? (
                  <form action={resendApprovalAction}>
                    <input type="hidden" name="postId" value={t.postId} />
                    <input type="hidden" name="back" value={back} />
                    <button className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-dark"><IconRetry className="size-3.5" /> Reenviar para aprovação</button>
                  </form>
                ) : (
                  <>
                    <form action={retryAction}>
                      <input type="hidden" name="postId" value={t.postId} />
                      <input type="hidden" name="targetId" value={t.id} />
                      <input type="hidden" name="back" value={back} />
                      <button disabled={t.post.status === "PUBLISHING"} className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-dark disabled:opacity-50"><IconRetry className="size-3.5" /> {heldForApproval ? "Publicar agora" : "Tentar de novo"}</button>
                    </form>
                    {heldForApproval && (
                      <form action={retryAction} className="flex items-center gap-1.5">
                        <input type="hidden" name="postId" value={t.postId} />
                        <input type="hidden" name="back" value={back} />
                        <LocalDateTimeInput name="scheduledAt" defaultValue={new Date(new Date().getTime() + 3_600_000).toISOString()} className={field} required />
                        <button className={btn}><IconCalendar className="size-3.5" /> Agendar</button>
                      </form>
                    )}
                  </>
                )}
                {canCancel && (
                  <form action={cancelAction}>
                    <input type="hidden" name="postId" value={t.postId} />
                    <input type="hidden" name="back" value={back} />
                    <button className={`${btn} hover:border-red-600 hover:text-red-700`}><IconTrash className="size-3.5" /> Descartar</button>
                  </form>
                )}
              </div>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
