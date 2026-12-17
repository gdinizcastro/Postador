import Link from "next/link";
import { Flash } from "@/components/Flash";
import { listCompanies } from "@/lib/companies";
import { PLANS } from "@/lib/plans";
import { getActiveCompany, requireWorkspace } from "@/lib/session";
import { createCompanyAction, deleteCompanyAction, renameCompanyAction } from "./actions";

export const metadata = { title: "Empresas" };

const input = "w-full rounded-lg border border-black/15 px-3 py-2 outline-none focus:border-brand";

export default async function EmpresasPage({ searchParams }: PageProps<"/app/empresas">) {
  const { workspace, role } = await requireWorkspace();
  const sp = await searchParams;
  const [companies, active] = await Promise.all([listCompanies(workspace.id), getActiveCompany(workspace.id)]);
  const plan = PLANS[workspace.plan];
  const atLimit = companies.length >= plan.maxCompanies;

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-semibold">Empresas</h1>
      <p className="mt-1 text-sm text-black/60">
        Cada empresa tem as próprias contas de rede e publicações. {companies.length} de {plan.maxCompanies} no plano {plan.label}.
      </p>
      {sp.primeira && companies.length === 0 && (
        <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm">Crie sua primeira empresa para conectar as redes sociais.</p>
      )}
      <Flash ok={sp.ok} erro={sp.erro} />

      <section className="mt-6 rounded-2xl border border-black/10 bg-white p-5">
        <h2 className="font-medium">Nova empresa</h2>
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
      </section>

      <ul className="mt-6 flex flex-col gap-3">
        {companies.map((c) => (
          <li key={c.id} className="rounded-2xl border border-black/10 bg-white p-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-medium">
                  {c.name}
                  {c.id === active?.id && <span className="ml-2 rounded-full bg-paper px-2 py-0.5 text-xs text-black/60">ativa</span>}
                </p>
                <p className="text-sm text-black/60">{c._count.accounts} conta(s) conectada(s)</p>
              </div>
            </div>
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer text-black/60 hover:text-brand">Editar</summary>
              <form action={renameCompanyAction} className="mt-3 flex gap-3">
                <input type="hidden" name="id" value={c.id} />
                <input name="name" defaultValue={c.name} required minLength={2} maxLength={80} className={input} />
                <button className="shrink-0 rounded-full border border-black/15 px-4 py-2">Salvar nome</button>
              </form>
              {role !== "MEMBER" && (
                <form action={deleteCompanyAction} className="mt-3 flex items-center justify-between gap-3 rounded-lg bg-red-50 p-3">
                  <input type="hidden" name="id" value={c.id} />
                  <span className="text-red-700">Excluir apaga as contas conectadas e as publicações desta empresa.</span>
                  <button className="shrink-0 rounded-full bg-red-600 px-4 py-2 text-white">Excluir</button>
                </form>
              )}
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
