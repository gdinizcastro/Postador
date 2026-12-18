// WhatsApp Cloud API: modelo de aprovação com botão de link dinâmico (API mockada).
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { approvalTemplate, sendWhatsAppTemplate } from "@/lib/whatsapp";
import { apiError, mockFetch, restoreFetch } from "./helpers";

afterEach(restoreFetch);

test("modelo: primeiro nome, empresa, data e token no botão", () => {
  const t = approvalTemplate("request", "Ana Souza", "Padaria", "20/12 18:00", "tok123");
  assert.equal(t.name, "postador_aprovacao");
  assert.equal(t.language.code, "pt_BR");
  assert.deepEqual(t.components[0].parameters.map((p) => p.text), ["Ana", "Padaria", "20/12 18:00"]);
  assert.deepEqual(t.components[1], { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: "tok123" }] });
  assert.equal(approvalTemplate("reminder2h", "Ana", "P", "x", "t").name, "postador_lembrete");
});

test("envio: POST /{phone-id}/messages; erro da API vira mensagem clara", async () => {
  let sent: Record<string, unknown> = {};
  mockFetch([[/\/messages$/, (_u, init) => { sent = JSON.parse(String(init?.body)); return { messages: [{ id: "wamid.1" }] }; }]]);
  assert.equal(await sendWhatsAppTemplate("5511999998888", approvalTemplate("request", "Ana", "P", "x", "t")), "wamid.1");
  assert.equal(sent.to, "5511999998888");
  assert.equal(sent.type, "template");
  restoreFetch();
  mockFetch([[/\/messages$/, () => apiError("Template name does not exist", 400)]]);
  await assert.rejects(sendWhatsAppTemplate("55", approvalTemplate("request", "Ana", "P", "x", "t")), /WhatsApp: Template name/);
});
