import Link from "next/link";
import { Flash } from "@/components/Flash";
import { listAccounts, pinterestBoards } from "@/lib/companies";
import { db } from "@/lib/db";
import { PLANS } from "@/lib/plans";
import { enabledProviders } from "@/lib/social/providers";
import { requireActiveCompany } from "@/lib/session";
import { PLATFORM_LABEL } from "@/lib/format";
import { connectBlueskyAction, disconnectAccountAction, setPinterestBoardAction } from "./actions";

export const metadata = { title: "Contas conectadas" };

export default async function ContasPage({ searchParams }: PageProps<"/app/contas">) {
  const { workspace, company } = await requireActiveCompany();
  const sp = await searchParams;
  const plan = PLANS[workspace.plan];
  const [accounts, total] = await Promise.all([
    listAccounts(workspace.id, company.id),
    db.socialAccount.count({ where: { company: { workspaceId: workspace.id } } }),
  ]);

  // Pinterest: pastas de cada conta, buscadas na hora (se a rede falhar, mostra só a pasta salva).
  const boards = new Map(await Promise.all(accounts.filter((a) => a.platform === "PINTEREST").map(async (a) =>
    [a.id, await pinterestBoards(workspace.id, a.id).catch(() => null)] as const)));

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-semibold">Contas de {company.name}</h1>
      <p className="mt-1 text-sm text-black/60">
        {total} de {plan.maxSocialAccounts} contas usadas no plano {plan.label} (somando todas as empresas).
      </p>
      <Flash ok={sp.ok} erro={sp.erro} />

      <section className="mt-6 grid gap-3 sm:grid-cols-2">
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

      {plan.platforms.includes("BLUESKY") ? (
        <details className="mt-3 rounded-2xl border border-black/10 bg-white p-4 text-sm">
          <summary className="cursor-pointer text-center font-medium hover:text-brand">Conectar Bluesky</summary>
          <form action={connectBlueskyAction} className="mt-4 flex flex-col gap-3">
            <p className="text-black/60">
              O Bluesky conecta com uma <strong>senha de app</strong>, não com a sua senha normal. Crie uma no Bluesky em
              Configurações › Privacidade e segurança › Senhas de app (pode apagar quando quiser). Não guardamos essa senha.
            </p>
            <label className="font-medium">Usuário
              <input name="handle" required placeholder="voce.bsky.social" autoComplete="off"
                className="mt-1 w-full rounded-lg border border-black/15 px-3 py-2 font-normal outline-none focus:border-brand" />
            </label>
            <label className="font-medium">Senha de app
              <input name="appPassword" type="password" required placeholder="xxxx-xxxx-xxxx-xxxx" autoComplete="off"
                className="mt-1 w-full rounded-lg border border-black/15 px-3 py-2 font-normal outline-none focus:border-brand" />
            </label>
            <button className="self-start rounded-xl bg-brand font-semibold px-5 py-2 font-medium text-white hover:bg-brand-dark">Conectar</button>
          </form>
        </details>
      ) : (
        <Link href="/app/plano" className="mt-3 block rounded-2xl border border-dashed border-black/15 p-4 text-center text-sm text-black/50">
          Bluesky no plano Pro
        </Link>
      )}

      {accounts.length === 0 ? (
        <p className="mt-8 text-sm text-black/60">Nenhuma conta conectada nesta empresa ainda.</p>
      ) : (
        <ul className="mt-8 divide-y divide-black/10 rounded-2xl border border-black/10 bg-white">
          {accounts.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-4 p-4">
              <div>
                <p className="font-medium">{a.name}</p>
                <p className="text-sm text-black/60">{PLATFORM_LABEL[a.platform]}{a.subtitle ? ` · ${a.subtitle}` : ""}</p>
                {a.platform === "PINTEREST" && (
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
                        <button className="rounded-full border border-black/15 px-3 py-1 hover:border-brand hover:text-brand">Salvar</button>
                      </>
                    ) : (
                      <span id={`board-${a.id}`}>{a.destinationName ?? "nenhuma"}{boards.get(a.id) === null ? " (não foi possível listar as pastas agora)" : ""}</span>
                    )}
                  </form>
                )}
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
