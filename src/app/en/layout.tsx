import { LEGAL } from "@/lib/legal";
import Link from "next/link";
import { Logo, AppIcon } from "@/components/Logo";
import { RootDocument } from "@/components/RootDocument";
import { LanguageLink } from "@/components/site/LanguageLink";
import { LanguageSwitcher } from "@/components/site/LanguageSwitcher";
import { ROOT_METADATA } from "@/lib/seo";

export const metadata = ROOT_METADATA;

// Site em inglês (por enquanto só a página de lista de espera), com layout raiz próprio para o <html lang="en">.
// O hreflang da página liga /en e / para o Google.
export default function EnglishLayout({ children }: { children: React.ReactNode }) {
  return (
    <RootDocument lang="en">
      <div className="bg-brand px-4 py-2 text-center text-sm font-medium text-white">
        Postador.site is coming to English speakers.{" "}
        <a href="#waitlist" className="font-bold underline underline-offset-2">Get early access</a>
      </div>
      <header className="bg-dots text-white">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <Logo onDark large href="/en" />
          <nav className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[15px]">
            <a href="#features" className="hidden text-white/75 hover:text-white md:inline">Features</a>
            <a href="#how-it-works" className="hidden text-white/75 hover:text-white md:inline">How it works</a>
            <a href="#faq" className="hidden text-white/75 hover:text-white md:inline">FAQ</a>
            <LanguageSwitcher current="en" />
            <a href="#waitlist" className="cta rounded-xl bg-brand px-5 py-3 font-extrabold tracking-wide text-white hover:bg-brand-dark">JOIN THE WAITLIST</a>
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="bg-night text-white/60">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-9 text-sm">
          <div className="flex items-center gap-3">
            <span className="flex size-8 items-center justify-center rounded-lg bg-white"><AppIcon size={28} /></span>
            <span>© {new Date().getFullYear()} Postador.site · {LEGAL.billingName} · CNPJ {LEGAL.cnpj} · <a href="mailto:contato@postador.site" className="hover:text-white">contato@postador.site</a></span>
          </div>
          <nav className="flex flex-wrap gap-5">
            <Link href="/termos" className="hover:text-white">Terms of Service (PT)</Link>
            <Link href="/privacidade" className="hover:text-white">Privacy (PT)</Link>
            <Link href="/documentacao" className="hover:text-white">Documentation (PT)</Link>
            <Link href="/suporte" className="hover:text-white">Support</Link>
            <LanguageLink to="pt" className="hover:text-white">Versão em português</LanguageLink>
          </nav>
        </div>
      </footer>
    </RootDocument>
  );
}
