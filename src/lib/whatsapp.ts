// WhatsApp Cloud API (oficial da Meta, decisão do Gustavo em 18/12/2026): pedidos de aprovação ao cliente.
// Mensagem iniciada pela empresa só pode ser um modelo aprovado pela Meta (categoria Utilidade), com
// botão de link dinâmico: https://postador.site/aprovar/{{1}} (o {{1}} recebe o token do link).
// Sem WHATSAPP_TOKEN e WHATSAPP_PHONE_NUMBER_ID no .env, nada é enviado (só e-mail).
import { env } from "./env";
import { GRAPH } from "./social/meta";

export const whatsappConfigured = () => !!(env.WHATSAPP_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID);

export type ApprovalMessageKind = "request" | "reminder24h" | "reminder2h";

// Corpo dos modelos (cadastrar igual no WhatsApp Manager, idioma pt_BR):
// (enviados para análise em 18/12/2026; Utilidade, validade de 1 hora, rodapé "Postador.site")
//  postador_aprovacao: "Olá, {{1}}! A equipe preparou um novo post da empresa {{2}}, marcado para ser publicado em {{3}}. Toque no botão abaixo para ver como o post ficou e aprovar ou pedir algum ajuste. Sem a sua aprovação, ele não será publicado."
//  postador_lembrete:  "Olá, {{1}}! O post da empresa {{2}}, marcado para ser publicado em {{3}}, ainda está esperando a sua aprovação. Toque no botão abaixo para ver como o post ficou e aprovar ou pedir algum ajuste. Sem a sua aprovação, ele não será publicado."
// Os dois com um botão "Ver e aprovar" do tipo URL dinâmica: https://postador.site/aprovar/{{1}}
export function approvalTemplate(kind: ApprovalMessageKind, name: string, companyName: string, when: string, token: string) {
  return {
    name: kind === "request" ? env.WHATSAPP_TEMPLATE_REQUEST : env.WHATSAPP_TEMPLATE_REMINDER,
    language: { code: env.WHATSAPP_TEMPLATE_LANG },
    components: [
      { type: "body", parameters: [name.split(" ")[0], companyName, when].map((text) => ({ type: "text", text })) },
      { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: token }] },
    ],
  };
}

export async function sendWhatsAppTemplate(to: string, template: ReturnType<typeof approvalTemplate>) {
  const res = await fetch(`${GRAPH}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", to, type: "template", template }),
  });
  const body = (await res.json().catch(() => ({}))) as { messages?: { id: string }[]; error?: { message?: string } };
  if (!res.ok) throw new Error(`WhatsApp: ${body.error?.message ?? res.status}`);
  return body.messages?.[0]?.id ?? null;
}
