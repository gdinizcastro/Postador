import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Platform } from "@/generated/prisma/enums";
import { ReplyForm, SubmitButton } from "@/components/comments/CommentForms";
import { PlatformFilter } from "@/components/Filters";
import { Flash } from "@/components/Flash";
import { PlatformIcon } from "@/components/PlatformIcon";
import { IconAlert, IconChat, IconExternal } from "@/components/site/icons";
import { commentTargets, loadComments, needsReply, type CommentTarget } from "@/lib/comments";
import { commentPlatforms } from "@/lib/comments/config";
import type { NetComment } from "@/lib/comments/networks";
import { COMMENT_MAX } from "@/lib/comments/shared";
import { formatDateTime, PLATFORM_LABEL } from "@/lib/format";
import { requireActiveCompany } from "@/lib/session";
import { can } from "@/lib/team-shared";
import { moderateAction } from "./actions";

export const metadata = { title: "Comentários" };

// Sem post escolhido, junta os comentários das publicações mais novas (cada uma é uma consulta à rede).
const RECENT_POSTS = 12;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const snippet = (s: string, n: number) => (s.length > n ? s.slice(0, n) + "…" : s);

export default async function ComentariosPage({ searchParams }: PageProps<"/app/comentarios">) {
  const { user, company, role } = await requireActiveCompany();
  const enabled = commentPlatforms(user.email);
  if (!enabled.length) notFound();
  const sp = await searchParams;
  const platform = enabled.find((p) => p === one(sp.rede));
  const unanswered = one(sp.ver) === "sem-resposta";
  const targets = await commentTargets(company.id, platform ? [platform] : enabled);
  const selected = targets.find((t) => t.id === one(sp.post));

  const href = (over: { rede?: Platform; post?: string; ver?: string }) => {
    const q = new URLSearchParams();
    const merged = { rede: platform as string | undefined, post: selected?.id, ver: unanswered ? "sem-resposta" : undefined, ...over };
    for (const [k, v] of Object.entries(merged)) if (v) q.set(k, v);
    return `/app/comentarios?${q}`;
  };
  const row = (on: boolean) => `flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm ${on ? "bg-brand-soft font-semibold" : "hover:bg-paper"}`;

  return (
    <div className="space-y-5">
      <header>
        <p className="text-sm font-semibold text-brand">{company.name}</p>
        <h1 className="flex items-center gap-2 text-3xl font-black tracking-tight"><IconChat className="size-7 text-brand" /> Comentários</h1>
        <p className="mt-1 text-black/60">Leia, responda e modere os comentários dos posts publicados pelo Postador.</p>
      </header>
      <Flash ok={sp.ok} erro={sp.erro} />
      {enabled.length > 1 && <PlatformFilter platforms={enabled} active={platform} hrefFor={(p) => href({ rede: p, post: undefined })} />}

      {targets.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-black/15 bg-white p-8 text-center text-sm text-black/60">
          Nenhum post publicado por aqui ainda. Depois do primeiro, os comentários aparecem nesta tela.
        </p>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
          <nav aria-label="Publicações" className="max-h-64 overflow-y-auto rounded-2xl border border-black/10 bg-white p-2 lg:sticky lg:top-6 lg:max-h-[75vh]">
            <Link href={href({ post: undefined })} aria-current={!selected ? "true" : undefined} className={row(!selected)}>
              <IconChat className="size-5 text-brand" /> Posts mais recentes
            </Link>
            {targets.map((t) => (
              <Link key={t.id} href={href({ post: t.id })} aria-current={t.id === selected?.id ? "true" : undefined} className={row(t.id === selected?.id)}>
                <PlatformIcon platform={t.socialAccount.platform} size="sm" className="flex-none" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{snippet(t.captionOverride ?? t.post.caption, 60)}</span>
                  <span className="block text-xs font-normal text-black/50">{t.publishedAt ? formatDateTime(t.publishedAt) : ""}</span>
                </span>
                {!!t.metrics?.comments && <span className="rounded-full bg-black/5 px-2 text-xs">{t.metrics.comments}</span>}
              </Link>
            ))}
          </nav>

          <section className="min-w-0">
            <div className="mb-3 flex gap-2 text-sm font-semibold">
              {([[undefined, "Todos"], ["sem-resposta", "Sem resposta"]] as const).map(([ver, label]) => (
                <Link key={label} href={href({ ver })} aria-current={unanswered === !!ver ? "true" : undefined}
                  className={`rounded-full px-3.5 py-1.5 ${unanswered === !!ver ? "bg-ink text-white" : "bg-white ring-1 ring-black/10 hover:text-brand"}`}>{label}</Link>
              ))}
            </div>
            <Suspense key={href({})} fallback={<p role="status" className="rounded-2xl border border-black/10 bg-white p-8 text-center text-sm text-black/60">Buscando os comentários nas redes…</p>}>
              <CommentList targets={selected ? [selected] : targets.slice(0, RECENT_POSTS)} unanswered={unanswered} canEdit={can(role, "publish")} back={href({})} />
            </Suspense>
          </section>
        </div>
      )}
    </div>
  );
}

async function CommentList({ targets, unanswered, canEdit, back }: { targets: CommentTarget[]; unanswered: boolean; canEdit: boolean; back: string }) {
  const loaded = await Promise.all(targets.map(async (target) => ({ target, ...(await loadComments(target)) })));
  const items = loaded
    .flatMap(({ target, comments }) => comments.map((c) => ({ target, c })))
    .filter(({ c }) => !unanswered || needsReply(c))
    .sort((a, b) => b.c.createdAt.getTime() - a.c.createdAt.getTime());
  // Vários posts da mesma conta dão o mesmo erro: um aviso só.
  const errors = [...new Map(loaded.filter((l) => l.error).map((l) => [`${l.target.socialAccountId}:${l.error}`, l])).values()];

  return (
    <div className="space-y-3">
      {errors.map(({ target: t, error }) => (
        <p key={t.id} className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          <IconAlert className="mt-0.5 size-4 flex-none" />
          <span><strong>{t.socialAccount.name} ({PLATFORM_LABEL[t.socialAccount.platform]}):</strong> {error}</span>
        </p>
      ))}
      {items.length === 0 && errors.length < loaded.length && (
        <p className="rounded-2xl border border-dashed border-black/15 bg-white p-8 text-center text-sm text-black/60">
          {unanswered ? "Tudo respondido por aqui." : "Nenhum comentário por aqui ainda."}
        </p>
      )}
      {items.map(({ target: t, c }) => (
        <article key={`${t.id}:${c.id}`} className="rounded-2xl border border-black/10 bg-white p-4">
          <p className="mb-3 flex items-center gap-2 text-xs text-black/55">
            <PlatformIcon platform={t.socialAccount.platform} size="xs" className="flex-none" />
            <span className="truncate">{t.socialAccount.name} · {snippet(t.captionOverride ?? t.post.caption, 70)}</span>
            {t.url && <a href={t.url} target="_blank" rel="noopener noreferrer" className="ml-auto inline-flex flex-none items-center gap-1 font-semibold hover:text-brand">Ver post <IconExternal className="size-3" /></a>}
          </p>
          <Comment c={c} target={t} canEdit={canEdit} canReply back={back} />
          {c.replies.length > 0 && (
            <div className="mt-3 space-y-3 border-l-2 border-black/8 pl-4">
              {c.replies.map((r) => <Comment key={r.id} c={r} target={t} canEdit={canEdit} back={back} />)}
            </div>
          )}
        </article>
      ))}
    </div>
  );
}

function Comment({ c, target, canEdit, canReply = false, back }: { c: NetComment; target: CommentTarget; canEdit: boolean; canReply?: boolean; back: string }) {
  const { platform } = target.socialAccount;
  const moderate = (kind: "hide" | "show" | "delete", label: string, className: string) => (
    <form action={moderateAction}>
      <input type="hidden" name="targetId" value={target.id} />
      <input type="hidden" name="commentId" value={c.id} />
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="back" value={back} />
      <SubmitButton busy="Aguarde…" className={className}>{label}</SubmitButton>
    </form>
  );
  return (
    <div className={c.hidden ? "opacity-60" : ""}>
      <p className="flex flex-wrap items-center gap-x-2 text-sm">
        <strong>{c.author}</strong>
        {c.mine && <span className="rounded-full bg-brand-soft px-2 text-xs font-semibold text-brand-dark">você</span>}
        {c.hidden && <span className="rounded-full bg-black/8 px-2 text-xs font-semibold">oculto</span>}
        <span className="text-xs text-black/50">{formatDateTime(c.createdAt)}</span>
      </p>
      <p className="mt-1 whitespace-pre-line break-words text-[15px]">{c.text || <em className="text-black/50">Sem texto (figurinha ou imagem)</em>}</p>
      {canEdit && (
        <div className="mt-2 flex flex-wrap items-start gap-x-4 gap-y-2 text-xs">
          {canReply && !c.hidden && <ReplyForm targetId={target.id} commentId={c.id} author={c.author} max={COMMENT_MAX[platform]!} />}
          {c.canHide && moderate(c.hidden ? "show" : "hide", c.hidden ? "Mostrar" : "Ocultar", "font-semibold text-black/60 hover:text-brand")}
          {c.canDelete && (
            <details>
              <summary className="cursor-pointer list-none font-semibold text-black/60 hover:text-red-700">Excluir</summary>
              <div className="mt-1 flex items-center gap-2">
                <span className="text-black/60">Não dá para desfazer.</span>
                {moderate("delete", "Confirmar exclusão", "font-semibold text-red-700 underline")}
              </div>
            </details>
          )}
        </div>
      )}
    </div>
  );
}
