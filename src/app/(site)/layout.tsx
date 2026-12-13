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
      <footer className="mx-auto w-full max-w-5xl px-6 py-10 text-sm text-black/50">
        © {new Date().getFullYear()} Postador.site
      </footer>
    </>
  );
}
