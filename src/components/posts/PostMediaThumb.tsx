"use client";

import { useRef, useState } from "react";
import { IconImage, IconVideo } from "@/components/site/icons";

// Miniatura da foto ou do vídeo de uma publicação (lista de Publicações).
// Um clique abre a mídia grande; o vídeo toca com controles. Fecha com o X, com Esc ou clicando fora.
// Já publicado (arquivo apagado): mostra a miniatura pequena guardada na hora (still), sem abrir grande.
// Sem nada guardado (posts antigos), mostra só o ícone do tipo.
export function PostMediaThumb({ src, kind, alt, still = false }: { src: string | null; kind: "IMAGE" | "VIDEO"; alt: string; still?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [broken, setBroken] = useState(false);
  const close = () => {
    ref.current?.querySelector("video")?.pause();
    ref.current?.close();
  };
  const isVideo = kind === "VIDEO";
  const box = "relative flex size-20 flex-none items-center justify-center overflow-hidden rounded-xl bg-night/95 ring-1 ring-black/10 sm:size-24";

  if (!src || broken)
    return (
      <div className={`${box} text-white/60`} title="A mídia não está mais guardada">
        {isVideo ? <IconVideo className="size-6" /> : <IconImage className="size-6" />}
      </div>
    );

  const playBadge = (
    <span className="absolute inset-0 flex items-center justify-center">
      <span className="flex size-8 items-center justify-center rounded-full bg-black/60 text-white">
        <svg viewBox="0 0 24 24" className="ml-0.5 size-4" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
      </span>
    </span>
  );

  if (still)
    return (
      <div className={box} title="Miniatura guardada na publicação (o arquivo original é apagado depois de publicar)">
        {/* eslint-disable-next-line @next/next/no-img-element -- miniatura servida por /media */}
        <img src={src} alt={alt} loading="lazy" className="size-full object-cover" onError={() => setBroken(true)} />
        {isVideo && playBadge}
      </div>
    );

  return (
    <>
      <button type="button" onClick={() => ref.current?.showModal()} title={isVideo ? "Ver o vídeo" : "Ver a imagem grande"}
        aria-label={isVideo ? "Ver o vídeo" : "Ver a imagem grande"} className={`${box} cursor-zoom-in hover:ring-2 hover:ring-brand`}>
        {isVideo ? (
          <>
            {/* #t=0.1 faz o navegador mostrar o primeiro quadro como capa */}
            <video src={`${src}#t=0.1`} preload="metadata" muted playsInline className="size-full object-cover" onError={() => setBroken(true)} />
            {playBadge}
          </>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- mídia do post servida por /media
          <img src={src} alt={alt} loading="lazy" className="size-full object-cover" onError={() => setBroken(true)} />
        )}
      </button>
      <dialog ref={ref} onClick={(e) => { if (e.target === e.currentTarget) close(); }} onCancel={() => ref.current?.querySelector("video")?.pause()}
        className="m-auto max-h-none max-w-none bg-transparent p-0 backdrop:bg-black/85">
        <div className="relative flex h-[100dvh] w-screen items-center justify-center p-4 sm:p-10" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
          {isVideo
            ? <video src={src} controls playsInline preload="none" className="max-h-full max-w-full rounded-xl bg-black shadow-2xl" />
            // eslint-disable-next-line @next/next/no-img-element -- mídia do post servida por /media
            : <img src={src} alt={alt} className="max-h-full max-w-full rounded-xl object-contain shadow-2xl" />}
          <button type="button" onClick={close} aria-label="Fechar"
            className="absolute right-4 top-4 flex size-9 items-center justify-center rounded-full bg-white/90 text-xl font-bold text-black hover:bg-white">×</button>
        </div>
      </dialog>
    </>
  );
}
