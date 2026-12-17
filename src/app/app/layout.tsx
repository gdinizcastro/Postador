import Link from "next/link";
import { CompanySwitcher } from "@/components/CompanySwitcher";
import { Logo } from "@/components/Logo";
import { SignOutButton } from "@/components/SignOutButton";
import { UpgradeBanner } from "@/components/UpgradeBanner";
import { PLANS } from "@/lib/plans";
import { listCompanies } from "@/lib/companies";
import { getActiveCompany, requireWorkspace } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, workspace } = await requireWorkspace();
  const [companies, active] = await Promise.all([listCompanies(workspace.id), getActiveCompany(workspace.id)]);
  return (
    <>
      <header className="border-b border-black/10 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-8">
            <Logo />
            <CompanySwitcher companies={companies.map((c) => ({ id: c.id, name: c.name }))} activeId={active?.id ?? null} />
            <nav className="flex gap-5 text-sm">
              <Link href="/app" className="hover:text-brand">Painel</Link>
              <Link href="/app/publicacoes" className="hover:text-brand">Publicações</Link>
              <Link href="/app/calendario" className="hover:text-brand">Calendário</Link>
              <Link href="/app/contas" className="hover:text-brand">Contas</Link>
              <Link href="/app/empresas" className="hover:text-brand">Empresas</Link>
              <Link href="/app/plano" className="hover:text-brand">Plano</Link>
            </nav>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <span className="rounded-full bg-paper px-3 py-1 text-xs font-medium">{PLANS[workspace.plan].label}</span>
            <span className="text-black/60">{user.name}</span>
            <SignOutButton />
          </div>
        </div>
      </header>
      {PLANS[workspace.plan].upgradeBanner && <UpgradeBanner />}
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">{children}</main>
    </>
  );
}
