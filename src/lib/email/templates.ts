// Modelos dos e-mails transacionais (HTML simples e compatível com clientes de e-mail).
import { BASE_URL } from "../env";
import { PLANS, formatBRL } from "../plans";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const fmtDate = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
const hello = (name?: string | null) => (name ? `Olá, ${name.split(" ")[0]}!` : "Olá!");

type Block = { p?: string; button?: { label: string; url: string } };

function layout(title: string, blocks: Block[]) {
  const body = blocks
    .map((b) =>
      b.button
        ? `<p style="margin:24px 0"><a href="${esc(b.button.url)}" style="background:#0A6CF0;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:600;display:inline-block">${esc(b.button.label)}</a></p>`
        : `<p style="margin:0 0 14px;line-height:1.55">${b.p}</p>`,
    )
    .join("");
  const html = `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#f4f5f7;font-family:Arial,Helvetica,sans-serif;color:#1F2328">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:16px;padding:32px">
<tr><td><img src="${BASE_URL}/postador-logo.png" alt="Postador" height="36" style="display:block;margin-bottom:24px"></td></tr>
<tr><td><h1 style="font-size:22px;margin:0 0 18px">${esc(title)}</h1>${body}</td></tr>
<tr><td style="padding-top:24px;border-top:1px solid #eee;font-size:12px;color:#6b7280">Postador.site · <a href="${BASE_URL}" style="color:#6b7280">postador.site</a></td></tr>
</table></td></tr></table></body></html>`;
  const text = [title, "", ...blocks.map((b) => (b.button ? `${b.button.label}: ${b.button.url}` : b.p!.replace(/<[^>]+>/g, "")))].join("\n\n");
  return { html, text };
}

export function welcomeEmail(name?: string | null) {
  const free = PLANS.FREE;
  return {
    subject: "Boas-vindas ao Postador",
    ...layout("Sua conta está pronta", [
      { p: esc(hello(name)) },
      { p: `Com o plano Grátis você já pode cadastrar até ${free.maxCompanies} empresas, conectar ${free.maxSocialAccounts} contas de redes e deixar até ${free.maxScheduledAtOnce} publicações agendadas ao mesmo tempo.` },
      { p: "Comece criando sua empresa e conectando as redes. Depois é só enviar a foto ou o vídeo, escrever a legenda e escolher a hora." },
      { button: { label: "Abrir o painel", url: `${BASE_URL}/app` } },
    ]),
  };
}

export function proActivatedEmail(name?: string | null) {
  const pro = PLANS.PRO;
  return {
    subject: "Seu plano Pro está ativo",
    ...layout("Pagamento confirmado: bem-vindo ao Pro", [
      { p: esc(hello(name)) },
      { p: `Recebemos seu pagamento de ${formatBRL(pro.priceBRL)}. Agora você tem agendamentos ilimitados, até ${pro.maxCompanies} empresas e ${pro.aiCaptionsPerMonth} legendas com IA por mês.` },
      { p: "A cobrança é mensal pelo Mercado Pago, e você pode cancelar quando quiser na tela Plano." },
      { button: { label: "Ver meu plano", url: `${BASE_URL}/app/plano` } },
    ]),
  };
}

export function subscriptionCancelledEmail(name: string | null | undefined, until: Date | null) {
  return {
    subject: "Sua assinatura do Pro foi cancelada",
    ...layout("Assinatura cancelada", [
      { p: esc(hello(name)) },
      { p: until
        ? `Sua assinatura do Pro foi cancelada e nenhuma nova cobrança será feita. Você continua no Pro até <strong>${fmtDate(until)}</strong>; depois disso a conta volta para o plano Grátis, sem apagar nada.`
        : "Sua assinatura do Pro foi cancelada e nenhuma nova cobrança será feita. Sua conta volta para o plano Grátis, sem apagar nada." },
      { p: "Se mudar de ideia, é só assinar de novo na tela Plano." },
      { button: { label: "Ver meu plano", url: `${BASE_URL}/app/plano` } },
    ]),
  };
}

export function backToFreeEmail(name?: string | null) {
  const free = PLANS.FREE;
  return {
    subject: "Sua conta voltou para o plano Grátis",
    ...layout("Você está no plano Grátis", [
      { p: esc(hello(name)) },
      { p: `O período do Pro terminou e sua conta voltou para o plano Grátis. Nada foi apagado: empresas, contas e publicações continuam lá. Acima do limite do Grátis (${free.maxCompanies} empresas, ${free.maxSocialAccounts} contas, ${free.maxScheduledAtOnce} agendamentos ao mesmo tempo), só não dá para criar itens novos.` },
      { button: { label: "Assinar o Pro de novo", url: `${BASE_URL}/app/plano` } },
    ]),
  };
}

export function resetPasswordEmail(name: string | null | undefined, url: string) {
  return {
    subject: "Redefinir sua senha do Postador",
    ...layout("Redefinir senha", [
      { p: esc(hello(name)) },
      { p: "Recebemos um pedido para redefinir a senha da sua conta. O link vale por 1 hora." },
      { button: { label: "Criar nova senha", url } },
      { p: "Se não foi você, ignore este e-mail: sua senha continua a mesma." },
    ]),
  };
}

// Problema relatado pelo cliente na tela Meus dados (vai para o contato@ do Postador).
export function problemReportEmail(r: { name?: string | null; email: string; plan: string; workspaceId: string; message: string }) {
  return {
    subject: `[Problema relatado] ${r.email}`,
    ...layout("Problema relatado por um cliente", [
      { p: `<strong>Cliente:</strong> ${esc(r.name || "(sem nome)")} &lt;${esc(r.email)}&gt;` },
      { p: `<strong>Plano:</strong> ${esc(r.plan)} · <strong>Workspace:</strong> ${esc(r.workspaceId)}` },
      { p: esc(r.message).replace(/\n/g, "<br>") },
    ]),
    replyTo: r.email,
  };
}
