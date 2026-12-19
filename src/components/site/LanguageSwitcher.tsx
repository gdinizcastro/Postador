import type { SiteLang } from "@/lib/locale";

// Seletor de idioma do site público. Os links passam por /?lang=…, que guarda a escolha num cookie
// (src/proxy.ts) para a pessoa não ser levada de volta automaticamente para o outro idioma.
const OPTIONS: { lang: SiteLang; label: string; name: string; hrefLang: string }[] = [
  { lang: "pt", label: "PT", name: "Português", hrefLang: "pt-BR" },
  { lang: "en", label: "EN", name: "English", hrefLang: "en" },
];

export function LanguageSwitcher({ current, onDark = true }: { current: SiteLang; onDark?: boolean }) {
  return (
    <nav aria-label={current === "en" ? "Language" : "Idioma"}
      className={`flex items-center gap-0.5 rounded-full border p-0.5 text-xs font-bold ${onDark ? "border-white/20" : "border-black/15"}`}>
      <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={`ml-1.5 mr-0.5 size-3.5 ${onDark ? "text-white/60" : "text-black/50"}`}>
        <circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" />
      </svg>
      {OPTIONS.map((o) => o.lang === current ? (
        <span key={o.lang} aria-current="true" title={o.name}
          className={`rounded-full px-2.5 py-1 ${onDark ? "bg-white text-night" : "bg-night text-white"}`}>{o.label}</span>
      ) : (
        <a key={o.lang} href={`/?lang=${o.lang}`} hrefLang={o.hrefLang} lang={o.hrefLang} title={o.name}
          className={`rounded-full px-2.5 py-1 ${onDark ? "text-white/70 hover:text-white" : "text-black/60 hover:text-black"}`}>{o.label}</a>
      ))}
    </nav>
  );
}
