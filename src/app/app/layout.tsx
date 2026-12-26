import Link from "next/link";
import { AppNav } from "@/components/AppNav";
import { CompanySwitcher } from "@/components/CompanySwitcher";
import { KeepSession } from "@/components/KeepSession";
import { Logo } from "@/components/Logo";
import { MobileMenu } from "@/components/MobileMenu";
import { SignOutButton } from "@/components/SignOutButton";
import { UpgradeBanner } from "@/components/UpgradeBanner";
import { IconPlane } from "@/components/site/icons";
import { commentPlatforms } from "@/lib/comments/config";
import { limitsOf } from "@/lib/plans";
import { WorkspaceSwitcher } from "@/components/WorkspaceSwitcher";
import { db } from "@/lib/db";
import { can, ROLE_LABEL } from "@/lib/team-shared";
import { countOpenPosts } from "@/lib/limits";
import { companyWhere, getActiveCompany, getImpersonator, requireWorkspace } from "@/lib/session";
import { stopImpersonatingAction } from "./impersonation-actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireWorkspace();
  const { user, workspace, role, workspaces } = ctx;
  const plan = limitsOf(workspace);
  // Conectar IA (MCP) só para dono/admin: ele mexe em todas as empresas.
  const hide = can(role, "companies") ? [] : ["/app/mcp"];
  // Comentários só aparece quando alguma rede tem a função ligada para esta pessoa.
  if (!commentPlatforms(user.email).length) hide.push("/app/comentarios");
  const [companies, active, open, impersonator] = await Promise.all([
    db.company.findMany({ where: companyWhere(ctx), orderBy: { createdAt: "asc" }, select: { id: true, name: true } }),
    getActiveCompany(ctx),
    plan.maxScheduledAtOnce > 0 && Number.isFinite(plan.maxScheduledAtOnce) ? countOpenPosts(workspace.id) : Promise.resolve(null),
    getImpersonator(),
  ]);
  const usedPct = open === null ? 0 : Math.min(100, Math.round((open / plan.maxScheduledAtOnce) * 100));
  return (
    <div className="flex min-h-full flex-1 flex-col md:flex-row">
      <KeepSession />
      {/* Menu lateral (no celular: barra no topo e menu em tela cheia) */}
      <MobileMenu logo={<Logo onDark href="/app" />} canPublish={can(role, "publish")}>
          <div className="px-1 empty:hidden">
            <WorkspaceSwitcher workspaces={workspaces.map((w) => ({ ...w, role: ROLE_LABEL[w.role] }))} activeId={workspace.id} />
          </div>
          <div className="px-1">
            <CompanySwitcher companies={companies.map((c) => ({ id: c.id, name: c.name }))} activeId={active?.id ?? null} />
          </div>
          {can(role, "publish") && (
            <Link href="/app/publicacoes/nova" className="cta mx-1 flex items-center justify-center gap-2 rounded-xl bg-brand py-2.5 font-bold text-white hover:bg-brand-dark">
              <IconPlane /> Nova publicação
            </Link>
          )}
          <AppNav hide={hide} />
          <div className="mt-auto flex flex-col gap-2">
            {open !== null && (
              <Link href="/app/plano" className="rounded-xl bg-night-2 p-3.5 text-[13px] text-white/70 hover:bg-white/10">
                <span className="flex justify-between"><span>Plano {plan.label}</span><strong className="text-white">{open} / {plan.maxScheduledAtOnce}</strong></span>
                <span className="mt-2 block h-1.5 rounded-full bg-white/15"><span className="block h-1.5 rounded-xl bg-brand" style={{ width: `${usedPct}%` }} /></span>
                <span className="mt-2 block">agendamentos em uso</span>
              </Link>
            )}
            <div className="flex items-center justify-between gap-2 px-1 text-sm">
              <span className="flex min-w-0 items-center gap-2">
                <span className="flex size-8 flex-none items-center justify-center rounded-full bg-white/10 font-semibold">{(user.name || user.email).slice(0, 1).toUpperCase()}</span>
                <span className="truncate text-white/80">{user.name}</span>
              </span>
              <SignOutButton onDark />
            </div>
          </div>
      </MobileMenu>
      <div className="flex min-w-0 flex-1 flex-col">
        {impersonator && (
          <form action={stopImpersonatingAction} className="sticky top-0 z-40 flex flex-wrap items-center justify-between gap-3 bg-amber-400 px-5 py-2.5 text-sm text-amber-950 md:px-9">
            <span>Você ({impersonator.email}) está acessando a conta de <strong>{user.email}</strong>. Tudo o que fizer vale para a conta dele.</span>
            <button className="rounded-lg bg-amber-950 px-3 py-1.5 font-semibold text-white">Voltar para o admin</button>
          </form>
        )}
        {plan.upgradeBanner && <UpgradeBanner plan={workspace.plan} trialEndsAt={workspace.trialEndsAt} aiTrialEndsAt={workspace.aiTrialEndsAt} agencyTrialEndsAt={workspace.agencyTrialEndsAt} />}
        <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 md:px-9">{children}</main>
        <footer className="mx-auto flex w-full max-w-6xl flex-wrap gap-x-5 gap-y-1 px-5 pb-6 text-xs text-black/45 md:px-9">
          <Link href="/documentacao" target="_blank" className="hover:text-brand">Documentação</Link>
          <Link href="/funcionalidades/windows" target="_blank" className="hover:text-brand">App para Windows</Link>
          <Link href="/app/suporte" className="hover:text-brand">Suporte</Link>
          <Link href="/termos" target="_blank" className="hover:text-brand">Termos</Link>
          <Link href="/privacidade" target="_blank" className="hover:text-brand">Privacidade</Link>
        </footer>
      </div>
    </div>
  );
}
