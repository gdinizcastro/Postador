import Link from "next/link";
import { LocalDateTimeInput } from "@/components/posts/LocalDateTimeInput";
import type { Platform, Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { formatDateTime, PLATFORM_COLOR, PLATFORM_LABEL } from "@/lib/format";
import { Flash } from "@/components/Flash";
import { getActiveCompany, requireWorkspace } from "@/lib/session";
import { cancelAction, rescheduleAction, retryAction } from "./actions";
import { ACTIVE_PLATFORMS } from "@/lib/features";

export const metadata = { title: "Publicações" };

const TABS = [
  { id: "agendadas", label: "Agendadas" },
  { id: "publicadas", label: "Publicadas" },
  { id: "erros", label: "Com erro" },
] as const;
type Tab = (typeof TABS)[number]["id"];
const PLATFORMS: Platform[] = ACTIVE_PLATFORMS;

const btn = "rounded-full border border-black/15 px-3 py-1 text-xs font-medium hover:border-brand hover:text-brand";
const field = "rounded-lg border border-black/15 px-2 py-1 text-xs outline-none focus:border-brand";

function Chip({ platform, name }: { platform: Platform; name?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${PLATFORM_COLOR[platform]}`}>
      {PLATFORM_LABEL[platform]}{name ? ` · ${name}` : ""}
    </span>
  );
}

const snippet = (s: string) => (s.length > 140 ? s.slice(0, 140) + "…" : s);

export default async function PublicacoesPage({ searchParams }: PageProps<"/app/publicacoes">) {
  const { workspace } = await requireWorkspace();
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const tab: Tab = (TABS.find((t) => t.id === one(sp.aba))?.id ?? "agendadas");
  // Sem filtro na URL, mostra a empresa escolhida no seletor do topo; "todas" mostra todas.
  const companyParam = one(sp.empresa) || (await getActiveCompany(workspace.id))?.id;
  const platform = PLATFORMS.find((p) => p === one(sp.rede));

  const companies = await db.company.findMany({ where: { workspaceId: workspace.id }, orderBy: { name: "asc" } });
  const company = companies.find((c) => c.id === companyParam);

  // Filtro comum: só destinos deste workspace, da empresa e da rede escolhidas.
  const targetWhere: Prisma.PostTargetWhereInput = {
    post: { company: { workspaceId: workspace.id, ...(company ? { id: company.id } : {}) } },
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
        <h1 className="text-2xl font-semibold">Publicações</h1>
        <Link href={`/app/publicacoes/nova${company ? `?empresa=${company.id}` : ""}`}
          className="rounded-xl bg-brand font-semibold px-5 py-2 text-sm font-medium text-white hover:bg-brand-dark">
          Nova publicação
        </Link>
      </div>

      <Flash ok={sp.ok} erro={sp.erro} />

      {/* Filtros: empresa e rede */}
      <div className="mt-6 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-black/60">Empresa:</span>
        <Link href={href({ empresa: "todas" })} className={!company ? "font-semibold text-brand" : "hover:text-brand"}>Todas</Link>
        {companies.map((c) => (
          <Link key={c.id} href={href({ empresa: c.id })} className={company?.id === c.id ? "font-semibold text-brand" : "hover:text-brand"}>{c.name}</Link>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-black/60">Rede:</span>
        <Link href={href({ rede: undefined })} className={!platform ? "font-semibold text-brand" : "hover:text-brand"}>Todas</Link>
        {PLATFORMS.map((p) => (
          <Link key={p} href={href({ rede: p })} className={platform === p ? "font-semibold text-brand" : "hover:text-brand"}>{PLATFORM_LABEL[p]}</Link>
        ))}
      </div>

      <nav className="mt-6 flex gap-1 border-b border-black/10">
        {TABS.map((t) => (
          <Link key={t.id} href={href({ aba: t.id })}
            className={`-mb-px border-b-2 px-4 py-2 text-sm ${tab === t.id ? "border-brand font-semibold" : "border-transparent text-black/60 hover:text-ink"}`}>
            {t.label} <span className={`ml-1 rounded-full px-2 text-xs ${t.id === "erros" && counts.erros > 0 ? "bg-red-100 text-red-800" : "bg-black/5"}`}>{counts[t.id]}</span>
          </Link>
        ))}
      </nav>

      <div className="mt-4">
        {tab === "agendadas" && <Scheduled targetWhere={targetWhere} back={back} />}
        {tab === "publicadas" && <Published targetWhere={targetWhere} />}
        {tab === "erros" && <Failed targetWhere={targetWhere} back={back} />}
      </div>
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-black/15 bg-white p-8 text-center text-sm text-black/60">{children}</p>;
}

async function Scheduled({ targetWhere, back }: { targetWhere: Prisma.PostTargetWhereInput; back: string }) {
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
        return (
          <li key={p.id} className="rounded-2xl border border-black/10 bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">
                  {p.status === "PUBLISHING" ? "Publicando agora…" : formatDateTime(p.scheduledAt)}
                  <span className="ml-2 font-normal text-black/50">{p.company.name} · {p.media.kind === "VIDEO" ? "Vídeo" : "Foto"}</span>
                </p>
                <p className="mt-1 whitespace-pre-line text-sm text-black/80">{snippet(p.caption)}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {p.targets.map((t) => <Chip key={t.id} platform={t.socialAccount.platform} name={t.socialAccount.name} />)}
                </div>
                {retrying.map((t) => (
                  <p key={t.id} className="mt-2 text-xs text-amber-800">
                    {PLATFORM_LABEL[t.socialAccount.platform]} falhou ({t.error}). Nova tentativa automática em instantes.
                  </p>
                ))}
              </div>
              {p.status === "SCHEDULED" && (
                <div className="flex flex-col items-end gap-2">
                  <form action={rescheduleAction} className="flex items-center gap-1.5">
                    <input type="hidden" name="postId" value={p.id} />
                    <input type="hidden" name="back" value={back} />
                    <LocalDateTimeInput name="scheduledAt" defaultValue={p.scheduledAt.toISOString()} className={field} required />
                    <button className={btn}>Reagendar</button>
                  </form>
                  <form action={cancelAction}>
                    <input type="hidden" name="postId" value={p.id} />
                    <input type="hidden" name="back" value={back} />
                    <button className={`${btn} hover:border-red-600 hover:text-red-700`}>Cancelar</button>
                  </form>
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

async function Published({ targetWhere }: { targetWhere: Prisma.PostTargetWhereInput }) {
  const targets = await db.postTarget.findMany({
    where: { ...targetWhere, status: "PUBLISHED" },
    include: { socialAccount: true, post: { include: { company: true } } },
    orderBy: { publishedAt: "desc" },
    take: 200,
  });
  if (targets.length === 0) return <Empty>Nenhuma publicação concluída ainda.</Empty>;
  return (
    <ul className="divide-y divide-black/5 rounded-2xl border border-black/10 bg-white">
      {targets.map((t) => (
        <li key={t.id} className="flex flex-wrap items-center gap-3 p-4">
          <Chip platform={t.socialAccount.platform} name={t.socialAccount.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm">{snippet(t.captionOverride ?? t.post.caption)}</p>
            <p className="text-xs text-black/50">{t.post.company.name} · {t.publishedAt ? formatDateTime(t.publishedAt) : ""}{t.result ? ` · ${t.result}` : ""}</p>
          </div>
          {t.url
            ? <a href={t.url} target="_blank" rel="noreferrer" className={btn}>Ver post</a>
            : <span className="text-xs text-black/40">sem link</span>}
        </li>
      ))}
    </ul>
  );
}

async function Failed({ targetWhere, back }: { targetWhere: Prisma.PostTargetWhereInput; back: string }) {
  const targets = await db.postTarget.findMany({
    where: { ...targetWhere, status: "FAILED" },
    include: { socialAccount: true, post: { include: { company: true, targets: { select: { status: true } } } } },
    orderBy: { post: { scheduledAt: "desc" } },
    take: 200,
  });
  if (targets.length === 0) return <Empty>Nenhum erro. Tudo certo!</Empty>;
  return (
    <ul className="space-y-3">
      {targets.map((t) => {
        const canCancel = t.post.status !== "PUBLISHING" && !t.post.targets.some((x) => x.status === "PUBLISHED");
        return (
          <li key={t.id} className="rounded-2xl border border-red-200 bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Chip platform={t.socialAccount.platform} name={t.socialAccount.name} />
                  <span className="text-xs text-black/50">{t.post.company.name} · marcada para {formatDateTime(t.post.scheduledAt)} · {t.attempts} tentativa(s)</span>
                </div>
                <p className="mt-2 text-sm text-black/80">{snippet(t.captionOverride ?? t.post.caption)}</p>
                <p className="mt-2 rounded-lg bg-red-50 p-2 text-sm text-red-800"><strong>Motivo:</strong> {t.error ?? "desconhecido"}</p>
              </div>
              <div className="flex flex-col items-end gap-2">
                <form action={retryAction}>
                  <input type="hidden" name="postId" value={t.postId} />
                  <input type="hidden" name="targetId" value={t.id} />
                  <input type="hidden" name="back" value={back} />
                  <button disabled={t.post.status === "PUBLISHING"} className="rounded-xl bg-brand font-semibold px-4 py-1.5 text-xs font-medium text-white hover:bg-brand-dark disabled:opacity-50">Tentar de novo</button>
                </form>
                {canCancel && (
                  <form action={cancelAction}>
                    <input type="hidden" name="postId" value={t.postId} />
                    <input type="hidden" name="back" value={back} />
                    <button className={`${btn} hover:border-red-600 hover:text-red-700`}>Descartar</button>
                  </form>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
