import Link from "next/link";
import { Logo, AppIcon } from "@/components/Logo";
import { TRIAL_DAYS } from "@/lib/plans";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="bg-brand px-4 py-2 text-center text-sm font-medium text-white">
        Teste grátis por {TRIAL_DAYS.PRO} dias, sem cartão de crédito.{" "}
        <Link href="/cadastrar" className="font-bold underline underline-offset-2">Começar meu teste</Link>
      </div>
      <header className="bg-dots text-white">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <Logo onDark large />
          <nav className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[15px]">
            <Link href="/#vantagens" className="hidden text-white/75 hover:text-white md:inline">Vantagens</Link>
            <Link href="/#como-funciona" className="hidden text-white/75 hover:text-white md:inline">Como funciona</Link>
            <Link href="/precos" className="text-white/75 hover:text-white">Planos</Link>
            <Link href="/precos#duvidas" className="hidden text-white/75 hover:text-white md:inline">Dúvidas</Link>
            <Link href="/entrar" className="font-semibold text-white">Entrar</Link>
            <Link href="/cadastrar" className="cta rounded-xl bg-brand px-5 py-3 font-extrabold tracking-wide text-white hover:bg-brand-dark">TESTE GRÁTIS</Link>
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="bg-night text-white/60">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-9 text-sm">
          <div className="flex items-center gap-3">
            <span className="flex size-8 items-center justify-center rounded-lg bg-white"><AppIcon size={28} /></span>
            <span>© {new Date().getFullYear()} Postador.site · GC Tecnologia · <a href="mailto:contato@postador.site" className="hover:text-white">contato@postador.site</a></span>
          </div>
          <nav className="flex flex-wrap gap-5">
            <Link href="/precos" className="hover:text-white">Planos</Link>
            <Link href="/termos" className="hover:text-white">Termos de Serviço</Link>
            <Link href="/privacidade" className="hover:text-white">Privacidade</Link>
            <Link href="/exclusao-de-dados" className="hover:text-white">Exclusão de dados</Link>
          </nav>
        </div>
      </footer>
    </>
  );
}
