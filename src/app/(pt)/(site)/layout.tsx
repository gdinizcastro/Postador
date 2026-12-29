import { LEGAL } from "@/lib/legal";
import Link from "next/link";
import { Logo, AppIcon } from "@/components/Logo";
import { FeaturesMenu } from "@/components/site/FeaturesMenu";
import { LanguageLink } from "@/components/site/LanguageLink";
import { GUIDES } from "@/components/site/guides";
import { LanguageSwitcher } from "@/components/site/LanguageSwitcher";
import { FEATURES, featureHref } from "@/components/site/features/catalog";
import { PlatformGlyph } from "@/components/PlatformIcon";
import { BRAND_LINKS } from "@/lib/brand-links";
import { PLATFORM_LABEL } from "@/lib/format";
import { X_ENABLED } from "@/lib/features";
import { TIERS, TRIAL_DAYS } from "@/lib/plans";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="bg-brand px-4 py-2 text-center text-sm font-medium text-white">
        Teste grátis por {TRIAL_DAYS.PRO} dias, sem cartão de crédito.{" "}
        <Link href="/cadastrar" className="font-bold underline underline-offset-2">Começar meu teste</Link>
      </div>
      <header className="bg-dots text-white">
        <div className="relative mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <Logo onDark large />
          <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[15px] md:gap-x-4 md:text-sm">
            <FeaturesMenu />
            <Link href="/#como-funciona" className="hidden text-white/75 hover:text-white md:inline">Como funciona</Link>
            <Link href="/precos" className="text-white/75 hover:text-white">Planos</Link>
            <Link href="/afiliados" className="text-white/75 hover:text-white">Afiliados</Link>
            <Link href="/precos#duvidas" className="hidden text-white/75 hover:text-white md:inline">Dúvidas</Link>
            <LanguageSwitcher current="pt" />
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
            <span>© {new Date().getFullYear()} Postador.site · {LEGAL.billingName} · CNPJ {LEGAL.cnpj} · <a href="mailto:contato@postador.site" className="hover:text-white">contato@postador.site</a></span>
          </div>
          <nav aria-label="Funcionalidades" className="flex w-full flex-wrap gap-x-5 gap-y-2">
            <span className="font-bold text-white/80">Funcionalidades:</span>
            {FEATURES.map((f) => <Link key={f.slug} href={featureHref(f.slug)} className="hover:text-white">{f.label}</Link>)}
          </nav>
          <nav aria-label="Guias" className="flex w-full flex-wrap gap-x-5 gap-y-2">
            <span className="font-bold text-white/80">Guias:</span>
            {GUIDES.map((g) => <Link key={g.path} href={g.path} className="hover:text-white">{g.label}</Link>)}
          </nav>
          <nav className="flex flex-wrap gap-5">
            <Link href="/precos" className="hover:text-white">Planos</Link>
            <Link href="/pro-ia" className="hover:text-white">Plano {TIERS.PRO_AI.label}</Link>
            <Link href="/afiliados" className="hover:text-white">Afiliados</Link>
            <Link href="/sobre" className="hover:text-white">Sobre</Link>
            {X_ENABLED && <Link href="/entenda-cobranca-x" className="hover:text-white">Cobrança do X</Link>}
            <Link href="/termos" className="hover:text-white">Termos de Serviço</Link>
            <Link href="/privacidade" className="hover:text-white">Privacidade</Link>
            <Link href="/exclusao-de-dados" className="hover:text-white">Exclusão de dados</Link>
            <Link href="/documentacao" className="hover:text-white">Documentação</Link>
            <Link href="/suporte" className="hover:text-white">Suporte</Link>
            <LanguageLink to="en" className="hover:text-white">English</LanguageLink>
          </nav>
          {BRAND_LINKS.length > 0 && (
            <ul className="flex w-full items-center gap-3 md:w-auto">
              {BRAND_LINKS.map(({ platform, url }) => (
                <li key={platform}>
                  <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`Postador.site no ${PLATFORM_LABEL[platform]}`} title={`Postador.site no ${PLATFORM_LABEL[platform]}`}
                    className="flex size-10 items-center justify-center rounded-full bg-white/10 text-white/80 transition hover:-translate-y-0.5 hover:bg-white hover:text-night">
                    <PlatformGlyph platform={platform} className="size-[18px]" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </footer>
    </>
  );
}
