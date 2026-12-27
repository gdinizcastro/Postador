import { Flash } from "@/components/Flash";
import { Logo } from "@/components/Logo";
import { PlatformIcon } from "@/components/PlatformIcon";
import { findApproval } from "@/lib/approvals";
import { formatDateTime, PLATFORM_LABEL } from "@/lib/format";
import { decideAction } from "./actions";

export const metadata = { title: "Aprovar post", robots: { index: false, follow: false } };

const STATUS: Record<string, string> = {
  APPROVED: "Aprovado",
  CHANGES_REQUESTED: "Ajuste pedido",
  PENDING: "Esperando sua aprovação",
};

// Página do cliente da agência: vê a prévia do post e aprova ou pede ajuste, sem login.
export default async function AprovarPage({ params, searchParams }: PageProps<"/aprovar/[token]">) {
  const { token } = await params;
  const sp = await searchParams;
  const ap = await findApproval(token);
  const shell = (children: React.ReactNode) => (
    <main className="bg-dots flex flex-1 flex-col items-center px-5 py-10">
      <Logo onDark />
      <div className="mt-8 w-full max-w-xl rounded-3xl bg-white p-6 shadow-[0_30px_60px_rgba(0,0,0,.35)] md:p-8">{children}</div>
    </main>
  );
  if (!ap)
    return shell(<>
      <h1 className="text-2xl font-semibold">Link indisponível</h1>
      <p className="mt-3 text-sm text-black/65">Este link de aprovação não vale mais (o post pode ter sido alterado ou cancelado). Peça um novo à agência.</p>
    </>);
  const post = ap.post;
  const published = post.status === "DONE" || post.status === "PARTIAL" || post.status === "PUBLISHING";
  const held = post.status === "FAILED";
  const media = post.media.expiredAt ? null : `/media/${post.media.fileName}`;
  const overrides = post.targets.filter((t) => t.captionOverride);
  const commented = post.targets.filter((t) => t.firstComment); // o texto é o mesmo em todas

  return shell(<>
    <p className="text-sm text-black/55">{post.company.workspace.name} pediu sua aprovação</p>
    <h1 className="mt-1 text-2xl font-black tracking-tight">Post de {post.company.name}</h1>
    <p className="mt-1 text-sm text-black/65">Marcado para <strong>{formatDateTime(post.scheduledAt)}</strong> · {STATUS[post.approvalStatus] ?? ""}</p>
    <Flash ok={sp.ok} erro={sp.erro} />

    <div className="mt-5 overflow-hidden rounded-2xl border border-black/10 bg-paper">
      {media && (post.media.kind === "VIDEO"
        ? <video src={media} controls playsInline className="max-h-[70vh] w-full bg-black object-contain" />
        // eslint-disable-next-line @next/next/no-img-element -- mídia do post servida por /media
        : <img src={media} alt="Imagem do post" className="max-h-[70vh] w-full object-contain" />)}
      <p className="whitespace-pre-wrap p-4 text-[15px] leading-relaxed">{post.caption}</p>
    </div>
    {overrides.map((t) => (
      <div key={t.id} className="mt-3 rounded-2xl border border-black/10 p-4">
        <p className="text-xs font-semibold text-black/55">Legenda própria no {PLATFORM_LABEL[t.socialAccount.platform]}</p>
        <p className="mt-1 whitespace-pre-wrap text-sm">{t.captionOverride}</p>
      </div>
    ))}
    {commented.length > 0 && (
      <div className="mt-3 rounded-2xl border border-black/10 p-4">
        <p className="text-xs font-semibold text-black/55">Primeiro comentário, feito pela sua conta: {[...new Set(commented.map((t) => PLATFORM_LABEL[t.socialAccount.platform]))].join(", ")}</p>
        <p className="mt-1 whitespace-pre-wrap text-sm">{commented[0].firstComment}</p>
      </div>
    )}
    <div className="mt-4 flex flex-wrap gap-2">
      {post.targets.map((t) => (
        <span key={t.id} className="inline-flex items-center gap-1.5 rounded-full bg-black/5 px-2.5 py-1 text-xs">
          <PlatformIcon platform={t.socialAccount.platform} size="xs" /> {t.socialAccount.name}
        </span>
      ))}
    </div>

    {published ? (
      <p className="mt-6 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">Este post já foi publicado.</p>
    ) : (
      <div className="mt-6 space-y-4">
        {held && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">O horário marcado passou sem aprovação e o post não saiu. Se aprovar agora, a agência escolhe a nova data.</p>}
        <form action={decideAction}>
          <input type="hidden" name="token" value={token} />
          <input type="hidden" name="decision" value="APPROVE" />
          <button className="cta w-full rounded-xl bg-brand py-3.5 text-lg font-bold text-white hover:bg-brand-dark">
            {post.approvalStatus === "APPROVED" ? "Aprovado ✓ (aprovar de novo)" : "Aprovar"}
          </button>
        </form>
        <details className="rounded-2xl border border-black/10 p-4" open={post.approvalStatus === "CHANGES_REQUESTED" ? undefined : false}>
          <summary className="cursor-pointer font-semibold">Pedir ajuste</summary>
          <form action={decideAction} className="mt-3 flex flex-col gap-3">
            <input type="hidden" name="token" value={token} />
            <input type="hidden" name="decision" value="CHANGES" />
            <textarea name="note" required maxLength={1000} rows={4} placeholder="O que precisa mudar?"
              className="w-full rounded-lg border border-black/15 px-3 py-2 outline-none focus:border-brand" />
            <button className="self-start rounded-xl border border-black/15 px-5 py-2.5 font-semibold hover:border-brand hover:text-brand">Enviar pedido de ajuste</button>
          </form>
        </details>
      </div>
    )}
    <p className="mt-6 text-center text-xs text-black/45">Enviado pelo Postador.site em nome de {post.company.workspace.name}.</p>
  </>);
}
