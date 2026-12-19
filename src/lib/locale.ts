// Idioma do site público: decide se quem abre a home (/) vai para a versão em inglês (/en).
// Regras (pensadas para não atrapalhar o Google):
// - só na home e só para pessoas: robôs (Googlebot e afins) sempre veem a página pedida, e o
//   hreflang entre / e /en diz ao Google qual versão mostrar em cada país;
// - quem escolheu um idioma no seletor (cookie) fica sempre nele;
// - sem cabeçalho de idioma, ou com português em qualquer posição da lista, fica em português.
// Não há como saber o país pelo IP neste servidor (o Cloudflare está sem proxy), então o idioma
// do navegador é o sinal usado: quem está fora do Brasil quase sempre tem o navegador em outra língua.

export const LANG_COOKIE = "postador_lang";
export type SiteLang = "pt" | "en";

const BOT = /bot|crawl|spider|slurp|facebookexternalhit|facebot|embedly|preview|lighthouse|headless|bingpreview|google|whatsapp|telegram|discord|linkedin|pinterest|twitter|curl|wget|python|axios|node-fetch|go-http|java\//i;

export const isBot = (userAgent: string | null | undefined) => !userAgent || BOT.test(userAgent);

export const parseLang = (v: string | null | undefined): SiteLang | null => (v === "pt" || v === "en" ? v : null);

// Idiomas do cabeçalho Accept-Language, do preferido ao menos preferido (ignora q=0).
export function acceptedLanguages(header: string | null | undefined): string[] {
  if (!header) return [];
  return header
    .split(",")
    .map((part, i) => {
      const [tag, ...params] = part.trim().split(";");
      const q = Number(params.find((p) => p.trim().startsWith("q="))?.trim().slice(2) ?? 1);
      return { tag: tag.trim().toLowerCase(), q: Number.isFinite(q) ? q : 0, i };
    })
    .filter((l) => l.tag && l.tag !== "*" && l.q > 0)
    .sort((a, b) => b.q - a.q || a.i - b.i)
    .map((l) => l.tag);
}

// Para onde mandar quem abriu a home: "en" redireciona para /en; null deixa na home.
export function homeRedirect({ userAgent, acceptLanguage, cookie }: { userAgent?: string | null; acceptLanguage?: string | null; cookie?: string | null }): SiteLang | null {
  const chosen = parseLang(cookie);
  if (chosen) return chosen === "en" ? "en" : null;
  if (isBot(userAgent)) return null;
  const langs = acceptedLanguages(acceptLanguage);
  if (langs.length === 0) return null;
  if (langs.some((l) => l === "pt" || l.startsWith("pt-"))) return null;
  return "en";
}
