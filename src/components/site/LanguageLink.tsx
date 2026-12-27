"use client";

import { LANG_COOKIE, type SiteLang } from "@/lib/locale";

const HREF: Record<SiteLang, string> = { pt: "/", en: "/en" };
const HREF_LANG: Record<SiteLang, string> = { pt: "pt-BR", en: "en" };

// Link direto para o outro idioma, sem redirecionamento. No clique, guarda a escolha no cookie que o proxy lê
// (src/proxy.ts), para a pessoa não ser levada de volta. O endereço antigo /?lang=… continua funcionando.
export function LanguageLink({ to, children, ...rest }: { to: SiteLang; children: React.ReactNode; className?: string; title?: string }) {
  return (
    <a href={HREF[to]} hrefLang={HREF_LANG[to]} lang={HREF_LANG[to]} {...rest}
      onClick={() => { document.cookie = `${LANG_COOKIE}=${to}; path=/; max-age=${365 * 24 * 3600}; samesite=lax`; }}>
      {children}
    </a>
  );
}
