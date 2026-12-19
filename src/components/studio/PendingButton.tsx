"use client";

import { useFormStatus } from "react-dom";

// Botão de envio que mostra "Gerando…" e fica travado enquanto o pedido roda,
// para a pessoa saber que funcionou e não clicar duas vezes.
export function PendingButton({ children, pendingText = "Gerando…", disabled, className }: {
  children: React.ReactNode;
  pendingText?: string;
  disabled?: boolean;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={disabled || pending} aria-busy={pending}
      className={`${className ?? ""} inline-flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-70`}>
      {pending && <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />}
      {pending ? pendingText : children}
    </button>
  );
}
