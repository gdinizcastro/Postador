"use client";

import { useState } from "react";

// Mostra o conteúdo só depois do clique (o formulário do Mercado Pago só carrega quando aberto).
export function Reveal({ label, children }: { label: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  if (open) return <div className="mt-4">{children}</div>;
  return (
    <button type="button" onClick={() => setOpen(true)} className="rounded-full border border-black/15 px-4 py-2 text-sm hover:bg-black/5">
      {label}
    </button>
  );
}
