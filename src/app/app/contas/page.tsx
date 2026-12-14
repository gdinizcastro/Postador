import Link from "next/link";
import { Flash } from "@/components/Flash";
import { listAccounts } from "@/lib/companies";
import { db } from "@/lib/db";
import { PLANS } from "@/lib/plans";
import { enabledProviders } from "@/lib/social/providers";
import { requireActiveCompany } from "@/lib/session";
import { disconnectAccountAction } from "./actions";

export const metadata = { title: "Contas conectadas" };

const PLATFORM_LABEL = { FACEBOOK: "Facebook", INSTAGRAM: "Instagram", TIKTOK: "TikTok", X: "X" } as const;

export default async function ContasPage({ searchParams }: PageProps<"/app/contas">) {
  const { workspace, company } = await requireActiveCompany();
  const sp = await searchParams;
  const plan = PLANS[workspace.plan];
  const [accounts, total] = await Promise.all([
    listAccounts(workspace.id, company.id),
    db.socialAccount.count({ where: { company: { workspaceId: workspace.id } } }),
  ]);

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-semibold">Contas de {company.name}</h1>
      <p className="mt-1 text-sm text-black/60">
        {total} de {plan.maxSocialAccounts} contas usadas no plano {plan.label} (somando todas as empresas).
      </p>
      <Flash ok={sp.ok} erro={sp.erro} />

      <section className="mt-6 grid gap-3 sm:grid-cols-3">
        {enabledProviders().map((p) => {
          const allowed = p.platforms.some((x) => plan.platforms.includes(x));
          return allowed ? (
            // Link normal (não prefetch): a rota redireciona para o login da rede.
            <a key={p.slug} href={`/api/connect/${p.slug}`}
              className="rounded-2xl border border-black/10 bg-white p-4 text-center text-sm font-medium hover:border-brand hover:text-brand">
              Conectar {p.label}
            </a>
          ) : (
            <Link key={p.slug} href="/app/plano" className="rounded-2xl border border-dashed border-black/15 p-4 text-center text-sm text-black/50">
              {p.label} no plano Pro
            </Link>
          );
        })}
      </section>

      {accounts.length === 0 ? (
        <p className="mt-8 text-sm text-black/60">Nenhuma conta conectada nesta empresa ainda.</p>
      ) : (
        <ul className="mt-8 divide-y divide-black/10 rounded-2xl border border-black/10 bg-white">
          {accounts.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-4 p-4">
              <div>
                <p className="font-medium">{a.name}</p>
                <p className="text-sm text-black/60">{PLATFORM_LABEL[a.platform]}{a.subtitle ? ` · ${a.subtitle}` : ""}</p>
              </div>
              <form action={disconnectAccountAction}>
                <input type="hidden" name="id" value={a.id} />
                <button className="rounded-full border border-black/15 px-4 py-1.5 text-sm hover:border-red-600 hover:text-red-600">Desconectar</button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
