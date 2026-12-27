import Link from "next/link";
import { redirect } from "next/navigation";
import { AppIcon } from "@/components/Logo";
import { IconCalendar, IconCheck, IconLink, IconPlane } from "@/components/site/icons";
import { refreshPendingSubscription } from "@/lib/billing";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { CYCLE_LABEL, formatBRL, priceOf, TIERS } from "@/lib/plans";
import { requireWorkspace } from "@/lib/session";

export const metadata = { title: "Obrigado pela compra" };

const fmt = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

const NEXT_STEPS = [
  { href: "/app/contas", t: "Conecte suas redes", d: "Ligue Instagram, Facebook, TikTok e as outras redes de cada empresa.", Icon: IconLink, color: "#0A6CF0", bg: "#EEF5FF" },
  { href: "/app/publicacoes/nova", t: "Crie a primeira publicação", d: "Envie a foto ou o vídeo uma vez e publique em todas as redes.", Icon: IconPlane, color: "#14915A", bg: "#ECF9F2" },
  { href: "/app/calendario", t: "Planeje o mês", d: "Agende a semana ou o mês inteiro e acompanhe tudo no calendário.", Icon: IconCalendar, color: "#E8590C", bg: "#FFF3EB" },
];

// Página de agradecimento depois do checkout (cartão no site ou volta da página do Mercado Pago).
export default async function ObrigadoPage({ searchParams }: PageProps<"/app/obrigado">) {
  const viaPix = (await searchParams).pix === "1";
  const ctx = await requireWorkspace();
  // Quem volta do Mercado Pago pode chegar antes do aviso (webhook): confere direto na API.
  const refreshed = await refreshPendingSubscription(ctx.workspace.id);
  const ws = refreshed ? await db.workspace.findUniqueOrThrow({ where: { id: ctx.workspace.id } }) : ctx.workspace;
  const plan = ws.plan;
  const sub = await db.subscription.findUnique({ where: { workspaceId: ctx.workspace.id } });
  const pixUntil = ctx.workspace.pixPaidUntil;
  if (!sub && !pixUntil) redirect("/app/plano");

  const paidByPix = viaPix || (sub?.status !== "AUTHORIZED" && !!pixUntil);
  const confirmed = plan === "PRO" && (paidByPix ? !!pixUntil && pixUntil > new Date() : sub?.status === "AUTHORIZED");
  // Pix: o último pagamento aprovado diz o plano e o período; cartão: a assinatura.
  const lastPix = paidByPix
    ? await db.pixPayment.findFirst({ where: { workspaceId: ws.id, status: "APPROVED", xCredits: 0 }, orderBy: { paidAt: "desc" } })
    : null;
  const tier = paidByPix ? (lastPix?.tier ?? ws.tier) : (sub?.tier ?? ws.tier);
  const cycle = paidByPix ? (lastPix?.months === 12 ? "YEARLY" : "MONTHLY") : (sub?.cycle ?? "MONTHLY");
  const pro = TIERS[tier];
  const amount = paidByPix && lastPix ? lastPix.amountCents / 100 : priceOf(tier, cycle);
  const firstName = ctx.user.name?.split(" ")[0];

  return (
    <div className="max-w-4xl">
      <section className="bg-dots relative overflow-hidden rounded-3xl px-6 py-12 text-center text-white md:px-12 md:py-16">
        <div aria-hidden className="pointer-events-none absolute -right-32 -top-40 size-[460px] rounded-full bg-[radial-gradient(circle,rgba(10,108,240,.45),rgba(10,108,240,0)_65%)]" />
        <div aria-hidden className="pointer-events-none absolute -bottom-48 -left-32 size-[420px] rounded-full bg-[radial-gradient(circle,rgba(61,220,132,.22),rgba(61,220,132,0)_65%)]" />
        <div className="relative">
          <div className="anim-bob mx-auto flex size-24 items-center justify-center rounded-[28px] bg-white shadow-[0_18px_50px_rgba(10,108,240,.45)]">
            <AppIcon size={84} />
          </div>
          {confirmed ? (
            <>
              <p className="mt-8 inline-flex items-center gap-2 rounded-full bg-go/15 px-4 py-1.5 text-sm font-bold text-go">
                <IconCheck className="size-4" /> Pagamento aprovado
              </p>
              <h1 className="mt-4 text-4xl font-black tracking-tight md:text-5xl">
                Obrigado pela compra{firstName ? `, ${firstName}` : ""}!
              </h1>
              <p className="mx-auto mt-4 max-w-xl text-lg text-white/75">
                Seu plano <strong className="text-white">{pro.label}</strong> já está ativo. Agora é só conectar as redes e deixar o Postador publicar por você.
              </p>
            </>
          ) : (
            <>
              <p className="mt-8 inline-flex items-center gap-2 rounded-full bg-amber-300/15 px-4 py-1.5 text-sm font-bold text-amber-200">
                Aguardando confirmação
              </p>
              <h1 className="mt-4 text-4xl font-black tracking-tight md:text-5xl">Obrigado pela compra!</h1>
              <p className="mx-auto mt-4 max-w-xl text-lg text-white/75">
                Recebemos seu pedido. Assim que o Mercado Pago confirmar o pagamento, o {pro.label} é liberado sozinho (costuma levar poucos minutos). Atualize esta página para ver.
              </p>
            </>
          )}
          <div className="mt-9 flex flex-wrap justify-center gap-4">
            <Link href="/app/publicacoes/nova" className="cta anim-pulse rounded-2xl bg-brand px-8 py-4 text-lg font-black tracking-wide text-white hover:bg-brand-dark">CRIAR PUBLICAÇÃO</Link>
            <Link href="/app" className="rounded-2xl border border-white/25 px-8 py-4 text-lg font-semibold text-white hover:bg-white/10">Ir para o painel</Link>
          </div>
        </div>
      </section>

      <section className="mt-6 grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="rounded-3xl border border-black/10 bg-white p-6">
          <h2 className="text-lg font-bold">Resumo</h2>
          <dl className="mt-3 divide-y divide-black/5 text-sm">
            <div className="flex justify-between gap-4 py-2.5"><dt className="text-black/60">Plano</dt><dd className="font-medium">{pro.label} {CYCLE_LABEL[cycle]}</dd></div>
            <div className="flex justify-between gap-4 py-2.5"><dt className="text-black/60">Valor</dt><dd className="font-medium">{formatBRL(amount)}{paidByPix ? "" : cycle === "YEARLY" ? "/ano" : "/mês"}</dd></div>
            <div className="flex justify-between gap-4 py-2.5"><dt className="text-black/60">Forma de pagamento</dt><dd className="font-medium">{paidByPix ? "Pix" : "Cartão de crédito"}</dd></div>
            {confirmed && paidByPix && pixUntil && (
              <div className="flex justify-between gap-4 py-2.5"><dt className="text-black/60">Pago até</dt><dd className="font-medium">{fmt(pixUntil)}</dd></div>
            )}
            {confirmed && !paidByPix && sub?.currentPeriodEnd && (
              <div className="flex justify-between gap-4 py-2.5"><dt className="text-black/60">Próxima cobrança</dt><dd className="font-medium">{fmt(sub.currentPeriodEnd)}</dd></div>
            )}
            {!paidByPix && <div className="flex justify-between gap-4 py-2.5"><dt className="text-black/60">Nome na fatura</dt><dd className="font-medium">{env.MERCADOPAGO_STATEMENT_NAME}</dd></div>}
            <div className="flex justify-between gap-4 py-2.5"><dt className="text-black/60">Recibo enviado para</dt><dd className="font-medium">{ctx.user.email}</dd></div>
          </dl>
          <p className="mt-3 text-xs leading-relaxed text-black/50">
            {paidByPix
              ? <>O Pix não renova sozinho: 3 dias antes de vencer, mandamos um e-mail para você renovar. Acompanhe em <Link href="/app/conta" className="underline">Meus dados</Link>.</>
              : <>Sem fidelidade: gerencie ou cancele quando quiser em <Link href="/app/conta" className="underline">Meus dados</Link>.</>}
          </p>
        </div>

        <div className="rounded-3xl border border-black/10 bg-white p-6">
          <h2 className="text-lg font-bold">Próximos passos</h2>
          <ul className="mt-3 space-y-3">
            {NEXT_STEPS.map(({ href, t, d, Icon, color, bg }) => (
              <li key={href}>
                <Link href={href} className="lift flex items-start gap-4 rounded-2xl border border-black/5 p-4">
                  <span className="flex size-11 flex-none items-center justify-center rounded-xl" style={{ background: bg, color }}><Icon className="size-5" /></span>
                  <span>
                    <span className="block font-bold">{t}</span>
                    <span className="block text-sm text-black/60">{d}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
