// Créditos do X: quanto cada post custa. Usado no servidor e nas telas.
import twitter from "twitter-text";
import type { XCreditKind } from "@/generated/prisma/enums";

// O X cobra por post enviado pela API, e bem mais quando o texto tem link.
export const X_POST_CREDITS = 10;
export const X_LINK_POST_CREDITS = 100;

// Mesma regra do X para reconhecer links (biblioteca oficial): "loja.com.br" sem https também é link.
export const hasXLink = (text: string) => twitter.extractUrls(text).length > 0;
export const xPostCredits = (text: string) => (hasXLink(text) ? X_LINK_POST_CREDITS : X_POST_CREDITS);

export const formatCredits = (n: number) => `${n.toLocaleString("pt-BR")} ${Math.abs(n) === 1 ? "crédito" : "créditos"}`;

export const X_ENTRY_LABEL: Record<XCreditKind, string> = {
  PURCHASE: "Compra de créditos",
  RECHARGE: "Recarga mensal",
  ADMIN: "Ajuste do Postador",
  POST: "Post no X",
};
