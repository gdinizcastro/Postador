"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { replyAction } from "@/app/(pt)/app/comentarios/actions";

// Botão que trava enquanto envia (evita responder duas vezes com um clique duplo).
export function SubmitButton({ children, busy, className }: { children: React.ReactNode; busy: string; className: string }) {
  const { pending } = useFormStatus();
  return <button disabled={pending} className={`${className} disabled:opacity-60`}>{pending ? busy : children}</button>;
}

export function ReplyForm({ targetId, commentId, author, max }: { targetId: string; commentId: string; author: string; max: number }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [state, action] = useActionState(async (prev: { error: string | null; sent: number }, form: FormData) => {
    const next = await replyAction(prev, form);
    if (!next.error) { setText(""); setOpen(false); }
    return next;
  }, { error: null, sent: 0 });

  if (!open)
    return (
      <span className="inline-flex items-center gap-2">
        <button type="button" onClick={() => setOpen(true)} className="font-semibold text-brand hover:underline">Responder</button>
        {state.sent > 0 && <span role="status" className="text-[#14915A]">Resposta enviada.</span>}
      </span>
    );
  return (
    <form action={action} className="flex w-full flex-col gap-2">
      <input type="hidden" name="targetId" value={targetId} />
      <input type="hidden" name="commentId" value={commentId} />
      <textarea name="text" value={text} onChange={(e) => setText(e.target.value)} required maxLength={max} rows={2} autoFocus aria-label={`Responder ${author}`}
        placeholder={`Responder ${author}`} className="w-full rounded-lg border border-black/15 px-3 py-2 text-sm outline-none focus:border-brand" />
      {state.error && <p role="alert" className="text-red-700">{state.error}</p>}
      <span className="flex gap-2">
        <SubmitButton busy="Enviando…" className="rounded-lg bg-brand px-3.5 py-1.5 font-semibold text-white hover:bg-brand-dark">Enviar resposta</SubmitButton>
        <button type="button" onClick={() => setOpen(false)} className="px-2 py-1.5 text-black/60 hover:text-ink">Cancelar</button>
      </span>
    </form>
  );
}
