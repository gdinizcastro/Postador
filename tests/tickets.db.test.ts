// Tickets de suporte: e-mail recebido, formulários, protocolo, resposta pelo Brevo e limites.
import assert from "node:assert/strict";
import { after, afterEach, before, test } from "node:test";
import { POST } from "@/app/api/tickets/entrada/route";
import { deleteUser } from "@/lib/admin";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { closeQueue, redis } from "@/lib/queue";
import { closeRateLimit } from "@/lib/rate-limit";
import { afterReceived, blockSender, cleanupFilteredTickets, deleteTicket, getTicket, listTickets, newCode, openPanelTicket, openSiteTicket, receiveEmail, replyTicket, resendReply, RETRY_DELAYS_MS, sendStateOf, setCopyTo, setTicketStatus, TicketError, unblockSender, unfilterTicket } from "@/lib/tickets";
import { cleanTicketHtml, htmlToText, ticketHtmlForEmail } from "@/lib/tickets/html";
import { parseInbound, senderConfirmed } from "@/lib/tickets/parse-email";
import { splitQuoted } from "@/lib/tickets/shared";
import { INBOUND_HEADER, inboundKey, inboundKeyValid, workerCode } from "@/lib/tickets/worker-code";
import { cleanup, mockFetch, restoreFetch, seedWorkspace } from "./helpers";

async function clearAll() {
  await db.ticket.deleteMany();
  await db.ticketSetting.deleteMany();
  await db.ticketSender.deleteMany();
  const r = redis();
  const keys = await r.keys("limite:ticket:*");
  if (keys.length) await r.del(...keys);
  r.disconnect();
}

before(() => {
  env.BREVO_API_KEY = "teste";
  env.ADMIN_EMAILS = "dona@exemplo.com";
  RETRY_DELAYS_MS.fill(1);
});
afterEach(async () => { restoreFetch(); await clearAll(); });
after(async () => {
  await db.adminLog.deleteMany({});
  await cleanup();
  closeRateLimit();
  await closeQueue();
  await db.$disconnect();
});

const AUTH_OK = "Authentication-Results: mx.cloudflare.net; dkim=pass header.d=cliente.com; dmarc=pass header.from=cliente.com policy.dmarc=none; spf=pass smtp.mailfrom=ana@cliente.com";
let n = 0;
type Raw = { from?: string; subject?: string; body?: string; headers?: string[]; id?: string; auth?: string | null };
const eml = ({ from = "Ana <ana@cliente.com>", subject = "Ajuda", body = "Meu post nao saiu.", headers = [], id = `<m${++n}@cliente.com>`, auth = AUTH_OK }: Raw = {}) =>
  Buffer.from([...(auth ? [auth] : []), `From: ${from}`, "To: contato@postador.site", `Subject: ${subject}`, `Message-ID: ${id}`,
    ...(headers.some((h) => /^content-type/i.test(h)) ? [] : ["Content-Type: text/plain; charset=utf-8"]), ...headers, "", body].join("\r\n"));
const receive = async (raw: Raw = {}) => receiveEmail(await parseInbound(eml(raw)));
const ticketOf = (r: Awaited<ReturnType<typeof receiveEmail>>) => {
  assert.ok("ticket" in r, `resultado: ${r.kind}`);
  return r.ticket;
};
const site = { name: "Bia", email: "Bia@Exemplo.com", phone: "", subject: "Sugestão", message: "Uma mensagem de teste." };

// Brevo falso: guarda o que foi enviado; `answers` define as primeiras respostas (null = sem resposta).
function brevo(answers: (number | null)[] = []) {
  const sent: { to: { email: string }[]; subject: string; htmlContent: string; textContent: string; headers?: { idempotencyKey: string } }[] = [];
  mockFetch([[/api\.brevo\.com\/v3\/smtp\/email/, (_, init) => {
    sent.push(JSON.parse(String(init?.body)));
    const a = answers.shift();
    if (a === null) throw new TypeError("fetch failed");
    return a ? new Response("{}", { status: a }) : { messageId: `<out${sent.length}-${++n}@smtp-relay.brevo.com>` };
  }]]);
  return sent;
}

// ---------- Leitura do e-mail ----------

test("lê acentos, iso-8859-1, partes internas e nomes de anexos", async () => {
  const body = [
    "--A", 'Content-Type: multipart/alternative; boundary="A-B"', "",
    "--A-B", "Content-Type: text/plain; charset=iso-8859-1", "Content-Transfer-Encoding: quoted-printable", "", "N=E3o publicou =E0s 10h", "",
    "--A-B", "Content-Type: text/html; charset=utf-8", "", "<p>HTML ignorado</p>", "--A-B--",
    "--A", "Content-Type: image/png", "Content-Disposition: attachment; filename*=UTF-8''captura%20n%C3%A3o.png", "Content-Transfer-Encoding: base64", "", "AAAA", "--A--",
  ].join("\r\n");
  const m = await parseInbound(eml({ from: "=?utf-8?Q?Jo=C3=A3o?= <JOAO@Cliente.com>", subject: "=?utf-8?B?UHVibGljYcOnw6Nv?=", headers: ['Content-Type: multipart/mixed; boundary="A"'], body }));
  assert.equal(m.name, "João");
  assert.equal(m.from, "joao@cliente.com");
  assert.equal(m.subject, "Publicação");
  assert.equal(m.text, "Não publicou às 10h");
  assert.deepEqual(m.files, ["captura não.png"]);
});

test("e-mail só com HTML vira texto, sem script", async () => {
  const m = await parseInbound(eml({ headers: ["Content-Type: text/html; charset=utf-8"], body: '<style>p{}</style><p>Oi &amp; tchau</p><script>alert(1)</script><img src=x onerror=alert(1)><p>Fim</p>' }));
  assert.equal(m.text, "Oi & tchau\n\nFim");
});

test("limites de leitura: partes demais e sem remetente são recusados", async () => {
  const many = Array.from({ length: 70 }, () => "--A\r\nContent-Type: text/plain\r\n\r\nx").join("\r\n");
  await assert.rejects(parseInbound(eml({ headers: ['Content-Type: multipart/mixed; boundary="A"'], body: `${many}\r\n--A--` })));
  await assert.rejects(parseInbound(eml({ from: "sem endereco" })));
});

test("remetente confirmado: só o primeiro Authentication-Results, e só da Cloudflare", () => {
  const h = (...ar: string[]) => [{ key: "from", value: "x" }, ...ar.map((value) => ({ key: "authentication-results", value }))];
  const pass = "mx.cloudflare.net; dmarc=pass header.from=cliente.com";
  assert.equal(senderConfirmed(h(pass), "cliente.com"), true);
  assert.equal(senderConfirmed(h("mx.cloudflare.net; dmarc=fail; spf=pass smtp.mailfrom=a@cliente.com", pass), "cliente.com"), false);
  assert.equal(senderConfirmed(h("outro.servidor; dmarc=pass", pass), "cliente.com"), false);
  assert.equal(senderConfirmed([{ key: "from", value: "y" }, ...h(pass)], "cliente.com"), false);
  assert.equal(senderConfirmed(h(), "cliente.com"), false);
  // Sem DMARC: DKIM ou SPF precisam ser do mesmo domínio.
  assert.equal(senderConfirmed(h("mx.cloudflare.net; dmarc=none; dkim=pass header.d=cliente.com"), "mail.cliente.com"), true);
  assert.equal(senderConfirmed(h("mx.cloudflare.net; dmarc=none; spf=pass smtp.mailfrom=a@golpe.com"), "cliente.com"), false);
  assert.equal(senderConfirmed(h('mx.cloudflare.net; dmarc=none; spf=pass smtp.mailfrom="x; dmarc=pass"@golpe.com (; dmarc=pass)'), "cliente.com"), false);
});

test("separa a conversa antiga", () => {
  assert.deepEqual(splitQuoted("Deu certo!\n\nEm sex., 25 de dez. de 2026 às 10:00, Postador\n<contato@postador.site> escreveu:\n> Oi"), {
    fresh: "Deu certo!", quoted: "Em sex., 25 de dez. de 2026 às 10:00, Postador\n<contato@postador.site> escreveu:\n> Oi",
  });
  assert.equal(splitQuoted("Ok\nDe: Postador\nEnviado: hoje\nPara: Ana").fresh, "Ok");
  assert.equal(splitQuoted("De: São Paulo para o Rio").quoted, "");
  assert.equal(splitQuoted("> só citação").fresh, "> só citação");
});

// ---------- Protocolo e volta ao mesmo ticket ----------

test("resposta com o protocolo cai no mesmo ticket; outra pessoa abre um novo", async () => {
  const t = ticketOf(await receive());
  assert.match(t.code, /^PS-[2-9A-HJKMNP-Z]{6}$/);
  await db.ticket.update({ where: { id: t.id }, data: { status: "CLOSED" } });

  const back = await receive({ subject: `Re: Ajuda [${t.code.toLowerCase()}]`, body: "Ainda nao funciona" });
  assert.equal(back.kind, "message");
  assert.equal(ticketOf(back).id, t.id);
  assert.equal(ticketOf(back).status, "OPEN");

  const other = await receive({ from: "Eva <eva@outra.com>", subject: `Re: Ajuda [${t.code}]` });
  assert.equal(other.kind, "new");
  assert.notEqual(ticketOf(other).id, t.id);
});

test("In-Reply-To da nossa resposta também acha o ticket, com o mesmo remetente", async () => {
  const t = ticketOf(await receive());
  brevo();
  assert.equal(await replyTicket(t.id, "<p>Resolvido</p>"), "SENT");
  const ref = (await getTicket(t.id))!.messages.at(-1)!.messageId!;
  assert.match(ref, /smtp-relay\.brevo\.com/);
  assert.equal(ticketOf(await receive({ subject: "sem protocolo", headers: [`In-Reply-To: ${ref}`] })).id, t.id);
  assert.equal((await receive({ from: "eva@outra.com", headers: [`References: <x@y> ${ref}`] })).kind, "new");
});

test("a mesma mensagem entregue duas vezes não se repete, nem ao mesmo tempo", async () => {
  const raw = { id: "<igual@cliente.com>" };
  const results = await Promise.all([receive(raw), receive(raw), receive(raw)]);
  assert.deepEqual(results.map((r) => r.kind).sort(), ["duplicate", "duplicate", "new"]);
  assert.equal(await db.ticket.count(), 1);
});

test("resposta automática não reabre; aviso do próprio sistema não vira ticket", async () => {
  const t = ticketOf(await receive());
  await setTicketStatus(t.id, "CLOSED");
  const auto = ticketOf(await receive({ subject: `Férias ${t.code}`, headers: ["Auto-Submitted: auto-replied"] }));
  assert.equal(auto.id, t.id);
  assert.equal(auto.status, "CLOSED");
  assert.equal((await receive({ from: `Postador <${env.EMAIL_FROM}>` })).kind, "ignored");
});

test("protocolos são sorteados e sem letras que se confundem", () => {
  const codes = new Set(Array.from({ length: 500 }, newCode));
  assert.equal(codes.size, 500);
  for (const c of codes) assert.match(c, /^PS-[^01OIL]{6}$/);
});

// ---------- Rota de entrada ----------

const post = (body: Buffer, headers: Record<string, string> = {}) =>
  POST(new Request("https://postador.test/api/tickets/entrada", { method: "POST", body: new Uint8Array(body), headers }));

test("entrada sem a chave certa responde 403 e não guarda nada", async () => {
  assert.equal((await post(eml())).status, 403);
  assert.equal((await post(eml(), { [INBOUND_HEADER]: "errada" })).status, 403);
  assert.equal(await db.ticket.count(), 0);
  assert.equal(inboundKeyValid(inboundKey()), true);
});

test("com a chave certa: grande demais e malfeito são recusados", async () => {
  const key = { [INBOUND_HEADER]: inboundKey() };
  assert.equal((await post(Buffer.alloc(2_000_001, 97), key)).status, 413);
  assert.equal((await post(Buffer.from("nada"), key)).status, 422);
});

test("código do Worker leva a chave, o endereço e a cópia", async () => {
  const code = workerCode("copia@exemplo.com");
  for (const part of [inboundKey(), "https://postador.test/api/tickets/entrada", "copia@exemplo.com"]) assert.ok(code.includes(part), part);
  await assert.rejects(setCopyTo(env.EMAIL_FROM), TicketError); // laço: contato@ copiando para contato@
});

// ---------- Formulários ----------

test("formulário do site: valida, guarda e limita por endereço de internet", async () => {
  const t = await openSiteTicket(site, "1.1.1.1");
  assert.equal(t.email, "bia@exemplo.com");
  assert.equal(t.high, false);
  await assert.rejects(openSiteTicket({ ...site, message: "curta" }, "1.1.1.1"), TicketError);
  await assert.rejects(openSiteTicket({ ...site, subject: "Inventado" }, "1.1.1.1"), TicketError);
  await openSiteTicket(site, "1.1.1.1");
  await openSiteTicket(site, "1.1.1.1");
  await assert.rejects(openSiteTicket(site, "1.1.1.1"), /muitas mensagens/);
  await openSiteTicket(site, "2.2.2.2");
});

test("painel: dados da conta vêm do servidor, prioridade alta no topo e 5 por hora", async () => {
  const { user, workspace } = await seedWorkspace();
  await openSiteTicket(site, "1.1.1.1");
  const input = { subject: "Planos e pagamento", message: "Quero trocar de plano.", email: "outro@golpe.com", name: "Outro" };
  const t = await openPanelTicket({ user, workspace }, input);
  assert.equal(t.email, user.email);
  assert.equal(t.account, "WS · Pro");
  assert.equal((await listTickets("OPEN")).tickets[0].id, t.id);
  for (let i = 0; i < 4; i++) await openPanelTicket({ user, workspace }, input);
  await assert.rejects(openPanelTicket({ user, workspace }, input), /5 pedidos/);
  // Apagar o usuário apaga também os tickets dele.
  await deleteUser("admin-teste", user.id);
  assert.equal(await db.ticket.count(), 1);
});

// ---------- Avisos ----------

test("ticket novo: avisa a administração e confirma para a pessoa uma vez por dia, sem repetir a mensagem", async () => {
  const sent = brevo();
  const t = ticketOf(await receive({ body: "conteudo secreto da mensagem" }));
  await afterReceived(t, { isNew: true, confirm: true });
  await afterReceived(t, { isNew: true, confirm: true });
  assert.deepEqual(sent.map((s) => s.to[0].email), ["dona@exemplo.com", "ana@cliente.com", "dona@exemplo.com"]);
  assert.ok(sent[1].subject.includes(t.code));
  assert.ok(!sent[1].htmlContent.includes("secreto"));
});

test("remetente não confirmado ou automático não recebe confirmação", async () => {
  const sent = brevo();
  await afterReceived(ticketOf(await receive({ auth: null })), { isNew: true, confirm: false });
  assert.deepEqual(sent.map((s) => s.to[0].email), ["dona@exemplo.com"]);
  assert.equal((await db.ticketMessage.findFirstOrThrow()).trusted, false);
  for (const headers of [["List-Id: <x.y>"], ["Precedence: bulk"], ["Auto-Submitted: auto-generated"]])
    assert.equal((await parseInbound(eml({ headers }))).auto, true);
  assert.equal((await parseInbound(eml({ from: "no-reply@loja.com" }))).auto, true);
  assert.equal((await parseInbound(eml({ headers: ["Auto-Submitted: no"] }))).auto, false);
});

// ---------- Resposta ----------

test("resposta sai limpa, com protocolo e estilo dentro das tags, e vai para Respondidos", async () => {
  const sent = brevo();
  const t = ticketOf(await receive());
  await replyTicket(t.id, '<h2 class="al-centro">Oi</h2><script>alert(1)</script><p onclick="x()">Veja <a href="https://a.com/?x=1&amp;y=2">aqui</a> <a href="javascript:alert(1)">não</a></p>');
  assert.equal(sent[0].subject, `Re: Ajuda [${t.code}]`);
  assert.ok(sent[0].htmlContent.includes("text-align:center"));
  assert.ok(sent[0].htmlContent.includes('href="https://a.com/?x=1&amp;y=2"'));
  assert.ok(!/script|onclick|javascript/.test(sent[0].htmlContent));
  assert.ok(sent[0].textContent.includes("aqui (https://a.com/?x=1&y=2)"));
  assert.equal((await db.ticket.findUniqueOrThrow({ where: { id: t.id } })).status, "ANSWERED");
});

test("falha temporária tenta 3 vezes com a mesma chave; recusa não repete", async () => {
  const t = ticketOf(await receive());
  let sent = brevo([500, 429]);
  assert.equal(await replyTicket(t.id, "<p>a</p>"), "SENT");
  assert.equal(sent.length, 3);
  assert.equal(new Set(sent.map((s) => s.headers?.idempotencyKey)).size, 1);

  sent = brevo([400]);
  assert.equal(await replyTicket(t.id, "<p>b</p>"), "FAILED");
  assert.equal(sent.length, 1);

  brevo([null, null, null]);
  assert.equal(await replyTicket(t.id, "<p>c</p>"), "UNKNOWN");
});

test("resposta que falhou fica guardada e Enviar de novo manda uma vez só", async () => {
  const t = ticketOf(await receive());
  brevo([400]);
  await replyTicket(t.id, "<p>Oi</p>");
  const saved = (await getTicket(t.id))!;
  assert.equal(saved.status, "OPEN");
  const m = saved.messages.at(-1)!;
  assert.equal(m.state, "FAILED");
  const sent = brevo();
  const r = await Promise.allSettled([resendReply(t.id, m.id), resendReply(t.id, m.id)]);
  assert.deepEqual(r.map((x) => x.status).sort(), ["fulfilled", "rejected"]);
  assert.equal(sent.length, 1);
  assert.equal((await getTicket(t.id))!.status, "ANSWERED");
});

test("envio interrompido no meio aparece como não sabemos se saiu", () => {
  const now = Date.now();
  assert.equal(sendStateOf({ state: "SENDING", stateAt: new Date(now - 10_000) }, now), "SENDING");
  assert.equal(sendStateOf({ state: "SENDING", stateAt: new Date(now - 180_000) }, now), "UNKNOWN");
});

test("resposta vazia, longa demais ou de ticket apagado é recusada", async () => {
  const t = ticketOf(await receive());
  await assert.rejects(replyTicket(t.id, "<p><br></p>"), TicketError);
  await assert.rejects(replyTicket(t.id, `<p>${"a".repeat(5001)}</p>`), TicketError);
  await deleteTicket(t.id);
  await assert.rejects(replyTicket(t.id, "<p>Oi</p>"), TicketError);
  assert.equal(await db.ticketMessage.count(), 0);
});

test("limpeza do HTML", () => {
  assert.equal(cleanTicketHtml('<div><b>a</b><i style="color:red">b</i></div><img src=x onerror=1><iframe src=x></iframe>'), "<p><strong>a</strong><em>b</em></p>");
  assert.equal(cleanTicketHtml('<p class="al-direita outra">x</p>'), '<p class="al-direita">x</p>');
  assert.equal(cleanTicketHtml('<p></p><p>a</p><p class="al-centro"></p><p><br></p>'), "<p>a</p><p><br /></p>");
  assert.ok(ticketHtmlForEmail("<ul><li>x</li></ul>").includes("padding-left"));
  assert.equal(htmlToText("<p>a &lt;b&gt;</p><ul><li>um</li><li>dois</li></ul>"), "a <b>\n\n- um\n- dois");
});

// ---------- Filtro de propaganda ----------

const promo = { from: "Loja <ofertas@news.loja.com>", subject: "50% off", headers: ["List-Unsubscribe: <https://loja.com/sair>"] };

test("propaganda vai para Filtrados, sem aviso; mensagem comum não", async () => {
  const sent = brevo();
  const t = ticketOf(await receive(promo));
  assert.equal(t.status, "FILTERED");
  await afterReceived(t, { isNew: true, confirm: true });
  assert.equal(sent.length, 0);
  assert.equal(ticketOf(await receive()).status, "OPEN");
  // Aviso de e-mail devolvido não é propaganda: mostra que uma resposta nossa não chegou.
  assert.equal(ticketOf(await receive({ from: "mailer-daemon@cliente.com", headers: ["Auto-Submitted: auto-replied"] })).status, "OPEN");
});

test("cliente cadastrado ou com conversa nunca é barrado como propaganda", async () => {
  const { user } = await seedWorkspace();
  assert.equal(ticketOf(await receive({ ...promo, from: user.email })).status, "OPEN");
  brevo();
  await replyTicket(ticketOf(await receive()).id, "<p>Oi</p>");
  assert.equal(ticketOf(await receive({ headers: promo.headers })).status, "OPEN");
});

test("Não é propaganda devolve o ticket e libera o remetente", async () => {
  const t = ticketOf(await receive(promo));
  await unfilterTicket(t.id);
  assert.equal((await getTicket(t.id))!.status, "OPEN");
  assert.equal(ticketOf(await receive(promo)).status, "OPEN");
});

test("bloquear só o e-mail: leva os abertos dele para Filtrados e barra os próximos, até na mesma conversa", async () => {
  const a = ticketOf(await receive());
  const b = ticketOf(await receive({ subject: "Outra" }));
  const colega = ticketOf(await receive({ from: "beto@cliente.com" }));
  assert.equal(await blockSender(a.id, false), "ana@cliente.com");
  const status = async (id: string) => (await getTicket(id))!.status;
  assert.deepEqual([await status(a.id), await status(b.id), await status(colega.id)], ["FILTERED", "FILTERED", "OPEN"]);
  assert.equal(ticketOf(await receive()).status, "FILTERED");
  assert.equal(ticketOf(await receive({ subject: `Re: ${a.code}` })).status, "FILTERED");
  await unblockSender("ana@cliente.com");
  assert.equal(ticketOf(await receive()).status, "OPEN");
});

test("bloquear o domínio pega subdomínios, mas não domínios parecidos nem provedores comuns", async () => {
  const t = ticketOf(await receive({ from: "a@loja.com" }));
  assert.equal(await blockSender(t.id, true), "@loja.com");
  assert.equal(ticketOf(await receive({ from: "x@mail.loja.com" })).status, "FILTERED");
  assert.equal(ticketOf(await receive({ from: "x@outraloja.com" })).status, "OPEN");
  // O e-mail liberado vale mais que o domínio bloqueado.
  const amigo = ticketOf(await receive({ from: "amigo@loja.com" }));
  await unfilterTicket(amigo.id);
  assert.equal(ticketOf(await receive({ from: "amigo@loja.com" })).status, "OPEN");
  for (const from of ["z@gmail.com", "z@yahoo.com.br", "z@uol.com.br"])
    await assert.rejects(blockSender(ticketOf(await receive({ from })).id, true), TicketError);
});

test("filtrados são apagados depois de 30 dias; os outros ficam", async () => {
  await receive(promo);
  await receive();
  assert.equal(await cleanupFilteredTickets(), 0);
  assert.equal(await cleanupFilteredTickets(new Date(Date.now() + 31 * 86_400_000)), 1);
  assert.equal(await db.ticket.count(), 1);
});

test("só cliente ou quem já conversou gasta e-mails do Brevo", async () => {
  const known = async (raw?: Raw) => {
    const r = await receive(raw);
    assert.ok("known" in r);
    return r.known;
  };
  assert.equal(await known(), false);
  assert.equal(await known({ subject: "Segunda mensagem" }), false);
  const { user } = await seedWorkspace();
  assert.equal(await known({ from: user.email }), true);
  await openSiteTicket(site, "3.3.3.3");
  assert.equal(await known({ from: "bia@exemplo.com" }), true);
  const t = ticketOf(await receive(promo));
  await unfilterTicket(t.id);
  assert.equal(await known(promo), true);
  await blockSender(t.id, false);
  assert.equal(await known(promo), false);
});
