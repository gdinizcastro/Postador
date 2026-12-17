"use client";

import { useRef, useState } from "react";
import { IconImage, IconTrash, IconUpload, IconVideo } from "@/components/site/icons";

const sizeText = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

// Área grande para escolher (ou arrastar) a foto ou o vídeo, com a prévia dentro dela.
export function MediaPicker({ accept, maxUploadMB, file, preview, onPick, onVideoDuration, onImageSize }: {
  accept: string; maxUploadMB: number; file: File | null; preview: string | null;
  onPick: (f: File | null) => void; onVideoDuration: (sec: number | null) => void;
  onImageSize?: (size: { width: number; height: number } | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const isVideo = !!file?.type.startsWith("video/");

  const choose = () => inputRef.current?.click();
  const clear = () => { onPick(null); if (inputRef.current) inputRef.current.value = ""; };

  return (
    <div>
      <p className="text-sm font-medium">Foto ou vídeo</p>
      <input ref={inputRef} id="media-file" type="file" accept={accept} className="sr-only"
        onChange={(e) => onPick(e.target.files?.[0] ?? null)} />

      {!file || !preview ? (
        <label
          htmlFor="media-file"
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files?.[0]; if (f) onPick(f); }}
          className={`mt-2 flex min-h-64 cursor-pointer flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed px-6 py-10 text-center transition-colors
            ${over ? "border-brand bg-brand-soft" : "border-brand/35 bg-[#F7FAFF] hover:border-brand hover:bg-brand-soft"}`}
        >
          <span className="flex size-20 items-center justify-center rounded-3xl bg-brand text-white shadow-[0_14px_30px_rgba(10,108,240,.35)]">
            <IconUpload className="size-10" />
          </span>
          <span>
            <span className="block text-xl font-extrabold text-ink">Escolher foto ou vídeo</span>
            <span className="mt-1 block text-[15px] text-black/60">Clique aqui ou arraste o arquivo para esta área</span>
          </span>
          <span className="flex flex-wrap justify-center gap-2 text-xs font-semibold text-black/60">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 ring-1 ring-black/10"><IconImage className="size-3.5" /> JPEG ou PNG</span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 ring-1 ring-black/10"><IconVideo className="size-3.5" /> MP4, MOV ou WEBM</span>
            <span className="rounded-full bg-white px-3 py-1.5 ring-1 ring-black/10">até {maxUploadMB} MB</span>
          </span>
        </label>
      ) : (
        <div className="mt-2 overflow-hidden rounded-3xl border border-black/10 bg-paper">
          <div className="flex justify-center bg-night/95 p-3">
            {isVideo
              ? <video src={preview} controls muted onLoadedMetadata={(e) => { onVideoDuration(e.currentTarget.duration || null); onImageSize?.({ width: e.currentTarget.videoWidth, height: e.currentTarget.videoHeight }); }} className="max-h-96 rounded-xl" />
              // eslint-disable-next-line @next/next/no-img-element
              : <img src={preview} alt="Prévia da foto" className="max-h-96 rounded-xl"
                  onLoad={(e) => onImageSize?.({ width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight })} />}
          </div>
          <div className="flex flex-wrap items-center gap-3 p-4">
            <span className="flex size-10 flex-none items-center justify-center rounded-xl bg-brand text-white">
              {isVideo ? <IconVideo className="size-5" /> : <IconImage className="size-5" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{file.name}</span>
              <span className="block text-xs text-black/55">{isVideo ? "Vídeo" : "Foto"} · {sizeText(file.size)}</span>
            </span>
            <button type="button" onClick={choose} className="inline-flex items-center gap-1.5 rounded-xl border border-black/15 bg-white px-3.5 py-2 text-sm font-semibold hover:border-brand hover:text-brand">
              <IconUpload className="size-4" /> Trocar
            </button>
            <button type="button" onClick={clear} className="inline-flex items-center gap-1.5 rounded-xl border border-black/15 bg-white px-3.5 py-2 text-sm font-semibold hover:border-red-600 hover:text-red-600">
              <IconTrash className="size-4" /> Remover
            </button>
          </div>
        </div>
      )}
      <p className="mt-2 text-xs text-black/50">Instagram e TikTok só aceitam fotos em JPEG; o YouTube só aceita vídeo; o Pinterest não aceita WEBM.</p>
    </div>
  );
}
