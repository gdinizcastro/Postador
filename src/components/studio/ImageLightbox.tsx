"use client";

import { useRef } from "react";

// Miniatura da galeria do Estúdio de IA: um clique abre a imagem grande.
// Fecha com o X, com Esc ou clicando fora da imagem.
export function ImageLightbox({ src, alt, downloadHref }: { src: string; alt: string; downloadHref?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = () => ref.current?.close();
  return (
    <>
      <button type="button" onClick={() => ref.current?.showModal()} title="Ver grande" aria-label="Ver a imagem grande"
        className="flex size-full cursor-zoom-in items-center justify-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} className="max-h-full max-w-full object-contain" />
      </button>
      <dialog ref={ref} onClick={(e) => { if (e.target === e.currentTarget) close(); }}
        className="m-auto max-h-none max-w-none bg-transparent p-0 backdrop:bg-black/85">
        <div className="relative flex h-[100dvh] w-screen items-center justify-center p-4 sm:p-10" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={alt} className="max-h-full max-w-full rounded-xl object-contain shadow-2xl" />
          <div className="absolute right-4 top-4 flex gap-2">
            {downloadHref && (
              <a href={downloadHref} download className="rounded-full bg-white/90 px-4 py-2 text-sm font-semibold text-black hover:bg-white">Baixar</a>
            )}
            <button type="button" onClick={close} aria-label="Fechar" className="flex size-9 items-center justify-center rounded-full bg-white/90 text-xl font-bold text-black hover:bg-white">×</button>
          </div>
        </div>
      </dialog>
    </>
  );
}
