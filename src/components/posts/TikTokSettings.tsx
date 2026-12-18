"use client";

// Bloco do TikTok na tela de publicação, seguindo as Content Sharing Guidelines do TikTok:
// mostra a conta (nome e foto) com dados atuais, privacidade sem valor pré-marcado, interações
// desligadas por padrão, divulgação de conteúdo comercial e a declaração de uso de música.
import { useEffect, useState } from "react";
import { tiktokCreatorInfoAction, type CreatorInfoResult } from "@/app/app/publicacoes/tiktok-actions";

export type TikTokChoice = {
  privacy: string; // "" = ainda não escolhido
  allowComment: boolean;
  allowDuet: boolean;
  allowStitch: boolean;
  commercial: boolean;
  brandOrganic: boolean;
  brandedContent: boolean;
};

export const EMPTY_TIKTOK: TikTokChoice = {
  privacy: "", allowComment: false, allowDuet: false, allowStitch: false,
  commercial: false, brandOrganic: false, brandedContent: false,
};

const PRIVACY_LABEL: Record<string, string> = {
  PUBLIC_TO_EVERYONE: "Todos",
  MUTUAL_FOLLOW_FRIENDS: "Amigos",
  FOLLOWER_OF_CREATOR: "Seguidores",
  SELF_ONLY: "Só eu",
};

export const MUSIC_URL = "https://www.tiktok.com/legal/page/global/music-usage-confirmation/en";
export const BRANDED_URL = "https://www.tiktok.com/legal/page/global/bc-policy/en";

type Account = { id: string; name: string };
type Infos = Record<string, CreatorInfoResult | "loading">;

// Motivo para bloquear o botão de publicar, ou null se está tudo certo.
export function tiktokBlockReason(choice: TikTokChoice, infos: Infos, accounts: Account[], videoSec: number | null): string | null {
  for (const a of accounts) {
    const i = infos[a.id];
    if (!i || i === "loading") return "Carregando os dados da conta do TikTok…";
    if (!i.ok) return i.error;
    if (videoSec && i.info.maxVideoSec && videoSec > i.info.maxVideoSec)
      return `O vídeo tem ${Math.round(videoSec)} s; esta conta do TikTok aceita até ${i.info.maxVideoSec} s.`;
  }
  if (!choice.privacy) return "Escolha quem pode ver o post no TikTok.";
  if (choice.commercial && !choice.brandOrganic && !choice.brandedContent)
    return "Você precisa indicar se o conteúdo promove você mesmo, um terceiro ou ambos.";
  return null;
}

export function useTikTokInfos(accounts: Account[]) {
  const [infos, setInfos] = useState<Infos>({});
  const key = accounts.map((a) => a.id).join(",");
  useEffect(() => {
    // Busca sempre que a conta é escolhida, para mostrar os dados mais recentes do criador.
    for (const id of key ? key.split(",") : []) {
      tiktokCreatorInfoAction(id)
        .then((r) => setInfos((s) => ({ ...s, [id]: r })))
        .catch(() => setInfos((s) => ({ ...s, [id]: { ok: false, error: "Não foi possível consultar a conta no TikTok." } })));
    }
  }, [key]);
  return infos;
}

export function TikTokSettings({ accounts, infos, isVideo, choice, onChange }: {
  accounts: Account[]; infos: Infos; isVideo: boolean; choice: TikTokChoice; onChange: (c: TikTokChoice) => void;
}) {
  const loaded = accounts.map((a) => infos[a.id]).filter((i): i is Extract<CreatorInfoResult, { ok: true }> => !!i && i !== "loading" && i.ok);
  // Só as privacidades que TODAS as contas escolhidas aceitam.
  const privacyOptions = loaded.length
    ? loaded[0].info.privacyOptions.filter((p) => loaded.every((l) => l.info.privacyOptions.includes(p)))
    : [];
  const commentOff = loaded.some((l) => l.info.commentDisabled);
  const duetOff = loaded.some((l) => l.info.duetDisabled);
  const stitchOff = loaded.some((l) => l.info.stitchDisabled);
  const set = (p: Partial<TikTokChoice>) => onChange({ ...choice, ...p });

  const label = choice.brandedContent ? "Parceria paga" : choice.brandOrganic ? "Conteúdo promocional" : null;

  return (
    <fieldset className="rounded-xl border border-black/10 p-4 text-sm">
      <legend className="px-1 font-medium">TikTok</legend>

      <ul className="flex flex-col gap-2">
        {accounts.map((a) => {
          const i = infos[a.id];
          return (
            <li key={a.id} className="flex items-center gap-3">
              {i && i !== "loading" && i.ok && i.info.avatarUrl
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={i.info.avatarUrl} alt="" className="h-8 w-8 rounded-full" />
                : <span className="h-8 w-8 rounded-full bg-black/10" />}
              <span>
                {!i || i === "loading" ? <span className="text-black/50">Carregando {a.name}…</span>
                  : i.ok ? <>Publicando em <strong>{i.info.nickname}</strong>{i.info.username && <span className="text-black/50"> @{i.info.username}</span>}</>
                  : i.reconnect
                    ? <span className="flex flex-wrap items-center gap-2 text-amber-800">{i.error}
                        {/* Link normal: a rota redireciona para o login do TikTok. */}
                        <a href={i.reconnect} className="rounded-lg bg-brand px-3 py-1 text-xs font-bold text-white hover:bg-brand-dark">Reconectar</a></span>
                    : <span className="text-red-600">{i.error}</span>}
              </span>
            </li>
          );
        })}
      </ul>

      <label className="mt-4 block font-medium">Quem pode ver este post
        <select value={choice.privacy} onChange={(e) => set({ privacy: e.target.value })}
          className="mt-1 w-full rounded-lg border border-black/15 px-3 py-2 font-normal outline-none focus:border-brand">
          <option value="" disabled>Escolha…</option>
          {privacyOptions.map((p) => (
            <option key={p} value={p} disabled={p === "SELF_ONLY" && choice.brandedContent}
              title={p === "SELF_ONLY" && choice.brandedContent ? "A visibilidade de conteúdo de marca não pode ser privada." : undefined}>
              {PRIVACY_LABEL[p] ?? p}
            </option>
          ))}
        </select>
        <span className="mt-1 block text-xs font-normal text-black/50">Enquanto o app não é aprovado pelo TikTok, só a opção “Só eu” funciona.</span>
      </label>

      <div className="mt-4">
        <span className="font-medium">Permitir que outras pessoas</span>
        <div className="mt-2 flex flex-wrap gap-4">
          <label className={`flex items-center gap-2 ${commentOff ? "opacity-50" : ""}`} title={commentOff ? "Desativado nas configurações do TikTok da conta." : undefined}>
            <input type="checkbox" disabled={commentOff} checked={choice.allowComment && !commentOff} onChange={(e) => set({ allowComment: e.target.checked })} className="accent-brand" /> Comentem
          </label>
          {isVideo && (
            <>
              <label className={`flex items-center gap-2 ${duetOff ? "opacity-50" : ""}`} title={duetOff ? "Desativado nas configurações do TikTok da conta." : undefined}>
                <input type="checkbox" disabled={duetOff} checked={choice.allowDuet && !duetOff} onChange={(e) => set({ allowDuet: e.target.checked })} className="accent-brand" /> Façam dueto
              </label>
              <label className={`flex items-center gap-2 ${stitchOff ? "opacity-50" : ""}`} title={stitchOff ? "Desativado nas configurações do TikTok da conta." : undefined}>
                <input type="checkbox" disabled={stitchOff} checked={choice.allowStitch && !stitchOff} onChange={(e) => set({ allowStitch: e.target.checked })} className="accent-brand" /> Façam stitch
              </label>
            </>
          )}
        </div>
      </div>

      <div className="mt-4">
        <label className="flex items-center justify-between gap-4">
          <span>
            <span className="font-medium">Divulgar conteúdo comercial</span>
            <span className="block text-xs text-black/50">Indique se este post promove uma marca, produto ou serviço.</span>
          </span>
          <input type="checkbox" role="switch" checked={choice.commercial}
            onChange={(e) => set(e.target.checked ? { commercial: true } : { commercial: false, brandOrganic: false, brandedContent: false })}
            className="h-5 w-5 accent-brand" />
        </label>
        {choice.commercial && (
          <div className="mt-3 flex flex-col gap-2 rounded-lg bg-black/[0.03] p-3">
            <label className="flex items-start gap-2">
              <input type="checkbox" checked={choice.brandOrganic} onChange={(e) => set({ brandOrganic: e.target.checked })} className="mt-1 accent-brand" />
              <span><strong>Sua marca</strong><span className="block text-xs text-black/60">Você está promovendo você mesmo ou o seu próprio negócio.</span></span>
            </label>
            <label className="flex items-start gap-2" title={choice.privacy === "SELF_ONLY" ? "A visibilidade de conteúdo de marca não pode ser privada." : undefined}>
              <input type="checkbox" disabled={choice.privacy === "SELF_ONLY"} checked={choice.brandedContent}
                onChange={(e) => set({ brandedContent: e.target.checked })} className="mt-1 accent-brand" />
              <span className={choice.privacy === "SELF_ONLY" ? "opacity-50" : ""}><strong>Conteúdo de marca</strong>
                <span className="block text-xs text-black/60">Você está promovendo outra marca ou um terceiro.
                  {choice.privacy === "SELF_ONLY" && " A visibilidade de conteúdo de marca não pode ser privada (Só eu)."}</span></span>
            </label>
            {label
              ? <p className="text-xs text-black/70">Seu post será identificado como “{label}”.</p>
              : <p className="text-xs text-red-600">Você precisa indicar se o conteúdo promove você mesmo, um terceiro ou ambos.</p>}
          </div>
        )}
      </div>
    </fieldset>
  );
}

// Declaração exigida antes do botão de publicar.
export function TikTokDeclaration({ brandedContent }: { brandedContent: boolean }) {
  const link = "text-brand underline";
  return (
    <p className="text-xs text-black/60">
      {brandedContent
        ? <>Ao publicar, você concorda com a <a href={BRANDED_URL} target="_blank" rel="noreferrer" className={link}>Política de Conteúdo de Marca</a> e a <a href={MUSIC_URL} target="_blank" rel="noreferrer" className={link}>Confirmação de Uso de Música</a> do TikTok.</>
        : <>Ao publicar, você concorda com a <a href={MUSIC_URL} target="_blank" rel="noreferrer" className={link}>Confirmação de Uso de Música</a> do TikTok.</>}
      {" "}Depois de publicar, o post pode levar alguns minutos para processar e aparecer no perfil do TikTok.
    </p>
  );
}
