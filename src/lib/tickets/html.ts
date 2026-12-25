// Limpeza do HTML das respostas: só passa uma lista curta de tags. Vale ao guardar, ao mostrar e ao enviar.
import sanitize from "sanitize-html";

const TAGS = ["p", "br", "strong", "em", "u", "h2", "h3", "h4", "ul", "ol", "li", "blockquote", "a"];
const ALIGN = { "al-centro": "center", "al-direita": "right", "al-justificado": "justify" } as const;
const ALIGNABLE = ["p", "h2", "h3", "h4", "li", "blockquote"];

const OPTIONS: sanitize.IOptions = {
  allowedTags: TAGS,
  allowedAttributes: { a: ["href"] },
  allowedClasses: Object.fromEntries(ALIGNABLE.map((t) => [t, Object.keys(ALIGN)])),
  allowedSchemes: ["http", "https", "mailto", "tel"],
  allowProtocolRelative: false,
  nestingLimit: 30,
  transformTags: { b: "strong", i: "em", div: "p", h1: "h2" },
};

// Parágrafo vazio é sobra do editor; linha em branco de propósito vem como <p><br></p> e fica.
export const cleanTicketHtml = (html: string) => sanitize(html, OPTIONS).replace(/<p[^>]*><\/p>/g, "").trim();

const STYLE: Record<string, string> = {
  p: "margin:0 0 14px;line-height:1.55",
  h2: "margin:0 0 14px;font-size:21px",
  h3: "margin:0 0 12px;font-size:18px",
  h4: "margin:0 0 10px;font-size:16px",
  ul: "margin:0 0 14px;padding-left:24px",
  ol: "margin:0 0 14px;padding-left:24px",
  li: "margin:0 0 6px;line-height:1.55",
  blockquote: "margin:0 0 14px;padding-left:12px;border-left:3px solid #d0d7de;color:#57606a",
  a: "color:#0A6CF0",
};

// Muitos programas de e-mail ignoram CSS à parte: o estilo vai dentro de cada tag.
export function ticketHtmlForEmail(html: string) {
  return sanitize(cleanTicketHtml(html), {
    allowedTags: TAGS,
    allowedAttributes: { "*": ["style"], a: ["href", "style"] },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    transformTags: {
      "*": (tagName, attribs) => {
        const align = ALIGN[attribs.class as keyof typeof ALIGN];
        const style = [STYLE[tagName], align && `text-align:${align}`].filter(Boolean).join(";");
        return { tagName, attribs: { ...(attribs.href ? { href: attribs.href } : {}), ...(style ? { style } : {}) } };
      },
    },
  });
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', nbsp: " " };

// HTML (do editor ou de um e-mail recebido) para texto simples. O resultado é texto, nunca HTML: escape ao mostrar.
export function htmlToText(html: string) {
  const flat = sanitize(html, {
    allowedTags: ["p", "br", "li", "tr", "h1", "h2", "h3", "h4", "blockquote", "a"],
    allowedAttributes: { a: ["href"] },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    nestingLimit: 50,
    transformTags: { div: "p" },
    textFilter: (t) => t.replace(/\s+/g, " "),
  });
  return flat
    .replace(/<a href="([^"]*)">([^<]*)<\/a>/g, (_, href: string, label: string) => {
      const url = href.replace(/^(mailto|tel):/, "");
      return !label.trim() || label.trim() === url ? url : `${label} (${url})`;
    })
    .replace(/<br ?\/?>/g, "\n")
    .replace(/<li>/g, "\n- ")
    .replace(/<\/(p|h[1-4]|blockquote)>/g, "\n\n")
    .replace(/<\/tr>/g, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&(amp|lt|gt|quot|nbsp);/g, (_, e: string) => ENTITIES[e])
    .replace(/\u00a0/g, " ")
    .split("\n").map((l) => l.trim()).join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
