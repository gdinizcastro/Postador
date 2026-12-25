"use client";

import { startTransition, useActionState } from "react";
import { MESSAGE_MAX, MESSAGE_MIN, TICKET_SUBJECTS, type TicketFormState } from "@/lib/tickets/shared";

const input = "mt-1 w-full rounded-xl border border-black/15 bg-white px-3 py-2.5 text-sm";

// Pedido de suporte. contact = pede nome, e-mail e WhatsApp (site); no painel eles vêm da conta.
export function TicketForm({ action, contact = false }: {
  action: (prev: TicketFormState, form: FormData) => Promise<TicketFormState>;
  contact?: boolean;
}) {
  const [state, dispatch, pending] = useActionState(action, { status: "idle" });
  if (state.status === "ok") {
    return (
      <div role="status" className="rounded-2xl bg-emerald-50 p-6 text-center text-emerald-900">
        <strong className="block text-lg">Recebemos a sua mensagem</strong>
        {state.code && <span className="mt-2 block text-sm">Seu protocolo é <strong className="font-mono text-base">{state.code}</strong></span>}
        <span className="mt-2 block text-sm">A resposta chega no seu e-mail. Se não aparecer, confira a caixa de spam.</span>
      </div>
    );
  }
  return (
    // onSubmit em vez de action: assim o React não limpa os campos quando volta um erro.
    <form className="space-y-5" onSubmit={(e) => {
      e.preventDefault();
      const data = new FormData(e.currentTarget);
      startTransition(() => dispatch(data));
    }}>
      {contact && (
        <div className="grid gap-4 md:grid-cols-2">
          <label className="text-sm font-medium">Nome<input name="name" required minLength={2} maxLength={120} autoComplete="name" className={input} /></label>
          <label className="text-sm font-medium">E-mail<input name="email" type="email" required maxLength={200} autoComplete="email" className={input} /></label>
          <label className="text-sm font-medium">WhatsApp <span className="font-normal text-black/50">(opcional)</span><input name="phone" type="tel" maxLength={30} autoComplete="tel" className={input} /></label>
          <div aria-hidden className="absolute -left-[9999px] size-px overflow-hidden"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
        </div>
      )}
      <fieldset>
        <legend className="text-sm font-medium">Assunto</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {TICKET_SUBJECTS.map((s) => (
            <label key={s} className="cursor-pointer rounded-full border border-black/15 px-4 py-2 text-sm hover:border-brand has-checked:border-brand has-checked:bg-brand has-checked:font-semibold has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand">
              <input type="radio" name="subject" value={s} required className="sr-only" />{s}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block text-sm font-medium">Mensagem
        <textarea name="message" required minLength={MESSAGE_MIN} maxLength={MESSAGE_MAX} rows={6} className={input}
          placeholder="Conte o que aconteceu: em qual tela, qual rede, o que você esperava..." />
      </label>
      {state.status === "error" && <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{state.message}</div>}
      <button disabled={pending} className="cta rounded-xl bg-brand px-6 py-3 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-60">{pending ? "Enviando…" : "Enviar mensagem"}</button>
    </form>
  );
}
