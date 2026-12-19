"use client";

import Link from "next/link";
import { useState } from "react";
import { CANVA_FORMATS, type CanvaFormat } from "@/lib/canva-shared";

export type CanvaInfo = {
  blockReason: string | null; // null = liberado no plano
  connected: boolean;
  draftId?: string; // rascunho que voltou do Canva (restaura contas e formatos escolhidos)
  reopen?: boolean; // a foto do post veio do Canva: reabre o mesmo design
};

// "Editar no Canva" (com foto escolhida) ou "Criar no Canva" (sem foto, num formato).
// Vídeo não abre no Canva por aqui: o botão some.
export function CanvaButton({ canva, hasImage, isVideo, busy, onOpen }: {
  canva: CanvaInfo; hasImage: boolean; isVideo: boolean; busy: boolean;
  onOpen: (format?: CanvaFormat) => void;
}) {
  const [format, setFormat] = useState<CanvaFormat>("feed");
  if (isVideo) return null;
  const label = hasImage ? "Editar no Canva" : "Criar no Canva";

  if (canva.blockReason) {
    return (
      <p className="-mt-3 flex flex-wrap items-center gap-2 text-sm text-black/60">
        <span className="rounded-full bg-black/5 px-3 py-1 font-semibold text-black/50">{label}</span>
        {canva.blockReason} <Link href="/app/plano" className="font-semibold text-brand">Ver planos</Link>
      </p>
    );
  }

  return (
    <div className="-mt-3 flex flex-wrap items-center gap-2 rounded-2xl border border-black/10 bg-[#F7FAFF] p-3">
      {!hasImage && (
        <select value={format} onChange={(e) => setFormat(e.target.value as CanvaFormat)} aria-label="Formato do design"
          className="rounded-lg border border-black/15 bg-white px-2 py-2 text-sm outline-none focus:border-brand">
          {Object.entries(CANVA_FORMATS).map(([k, f]) => <option key={k} value={k}>{f.label}</option>)}
        </select>
      )}
      <button type="button" disabled={busy} onClick={() => onOpen(hasImage ? undefined : format)}
        className="rounded-xl bg-gradient-to-r from-[#00C4CC] to-[#7D2AE8] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:opacity-90 disabled:opacity-60">
        {label}
      </button>
      <span className="min-w-0 flex-1 text-xs text-black/55">
        {hasImage
          ? "A foto abre no Canva. Quando terminar, clique em voltar ao Postador no Canva e a imagem editada volta para este post."
          : "Crie a arte no Canva. Ao voltar ao Postador, ela entra neste post."}
        {!canva.connected && " Na primeira vez, o Canva pede para você autorizar o Postador."}
      </span>
    </div>
  );
}
