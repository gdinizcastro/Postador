import Link from "next/link";
import { PlatformIcon } from "@/components/PlatformIcon";
import { X_ENABLED } from "@/lib/features";
import { formatBRL } from "@/lib/plans";
import { X_PACK } from "@/lib/x-credits-pack";
import { X_LINK_POST_CREDITS, X_POST_CREDITS } from "@/lib/x-credits-shared";

const n = (v: number) => v.toLocaleString("pt-BR");

// Quanto custa publicar no X (usado nos planos e na página "Entenda essa cobrança").
export function XCreditsTable() {
  return (
    <div className="overflow-x-auto rounded-2xl border border-black/10 bg-white text-ink">
      <table className="w-full text-left text-[13px] sm:text-[15px]">
        <thead className="bg-paper text-xs text-black/60 sm:text-sm">
          <tr><th className="px-3 py-3 sm:px-5 font-semibold">No X</th><th className="px-3 py-3 sm:px-5 font-semibold">Usa</th><th className="px-3 py-3 sm:px-5 font-semibold">{n(X_PACK.credits)} créditos dão para</th><th className="px-3 py-3 sm:px-5 font-semibold">Cada um sai por</th></tr>
        </thead>
        <tbody>
          {[{ t: "Post comum", c: X_POST_CREDITS }, { t: "Post com link", c: X_LINK_POST_CREDITS }].map(({ t, c }) => (
            <tr key={t} className="border-t border-black/5">
              <td className="px-3 py-3.5 sm:px-5 font-medium">{t}</td>
              <td className="px-3 py-3.5 sm:px-5">{c} créditos</td>
              <td className="px-3 py-3.5 sm:px-5">{n(Math.floor(X_PACK.credits / c))} posts</td>
              <td className="px-3 py-3.5 sm:px-5">{formatBRL((X_PACK.priceBRL / X_PACK.credits) * c)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Faixa abaixo dos planos: o X é cobrado à parte. Some enquanto o X estiver desligado.
export function XCreditsPricing() {
  if (!X_ENABLED) return null;
  return (
    <section id="creditos-x" className="scroll-mt-6 bg-paper">
      <div className="mx-auto max-w-4xl px-6 py-16">
        <div className="flex flex-wrap items-center gap-3">
          <PlatformIcon platform="X" size="lg" />
          <h2 className="text-3xl font-black tracking-tight">X (Twitter): créditos à parte</h2>
        </div>
        <p className="mt-4 text-lg text-black/70">
          O X é a única rede do Postador.site que nos cobra por cada post enviado. Por isso ele não está incluído nos planos:
          quem quer publicar lá compra um pacote de <strong>{n(X_PACK.credits)} créditos por {formatBRL(X_PACK.priceBRL)}</strong>, só se quiser.
        </p>
        <div className="mt-6"><XCreditsTable /></div>
        <p className="mt-4 text-[15px] text-black/65">
          Compre quando precisar ou ative a recarga mensal. Os créditos não vencem e as outras redes continuam incluídas no plano.{" "}
          <Link href="/entenda-cobranca-x" className="font-semibold text-brand underline">Entenda essa cobrança</Link>
        </p>
      </div>
    </section>
  );
}
