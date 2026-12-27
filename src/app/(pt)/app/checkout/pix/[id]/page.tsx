import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PixWaiting } from "@/components/billing/PixWaiting";
import { IconLock } from "@/components/site/icons";
import { db } from "@/lib/db";
import { cycleSlug, formatBRL, tierSlug, TIERS } from "@/lib/plans";
import { requireWorkspace } from "@/lib/session";
import { withQuery } from "@/lib/action-result";
import { formatCredits } from "@/lib/x-credits-shared";

export const metadata = { title: "Pagar com Pix" };

const fmtTime = (d: Date) =>
  d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

const STEPS = [
  "Abra o app do seu banco e escolha pagar com Pix.",
  "Escaneie o QR Code ou cole o código copia e cola.",
  "Confirme o pagamento. Esta página atualiza sozinha.",
];

// Tela do QR Code de uma cobrança Pix (1 mês ou 12 meses do plano escolhido).
export default async function PixPage({ params }: PageProps<"/app/checkout/pix/[id]">) {
  const { id } = await params;
  const { workspace } = await requireWorkspace();
  const pix = await db.pixPayment.findFirst({ where: { id, workspaceId: workspace.id } });
  if (!pix) notFound();
  // Compra de créditos do X usa a mesma tela, mas volta para Créditos do X.
  const credits = pix.xCredits > 0 ? formatCredits(pix.xCredits) : null;
  const doneUrl = credits ? withQuery("/app/plano/creditos-x", { ok: `Pagamento confirmado: ${credits} do X na sua conta.` }) : "/app/obrigado?pix=1";
  if (pix.status === "APPROVED") redirect(doneUrl);
  const expired = pix.status !== "PENDING" || pix.expiresAt < new Date();
  const label = TIERS[pix.tier].label;
  const period = pix.months === 12 ? "12 meses (anual)" : `${pix.months} ${pix.months === 1 ? "mês" : "meses"}`;
  const back = credits ? "/app/plano/creditos-x" : `/app/checkout?metodo=pix&plano=${tierSlug(pix.tier)}&ciclo=${cycleSlug(pix.months === 12 ? "YEARLY" : "MONTHLY")}`;

  return (
    <div className="max-w-4xl">
      <Link href={back} className="text-sm text-black/55 hover:text-black">← Voltar</Link>
      <h1 className="mt-3 text-2xl font-semibold">Pagar com Pix</h1>

      <div className="mt-6 grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <section className="rounded-3xl border border-black/10 bg-white p-6 text-center md:p-8">
          <p className="text-sm text-black/60">Postador.site {credits ? `· ${credits} do X` : `${label} · ${period}`}</p>
          <p className="mt-1 text-4xl font-black tracking-tight">{formatBRL(pix.amountCents / 100)}</p>
          {expired ? (
            <div className="mx-auto mt-6 flex aspect-square w-full max-w-[260px] items-center justify-center rounded-2xl bg-paper p-6 text-sm text-black/55">
              Este QR Code expirou.
            </div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- imagem gerada pelo Mercado Pago (base64)
            <img src={`data:image/png;base64,${pix.qrCodeBase64}`} alt="QR Code do Pix" className="mx-auto mt-6 aspect-square w-full max-w-[260px] rounded-2xl border border-black/10 p-2 [image-rendering:pixelated]" />
          )}
          <p className="mt-4 text-sm text-black/60">
            {expired ? "Gere um novo Pix para pagar." : <>Válido até <strong className="text-black">{fmtTime(pix.expiresAt)}</strong></>}
          </p>
        </section>

        <section className="rounded-3xl border border-black/10 bg-white p-6 md:p-8">
          <h2 className="flex items-center gap-2 text-lg font-bold"><IconLock className="size-4 text-emerald-600" /> Pagamento seguro pelo Mercado Pago</h2>
          <ol className="mt-4 space-y-3">
            {STEPS.map((s, i) => (
              <li key={s} className="flex gap-3 text-sm">
                <span className="flex size-6 flex-none items-center justify-center rounded-full bg-brand text-xs font-bold text-white">{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
          <div className="mt-6">
            {expired ? (
              <Link href={back} className="cta block rounded-xl bg-brand py-3 text-center font-bold text-white hover:bg-brand-dark">Gerar um novo Pix</Link>
            ) : (
              <PixWaiting pixId={pix.id} code={pix.qrCode} expiresAt={pix.expiresAt.toISOString()} doneUrl={doneUrl} renewUrl={back} />
            )}
          </div>
          <p className="mt-6 text-xs leading-relaxed text-black/50">
            {credits ? `O Pix compra ${credits} do X, que não vencem. ` : `O Pix paga ${period} de ${label} e não renova sozinho. 3 dias antes de vencer, mandamos um e-mail para você renovar. `}
            Se o pagamento não aparecer em alguns minutos, ele é conferido de novo automaticamente.
          </p>
        </section>
      </div>
    </div>
  );
}
