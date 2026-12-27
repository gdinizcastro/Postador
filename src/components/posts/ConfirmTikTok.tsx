"use client";

import { useState, useTransition } from "react";
import { confirmTikTokAction, type ConfirmState } from "@/app/(pt)/app/confirmar/actions";
import { tiktokMaxChars } from "@/lib/social/tiktok-shared";
import { PostPreview } from "./PostPreview";
import { EMPTY_TIKTOK, TikTokDeclaration, TikTokSettings, tiktokBlockReason, useTikTokInfos, type TikTokChoice } from "./TikTokSettings";

// Um post do TikTok esperando a confirmação: prévia, legenda editável e as escolhas que o TikTok exige.
export function ConfirmTikTok({ targetId, account, company, caption: initial, src, isVideo, when, submitLabel, needsApproval }: {
  targetId: string; account: { id: string; name: string }; company: string; caption: string; src: string; isVideo: boolean;
  when: string; submitLabel: string; needsApproval: boolean;
}) {
  const [caption, setCaption] = useState(initial);
  const [choice, setChoice] = useState<TikTokChoice>(EMPTY_TIKTOK);
  const [videoSec, setVideoSec] = useState<number | null>(null);
  const [state, setState] = useState<ConfirmState | null>(null);
  const [busy, start] = useTransition();
  const accounts = [account];
  const infos = useTikTokInfos(accounts);
  const max = tiktokMaxChars(isVideo ? "VIDEO" : "IMAGE");
  const block = !caption.trim() ? "Escreva a legenda."
    : caption.trim().length > max ? `O TikTok aceita até ${max.toLocaleString("pt-BR")} caracteres.`
    : tiktokBlockReason(choice, infos, accounts, videoSec);

  if (state?.ok) return <p role="status" className="rounded-2xl bg-emerald-50 p-5 text-sm font-medium text-emerald-800">{state.message}</p>;

  const submit = () => start(async () => {
    setState(await confirmTikTokAction(targetId, {
      caption, privacy: choice.privacy,
      tiktok: {
        allowComment: choice.allowComment, allowDuet: isVideo && choice.allowDuet, allowStitch: isVideo && choice.allowStitch,
        brandOrganic: choice.commercial && choice.brandOrganic, brandedContent: choice.commercial && choice.brandedContent,
      },
    }).catch(() => ({ ok: false as const, error: "Não foi possível confirmar agora. Tente de novo." })));
  });

  return (
    <section className="grid gap-6 rounded-2xl border border-black/10 bg-white p-5 md:grid-cols-[1fr_340px]">
      <div className="min-w-0 space-y-4">
        <p className="text-sm font-semibold">{company} <span className="font-normal text-black/55">· {when}</span></p>
        <label className="block text-sm font-medium">Legenda no TikTok
          <textarea value={caption} onChange={(e) => setCaption(e.target.value)} rows={5}
            className="mt-1 w-full rounded-lg border border-black/15 px-3 py-2 font-normal outline-none focus:border-brand" />
          <span className="block text-xs font-normal text-black/50">
            {caption.trim().length.toLocaleString("pt-BR")} de {max.toLocaleString("pt-BR")}. Mudar aqui vale só para o TikTok.
            {needsApproval && caption.trim() !== initial && " O cliente recebe o pedido de aprovação de novo."}
          </span>
        </label>
        <TikTokSettings accounts={accounts} infos={infos} isVideo={isVideo} choice={choice} onChange={setChoice} />
        <TikTokDeclaration brandedContent={choice.commercial && choice.brandedContent} />
        {state && !state.ok && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{state.error}</p>}
        <button type="button" onClick={submit} disabled={busy || !!block}
          className="rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-60">
          {busy ? "Confirmando…" : submitLabel}
        </button>
        {block && <p className="text-xs text-black/55">{block}</p>}
      </div>
      <div className="min-w-0">
        {/* Só para medir a duração do vídeo e conferir o limite da conta. */}
        {isVideo && <video src={src} preload="metadata" muted hidden onLoadedMetadata={(e) => setVideoSec(e.currentTarget.duration)} />}
        <PostPreview accounts={[{ id: account.id, platform: "TIKTOK", name: account.name, caption }]} src={src} isVideo={isVideo} imageSize={null} />
      </div>
    </section>
  );
}
