import Link from "next/link";
import { notFound } from "next/navigation";
import { Flash } from "@/components/Flash";
import { AdminError, getUserDetail, isAdminEmail } from "@/lib/admin";
import { requireAdmin } from "@/lib/admin-session";
import { AutomationBox } from "@/components/admin/AutomationBox";
import { XCreditsBox } from "@/components/admin/XCreditsBox";
import { formatDateTime } from "@/lib/format";
import { limitsOf } from "@/lib/plans";
import { cancelSubscriptionAction, deleteUserAction, impersonateAction, resetTwoFactorAction, sendResetLinkAction, setActiveAction, setPlanAction } from "../../actions";

export const metadata = { title: "Usuário" };
export const dynamic = "force-dynamic";

const input = "rounded-xl border border-black/15 px-3 py-2 text-sm outline-none focus:border-brand";
const box = "rounded-2xl border border-black/10 bg-white p-5";
const day = (d: Date | null | undefined) => (d ? formatDateTime(d).slice(0, 10) : "—");
const SUB_LABEL = { PENDING: "aguardando pagamento", AUTHORIZED: "ativa", PAUSED: "pausada", CANCELLED: "cancelada" } as const;

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { user: admin } = await requireAdmin();
  const { id } = await params;
  const { ok, erro } = await searchParams;
  const u = await getUserDetail(id).catch((e) => { if (e instanceof AdminError) notFound(); throw e; });
  const self = u.id === admin.id;
  return (
    <div>
      <Link href="/admin/usuarios" className="text-sm text-black/55 hover:text-brand">← Usuários</Link>
      <h1 className="mt-2 text-2xl font-bold">{u.name || "(sem nome)"}</h1>
      <p className="text-black/60">{u.email}{isAdminEmail(u.email) && " · administrador"}</p>
      <Flash ok={ok} erro={erro} />

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <div className={box}>
          <h2 className="font-semibold">Acesso</h2>
          <dl className="mt-3 grid grid-cols-2 gap-y-1.5 text-sm">
            <dt className="text-black/55">Situação</dt><dd>{u.banned ? <span className="font-semibold text-red-700">Suspenso</span> : "Ativo"}</dd>
            <dt className="text-black/55">Cadastro</dt><dd>{formatDateTime(u.createdAt)}</dd>
            <dt className="text-black/55">Entra com</dt><dd>{u.accounts.map((a) => (a.providerId === "credential" ? "senha" : a.providerId)).join(", ") || "—"}</dd>
            <dt className="text-black/55">Duas etapas</dt><dd>{u.twoFactorEnabled ? "ativa" : "não"}</dd>
            <dt className="text-black/55">Último acesso</dt><dd>{u.sessions[0] ? formatDateTime(u.sessions[0].updatedAt) : "—"}</dd>
          </dl>
          {!self && !isAdminEmail(u.email) && (
            <div className="mt-4 flex flex-col gap-2">
              <form action={impersonateAction}>
                <input type="hidden" name="userId" value={u.id} />
                <button disabled={!!u.banned} className="w-full rounded-xl bg-ink py-2 text-sm font-semibold text-white hover:bg-black disabled:opacity-40">Acessar conta do usuário</button>
              </form>
              <form action={sendResetLinkAction}>
                <input type="hidden" name="userId" value={u.id} />
                <button className="w-full rounded-xl border border-black/15 py-2 text-sm font-semibold hover:border-brand hover:text-brand">Enviar link para nova senha</button>
              </form>
              <p className="text-xs text-black/50">
                Acessar abre o painel dele por até 1 hora, com uma faixa para voltar; fica registrado. O link de senha chega no e-mail dele e vale 1 hora.
              </p>
              {u.twoFactorEnabled && (
                <details className="rounded-xl border border-black/15 px-3 py-2">
                  <summary className="cursor-pointer text-sm font-semibold">Desligar duas etapas</summary>
                  <form action={resetTwoFactorAction} className="mt-2 flex flex-col gap-2">
                    <input type="hidden" name="userId" value={u.id} />
                    <p className="text-xs text-black/50">Para quem perdeu o celular e os códigos de reserva. Depois, ele entra só com e-mail e senha e pode ativar de novo em Meus dados. Fica registrado.</p>
                    <label className="flex items-start gap-2 text-xs">
                      <input type="checkbox" name="confirmo" required className="mt-0.5" /> Confirmei que o pedido veio do dono da conta
                    </label>
                    <button className="w-full rounded-xl border border-red-300 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">Desligar</button>
                  </form>
                </details>
              )}
            </div>
          )}
          {!self && (
            <form action={setActiveAction} className="mt-4">
              <input type="hidden" name="userId" value={u.id} />
              <input type="hidden" name="active" value={u.banned ? "1" : "0"} />
              <button className={`w-full rounded-xl py-2 text-sm font-semibold ${u.banned ? "bg-emerald-600 text-white" : "border border-red-300 text-red-700 hover:bg-red-50"}`}>
                {u.banned ? "Reativar conta" : "Suspender conta (congelar)"}
              </button>
              {!u.banned && <p className="mt-2 text-xs text-black/50">Suspensa, a conta fica congelada: ele não consegue entrar, nada é publicado (os agendados ficam retidos) e nenhum dado é apagado. Dá para reativar quando quiser.</p>}
            </form>
          )}
        </div>

        {u.memberships.map(({ workspace: ws, role }) => (
          <div key={ws.id} className={`${box} lg:col-span-2`}>
            <h2 className="font-semibold">{ws.name} <span className="text-sm font-normal text-black/50">({role === "OWNER" ? "dono" : "membro"})</span></h2>
            <dl className="mt-3 grid grid-cols-2 gap-y-1.5 text-sm sm:grid-cols-4">
              <dt className="text-black/55">Plano</dt><dd className="font-semibold">{limitsOf(ws).label}</dd>
              <dt className="text-black/55">Teste até</dt><dd>{day(ws.trialEndsAt)}</dd>
              <dt className="text-black/55">Cartão</dt><dd>{ws.subscription ? `${SUB_LABEL[ws.subscription.status]}${ws.subscription.cardLastFour ? ` · final ${ws.subscription.cardLastFour}` : ""}` : "—"}</dd>
              <dt className="text-black/55">Pago até</dt><dd>{day(ws.subscription?.currentPeriodEnd ?? ws.pixPaidUntil)}</dd>
              <dt className="text-black/55">Pix pago até</dt><dd>{day(ws.pixPaidUntil)}</dd>
              <dt className="text-black/55">Empresas</dt><dd>{ws.companies.length}</dd>
            </dl>
            {ws.companies.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-2 text-xs">
                {ws.companies.map((c) => <li key={c.id} className="rounded-full bg-black/5 px-3 py-1">{c.name} · {c._count.accounts} rede(s) · {c._count.posts} post(s)</li>)}
              </ul>
            )}

            <form action={setPlanAction} className="mt-5 flex flex-wrap items-end gap-2 border-t border-black/5 pt-4">
              <input type="hidden" name="userId" value={u.id} />
              <input type="hidden" name="workspaceId" value={ws.id} />
              <label className="text-xs text-black/55">Mudar plano
                <select name="plan" defaultValue={ws.plan === "PRO" && ws.tier !== "PRO" ? ws.tier : ws.plan} className={`${input} mt-1 block`}>
                  <option value="TRIAL">Teste grátis</option>
                  <option value="PRO">Pro (liberado à mão)</option>
                  <option value="PRO_AI">Pro + IA (liberado à mão)</option>
                  <option value="AGENCY">Agência (liberado à mão)</option>
                  <option value="FREE">Grátis</option>
                  <option value="INACTIVE">Sem plano</option>
                </select>
              </label>
              <label className="text-xs text-black/55">Até (teste ou Pro)
                <input name="until" type="date" className={`${input} mt-1 block`} />
              </label>
              <button className="rounded-xl bg-night px-4 py-2 text-sm font-semibold text-white">Salvar</button>
              <p className="w-full text-xs text-black/50">Teste sem data = 14 dias. Pro à mão precisa de data e não manda e-mail de renovação. Sem plano: posts ficam retidos, nada é apagado.</p>
            </form>
            {ws.subscription && ws.subscription.status !== "CANCELLED" && (
              <form action={cancelSubscriptionAction} className="mt-3">
                <input type="hidden" name="userId" value={u.id} />
                <input type="hidden" name="workspaceId" value={ws.id} />
                <button className="text-sm font-semibold text-red-700 hover:underline">Cancelar assinatura no Mercado Pago</button>
              </form>
            )}
            <XCreditsBox userId={u.id} ws={ws} />
            <AutomationBox userId={u.id} ws={ws} />
            {ws.pixPayments.length > 0 && (
              <p className="mt-3 text-xs text-black/50">Pix: {ws.pixPayments.map((p) => `${day(p.createdAt)} ${p.status.toLowerCase()}${p.xCredits ? " (créditos do X)" : ""}`).join(" · ")}</p>
            )}
          </div>
        ))}
      </div>

      {!self && (
        <details className="mt-8 max-w-xl rounded-2xl border border-red-200 bg-red-50/50 p-5">
          <summary className="cursor-pointer font-semibold text-red-800">Apagar usuário</summary>
          <p className="mt-2 text-sm text-red-900/80">
            Apaga a conta e tudo do workspace dela: empresas, redes conectadas, posts e mídias. Cancela a assinatura no Mercado Pago. <strong>Não tem volta.</strong>
          </p>
          <form action={deleteUserAction} className="mt-3 flex flex-col gap-2">
            <input type="hidden" name="userId" value={u.id} />
            <input name="confirm" required placeholder={`Digite ${u.email} para confirmar`} className={input} autoComplete="off" />
            <button className="rounded-xl bg-red-600 py-2 text-sm font-semibold text-white hover:bg-red-700">Apagar para sempre</button>
          </form>
        </details>
      )}
    </div>
  );
}
