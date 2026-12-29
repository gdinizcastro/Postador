// Modelos dos e-mails transacionais (HTML simples e compatível com clientes de e-mail).
import { formatCredits, X_LINK_POST_CREDITS, X_POST_CREDITS } from "../x-credits-shared";
import { BASE_URL } from "../env";
import { CYCLE_LABEL, FREE_SUMMARY, priceOf, TIERS, TRIAL_DAYS, formatBRL, tierSlug } from "../plans";
import type { BillingCycle, PlanTier } from "@/generated/prisma/enums";

// E-mails do teste e do fim do plano falam do Pro (o plano de entrada).
const PLANS = { PRO: TIERS.PRO };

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

export function welcomeEmail(name: string | null | undefined, trialEndsAt: Date) {
  const pro = PLANS.PRO;
  return {
    subject: `Boas-vindas ao Postador: ${TRIAL_DAYS.PRO} dias grátis do Pro`,
    ...layout("Seu teste grátis começou", [
      { p: esc(hello(name)) },
      { p: `Você tem <strong>${TRIAL_DAYS.PRO} dias grátis</strong> com tudo do ${pro.label}, até <strong>${fmtDate(trialEndsAt)}</strong>. Não pedimos cartão: nada é cobrado sem você assinar. Depois do teste, se você não assinar, a conta continua no plano Grátis.` },
      { p: "Comece criando sua empresa e conectando as redes. Depois é só enviar a foto ou o vídeo, escrever a legenda e escolher a hora." },
      { button: { label: "Abrir o painel", url: `${BASE_URL}/app` } },
    ]),
  };
}

export function trialEndingEmail(name: string | null | undefined, endsAt: Date) {
  const pro = PLANS.PRO;
  return {
    subject: "Seu teste grátis do Postador acaba em breve",
    ...layout("Seu teste grátis está acabando", [
      { p: esc(hello(name)) },
      { p: `Seu teste grátis do ${pro.label} termina em <strong>${fmtDate(endsAt)}</strong>. Assine para continuar com tudo do ${pro.label}: ${formatBRL(pro.priceBRL)}/mês, sem fidelidade.` },
      { p: `Se não assinar, a conta passa para o plano Grátis: ${FREE_SUMMARY}. As redes e os agendamentos que passarem disso não serão publicados.` },
      { p: "Se você assinar agora, a primeira cobrança só acontece quando o teste acabar." },
      { button: { label: `Assinar o ${pro.label}`, url: `${BASE_URL}/app/plano` } },
    ]),
  };
}

export function trialEndedEmail(name?: string | null) {
  const pro = PLANS.PRO;
  return {
    subject: "Seu teste grátis do Postador terminou",
    ...layout("Seu teste grátis terminou", [
      { p: esc(hello(name)) },
      { p: `Seu teste acabou e sua conta agora está no <strong>plano Grátis</strong>, sem prazo e sem cobrança: ${FREE_SUMMARY}. Nada foi apagado, mas as redes e os agendamentos que passam desses limites não são publicados até você assinar.` },
      { p: `Assine o ${pro.label} por ${formatBRL(pro.priceBRL)}/mês para publicar sem esses limites e usar as legendas com IA.` },
      { button: { label: `Assinar o ${pro.label}`, url: `${BASE_URL}/app/plano` } },
    ]),
  };
}

export function proActivatedEmail(name?: string | null, tier: PlanTier = "PRO", cycle: BillingCycle = "MONTHLY") {
  const pro = TIERS[tier];
  const yearly = cycle === "YEARLY";
  const ai = tier === "PRO_AI"
    ? `, ${pro.aiImagesPerMonth} imagens, ${pro.aiVideosPerMonth} vídeos e ${pro.aiAnalysesPerMonth} análises da concorrência com IA por mês`
    : "";
  return {
    subject: `Seu plano ${pro.label} está ativo`,
    ...layout(`Assinatura confirmada: bem-vindo ao ${pro.label}`, [
      { p: esc(hello(name)) },
      { p: `Sua assinatura ${CYCLE_LABEL[cycle]} de ${formatBRL(priceOf(tier, cycle))}/${yearly ? "ano" : "mês"} está ativa. Você tem agendamentos ilimitados, até ${pro.maxCompanies} empresas, ${pro.aiCaptionsPerMonth} legendas com IA por mês${ai}.` },
      { p: `A cobrança é ${yearly ? "anual" : "mensal"} pelo Mercado Pago, e você pode cancelar quando quiser em Meus dados.` },
      { button: { label: "Ver meu plano", url: `${BASE_URL}/app/plano` } },
    ]),
  };
}

export function pixPaidEmail(name: string | null | undefined, paidUntil: Date, tier: PlanTier = "PRO", amount: number = TIERS[tier].priceBRL) {
  const pro = TIERS[tier];
  return {
    subject: `Pix confirmado: seu ${pro.label} está ativo`,
    ...layout("Pagamento por Pix confirmado", [
      { p: esc(hello(name)) },
      { p: `Recebemos seu Pix de ${formatBRL(amount)}. Seu ${pro.label} está pago até <strong>${fmtDate(paidUntil)}</strong>.` },
      { p: "O Pix não renova sozinho: 3 dias antes do vencimento, mandamos um e-mail para você renovar com um clique." },
      { button: { label: "Abrir o painel", url: `${BASE_URL}/app` } },
    ]),
  };
}

export function xCreditsEmail(name: string | null | undefined, credits: number, amount: number) {
  return {
    subject: `Seus ${formatCredits(credits)} do X já estão na conta`,
    ...layout("Créditos do X confirmados", [
      { p: esc(hello(name)) },
      { p: `Recebemos seu pagamento de ${formatBRL(amount)} e colocamos <strong>${formatCredits(credits)}</strong> do X na sua conta. Eles não vencem.` },
      { p: `Cada post no X usa ${X_POST_CREDITS} créditos, ou ${X_LINK_POST_CREDITS} se o texto tiver link.` },
      { button: { label: "Ver meus créditos", url: `${BASE_URL}/app/plano/creditos-x` } },
    ]),
  };
}

export function pixRenewalEmail(name: string | null | undefined, paidUntil: Date, tier: PlanTier = "PRO") {
  const pro = TIERS[tier];
  return {
    subject: `Seu ${pro.label} vence em ${fmtDate(paidUntil)}: renove com Pix`,
    ...layout(`Seu ${pro.label} vence em 3 dias`, [
      { p: esc(hello(name)) },
      { p: `Seu ${pro.label}, pago por Pix, vence em <strong>${fmtDate(paidUntil)}</strong>. Renove agora para suas publicações continuarem saindo sem parar.` },
      { p: `São ${formatBRL(pro.priceBRL)} por mais 1 mês (ou ${formatBRL(priceOf(tier, "YEARLY"))} por 12 meses, com 2 meses grátis), contados a partir do vencimento: você não perde nenhum dia.` },
      { button: { label: "Renovar com Pix", url: `${BASE_URL}/app/checkout?metodo=pix&plano=${tierSlug(tier)}` } },
      { p: "Prefere não se preocupar todo mês? No cartão de crédito, a renovação é automática." },
    ]),
  };
}

export function subscriptionCancelledEmail(name: string | null | undefined, until: Date | null, tier: PlanTier = "PRO") {
  const label = TIERS[tier].label;
  return {
    subject: `Sua assinatura do ${label} foi cancelada`,
    ...layout("Assinatura cancelada", [
      { p: esc(hello(name)) },
      { p: until
        ? `Sua assinatura do ${label} foi cancelada e nenhuma nova cobrança será feita. Você continua no ${label} até <strong>${fmtDate(until)}</strong>; depois disso a conta passa para o plano Grátis, sem apagar nada.`
        : `Sua assinatura do ${label} foi cancelada e nenhuma nova cobrança será feita. Sua conta passa para o plano Grátis, sem apagar nada.` },
      { p: "Se mudar de ideia, é só assinar de novo na tela Plano." },
      { button: { label: "Ver meu plano", url: `${BASE_URL}/app/plano` } },
    ]),
  };
}

export function proEndedEmail(name?: string | null) {
  const pro = PLANS.PRO;
  return {
    subject: `Seu plano ${pro.label} terminou`,
    ...layout(`Seu ${pro.label} terminou`, [
      { p: esc(hello(name)) },
      { p: `O período pago do ${pro.label} terminou. Sua conta agora está no <strong>plano Grátis</strong>: ${FREE_SUMMARY}. Nada foi apagado, mas as redes e os agendamentos que passam desses limites não são publicados até você assinar de novo.` },
      { button: { label: `Assinar o ${pro.label} de novo`, url: `${BASE_URL}/app/plano` } },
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

// ---------- Tickets de suporte ----------

// Confirmação automática. Não repete a mensagem: alguém pode ter digitado o e-mail de outra pessoa.
export function ticketReceivedEmail(name: string, code: string) {
  return {
    subject: `Recebemos a sua mensagem [${code}]`,
    ...layout("Recebemos a sua mensagem", [
      { p: esc(hello(name)) },
      { p: `Seu pedido foi registrado com o protocolo <strong>${esc(code)}</strong>. Respondemos por e-mail em até 2 dias úteis.` },
      { p: "Quer acrescentar algo? É só responder este e-mail." },
      { p: "Se não foi você, pode ignorar." },
    ]),
  };
}

// Resposta escrita no painel. bodyHtml já vem limpo e com o estilo dentro de cada tag.
export function ticketReplyEmail(t: { code: string; subject: string }, bodyHtml: string, bodyText: string) {
  const note = `Protocolo ${t.code}. Para continuar a conversa, responda este e-mail.`;
  return {
    subject: `${/^re:/i.test(t.subject) ? "" : "Re: "}${t.subject} [${t.code}]`,
    html: `<!doctype html><html lang="pt-BR"><body style="margin:0;padding:16px;font-family:Arial,Helvetica,sans-serif;font-size:15px;color:#1F2328">${bodyHtml}<p style="margin:28px 0 0;padding-top:12px;border-top:1px solid #eee;font-size:12px;color:#6b7280">${esc(note)}<br>Postador.site</p></body></html>`,
    text: `${bodyText}\n\n--\n${note}\nPostador.site`,
  };
}

// Aviso aos administradores: ticket novo ou mensagem nova.
export function ticketNoticeEmail(t: { id: string; code: string; name: string; subject: string; high: boolean }, isNew: boolean) {
  const title = isNew ? "Novo ticket de suporte" : "Nova mensagem em um ticket";
  return {
    subject: `[Ticket ${t.code}] ${isNew ? "Novo" : "Nova mensagem"}: ${t.subject}`,
    ...layout(title, [
      { p: `<strong>De:</strong> ${esc(t.name)}` },
      { p: `<strong>Assunto:</strong> ${esc(t.subject)}${t.high ? " (prioridade alta)" : ""}` },
      { button: { label: "Abrir o ticket", url: `${BASE_URL}/admin/tickets/${t.id}` } },
    ]),
  };
}

// Convite para a equipe de uma conta (plano Agência).
export function teamInviteEmail(inviter: string, workspaceName: string, roleLabel: string, url: string, expiresAt: Date) {
  return {
    subject: `${inviter} convidou você para a equipe no Postador`,
    ...layout("Você foi convidado para uma equipe", [
      { p: "Olá!" },
      { p: `<strong>${esc(inviter)}</strong> convidou você para fazer parte da equipe <strong>${esc(workspaceName)}</strong> no Postador, como <strong>${esc(roleLabel)}</strong>.` },
      { p: "Com o Postador, a equipe agenda e publica posts em todas as redes de um lugar só. Se ainda não tem conta, crie uma com este mesmo e-mail (leva 1 minuto)." },
      { button: { label: "Aceitar o convite", url } },
      { p: `O convite vale até ${fmtDate(expiresAt)}. Se você não esperava este e-mail, pode ignorar.` },
    ]),
  };
}

// ---------- Aprovação dos posts pelo cliente (plano Agência) ----------
const fmtWhen = (d: Date) => d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export type ApprovalEmailKind = "request" | "reminder24h" | "reminder2h";

// Para o cliente (aprovador): link para ver a prévia e aprovar ou pedir ajuste.
export function approvalRequestEmail(name: string, companyName: string, when: Date, url: string, kind: ApprovalEmailKind) {
  const subject = kind === "request" ? `Aprovar post de ${companyName} para ${fmtWhen(when)}`
    : kind === "reminder24h" ? `Lembrete: post de ${companyName} esperando sua aprovação`
    : `Falta pouco: aprove o post de ${companyName} (sai ${fmtWhen(when)})`;
  return {
    subject,
    ...layout(kind === "request" ? "Tem um post esperando sua aprovação" : "O post ainda está esperando sua aprovação", [
      { p: esc(hello(name)) },
      { p: `O post de <strong>${esc(companyName)}</strong> está marcado para <strong>${fmtWhen(when)}</strong>. Veja como ficou e aprove ou peça um ajuste. Não precisa de senha.` },
      ...(kind === "request" ? [] : [{ p: "Sem aprovação até a hora marcada, o post não é publicado." }]),
      { button: { label: "Ver e aprovar", url } },
    ]),
  };
}

// Para a agência: o cliente decidiu, ou o post foi retido.
export function approvalDecisionEmail(companyName: string, approved: boolean, by: string, note: string | null, held: boolean, when: Date) {
  const title = approved ? `${by} aprovou o post de ${companyName}` : `${by} pediu ajuste no post de ${companyName}`;
  return {
    subject: title,
    ...layout(title, [
      ...(approved
        ? [{ p: held ? "O horário marcado já tinha passado e o post ficou retido. Escolha a nova data em Publicações › Com erro." : `Ele vai sair como marcado: ${fmtWhen(when)}.` }]
        : [{ p: `Comentário: <em>${esc(note ?? "")}</em>` }, { p: "Ajuste a legenda em Publicações e clique em Reenviar para aprovação." }]),
      { button: { label: "Abrir Publicações", url: `${BASE_URL}/app/publicacoes${held ? "?aba=erros" : ""}` } },
    ]),
  };
}

export function approvalHeldEmail(companyName: string, when: Date) {
  return {
    subject: `Post de ${companyName} não saiu: faltou a aprovação do cliente`,
    ...layout("Post retido por falta de aprovação", [
      { p: `O post de <strong>${esc(companyName)}</strong> marcado para <strong>${fmtWhen(when)}</strong> não foi aprovado a tempo e não foi publicado.` },
      { p: "Quando o cliente aprovar, avisamos você para escolher a nova data. Você também pode reenviar o pedido." },
      { button: { label: "Ver publicações retidas", url: `${BASE_URL}/app/publicacoes?aba=erros` } },
    ]),
  };
}

export function confirmationHeldEmail(companyName: string, postId: string) {
  return {
    subject: `Confirme o post do TikTok de ${companyName}`,
    ...layout("Falta confirmar um post do TikTok", [
      { p: `Um post de <strong>${esc(companyName)}</strong> pedido pela sua automação ou assistente de IA está pronto para o TikTok, mas ainda não saiu.` },
      { p: "O TikTok pede que você veja o post e escolha quem pode ver antes do envio. Assim que você confirmar, ele é publicado." },
      { button: { label: "Ver e confirmar", url: `${BASE_URL}/app/confirmar?post=${postId}` } },
    ]),
  };
}

// Aviso interno: alguém entrou na lista de espera do site em inglês.
export function waitlistJoinedEmail(e: { email: string; name: string | null; country: string | null; businessType: string | null; brands: string | null; networks: string[]; message: string | null; total: number }) {
  const row = (label: string, v: string | null | undefined) => ({ p: `<strong>${label}:</strong> ${esc(v || "—")}` });
  return {
    subject: `[Lista de espera EN] ${e.email}`,
    ...layout("Novo interessado no site em inglês", [
      row("E-mail", e.email),
      row("Nome", e.name),
      row("País", e.country),
      row("Tipo", e.businessType),
      row("Marcas", e.brands),
      row("Redes", e.networks.join(", ")),
      row("Mensagem", e.message),
      { p: `Total na lista: <strong>${e.total}</strong>.` },
      { button: { label: "Ver a lista", url: `${BASE_URL}/admin/interessados` } },
    ]),
    replyTo: e.email,
  };
}

// ---------- Afiliados ----------

export function affiliatePaidEmail(name: string, amount: number) {
  return {
    subject: `Comissão paga: ${formatBRL(amount)}`,
    ...layout("Sua comissão foi paga", [
      { p: esc(hello(name)) },
      { p: `Enviamos <strong>${formatBRL(amount)}</strong> por Pix para a chave cadastrada no programa de afiliados.` },
      { p: "Obrigado por indicar o Postador.site!" },
      { button: { label: "Ver minhas comissões", url: `${BASE_URL}/app/afiliados` } },
    ]),
  };
}

export function affiliatePayoutsDueEmail(count: number, total: number) {
  return {
    subject: `[Afiliados] ${count} pagamento(s) para fazer: ${formatBRL(total)}`,
    ...layout("Dia de pagar os afiliados", [
      { p: `Há <strong>${count}</strong> pagamento(s) em aberto, somando <strong>${formatBRL(total)}</strong>.` },
      { p: "Faça o Pix de cada um e marque como pago no painel de administração." },
      { button: { label: "Ver os pagamentos", url: `${BASE_URL}/admin/afiliados` } },
    ]),
  };
}
