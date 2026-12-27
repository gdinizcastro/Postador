import Link from "next/link";
import { Logo } from "@/components/Logo";
import { IconCheck } from "@/components/site/icons";
import { TRIAL_DAYS } from "@/lib/plans";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="bg-dots relative flex flex-1 flex-col items-center justify-center overflow-hidden px-6 py-14">
      <div aria-hidden className="pointer-events-none absolute -right-40 -top-56 size-[640px] rounded-full bg-[radial-gradient(circle,rgba(10,108,240,.4),rgba(10,108,240,0)_65%)]" />
      <div className="relative"><Logo onDark /></div>
      <div className="relative mt-8 w-full max-w-sm rounded-3xl bg-white p-8 shadow-[0_30px_60px_rgba(0,0,0,.4)]">{children}</div>
      <ul data-cadastro="" className="relative mt-6 flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm text-white/70">
        {[`${TRIAL_DAYS.PRO} dias grátis`, "Sem cartão de crédito"].map((t) => <li key={t} className="flex items-center gap-1.5"><IconCheck className="size-3.5 text-go" />{t}</li>)}
      </ul>
      <Link href="/" data-app-oculto="" className="relative mt-4 text-sm text-white/50 hover:text-white">Voltar para o site</Link>
    </main>
  );
}
