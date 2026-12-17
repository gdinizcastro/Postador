import Link from "next/link";
import { db } from "@/lib/db";
import { countOpenPosts } from "@/lib/limits";
import { PLANS } from "@/lib/plans";
import { requireWorkspace } from "@/lib/session";

export const metadata = { title: "Painel" };

export default async function Dashboard() {
  const { workspace } = await requireWorkspace();
  const plan = PLANS[workspace.plan];
  const [companies, accounts, scheduled] = await Promise.all([
    db.company.count({ where: { workspaceId: workspace.id } }),
    db.socialAccount.count({ where: { company: { workspaceId: workspace.id } } }),
    countOpenPosts(workspace.id),
  ]);
  const stats = [
    { label: "Empresas", value: `${companies} / ${plan.maxCompanies}` },
    { label: "Contas conectadas", value: `${accounts} / ${plan.maxSocialAccounts}` },
    { label: "Agendadas", value: Number.isFinite(plan.maxScheduledAtOnce) ? `${scheduled} / ${plan.maxScheduledAtOnce}` : String(scheduled) },
  ];
  return (
    <div>
      <h1 className="text-2xl font-semibold">Painel</h1>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl border border-black/10 bg-white p-5">
            <p className="text-sm text-black/60">{s.label}</p>
            <p className="mt-1 text-3xl font-semibold">{s.value}</p>
          </div>
        ))}
      </div>
      <div className="mt-6 flex gap-3">
        <Link href="/app/publicacoes/nova" className="rounded-full bg-brand px-5 py-2 text-sm font-medium text-white hover:bg-brand-dark">Nova publicação</Link>
        <Link href="/app/publicacoes" className="rounded-full border border-black/15 px-5 py-2 text-sm font-medium hover:border-brand">Ver agendadas, publicadas e erros</Link>
      </div>
      {/* TODO (thread de empresas): lista de empresas e contas */}
    </div>
  );
}
