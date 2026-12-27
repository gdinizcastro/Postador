import Link from "next/link";
import { Flash } from "@/components/Flash";
import { db } from "@/lib/db";
import { PlatformIcon } from "@/components/PlatformIcon";
import { IconPlus } from "@/components/site/icons";
import { limitsOf } from "@/lib/plans";
import { companyWhere, getActiveCompany, requireWorkspace } from "@/lib/session";
import { can } from "@/lib/team-shared";
import { addApproverAction, createCompanyAction, deleteCompanyAction, removeApproverAction, renameCompanyAction, setApprovalAction } from "./actions";

export const metadata = { title: "Empresas" };

const input = "w-full rounded-lg border border-black/15 px-3 py-2 outline-none focus:border-brand";

export default async function EmpresasPage({ searchParams }: PageProps<"/app/empresas">) {
  const ctx = await requireWorkspace();
  const { workspace, role } = ctx;
  const manage = can(role, "companies");
  const sp = await searchParams;
  const [companies, active, accounts] = await Promise.all([
    db.company.findMany({ where: companyWhere(ctx), orderBy: { createdAt: "asc" }, include: { _count: { select: { accounts: true } }, approvers: { orderBy: { createdAt: "asc" } } } }),
    getActiveCompany(ctx),
    db.socialAccount.findMany({ where: { company: companyWhere(ctx) }, select: { companyId: true, platform: true }, orderBy: { platform: "asc" } }),
  ]);
  const plan = limitsOf(workspace);
  const total = await db.company.count({ where: { workspaceId: workspace.id } });
  const atLimit = total >= plan.maxCompanies;

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-black tracking-tight">Empresas</h1>
      <p className="mt-1 text-sm text-black/60">
        Cada empresa tem as próprias contas de rede e publicações. {total} de {plan.maxCompanies} no plano {plan.label}.
      </p>
      {sp.primeira && companies.length === 0 && (
        <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm">Crie sua primeira empresa para conectar as redes sociais.</p>
      )}
      <Flash ok={sp.ok} erro={sp.erro} />

      {manage && <section className="mt-6 rounded-2xl border border-black/10 bg-white p-5">
        <h2 className="flex items-center gap-2 font-bold"><IconPlus className="size-4 text-brand" /> Nova empresa</h2>
        {atLimit ? (
          <p className="mt-2 text-sm text-black/60">
            Você chegou ao limite do plano {plan.label}. <Link href="/app/plano" className="text-brand">Fazer upgrade</Link>
          </p>
        ) : (
          <form action={createCompanyAction} className="mt-3 flex gap-3">
            <input name="name" required minLength={2} maxLength={80} placeholder="Ex.: Padaria da Ana" className={input} />
            <button className="shrink-0 rounded-xl bg-brand font-semibold px-5 py-2 font-medium text-white hover:bg-brand-dark">Criar</button>
          </form>
        )}
      </section>}

      <ul className="mt-6 flex flex-col gap-3">
        {companies.map((c) => (
          <li key={c.id} className="rounded-2xl border border-black/10 bg-white p-5">
            <div className="flex items-center justify-between gap-4">
              <div className="flex min-w-0 items-center gap-4">
                <span className="flex size-12 flex-none items-center justify-center rounded-2xl bg-night text-lg font-black text-white">{c.name.slice(0, 1).toUpperCase()}</span>
                <div className="min-w-0">
                  <p className="font-semibold">
                    {c.name}
                    {c.id === active?.id && <span className="ml-2 rounded-full bg-brand-soft px-2 py-0.5 text-xs font-semibold text-brand-dark">ativa</span>}
                  </p>
                  <div className="mt-1 flex items-center gap-2">
                    {c._count.accounts === 0
                      ? <span className="text-sm text-black/55">Nenhuma rede conectada</span>
                      : (
                        <span className="flex gap-1">
                          {accounts.filter((a) => a.companyId === c.id).map((a, i) => <PlatformIcon key={i} platform={a.platform} size="xs" className="size-6!" />)}
                        </span>
                      )}
                  </div>
                </div>
              </div>
              {c.id === active?.id && (
                <Link href="/app/contas" className="flex-none rounded-lg border border-black/15 px-3 py-1.5 text-sm font-semibold hover:border-brand hover:text-brand">Gerenciar contas</Link>
              )}
            </div>
            {c.approvalEnabled && plan.approvals && (
              <p className="mt-3 text-xs text-black/55">Aprovação do cliente ligada: {c.approvers.map((a) => a.name).join(", ")}.</p>
            )}
            {manage && plan.approvals && (
              <details className="mt-3 text-sm">
                <summary className="cursor-pointer text-black/60 hover:text-brand">Aprovação do cliente</summary>
                <div className="mt-3 space-y-3 rounded-lg bg-paper p-3">
                  <p className="text-xs text-black/60">
                    Com a aprovação ligada, cada post desta empresa vai para o cliente aprovar por um link (sem senha). Ele recebe
                    lembretes 24 h e 2 h antes. Sem aprovação na hora marcada, o post não sai e avisamos você.
                  </p>
                  <form action={setApprovalAction} className="flex flex-wrap items-center gap-3">
                    <input type="hidden" name="id" value={c.id} />
                    <label className="flex items-center gap-2 font-semibold"><input type="checkbox" name="enabled" defaultChecked={c.approvalEnabled} /> Pedir aprovação do cliente</label>
                    <button className="rounded-lg border border-black/15 px-3 py-1.5 text-xs font-semibold hover:border-brand hover:text-brand">Salvar</button>
                  </form>
                  {c.approvers.length > 0 && (
                    <ul className="divide-y divide-black/5 rounded-lg bg-white">
                      {c.approvers.map((a) => (
                        <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                          <span><strong>{a.name}</strong> <span className="text-black/55">{[a.email, a.phone && `+${a.phone}`].filter(Boolean).join(" · ")}</span></span>
                          <form action={removeApproverAction}>
                            <input type="hidden" name="id" value={a.id} />
                            <button className="text-xs text-red-600 hover:underline">Remover</button>
                          </form>
                        </li>
                      ))}
                    </ul>
                  )}
                  <form action={addApproverAction} className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
                    <input type="hidden" name="companyId" value={c.id} />
                    <input name="name" required minLength={2} maxLength={80} placeholder="Nome do aprovador" className={input} />
                    <input name="email" type="email" placeholder="E-mail" className={input} />
                    <input name="phone" inputMode="tel" placeholder="WhatsApp (DDD + número, em breve)" className={input} />
                    <button className="rounded-lg bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-dark">Adicionar</button>
                  </form>
                </div>
              </details>
            )}
            {manage && <details className="mt-3 text-sm">
              <summary className="cursor-pointer text-black/60 hover:text-brand">Editar</summary>
              <form action={renameCompanyAction} className="mt-3 flex gap-3">
                <input type="hidden" name="id" value={c.id} />
                <input name="name" defaultValue={c.name} required minLength={2} maxLength={80} className={input} />
                <button className="shrink-0 rounded-lg border border-black/15 px-4 py-2">Salvar nome</button>
              </form>
              <form action={deleteCompanyAction} className="mt-3 flex items-center justify-between gap-3 rounded-lg bg-red-50 p-3">
                <input type="hidden" name="id" value={c.id} />
                <span className="text-red-700">Excluir apaga as contas conectadas e as publicações desta empresa.</span>
                <button className="shrink-0 rounded-lg bg-red-600 px-4 py-2 text-white">Excluir</button>
              </form>
            </details>}
          </li>
        ))}
      </ul>
    </div>
  );
}
