// Programa de afiliados: comissão, espera de 7 dias e pagamento do dia 10. Precisa de PostgreSQL.
import assert from "node:assert/strict";
import { after, afterEach, test } from "node:test";
import { AffiliateError, attachReferral, balances, cancelCommission, cancelCommissionByPayment, changeCode, closePayouts, findActiveAffiliate, joinProgram, markPayoutPaid, recordCardPayment, recordPixPayment, releaseCommissions, resyncReferralPayments, setAffiliateSuspended, updateAffiliate } from "@/lib/affiliates";
import { commissionFor, lastPayday, maskName, nextPayday, parseDocument, parsePixKey } from "@/lib/affiliates-shared";
import { handleWebhook } from "@/lib/billing";
import { decrypt } from "@/lib/crypto";
import { db } from "@/lib/db";
import { applyPixPayment } from "@/lib/pix";
import { cleanup, mockFetch, restoreFetch, seedWorkspace, TEST_EMAIL_DOMAIN } from "./helpers";

const DAY = 86_400_000;
const CPF = "529.982.247-25";
let seq = 0;
const uid = () => `${Date.now()}${++seq}`;

async function newAffiliate() {
  const { user } = await seedWorkspace({ platforms: [] });
  return joinProgram(user, { fullName: "Ana Souza", document: CPF, pixKey: "ana@pix.com", accepted: true });
}
async function newClient(affiliateId: string) {
  const { workspace } = await seedWorkspace({ platforms: [] });
  assert.equal(await attachReferral(workspace.id, affiliateId), true);
  return workspace;
}
const charge = (workspaceId: string, amount: number | string, opts: { yearly?: boolean; id?: string; at?: Date; status?: string } = {}) => {
  const id = opts.id ?? uid();
  return recordCardPayment({ id, transaction_amount: amount, payment: { id: `9${id}`, status: opts.status ?? "approved" } },
    { external_reference: workspaceId, auto_recurring: { frequency: opts.yearly ? 12 : 1 } }, opts.at);
};
const commissions = (affiliateId: string) => db.affiliateCommission.findMany({ where: { affiliateId }, orderBy: { createdAt: "asc" } });
const mockPayment = (status: string) => mockFetch([[/\/v1\/payments\//, () => ({ id: 1, status })]]);

afterEach(restoreFetch);
after(async () => {
  await db.affiliate.deleteMany({ where: { email: { endsWith: TEST_EMAIL_DOMAIN } } });
  await cleanup();
  await db.$disconnect();
});

test("valor da comissão: 2ª mensalidade no mensal, 2 mensalidades no anual", () => {
  assert.equal(commissionFor("MONTHLY", 4990, 1), 0);
  assert.equal(commissionFor("MONTHLY", 4990, 2), 4990);
  assert.equal(commissionFor("YEARLY", 49900, 0), 9980);
});

test("dia 10 no fuso de Brasília", () => {
  assert.equal(lastPayday(new Date("2027-01-10T02:59:00Z")).toISOString(), "2026-12-10T03:00:00.000Z");
  assert.equal(lastPayday(new Date("2027-01-10T03:00:00Z")).toISOString(), "2027-01-10T03:00:00.000Z");
  assert.equal(nextPayday(new Date("2026-12-29T12:00:00Z")).toISOString(), "2027-01-10T03:00:00.000Z");
  assert.equal(nextPayday(new Date("2027-01-09T12:00:00Z")).toISOString(), "2027-01-10T03:00:00.000Z");
});

test("CPF, CNPJ e chave Pix", () => {
  assert.equal(parseDocument(CPF), "52998224725");
  assert.equal(parseDocument("529.982.247-26"), null);
  assert.equal(parseDocument("111.111.111-11"), null);
  assert.equal(parseDocument("22.831.544/0001-38"), "22831544000138");
  assert.equal(parseDocument("12.ABC.345/01DE-35"), "12ABC34501DE35");
  assert.equal(parsePixKey(CPF), "52998224725");
  assert.equal(parsePixKey("(11) 98765-4321"), "+5511987654321");
  assert.equal(parsePixKey("+55 11 98765-4321"), "+5511987654321");
  assert.equal(parsePixKey("Ana@Pix.com"), "ana@pix.com");
  assert.equal(parsePixKey("123E4567-e89b-12d3-a456-426614174000"), "123e4567-e89b-12d3-a456-426614174000");
  assert.equal(parsePixKey("123"), null);
  assert.equal(maskName("Fernanda Lima"), "Fe***");
});

test("entrar no programa: valida, criptografa e não duplica; link pode ser trocado", async () => {
  const { user } = await seedWorkspace({ platforms: [] });
  const input = { fullName: "Ana Souza", document: CPF, pixKey: "ana@pix.com" };
  await assert.rejects(joinProgram(user, { ...input, accepted: false }), AffiliateError);
  await assert.rejects(joinProgram(user, { ...input, document: "1", accepted: true }), AffiliateError);
  const a = await joinProgram(user, { ...input, accepted: true });
  assert.match(a.code, /^ana-[0-9a-f]{6}$/);
  assert.ok(!a.pixKeyEnc.includes("ana@pix.com"));
  assert.equal(decrypt(a.pixKeyEnc), "ana@pix.com");
  await assert.rejects(joinProgram(user, { ...input, accepted: true }), AffiliateError);

  const b = await newAffiliate();
  const code = `ana${uid()}`;
  await changeCode(user.id, code.toUpperCase());
  assert.equal((await findActiveAffiliate(code))?.id, a.id);
  await assert.rejects(changeCode(b.userId!, code), AffiliateError);
  await assert.rejects(changeCode(b.userId!, "com espaço"), AffiliateError);
});

test("indicação: link suspenso ou inexistente não registra, e o cliente não muda de afiliado", async () => {
  const a = await newAffiliate();
  const b = await newAffiliate();
  const ws = await newClient(a.id);
  assert.equal(await attachReferral(ws.id, b.id), false);
  const other = await seedWorkspace({ platforms: [] });
  assert.equal(await attachReferral(other.workspace.id, "nao-existe"), false);
  await setAffiliateSuspended(b.id, true);
  assert.equal(await attachReferral(other.workspace.id, b.id), false);
  assert.equal(await findActiveAffiliate(b.code), null);
});

test("mensal: só a 2ª mensalidade paga gera comissão, uma vez, liberada em 7 dias", async () => {
  const a = await newAffiliate();
  const ws = await newClient(a.id);
  const now = new Date("2026-12-01T12:00:00Z");
  await charge(ws.id, 24.95, { id: "1" + uid(), at: now });
  assert.equal(await charge(ws.id, 49.9, { status: "rejected" }), false);
  assert.equal((await commissions(a.id)).length, 0);
  const id = uid();
  await Promise.all([charge(ws.id, "49.90", { id, at: now }), charge(ws.id, "49.90", { id, at: now }).catch(() => {})]);
  await charge(ws.id, 49.9);
  const list = await commissions(a.id);
  assert.equal(list.length, 1);
  assert.equal(list[0].amountCents, 4990);
  assert.equal(list[0].availableAt.getTime(), now.getTime() + 7 * DAY);
});

test("anual gera 2 mensalidades no primeiro pagamento; cliente sem indicação não gera nada", async () => {
  const a = await newAffiliate();
  const ws = await newClient(a.id);
  await charge(ws.id, 499, { yearly: true });
  assert.equal((await commissions(a.id))[0].amountCents, 9980);
  const { workspace } = await seedWorkspace({ platforms: [] });
  assert.equal(await charge(workspace.id, 499, { yearly: true }), false);
});

async function seedPix(workspaceId: string, data: { months?: number; xCredits?: number; status?: "PENDING" | "APPROVED" } = {}) {
  return db.pixPayment.create({ data: { workspaceId, externalId: uid(), amountCents: 4990, qrCode: "x", qrCodeBase64: "x", expiresAt: new Date(Date.now() + DAY), ...data } });
}

test("Pix e cartão contam juntos; devolução do Pix cancela a comissão; créditos do X não contam", async () => {
  const a = await newAffiliate();
  const ws = await newClient(a.id);
  const x = await seedPix(ws.id, { months: 0, xCredits: 100 });
  await applyPixPayment({ id: x.externalId, status: "approved", external_reference: `pix:${x.id}` });
  await charge(ws.id, 49.9);
  assert.equal((await commissions(a.id)).length, 0);
  const pix = await seedPix(ws.id);
  await applyPixPayment({ id: pix.externalId, status: "approved", external_reference: `pix:${pix.id}` });
  assert.equal((await commissions(a.id))[0].status, "PENDING");
  await applyPixPayment({ id: pix.externalId, status: "refunded", external_reference: `pix:${pix.id}` });
  assert.equal((await commissions(a.id))[0].status, "CANCELLED");
});

test("webhook da cobrança no cartão registra; a conferência do worker pega o que o aviso perdeu", async () => {
  const a = await newAffiliate();
  const ws = await newClient(a.id);
  const pre = `pre-${ws.id}`;
  await db.subscription.create({ data: { workspaceId: ws.id, externalId: pre, status: "AUTHORIZED" } });
  const [p1, p2] = [uid(), uid()].map((id) => ({ id, preapproval_id: pre, transaction_amount: "49.90", payment: { id: `7${id}`, status: "approved" } }));
  mockFetch([
    [/authorized_payments\/search/, () => ({ results: [p2, p1] })],
    [/authorized_payments\//, () => p1],
    [/\/preapproval\//, () => ({ id: pre, status: "authorized", external_reference: ws.id, auto_recurring: { frequency: 1, transaction_amount: 49.9 } })],
  ]);
  await handleWebhook("subscription_authorized_payment", p1.id);
  assert.equal(await db.referralPayment.count({ where: { ref: `mp:${p1.id}` } }), 1);
  await resyncReferralPayments();
  assert.equal((await commissions(a.id))[0].paymentId, p2.payment.id);
});

test("liberação: só depois de 7 dias e se o cliente não pediu o dinheiro de volta", async () => {
  const a = await newAffiliate();
  const paidAt = new Date("2026-11-01T12:00:00Z");
  const ws = await newClient(a.id);
  await charge(ws.id, 499, { yearly: true, at: paidAt });
  const status = async () => (await commissions(a.id))[0].status;
  mockPayment("approved");
  await releaseCommissions(new Date(paidAt.getTime() + 7 * DAY - 1000));
  assert.equal(await status(), "PENDING");
  mockPayment("in_mediation");
  await releaseCommissions(new Date(paidAt.getTime() + 7 * DAY));
  assert.equal(await status(), "PENDING");
  mockPayment("approved");
  await releaseCommissions(new Date(paidAt.getTime() + 7 * DAY));
  assert.equal(await status(), "AVAILABLE");

  const b = await newAffiliate();
  await charge((await newClient(b.id)).id, 499, { yearly: true, at: paidAt });
  mockPayment("refunded");
  await releaseCommissions(new Date(paidAt.getTime() + 7 * DAY));
  assert.equal((await commissions(b.id))[0].status, "CANCELLED");
});

test("dia 10: fecha a partir de R$ 100, acumula o resto, paga uma vez e guarda a chave Pix do dia", async () => {
  const a = await newAffiliate();
  const paidAt = new Date("2026-11-20T12:00:00Z");
  const sell = async () => { await charge((await newClient(a.id)).id, 499, { yearly: true, at: paidAt }); };
  const payouts = () => db.affiliatePayout.findMany({ where: { affiliateId: a.id }, orderBy: { dueDate: "asc" } });
  await sell();
  mockPayment("approved");
  await releaseCommissions(new Date("2026-12-01T12:00:00Z"));
  await closePayouts(new Date("2026-12-10T12:00:00Z"));
  assert.equal((await payouts()).length, 0, "R$ 99,80 fica acumulado");

  await sell();
  await releaseCommissions(new Date("2026-12-12T12:00:00Z"));
  // Liberada antes do dia 10 mas registrada depois: ainda entra no fechamento de dezembro.
  await closePayouts(new Date("2026-12-12T12:00:00Z"));
  await closePayouts(new Date("2026-12-12T13:00:00Z"));
  const [p] = await payouts();
  assert.equal((await payouts()).length, 1);
  assert.equal(p.amountCents, 19960);
  assert.equal(p.dueDate.toISOString(), "2026-12-10T03:00:00.000Z");

  const open = await db.affiliateCommission.findMany({ where: { affiliateId: a.id }, include: { payout: true } });
  assert.deepEqual(balances(open), { waiting: 0, available: 0, paying: 19960, paid: 0 });

  await updateAffiliate(a.userId!, { fullName: "Ana Souza", document: CPF, pixKey: "nova@pix.com" });
  assert.equal(decrypt((await payouts())[0].pixKeyEnc), "ana@pix.com");

  const [c1, c2] = await commissions(a.id);
  await cancelCommission(c1.id, "conta falsa");
  assert.equal((await payouts())[0].amountCents, 9980);
  await markPayoutPaid(p.id);
  await assert.rejects(markPayoutPaid(p.id), AffiliateError);
  await assert.rejects(cancelCommission(c2.id, "tarde demais"), AffiliateError);
  await cancelCommissionByPayment(c2.paymentId);
  assert.equal((await commissions(a.id))[1].status, "AVAILABLE", "comissão já paga não muda");
  const rows = await db.affiliateCommission.findMany({ where: { affiliateId: a.id }, include: { payout: true } });
  assert.deepEqual(balances(rows), { waiting: 0, available: 0, paying: 0, paid: 9980 });
});

test("cancelar a única comissão apaga o pagamento em aberto; apagar as contas mantém o histórico", async () => {
  const a = await newAffiliate();
  const ws = await newClient(a.id);
  await charge(ws.id, 1559, { yearly: true, at: new Date("2026-11-01T12:00:00Z") });
  mockPayment("approved");
  await releaseCommissions(new Date("2026-12-01T12:00:00Z"));
  await closePayouts(new Date("2026-12-10T12:00:00Z"));
  await db.workspace.delete({ where: { id: ws.id } });
  await db.user.delete({ where: { id: a.userId! } });
  const [c] = await commissions(a.id);
  assert.equal(c.amountCents, 31180);
  await cancelCommission(c.id, "teste");
  assert.equal(await db.affiliatePayout.count({ where: { affiliateId: a.id } }), 0);
});

test("suspenso: não gera comissão nem entra no fechamento", async () => {
  const a = await newAffiliate();
  const ws = await newClient(a.id);
  await setAffiliateSuspended(a.id, true);
  await charge(ws.id, 1559, { yearly: true });
  assert.equal((await commissions(a.id)).length, 0);
});

test("recordPixPayment não conta o mesmo Pix duas vezes", async () => {
  const a = await newAffiliate();
  const ws = await newClient(a.id);
  const pix = await seedPix(ws.id, { months: 12, status: "APPROVED" });
  assert.equal(await recordPixPayment(pix), true);
  assert.equal(await recordPixPayment(pix), false);
});
