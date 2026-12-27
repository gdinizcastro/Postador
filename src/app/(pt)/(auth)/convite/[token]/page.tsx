import { headers } from "next/headers";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { findInvitation } from "@/lib/team";
import { ROLE_HELP, ROLE_LABEL } from "@/lib/team-shared";
import { acceptInviteAction } from "./actions";

export const metadata = { title: "Convite para a equipe", robots: { index: false } };

const btn = "cta block w-full rounded-xl py-3 text-center font-bold";

// Link do e-mail de convite: mostra quem convidou e pede para entrar (ou criar conta) com o e-mail do convite.
export default async function ConvitePage({ params, searchParams }: PageProps<"/convite/[token]">) {
  const { token } = await params;
  const { erro } = await searchParams;
  const inv = await findInvitation(token);
  if (!inv)
    return (
      <div>
        <h1 className="text-2xl font-semibold">Convite indisponível</h1>
        <p className="mt-3 text-sm text-black/65">Este convite não existe mais, já foi usado ou venceu. Peça um novo a quem convidou você.</p>
        <Link href="/entrar" className={`${btn} mt-6 bg-brand text-white`}>Entrar no Postador</Link>
      </div>
    );
  const session = await auth.api.getSession({ headers: await headers() });
  const role = inv.role === "OWNER" ? "EDITOR" : inv.role;
  return (
    <div>
      <h1 className="text-2xl font-semibold">Convite para a equipe</h1>
      <p className="mt-3 text-sm text-black/70">
        Você foi convidado para a equipe <strong>{inv.workspace.name}</strong> como <strong>{ROLE_LABEL[role]}</strong>.
      </p>
      <p className="mt-1 text-xs text-black/55">{ROLE_HELP[role]}</p>
      {typeof erro === "string" && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{erro}</p>}
      {session ? (
        <form action={acceptInviteAction} className="mt-6">
          <input type="hidden" name="token" value={token} />
          <p className="mb-3 text-xs text-black/55">Entrando como {session.user.email}.</p>
          <button className={`${btn} bg-brand text-white hover:bg-brand-dark`}>Aceitar o convite</button>
        </form>
      ) : (
        <div className="mt-6 space-y-3">
          <p className="text-xs text-black/55">Entre ou crie sua conta com o e-mail <strong>{inv.email}</strong>.</p>
          <Link href={`/cadastrar?convite=${encodeURIComponent(token)}`} className={`${btn} bg-brand text-white hover:bg-brand-dark`}>Criar conta</Link>
          <Link href={`/entrar?proximo=${encodeURIComponent(`/convite/${token}`)}`} className={`${btn} border border-black/15`}>Já tenho conta</Link>
        </div>
      )}
    </div>
  );
}
