import Link from "next/link";
import { Flash } from "@/components/Flash";
import { listUsers } from "@/lib/admin";
import { requireAdmin } from "@/lib/admin-session";
import { formatDateTime } from "@/lib/format";
import { PLANS } from "@/lib/plans";
import { createUserAction } from "../actions";

export const metadata = { title: "Usuários" };
export const dynamic = "force-dynamic";

const input = "rounded-xl border border-black/15 px-3 py-2 text-sm outline-none focus:border-brand";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; pagina?: string; ok?: string; erro?: string }> }) {
  await requireAdmin();
  const { q = "", pagina, ok, erro } = await searchParams;
  const page = Math.max(1, Number(pagina) || 1);
  const { total, pages, users } = await listUsers({ q, page });
  const pageHref = (p: number) => `/admin/usuarios?${new URLSearchParams({ ...(q ? { q } : {}), pagina: String(p) })}`;
  return (
    <div>
      <h1 className="text-2xl font-bold">Usuários <span className="text-base font-normal text-black/50">({total})</span></h1>
      <Flash ok={ok} erro={erro} />

      <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-start">
        <form className="flex flex-1 gap-2">
          <input name="q" defaultValue={q} placeholder="Buscar por nome ou e-mail" className={`${input} flex-1`} />
          <button className="rounded-xl bg-night px-4 text-sm font-semibold text-white">Buscar</button>
        </form>
        <details className="rounded-2xl border border-black/10 bg-white p-4 lg:w-96">
          <summary className="cursor-pointer text-sm font-semibold">+ Criar usuário</summary>
          <form action={createUserAction} className="mt-3 flex flex-col gap-2">
            <input name="name" placeholder="Nome" className={input} />
            <input name="email" type="email" required placeholder="E-mail" className={input} />
            <input name="password" type="text" required minLength={8} placeholder="Senha inicial (mín. 8)" className={input} autoComplete="off" />
            <p className="text-xs text-black/50">A conta começa no teste grátis de 14 dias. Passe a senha à pessoa e peça para trocar em Esqueci minha senha.</p>
            <button className="rounded-xl bg-brand py-2 text-sm font-semibold text-white hover:bg-brand-dark">Criar</button>
          </form>
        </details>
      </div>

      <div className="mt-6 overflow-x-auto rounded-2xl border border-black/10 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-black/10 text-xs uppercase tracking-wide text-black/50">
            <tr><th className="px-4 py-3">Usuário</th><th className="px-4 py-3">Plano</th><th className="px-4 py-3">Empresas</th><th className="px-4 py-3">Cadastro</th><th className="px-4 py-3">Último acesso</th></tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const ws = u.memberships[0]?.workspace;
              return (
                <tr key={u.id} className="border-b border-black/5 last:border-0 hover:bg-black/[.02]">
                  <td className="px-4 py-3">
                    <Link href={`/admin/usuarios/${u.id}`} className="font-medium text-brand hover:underline">{u.name || "(sem nome)"}</Link>
                    <span className="block text-black/55">{u.email}</span>
                    {u.banned && <span className="mt-1 inline-block rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">Desativado</span>}
                  </td>
                  <td className="px-4 py-3">
                    {ws ? PLANS[ws.plan].label : "—"}
                    {ws?.subscription?.status === "AUTHORIZED" && <span className="block text-xs text-black/50">cartão ativo</span>}
                    {ws?.plan === "TRIAL" && ws.trialEndsAt && <span className="block text-xs text-black/50">até {formatDateTime(ws.trialEndsAt).slice(0, 10)}</span>}
                  </td>
                  <td className="px-4 py-3">{ws?._count.companies ?? 0}</td>
                  <td className="px-4 py-3 text-black/60">{formatDateTime(u.createdAt)}</td>
                  <td className="px-4 py-3 text-black/60">{u.sessions[0] ? formatDateTime(u.sessions[0].updatedAt) : "—"}</td>
                </tr>
              );
            })}
            {users.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-black/50">Nenhum usuário encontrado.</td></tr>}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <nav className="mt-4 flex items-center gap-3 text-sm">
          {page > 1 && <Link href={pageHref(page - 1)} className="text-brand">← Anterior</Link>}
          <span className="text-black/50">Página {page} de {pages}</span>
          {page < pages && <Link href={pageHref(page + 1)} className="text-brand">Próxima →</Link>}
        </nav>
      )}
    </div>
  );
}
