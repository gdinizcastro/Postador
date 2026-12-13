import Link from "next/link";
import { Logo } from "@/components/Logo";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="mx-auto w-full max-w-5xl flex items-center justify-between px-6 py-5">
        <Logo />
        <nav className="flex items-center gap-5 text-sm">
          <Link href="/precos" className="hover:text-brand">Preços</Link>
          <Link href="/entrar" className="hover:text-brand">Entrar</Link>
          <Link href="/cadastrar" className="rounded-full bg-ink px-4 py-2 text-white hover:bg-black">Começar grátis</Link>
        </nav>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-4 px-6 py-10 text-sm text-black/50">
        <span>© {new Date().getFullYear()} Postador.site</span>
        <nav className="flex gap-5">
          <Link href="/termos" className="hover:text-black">Termos de Serviço</Link>
          <Link href="/privacidade" className="hover:text-black">Privacidade</Link>
          <Link href="/exclusao-de-dados" className="hover:text-black">Exclusão de dados</Link>
        </nav>
      </footer>
    </>
  );
}
