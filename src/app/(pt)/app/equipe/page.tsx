import Link from "next/link";
import { Flash } from "@/components/Flash";
import { IconPlus, IconUsers } from "@/components/site/icons";
import { db } from "@/lib/db";
import { AGENCY_ENABLED, limitsOf, TIERS } from "@/lib/plans";
import { requireWorkspace } from "@/lib/session";
import { INVITE_DAYS, listTeam, teamSeats } from "@/lib/team";
import { can, INVITE_ROLES, ROLE_HELP, ROLE_LABEL } from "@/lib/team-shared";
import type { Role } from "@/generated/prisma/enums";
import { cancelInviteAction, inviteAction, leaveAction, removeMemberAction, updateMemberAction } from "./actions";

export const metadata = { title: "Equipe" };

const input = "w-full rounded-lg border border-black/15 px-3 py-2 outline-none focus:border-brand";
const fmt = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

type Company = { id: string; name: string };

// Papel + empresas (mesmo bloco no convite e na edição de um membro). Sem JavaScript: o servidor
// ignora as empresas quando "Todas" está marcado ou quando o papel é Administrador.
function AccessFields({ companies, role = "EDITOR", all = true, chosen = [], idPrefix }: {
  companies: Company[]; role?: Role; all?: boolean; chosen?: string[]; idPrefix: string;
}) {
  return (
    <>
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">Papel</legend>
        {INVITE_ROLES.map((r) => (
          <label key={r} className="flex gap-2 text-sm">
            <input type="radio" name="role" value={r} defaultChecked={r === role} className="mt-1" />
            <span><strong>{ROLE_LABEL[r]}</strong> <span className="text-black/55">{ROLE_HELP[r]}</span></span>
          </label>
        ))}
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">Empresas que pode ver</legend>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="all" defaultChecked={all} /> Todas as empresas (inclusive as que forem criadas depois)
        </label>
        {companies.length > 0 && (
          <div className="grid gap-1.5 rounded-lg bg-paper p-3 sm:grid-cols-2">
            <p className="text-xs text-black/55 sm:col-span-2">Ou só estas (desmarque &ldquo;Todas&rdquo;). Administrador sempre vê todas.</p>
            {companies.map((c) => (
              <label key={c.id} htmlFor={`${idPrefix}-${c.id}`} className="flex items-center gap-2 text-sm">
                <input id={`${idPrefix}-${c.id}`} type="checkbox" name="companyId" value={c.id} defaultChecked={chosen.includes(c.id)} /> {c.name}
              </label>
            ))}
          </div>
        )}
      </fieldset>
    </>
  );
}

export default async function EquipePage({ searchParams }: PageProps<"/app/equipe">) {
  const ctx = await requireWorkspace();
  const { user, workspace, role } = ctx;
  const sp = await searchParams;
  const plan = limitsOf(workspace);
  const manage = can(role, "team");
  const hasTeam = plan.maxTeamMembers > 1;
  const [{ members, invites }, seats, companies] = await Promise.all([
    listTeam(workspace.id),
    teamSeats(workspace.id),
    db.company.findMany({ where: { workspaceId: workspace.id }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const companyName = new Map(companies.map((c) => [c.id, c.name]));
  const full = seats.used >= plan.maxTeamMembers;
  const me = members.find((m) => m.userId === user.id);

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-black tracking-tight">Equipe</h1>
      <p className="mt-1 text-sm text-black/60">
        Quem trabalha com você nesta conta. {hasTeam ? `${seats.used} de ${plan.maxTeamMembers} pessoas no plano ${plan.label} (contando você e os convites pendentes).` : ""}
      </p>
      <Flash ok={sp.ok} erro={sp.erro} />

      {!hasTeam && role === "OWNER" && (
        <section className="mt-6 rounded-2xl border-2 border-brand/30 bg-white p-6">
          <p className="flex items-center gap-2 text-lg font-extrabold"><IconUsers className="size-5 text-brand" /> Trabalhe em equipe com o {TIERS.AGENCY.label}</p>
          <p className="mt-2 text-sm text-black/65">
            Convide até {TIERS.AGENCY.maxTeamMembers} pessoas, escolha o papel de cada uma (Administrador, Editor ou Leitor) e quais
            empresas cada uma vê. O cliente também pode aprovar os posts antes de sair.
          </p>
          {AGENCY_ENABLED
            ? <Link href="/app/plano" className="cta mt-4 inline-block rounded-xl bg-brand px-5 py-3 font-bold text-white hover:bg-brand-dark">Ver o {TIERS.AGENCY.label}</Link>
            : <p className="mt-4 text-sm font-semibold text-brand">Em breve.</p>}
        </section>
      )}
      {!hasTeam && role !== "OWNER" && (
        <p className="mt-6 rounded-lg bg-amber-50 p-3 text-sm">O plano desta conta não inclui equipe no momento. Seu acesso ficou só de leitura até o dono voltar ao {TIERS.AGENCY.label}.</p>
      )}

      {manage && hasTeam && (
        <section className="mt-6 rounded-2xl border border-black/10 bg-white p-5">
          <h2 className="flex items-center gap-2 font-bold"><IconPlus className="size-4 text-brand" /> Convidar pessoa</h2>
          {full ? (
            <p className="mt-2 text-sm text-black/60">A equipe está completa ({plan.maxTeamMembers} pessoas). Remova alguém ou cancele um convite para chamar outra pessoa.</p>
          ) : (
            <form action={inviteAction} className="mt-3 space-y-4">
              <label className="block text-sm font-semibold">E-mail
                <input name="email" type="email" required placeholder="pessoa@agencia.com.br" className={`${input} mt-1 font-normal`} />
              </label>
              <AccessFields companies={companies} idPrefix="novo" />
              <p className="text-xs text-black/55">Mandamos um e-mail com o link. O convite vale {INVITE_DAYS} dias e a pessoa entra com o mesmo e-mail.</p>
              <button className="cta rounded-xl bg-brand px-5 py-2.5 font-semibold text-white hover:bg-brand-dark">Enviar convite</button>
            </form>
          )}
        </section>
      )}

      <h2 className="mt-8 text-lg font-extrabold">Pessoas</h2>
      <ul className="mt-3 divide-y divide-black/5 rounded-2xl border border-black/10 bg-white">
        {members.map((m) => {
          const access = m.role === "OWNER" || m.role === "ADMIN" || m.allCompanies
            ? "Todas as empresas"
            : m.companies.map((c) => companyName.get(c.companyId)).filter(Boolean).join(", ") || "Nenhuma empresa";
          return (
            <li key={m.id} className="p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{m.user.name || m.user.email}{m.userId === user.id && <span className="ml-1 text-sm font-normal text-black/50">(você)</span>}</p>
                  <p className="truncate text-sm text-black/55">{m.user.email}</p>
                </div>
                <div className="text-right text-sm">
                  <span className="rounded-full bg-brand-soft px-2.5 py-0.5 font-semibold text-brand-dark">{ROLE_LABEL[m.role]}</span>
                  <p className="mt-1 text-xs text-black/55">{access}</p>
                </div>
              </div>
              {manage && m.role !== "OWNER" && m.userId !== user.id && (
                <details className="mt-3 text-sm">
                  <summary className="cursor-pointer text-black/60 hover:text-brand">Editar acesso</summary>
                  <form action={updateMemberAction} className="mt-3 space-y-4">
                    <input type="hidden" name="id" value={m.id} />
                    <AccessFields companies={companies} role={m.role} all={m.allCompanies} chosen={m.companies.map((c) => c.companyId)} idPrefix={m.id} />
                    <button className="rounded-lg border border-black/15 px-4 py-2 font-semibold hover:border-brand hover:text-brand">Salvar</button>
                  </form>
                  <form action={removeMemberAction} className="mt-3 flex items-center justify-between gap-3 rounded-lg bg-red-50 p-3">
                    <input type="hidden" name="id" value={m.id} />
                    <span className="text-red-700">A pessoa perde o acesso na hora. Os posts que ela criou continuam.</span>
                    <button className="shrink-0 rounded-lg bg-red-600 px-4 py-2 text-white">Remover</button>
                  </form>
                </details>
              )}
            </li>
          );
        })}
      </ul>

      {manage && invites.length > 0 && (
        <>
          <h2 className="mt-8 text-lg font-extrabold">Convites pendentes</h2>
          <ul className="mt-3 divide-y divide-black/5 rounded-2xl border border-black/10 bg-white">
            {invites.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                <span className="min-w-0">
                  <strong className="block truncate">{i.email}</strong>
                  <span className="text-black/55">{ROLE_LABEL[i.role]} · vale até {fmt(i.expiresAt)}</span>
                </span>
                <form action={cancelInviteAction}>
                  <input type="hidden" name="id" value={i.id} />
                  <button className="rounded-lg border border-black/15 px-3 py-1.5 hover:border-red-600 hover:text-red-600">Cancelar</button>
                </form>
              </li>
            ))}
          </ul>
        </>
      )}

      {me && me.role !== "OWNER" && (
        <form action={leaveAction} className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/10 bg-white p-4 text-sm">
          <span className="text-black/65">Não quer mais fazer parte da equipe {workspace.name}?</span>
          <button className="rounded-lg border border-black/15 px-4 py-2 hover:border-red-600 hover:text-red-600">Sair da equipe</button>
        </form>
      )}
    </div>
  );
}
