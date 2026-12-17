"use client";

import { useState } from "react";
import type { Platform } from "@/generated/prisma/enums";
import { PLATFORM_LABEL } from "@/lib/format";
import { instagramFrame } from "@/lib/social/instagram-frame";
import type { MetaFormat } from "@/lib/social/types";
import { PlatformIcon } from "@/components/PlatformIcon";

export type PreviewAccount = { id: string; platform: Platform; name: string; caption: string; format?: MetaFormat };
type Device = "mobile" | "desktop";

// Quantos caracteres cada rede mostra antes do "mais" (aproximado; muda com o aparelho).
const FOLD: Partial<Record<Platform, { mobile: number; desktop: number }>> = {
  INSTAGRAM: { mobile: 125, desktop: 125 },
  FACEBOOK: { mobile: 180, desktop: 480 },
  TIKTOK: { mobile: 80, desktop: 150 },
  YOUTUBE: { mobile: 0, desktop: 200 },
  PINTEREST: { mobile: 0, desktop: 200 },
};

// Hashtags, menções e links aparecem em azul, como nas redes.
function Rich({ text }: { text: string }) {
  const parts = text.split(/(\s+)/);
  return <>{parts.map((p, i) => /^(#|@)[\p{L}\p{N}_.]+/u.test(p) || /^https?:\/\//.test(p)
    ? <span key={i} className="text-[#00376b] dark-link">{p}</span> : p)}</>;
}

function Caption({ text, fold, prefix }: { text: string; fold?: number; prefix?: string }) {
  const chars = [...text];
  const cut = fold !== undefined && fold > 0 && chars.length > fold;
  const shown = cut ? chars.slice(0, fold).join("").trimEnd() : text;
  if (!text.trim()) return <p className="text-[13px] italic text-black/35">A legenda aparece aqui.</p>;
  return (
    <p className="whitespace-pre-wrap break-words text-[13px] leading-snug">
      {prefix && <span className="font-semibold">{prefix} </span>}
      <Rich text={shown} />
      {cut && <span className="text-black/45">… mais</span>}
    </p>
  );
}

function Media({ src, isVideo, aspect, cover = true }: { src: string | null; isVideo: boolean; aspect: string; cover?: boolean }) {
  return (
    <div className="relative w-full overflow-hidden bg-black/90" style={{ aspectRatio: aspect }}>
      {src && cover && (isVideo
        ? <video src={src} muted className="absolute inset-0 size-full scale-110 object-cover opacity-60 blur-xl" />
        // eslint-disable-next-line @next/next/no-img-element
        : <img src={src} alt="" className="absolute inset-0 size-full scale-110 object-cover opacity-60 blur-xl" />)}
      {src
        ? (isVideo
          ? <video src={src} muted loop autoPlay playsInline className="relative size-full object-contain" />
          // eslint-disable-next-line @next/next/no-img-element
          : <img src={src} alt="Prévia" className="relative size-full object-contain" />)
        : <div className="flex size-full items-center justify-center text-xs text-white/50">Foto ou vídeo</div>}
    </div>
  );
}

function Avatar({ name, platform }: { name: string; platform: Platform }) {
  return (
    <span title={PLATFORM_LABEL[platform]} className="flex size-8 flex-none items-center justify-center rounded-full bg-gradient-to-br from-brand to-brand-light text-xs font-bold text-white">
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

// Proporção que a rede usa para mostrar a foto no feed.
function feedAspect(platform: Platform, size: { width: number; height: number } | null, isVideo: boolean) {
  if (!size) return isVideo ? "9 / 16" : "1 / 1";
  let r = size.width / size.height;
  if (platform === "INSTAGRAM" && !isVideo && instagramFrame(size.width, size.height)) r = Math.min(Math.max(r, 4 / 5), 1.91);
  if (platform === "PINTEREST") r = Math.max(r, 1 / 2.1);
  return `${Math.max(r, 9 / 16)} / 1`;
}

function Vertical({ acc, src, isVideo, device }: { acc: PreviewAccount; src: string | null; isVideo: boolean; device: Device }) {
  const story = acc.format === "STORY";
  return (
    <div className="relative mx-auto w-full overflow-hidden rounded-xl bg-black text-white" style={{ maxWidth: device === "desktop" ? 300 : undefined }}>
      <Media src={src} isVideo={isVideo} aspect="9 / 16" />
      <div className="absolute inset-x-0 top-0 flex items-center gap-2 bg-gradient-to-b from-black/60 to-transparent p-3 text-xs font-semibold">
        {story && <span className="absolute inset-x-3 top-1.5 h-0.5 rounded bg-white/70" />}
        <Avatar name={acc.name} platform={acc.platform} /> {acc.name}
      </div>
      {!story && (
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-3 pt-10 [&_.dark-link]:text-white [&_p]:text-white">
          <Caption text={acc.caption} fold={FOLD[acc.platform]?.mobile ?? 80} prefix={acc.name} />
        </div>
      )}
    </div>
  );
}

function Card({ acc, src, isVideo, size, device }: {
  acc: PreviewAccount; src: string | null; isVideo: boolean; size: { width: number; height: number } | null; device: Device;
}) {
  const p = acc.platform;
  const fold = FOLD[p]?.[device];
  if (acc.format === "STORY" || acc.format === "REELS" || (p === "TIKTOK" && isVideo)) {
    return <Vertical acc={acc} src={src} isVideo={isVideo} device={device} />;
  }
  if (p === "YOUTUBE") {
    const first = acc.caption.split("\n").find((l) => l.trim()) ?? "";
    const title = [...first].length > 100 ? `${[...first].slice(0, 99).join("")}…` : first;
    const short = size ? size.height >= size.width : false;
    if (short) return <Vertical acc={{ ...acc, caption: title }} src={src} isVideo={isVideo} device={device} />;
    return (
      <div className="overflow-hidden rounded-xl bg-white">
        <Media src={src} isVideo={isVideo} aspect="16 / 9" />
        <div className="flex gap-3 p-3">
          <Avatar name={acc.name} platform={p} />
          <div className="min-w-0">
            <p className="line-clamp-2 text-sm font-semibold">{title || "Título do vídeo"}</p>
            <p className="text-xs text-black/55">{acc.name}</p>
            {device === "desktop" && <div className="mt-2 rounded-lg bg-black/5 p-2"><Caption text={acc.caption} fold={fold} /></div>}
          </div>
        </div>
      </div>
    );
  }
  const captionFirst = p === "FACEBOOK" || p === "X" || p === "THREADS" || p === "BLUESKY";
  return (
    <div className="overflow-hidden rounded-xl bg-white">
      <div className="flex items-center gap-2 p-3">
        <Avatar name={acc.name} platform={p} />
        <div className="min-w-0 leading-tight">
          <p className="truncate text-[13px] font-semibold">{acc.name}</p>
          <p className="text-[11px] text-black/45">agora</p>
        </div>
      </div>
      {captionFirst && <div className="px-3 pb-2"><Caption text={acc.caption} fold={fold} /></div>}
      <div className={captionFirst && p !== "FACEBOOK" ? "px-3" : ""}>
        <div className={captionFirst && p !== "FACEBOOK" ? "overflow-hidden rounded-xl" : ""}>
          <Media src={src} isVideo={isVideo} aspect={feedAspect(p, size, isVideo)} />
        </div>
      </div>
      {!captionFirst && <div className="p-3"><Caption text={acc.caption} fold={fold} prefix={p === "INSTAGRAM" ? acc.name : undefined} /></div>}
      {captionFirst && <div className="h-3" />}
    </div>
  );
}

// Mostra como o post vai aparecer em cada rede, no celular ou no computador. É uma aproximação:
// cada rede muda detalhes do layout com frequência.
export function PostPreview({ accounts, src, isVideo, imageSize }: {
  accounts: PreviewAccount[]; src: string | null; isVideo: boolean; imageSize: { width: number; height: number } | null;
}) {
  const [device, setDevice] = useState<Device>("mobile");
  const [pick, setPick] = useState<string | null>(null);
  const [big, setBig] = useState(false);
  const acc = accounts.find((a) => a.id === pick) ?? accounts[0];
  const wide = big && device === "desktop";

  const box = (
    <div className={big ? "max-h-full w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl" : "rounded-2xl border border-black/10 bg-white p-4"}
      onClick={(e) => e.stopPropagation()}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold">Pré-visualização</p>
        <div className="flex rounded-full bg-black/5 p-0.5 text-xs font-semibold">
          {(["mobile", "desktop"] as const).map((d) => (
            <button key={d} type="button" onClick={() => setDevice(d)}
              className={`rounded-full px-3 py-1 ${device === d ? "bg-white text-brand shadow-sm" : "text-black/55"}`}>
              {d === "mobile" ? "Celular" : "Computador"}
            </button>
          ))}
          <button type="button" onClick={() => setBig((v) => !v)} className="ml-1 rounded-full px-2 py-1 text-black/55 hover:text-brand">
            {big ? "Fechar" : "Ampliar"}
          </button>
        </div>
      </div>

      {accounts.length === 0 ? (
        <p className="mt-4 rounded-xl bg-paper p-6 text-center text-sm text-black/55">Escolha onde publicar para ver como o post vai ficar em cada rede.</p>
      ) : (
        <>
          {accounts.length > 1 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {accounts.map((a) => (
                <button key={a.id} type="button" onClick={() => setPick(a.id)} title={`${PLATFORM_LABEL[a.platform]} · ${a.name}`}
                  className={`flex items-center gap-1.5 rounded-full border px-2 py-1 text-xs font-semibold ${acc.id === a.id ? "border-brand bg-brand-soft text-brand" : "border-black/10 text-black/60 hover:border-black/25"}`}>
                  <PlatformIcon platform={a.platform} size="sm" /> {PLATFORM_LABEL[a.platform]}
                </button>
              ))}
            </div>
          )}

          <div className="mt-4 flex justify-center">
            {device === "mobile" ? (
              <div className="w-full max-w-[300px] rounded-[2.2rem] bg-night p-2.5 shadow-xl">
                <div className="mx-auto mb-2 h-1.5 w-16 rounded-full bg-white/20" />
                <div className={`overflow-y-auto rounded-[1.6rem] bg-paper ${big ? "max-h-[70vh]" : "max-h-[560px]"}`}>
                  <Card acc={acc} src={src} isVideo={isVideo} size={imageSize} device="mobile" />
                </div>
              </div>
            ) : (
              <div className={`w-full overflow-hidden rounded-xl border border-black/10 shadow-lg ${wide ? "max-w-3xl" : ""}`}>
                <div className="flex items-center gap-1.5 bg-black/5 px-3 py-2">
                  <span className="size-2.5 rounded-full bg-red-400" /><span className="size-2.5 rounded-full bg-amber-400" /><span className="size-2.5 rounded-full bg-green-400" />
                  <span className="ml-2 flex-1 truncate rounded bg-white px-2 py-0.5 text-[10px] text-black/45">{PLATFORM_LABEL[acc.platform].toLowerCase()}</span>
                </div>
                <div className={`overflow-y-auto bg-paper p-4 ${big ? "max-h-[70vh]" : "max-h-[560px]"}`}>
                  <div className={`mx-auto ${wide ? "max-w-[500px]" : "max-w-[400px]"}`}>
                    <Card acc={acc} src={src} isVideo={isVideo} size={imageSize} device="desktop" />
                  </div>
                </div>
              </div>
            )}
          </div>
          <p className="mt-3 text-[11px] text-black/45">Aproximação: cada rede pode cortar e exibir de um jeito um pouco diferente.</p>
        </>
      )}
    </div>
  );

  if (!big) return box;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setBig(false)}>
      {box}
    </div>
  );
}
