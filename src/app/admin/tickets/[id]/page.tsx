import Link from "next/link";
import { notFound } from "next/navigation";
import { Flash } from "@/components/Flash";
import { PendingButton } from "@/components/studio/PendingButton";
import { ReplyEditor } from "@/components/tickets/ReplyEditor";
import { requireAdmin } from "@/lib/admin-session";
import { env } from "@/lib/env";
import { formatDateTime } from "@/lib/format";
import { getTicket, sendStateOf } from "@/lib/tickets";
import { cleanTicketHtml } from "@/lib/tickets/html";
import { canBlockDomain, domainOf, splitQuoted } from "@/lib/tickets/shared";
import type { TicketSendState } from "@/generated/prisma/enums";
import { blockSenderAction, deleteTicketAction, replyTicketAction, resendReplyAction, setTicketStatusAction, unfilterTicketAction } from "../actions";

export const metadata = { title: "Ticket" };
export const dynamic = "force-dynamic";

const STATE: Record<TicketSendState, { label: string; className: string }> = {
  SENDING: { label: "Enviando…", className: "text-black/50" },
  SENT: { label: "Enviada", className: "text-emerald-700" },
  FAILED: { label: "Não enviada", className: "font-semibold text-red-700" },
  UNKNOWN: { label: "Não sabemos se saiu", className: "font-semibold text-amber-700" },
};

export default async function Page({ params, searchParams }: PageProps<"/admin/tickets/[id]">) {
  await requireAdmin();
  const [{ id }, q] = await Promise.all([params, searchParams]);
  const t = await getTicket(id);
  if (!t) notFound();
  const closed = t.status === "CLOSED";
  const filtered = t.status === "FILTERED";
  const digits = t.phone?.replace(/\D/g, "") ?? "";
  const whats = digits.length >= 10 ? (digits.length <= 11 ? `55${digits}` : digits) : null;
  return (
    <div className="max-w-3xl">
      <Link href="/admin/tickets" className="text-sm text-black/55 hover:text-brand">← Tickets</Link>
      <h1 className="mt-2 text-2xl font-bold break-words">{t.subject}</h1>
      <Flash ok={q.ok} erro={q.erro} />

      <section className="mt-4 rounded-2xl border border-black/10 bg-white p-5 text-sm">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <strong>{t.name}</strong>
          <span className="break-all text-black/60">{t.email}</span>
          {t.high && <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">Prioridade alta</span>}
        </p>
        <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-black/60">
          <span>Protocolo <strong className="font-mono text-ink">{t.code}</strong></span>
          {t.account && <span>{t.account}</span>}
          {t.phone && (whats ? <a href={`https://wa.me/${whats}`} target="_blank" rel="noreferrer" className="text-brand hover:underline">WhatsApp: {t.phone}</a> : <span>WhatsApp: {t.phone}</span>)}
          {t.clientId && <Link href={`/admin/usuarios/${t.clientId}`} className="text-brand hover:underline">Ver a conta do cliente</Link>}
        </p>
        <div className="mt-4 flex flex-wrap items-start gap-3">
          {filtered && (
            <form action={unfilterTicketAction}>
              <input type="hidden" name="ticketId" value={t.id} />
              <button className="rounded-xl bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-dark">Não é propaganda</button>
            </form>
          )}
          {!filtered && <form action={setTicketStatusAction}>
            <input type="hidden" name="ticketId" value={t.id} />
            <input type="hidden" name="status" value={closed ? "OPEN" : "CLOSED"} />
            <button className="rounded-xl border border-black/15 px-4 py-2 font-semibold hover:border-brand hover:text-brand">{closed ? "Reabrir" : "Marcar como resolvido"}</button>
          </form>}
          {t.source === "EMAIL" && (
            <details>
              <summary className="cursor-pointer list-none rounded-xl border border-black/15 px-4 py-2 font-semibold hover:border-red-600 hover:text-red-700">Bloquear remetente</summary>
              <form action={blockSenderAction} className="mt-2 flex flex-col items-start gap-2">
                <input type="hidden" name="ticketId" value={t.id} />
                <button name="scope" value="email" className="rounded-xl border border-red-300 px-4 py-2 text-left break-all text-red-700 hover:bg-red-50">Só {t.email}</button>
                {canBlockDomain(t.email) && <button name="scope" value="domain" className="rounded-xl border border-red-300 px-4 py-2 text-left break-all text-red-700 hover:bg-red-50">Todos de {domainOf(t.email)}</button>}
              </form>
            </details>
          )}
          <details>
            <summary className="cursor-pointer list-none rounded-xl px-3 py-2 text-red-700 hover:bg-red-50">Apagar</summary>
            <form action={deleteTicketAction} className="mt-2">
              <input type="hidden" name="ticketId" value={t.id} />
              <button className="rounded-xl bg-red-600 px-4 py-2 font-semibold text-white hover:bg-red-700">Apagar a conversa para sempre</button>
            </form>
          </details>
        </div>
      </section>

      <ol className="mt-6 space-y-4">
        {t.messages.map((m) => {
          const out = m.direction === "OUT";
          const state = out ? sendStateOf(m) : null;
          const { fresh, quoted } = out ? { fresh: "", quoted: "" } : splitQuoted(m.text);
          return (
            <li key={m.id} className={`rounded-2xl border p-5 ${out ? "border-brand/20 bg-brand-soft md:ml-10" : "border-black/10 bg-white md:mr-10"}`}>
              <p className="flex flex-wrap items-center justify-between gap-2 text-xs text-black/50">
                <strong className="text-sm text-ink">{out ? "Postador" : t.name}</strong>
                <span>{formatDateTime(m.createdAt)}{state && <> · <span className={STATE[state].className}>{STATE[state].label}</span></>}</span>
              </p>
              {!m.trusted && <p className="mt-2 rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900">Não deu para confirmar que este e-mail veio mesmo desse endereço. Não passe dados da conta antes de conferir.</p>}
              {out
                ? <div className="ticket-html mt-3 text-[15px]" dangerouslySetInnerHTML={{ __html: cleanTicketHtml(m.html ?? "") }} />
                : <p className="mt-3 text-[15px] leading-relaxed break-words whitespace-pre-wrap">{fresh}</p>}
              {quoted && (
                <details className="mt-3 text-sm text-black/55">
                  <summary className="cursor-pointer">Mostrar conversa anterior</summary>
                  <p className="mt-2 border-l-2 border-black/10 pl-3 break-words whitespace-pre-wrap">{quoted}</p>
                </details>
              )}
              {m.files.length > 0 && <p className="mt-3 text-xs text-black/60"><strong>Anexos</strong> (abra na cópia do e-mail): {m.files.join(", ")}</p>}
              {m.cut && <p className="mt-2 text-xs text-black/60">Mensagem cortada pelo tamanho. A versão inteira está na cópia do e-mail.</p>}
              {(state === "FAILED" || state === "UNKNOWN") && (
                <form action={resendReplyAction} className="mt-3">
                  <input type="hidden" name="ticketId" value={t.id} />
                  <input type="hidden" name="messageId" value={m.id} />
                  <PendingButton pendingText="Enviando…" className="rounded-xl border border-brand px-4 py-2 text-sm font-semibold text-brand hover:bg-white">Enviar de novo</PendingButton>
                </form>
              )}
            </li>
          );
        })}
      </ol>

      <section className="mt-6 rounded-2xl border border-black/10 bg-white p-5">
        {/* A chave recria o editor vazio depois de cada resposta. */}
        <ReplyEditor key={t.messages.length} action={replyTicketAction} ticketId={t.id} />
        <p className="mt-2 text-xs text-black/50">Chega por e-mail, assinada por {env.EMAIL_FROM}.</p>
      </section>
    </div>
  );
}
