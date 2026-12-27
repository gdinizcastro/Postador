import Link from "next/link";
import { Flash } from "@/components/Flash";
import { listAccounts, pinterestBoards } from "@/lib/companies";
import { db } from "@/lib/db";
import { ACCOUNT_OUT_MESSAGE, usableAccounts } from "@/lib/limits";
import { limitsOf } from "@/lib/plans";
import { canConnect, enabledProviders } from "@/lib/social/providers";
import { requireActiveCompany } from "@/lib/session";
import { can, permissionMessage } from "@/lib/team-shared";
import { PLATFORM_LABEL } from "@/lib/format";
import { PlatformIcon } from "@/components/PlatformIcon";
import { IconLock, IconUnlink } from "@/components/site/icons";
import type { ProviderSlug } from "@/lib/social/providers";
import { reconnectHref } from "@/lib/social/reconnect";
import { connectBlueskyAction, disconnectAccountAction, setPinterestBoardAction } from "./actions";
import { PasswordInput } from "@/components/PasswordInput";

export const metadata = { title: "Contas conectadas" };

// O que cada botão conecta (texto curto embaixo do nome).
const HINT: Record<ProviderSlug, string> = {
  meta: "Páginas do Facebook e Instagram profissional",
  threads: "Seu perfil do Threads",
  tiktok: "Seu perfil do TikTok",
  youtube: "Seu canal (vídeos e Shorts)",
  pinterest: "Seu perfil e suas pastas",
  x: "Seu perfil do X",
};

const card = "lift flex items-center gap-4 rounded-2xl border border-black/10 bg-white p-4 text-left";

export default async function ContasPage({ searchParams }: PageProps<"/app/contas">) {
  const { user, workspace, company, role } = await requireActiveCompany();
  const manage = can(role, "companies");
  const sp = await searchParams;
  const plan = limitsOf(workspace);
  const [accounts, total, usable] = await Promise.all([
    listAccounts(workspace.id, company.id),
    db.socialAccount.count({ where: { company: { workspaceId: workspace.id } } }),
    usableAccounts(workspace.id, workspace),
  ]);

  // Pinterest: pastas de cada conta, buscadas na hora (se a rede falhar, mostra só a pasta salva).
  const boards = new Map(await Promise.all(accounts.filter((a) => a.platform === "PINTEREST").map(async (a) =>
    [a.id, await pinterestBoards(workspace.id, a.id).catch(() => null)] as const)));

  const unlimited = !Number.isFinite(plan.maxSocialAccounts);
  const usedPct = unlimited ? 0 : Math.min(100, Math.round((total / plan.maxSocialAccounts) * 100));
  const blueskyAllowed = plan.platforms.includes("BLUESKY");

  return (
    <div className="max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight">Contas de {company.name}</h1>
          <p className="mt-1 text-sm text-black/60">Conecte as redes onde esta empresa vai publicar.</p>
        </div>
        <div className="w-60 rounded-2xl bg-white p-3.5 text-sm ring-1 ring-black/10">
          <div className="flex justify-between"><span className="text-black/60">Contas no plano {plan.label}</span><strong>{unlimited ? `${total} (ilimitadas)` : `${total} / ${plan.maxSocialAccounts}`}</strong></div>
          {!unlimited && <div className="mt-2 h-1.5 rounded-full bg-black/10"><div className="h-1.5 rounded-full bg-brand" style={{ width: `${usedPct}%` }} /></div>}
          <p className="mt-1.5 text-xs text-black/50">somando todas as empresas</p>
        </div>
      </div>
      <Flash ok={sp.ok} erro={sp.erro} />

      {!manage && <p className="mt-6 rounded-lg bg-amber-50 p-3 text-sm">{permissionMessage("companies")}</p>}
      {manage && <>
      <h2 className="mt-8 text-lg font-extrabold">Conectar uma rede</h2>
      <section className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {enabledProviders().map((p) => {
          const allowed = p.platforms.some((x) => plan.platforms.includes(x));
          const icons = (
            <span className="flex -space-x-2">
              {p.platforms.map((x) => <PlatformIcon key={x} platform={x} size="lg" className="ring-2 ring-white" />)}
            </span>
          );
          if (allowed && !canConnect(p, user.email)) return (
            <div key={p.slug} className={`${card} border-dashed opacity-70`}>
              <span className="grayscale">{icons}</span>
              <span className="min-w-0">
                <span className="block font-bold">{p.label}</span>
                <span className="mt-1 block text-sm font-semibold text-black/60">Em breve (em aprovação)</span>
              </span>
            </div>
          );
          // X: cobrado por post, então primeiro os créditos (a conta já conectada continua na lista abaixo).
          if (allowed && p.slug === "x" && workspace.xCredits <= 0) return (
            <Link key={p.slug} href="/app/plano/creditos-x" className={`${card} hover:border-brand`}>
              {icons}
              <span className="min-w-0">
                <span className="block font-bold">{p.label}</span>
                <span className="block text-xs text-black/55">Usa créditos comprados à parte</span>
                <span className="mt-1 block text-sm font-semibold text-brand">Comprar créditos</span>
              </span>
            </Link>
          );
          return allowed ? (
            // Link normal (não prefetch): a rota redireciona para o login da rede.
            <a key={p.slug} href={`/api/connect/${p.slug}`} className={`${card} hover:border-brand`}>
              {icons}
              <span className="min-w-0">
                <span className="block font-bold">{p.label}</span>
                <span className="block text-xs text-black/55">{HINT[p.slug]}</span>
                <span className="mt-1 block text-sm font-semibold text-brand">Conectar</span>
              </span>
            </a>
          ) : (
            <Link key={p.slug} href="/app/plano" className={`${card} border-dashed opacity-70`}>
              <span className="grayscale">{icons}</span>
              <span className="min-w-0">
                <span className="block font-bold">{p.label}</span>
                <span className="mt-1 flex items-center gap-1 text-sm font-semibold text-black/60"><IconLock className="size-3.5" /> No plano Pro</span>
              </span>
            </Link>
          );
        })}

        {blueskyAllowed ? (
          <details className="group rounded-2xl border border-black/10 bg-white open:sm:col-span-2 open:lg:col-span-3">
            <summary className="flex cursor-pointer list-none items-center gap-4 p-4 [&::-webkit-details-marker]:hidden">
              <PlatformIcon platform="BLUESKY" size="lg" />
              <span className="min-w-0">
                <span className="block font-bold">Bluesky</span>
                <span className="block text-xs text-black/55">Com uma senha de app</span>
                <span className="mt-1 block text-sm font-semibold text-brand group-open:hidden">Conectar</span>
              </span>
            </summary>
            <form action={connectBlueskyAction} className="flex flex-col gap-3 border-t border-black/10 p-4 text-sm">
              <p className="text-black/60">
                O Bluesky conecta com uma <strong>senha de app</strong>, não com a sua senha normal. Crie uma no Bluesky em
                Configurações › Privacidade e segurança › Senhas de app (pode apagar quando quiser). Não guardamos essa senha.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="font-medium">Usuário
                  <input name="handle" required placeholder="voce.bsky.social" autoComplete="off"
                    className="mt-1 w-full rounded-lg border border-black/15 px-3 py-2 font-normal outline-none focus:border-brand" />
                </label>
                <label className="font-medium">Senha de app
                  <PasswordInput name="appPassword" required placeholder="xxxx-xxxx-xxxx-xxxx" autoComplete="off" wrapperClassName="mt-1"
                    className="w-full rounded-lg border border-black/15 px-3 py-2 font-normal outline-none focus:border-brand" />
                </label>
              </div>
              <button className="cta self-start rounded-xl bg-brand px-5 py-2.5 font-semibold text-white hover:bg-brand-dark">Conectar Bluesky</button>
            </form>
          </details>
        ) : (
          <Link href="/app/plano" className={`${card} border-dashed opacity-70`}>
            <span className="grayscale"><PlatformIcon platform="BLUESKY" size="lg" /></span>
            <span className="min-w-0">
              <span className="block font-bold">Bluesky</span>
              <span className="mt-1 flex items-center gap-1 text-sm font-semibold text-black/60"><IconLock className="size-3.5" /> No plano Pro</span>
            </span>
          </Link>
        )}
      </section>
      <p className="mt-3 text-xs text-black/50">
        Instagram: precisa ser conta profissional (Criador ou Empresa) ligada a uma Página do Facebook. É uma exigência da Meta.
      </p>
      </>}

      <h2 className="mt-10 text-lg font-extrabold">Conectadas nesta empresa</h2>
      {accounts.length === 0 ? (
        <p className="mt-3 rounded-2xl border border-dashed border-black/15 bg-white p-8 text-center text-sm text-black/60">Nenhuma conta conectada nesta empresa ainda. Escolha uma rede acima.</p>
      ) : (
        <ul className="mt-3 divide-y divide-black/8 rounded-2xl border border-black/10 bg-white">
          {accounts.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-4 p-4">
              <PlatformIcon platform={a.platform} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{a.name}</p>
                <p className="flex items-center gap-1.5 text-sm text-black/60">
                  <span className={`size-2 rounded-full ${a.needsReconnect ? "bg-amber-500" : "bg-[#1E9E5A]"}`} aria-hidden />
                  {PLATFORM_LABEL[a.platform]}{a.subtitle ? ` · ${a.subtitle}` : ""}
                </p>
                {usable && !usable.has(a.id) && <p className="mt-1 text-sm text-amber-800">{ACCOUNT_OUT_MESSAGE}</p>}
                {a.needsReconnect && (
                  <p className="mt-1 text-sm text-amber-800">
                    A conexão expirou. {a.platform === "BLUESKY" ? "Conecte o Bluesky de novo no formulário acima com uma senha de app." : "Clique em Reconectar para voltar a publicar."}
                  </p>
                )}
                {a.platform === "PINTEREST" && manage && (
                  <form action={setPinterestBoardAction} className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                    <input type="hidden" name="id" value={a.id} />
                    <label htmlFor={`board-${a.id}`} className="text-black/60">Pasta:</label>
                    {boards.get(a.id)?.length ? (
                      <>
                        <select id={`board-${a.id}`} name="boardId" defaultValue={a.destinationId ?? ""}
                          className="rounded-lg border border-black/15 px-2 py-1 outline-none focus:border-brand">
                          {!a.destinationId && <option value="" disabled>Escolha a pasta</option>}
                          {boards.get(a.id)!.map((b) => (
                            <option key={b.id} value={b.id}>{b.name}{b.privacy === "SECRET" ? " (secreta)" : ""}</option>
                          ))}
                        </select>
                        <button className="rounded-lg border border-black/15 px-3 py-1 hover:border-brand hover:text-brand">Salvar</button>
                      </>
                    ) : (
                      <span id={`board-${a.id}`}>{a.destinationName ?? "nenhuma"}{boards.get(a.id) === null ? " (não foi possível listar as pastas agora)" : ""}</span>
                    )}
                  </form>
                )}
              </div>
              {manage && a.needsReconnect && a.platform !== "BLUESKY" && (
                // Link normal (não prefetch): a rota redireciona para o login da rede.
                <a href={reconnectHref(a.platform, a.companyId)} className="cta inline-flex items-center rounded-xl bg-brand px-3.5 py-2 text-sm font-semibold text-white hover:bg-brand-dark">
                  Reconectar
                </a>
              )}
              {manage && <form action={disconnectAccountAction}>
                <input type="hidden" name="id" value={a.id} />
                <button className="inline-flex items-center gap-1.5 rounded-xl border border-black/15 px-3.5 py-2 text-sm hover:border-red-600 hover:text-red-600">
                  <IconUnlink /> Desconectar
                </button>
              </form>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
