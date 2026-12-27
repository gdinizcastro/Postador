import { adjustXCreditsAction, cancelXRechargeAdminAction } from "@/app/(pt)/admin/actions";
import { formatDateTime } from "@/lib/format";
import { formatBRL } from "@/lib/plans";
import { X_PACK } from "@/lib/x-credits-pack";
import { formatCredits, X_ENTRY_LABEL } from "@/lib/x-credits-shared";
import type { XCreditEntry, XCreditSubscription } from "@/generated/prisma/client";

const input = "rounded-xl border border-black/15 px-3 py-2 text-sm outline-none focus:border-brand";

// Créditos do X de uma conta, na tela do usuário: saldo, adicionar/remover, recarga e extrato.
export function XCreditsBox({ userId, ws }: { userId: string; ws: { id: string; xCredits: number; xCreditEntries: XCreditEntry[]; xCreditSubscription: XCreditSubscription | null } }) {
  const sub = ws.xCreditSubscription;
  const ids = <><input type="hidden" name="userId" value={userId} /><input type="hidden" name="workspaceId" value={ws.id} /></>;
  return (
    <div id="creditos-x" className="mt-5 scroll-mt-6 border-t border-black/5 pt-4">
      <h3 className="font-semibold">Créditos do X: {ws.xCredits.toLocaleString("pt-BR")}</h3>
      <form action={adjustXCreditsAction} className="mt-3 flex flex-wrap items-end gap-2">
        {ids}
        <label className="text-xs text-black/55">Créditos<input name="credits" type="number" min={1} step={1} required defaultValue={X_PACK.credits} className={`${input} mt-1 block w-28`} /></label>
        <label className="text-xs text-black/55">Motivo (só você vê)<input name="note" maxLength={200} className={`${input} mt-1 block w-48`} /></label>
        <button name="op" value="add" className="rounded-xl bg-night px-4 py-2 text-sm font-semibold text-white">Adicionar</button>
        <button name="op" value="remove" disabled={ws.xCredits === 0} className="rounded-xl border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-40">Remover</button>
      </form>
      {sub && sub.status !== "CANCELLED" && (
        <form action={cancelXRechargeAdminAction} className="mt-3 flex flex-wrap items-center gap-3 text-sm">
          {ids}
          <span>Recarga mensal {sub.status === "AUTHORIZED" ? "ativa" : sub.status === "PAUSED" ? "com pagamento recusado" : "aguardando pagamento"}: {formatCredits(sub.credits)} por {formatBRL(sub.amountCents / 100)}</span>
          <button className="font-semibold text-red-700 hover:underline">Cancelar recarga</button>
        </form>
      )}
      {ws.xCreditEntries.length > 0 && (
        <ul className="mt-3 divide-y divide-black/5 text-xs text-black/65">
          {ws.xCreditEntries.map((e) => (
            <li key={e.id} className="flex justify-between gap-3 py-1.5">
              <span className="min-w-0 truncate">{formatDateTime(e.createdAt)} · {X_ENTRY_LABEL[e.kind]}{e.note ? ` · ${e.note}` : ""}</span>
              <strong className={e.delta > 0 ? "text-emerald-700" : ""}>{e.delta > 0 ? "+" : ""}{e.delta.toLocaleString("pt-BR")}</strong>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
