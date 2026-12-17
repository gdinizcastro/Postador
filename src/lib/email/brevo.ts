// Brevo: e-mails transacionais e listas de contatos ("Clientes grátis" / "Clientes pagantes").
// Sem BREVO_API_KEY tudo vira um aviso no log e nada é enviado (o app funciona normalmente).
import { env } from "../env";

const API = "https://api.brevo.com/v3";

export const brevoEnabled = () => Boolean(env.BREVO_API_KEY);

async function call(path: string, body: unknown) {
  const res = await fetch(`${API}${path}`, {
    method: "POST",
    headers: { "api-key": env.BREVO_API_KEY!, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Brevo ${path} respondeu ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

export type Email = { to: { email: string; name?: string | null }; subject: string; html: string; text: string; replyTo?: string };

export async function sendEmail(mail: Email) {
  if (!brevoEnabled()) {
    console.warn(`[email] BREVO_API_KEY vazio; não enviado: "${mail.subject}"`);
    return false;
  }
  await call("/smtp/email", {
    sender: { email: env.EMAIL_FROM, name: env.EMAIL_FROM_NAME },
    to: [{ email: mail.to.email, ...(mail.to.name ? { name: mail.to.name } : {}) }],
    subject: mail.subject,
    htmlContent: mail.html,
    textContent: mail.text,
    ...(mail.replyTo ? { replyTo: { email: mail.replyTo } } : {}),
  });
  return true;
}

export type ContactList = "FREE" | "PAID";

const listId = (l: ContactList) => (l === "FREE" ? env.BREVO_LIST_FREE_ID : env.BREVO_LIST_PAID_ID);

// Cria ou atualiza o contato e deixa ele só na lista certa (sai da outra).
export async function setContactList(contact: { email: string; name?: string | null }, list: ContactList) {
  const add = listId(list);
  const remove = listId(list === "FREE" ? "PAID" : "FREE");
  if (!brevoEnabled() || !add) return false;
  await call("/contacts", {
    email: contact.email,
    attributes: contact.name ? { FIRSTNAME: contact.name.split(" ")[0] } : {},
    listIds: [add],
    ...(remove ? { unlinkListIds: [remove] } : {}),
    updateEnabled: true,
  });
  return true;
}
