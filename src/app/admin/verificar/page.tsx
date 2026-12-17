import { Flash } from "@/components/Flash";
import { requireAdmin } from "@/lib/admin-session";
import { redirect } from "next/navigation";
import { verifyAdminCode } from "../actions";

export const metadata = { title: "Confirmar acesso" };

export default async function Page({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { user } = await requireAdmin({ step: false });
  if (!user.twoFactorEnabled) redirect("/admin/seguranca");
  const { erro } = await searchParams;
  return (
    <div className="mx-auto max-w-sm pt-10">
      <h1 className="text-2xl font-bold">Confirmar acesso</h1>
      <p className="mt-2 text-sm text-black/60">Digite o código de 6 números do seu app autenticador. Vale por 12 horas neste navegador.</p>
      <Flash erro={erro} />
      <form action={verifyAdminCode} className="mt-6 flex flex-col gap-3">
        <input name="code" inputMode="numeric" autoComplete="one-time-code" autoFocus required maxLength={11} placeholder="000000"
          className="rounded-xl border border-black/15 px-4 py-3 text-center text-2xl tracking-[0.4em] outline-none focus:border-brand" />
        <button className="rounded-xl bg-brand py-3 font-semibold text-white hover:bg-brand-dark">Entrar no painel</button>
      </form>
    </div>
  );
}
