import { db } from "@/lib/db";
import { PLANS } from "@/lib/plans";
import { requireWorkspace } from "@/lib/session";

export const metadata = { title: "Painel" };

export default async function Dashboard() {
  const { workspace } = await requireWorkspace();
  const plan = PLANS[workspace.plan];
  const [companies, accounts, scheduled] = await Promise.all([
    db.company.count({ where: { workspaceId: workspace.id } }),
    db.socialAccount.count({ where: { company: { workspaceId: workspace.id } } }),
    db.post.count({ where: { company: { workspaceId: workspace.id }, status: "SCHEDULED" } }),
  ]);
  const stats = [
    { label: "Empresas", value: `${companies} / ${plan.maxCompanies}` },
    { label: "Contas conectadas", value: `${accounts} / ${plan.maxSocialAccounts}` },
    { label: "Agendadas", value: String(scheduled) },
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
      {/* TODO (threads de empresas e de agendamento): lista de empresas, contas e publicações */}
    </div>
  );
}
