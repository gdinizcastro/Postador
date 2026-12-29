"use client";

import { instagramFrame } from "@/lib/social/instagram-frame";
import { allowedFormats, FORMAT_LABEL } from "@/lib/social/formats";
import type { MetaFormat } from "@/lib/social/types";

import { useEffect, useState } from "react";
import { createPostAction } from "@/app/(pt)/app/publicacoes/actions";
import { acceptsFirstComment, COMMENT_MAX, commentLength } from "@/lib/comments/shared";
import { formatCredits, hasXLink, xPostCredits } from "@/lib/x-credits-shared";
import type { Platform } from "@/generated/prisma/enums";
import { PLATFORM_LABEL } from "@/lib/format";
import { PlatformIcon } from "@/components/PlatformIcon";
import type { CanvaFormat } from "@/lib/canva-shared";
import { CanvaButton, type CanvaInfo } from "./CanvaButton";
import { CaptionAssistant, type AiInfo } from "./CaptionAssistant";
import { LocalDateTimeInput } from "./LocalDateTimeInput";
import { MediaPicker } from "./MediaPicker";
import { PostPreview } from "./PostPreview";
import { EMPTY_TIKTOK, TikTokDeclaration, TikTokSettings, tiktokBlockReason, useTikTokInfos, type TikTokChoice } from "./TikTokSettings";

type Company = { id: string; name: string; accounts: { id: string; platform: Platform; name: string; subtitle: string | null }[] };

const input = "w-full rounded-lg border border-black/15 px-3 py-2 outline-none focus:border-brand";
const ACCEPT = "image/jpeg,image/png,video/mp4,video/quicktime,video/webm";

export function NewPostForm({ companies, initialCompanyId, initialScheduledAt, initialCaption, initialMedia, maxUploadMB, ai, canva, xCreditsAvailable, commentPlatforms }: {
  companies: Company[]; initialCompanyId?: string; initialScheduledAt?: string; initialCaption?: string; maxUploadMB: number; ai: AiInfo;
  initialMedia?: { url: string; mime: string; name: string }; // criação do estúdio de IA ou imagem que voltou do Canva
  xCreditsAvailable: number; // créditos do X livres (fora os reservados para posts agendados)
  commentPlatforms: Platform[]; // redes com o primeiro comentário liberado (vazio = o campo não aparece)
  canva?: CanvaInfo; // sem isto (Canva não configurado no servidor), o botão não aparece
}) {
  const [companyId, setCompanyId] = useState(companies.find((c) => c.id === initialCompanyId)?.id ?? companies[0].id);
  const company = companies.find((c) => c.id === companyId)!;
  const [selected, setSelected] = useState<string[]>([]);
  const [caption, setCaption] = useState(initialCaption ?? "");
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [showOverrides, setShowOverrides] = useState(false);
  const [firstComment, setFirstComment] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [when, setWhen] = useState<"now" | "later">("later");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [tiktok, setTiktok] = useState<TikTokChoice>(EMPTY_TIKTOK);
  const [preview, setPreview] = useState<string | null>(null);
  const [videoSec, setVideoSec] = useState<number | null>(null);
  const [imageSize, setImageSize] = useState<{ width: number; height: number } | null>(null);
  const [formats, setFormats] = useState<Partial<Record<"FACEBOOK" | "INSTAGRAM", MetaFormat>>>({});
  // Rascunho do Canva a reabrir: só enquanto a foto do post for a que voltou do Canva.
  const [canvaReopenId, setCanvaReopenId] = useState<string | null>(null);

  // Prévia do arquivo escolhido (e duração do vídeo, para conferir o limite do TikTok).
  function pickFile(f: File | null) {
    if (preview) URL.revokeObjectURL(preview);
    setFile(f);
    setCanvaReopenId(null);
    setVideoSec(null);
    setImageSize(null);
    setPreview(f ? URL.createObjectURL(f) : null);
  }

  // Criação do estúdio de IA: baixa o arquivo e coloca como se tivesse sido escolhido.
  useEffect(() => {
    if (!initialMedia) return;
    let cancelled = false;
    fetch(initialMedia.url)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
      .then((b) => {
        if (cancelled) return;
        pickFile(new File([b], initialMedia.name, { type: initialMedia.mime }));
        if (canva?.reopen && canva.draftId) setCanvaReopenId(canva.draftId);
      })
      .catch(() => { if (!cancelled) setError(canva?.draftId ? "Não foi possível carregar a imagem do Canva. Tente de novo." : "Não foi possível carregar a criação do estúdio de IA. Baixe e escolha o arquivo."); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao abrir a página
  }, []);

  // Volta do Canva: restaura as contas e os formatos escolhidos antes de ir (guardados no navegador).
  useEffect(() => {
    if (!canva?.draftId) return;
    const key = `postador:canva:${canva.draftId}`;
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) || "null") as
        { selected?: string[]; overrides?: Record<string, string>; showOverrides?: boolean; formats?: typeof formats; firstComment?: string } | null;
      if (!saved) return;
      const ids = new Set(company.accounts.map((a) => a.id));
      /* eslint-disable react-hooks/set-state-in-effect -- dados do navegador, só existem depois de montar */
      setSelected((saved.selected ?? []).filter((id) => ids.has(id)));
      setOverrides(saved.overrides ?? {});
      setShowOverrides(!!saved.showOverrides);
      setFormats(saved.formats ?? {});
      setFirstComment(saved.firstComment ?? "");
      /* eslint-enable react-hooks/set-state-in-effect */
    } catch { /* rascunho ilegível: segue sem ele */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao abrir a página
  }, []);

  // "Editar no Canva": envia a foto (se ainda não está no servidor), guarda o rascunho e abre o Canva.
  async function openCanva(format?: CanvaFormat) {
    setError(null);
    setBusy("Abrindo o Canva…");
    try {
      let mediaId: string | undefined;
      if (file && !canvaReopenId) {
        if (file.size > maxUploadMB * 1024 * 1024) throw new Error(`O arquivo passa do limite do seu plano (${maxUploadMB} MB).`);
        const up = await fetch("/api/media", { method: "POST", headers: { "Content-Type": file.type }, body: file });
        const media = await up.json().catch(() => ({ error: "Falha no envio do arquivo." }));
        if (!up.ok) throw new Error(media.error || "Falha no envio do arquivo.");
        mediaId = media.id;
      }
      const r = await fetch("/api/canva/editar", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId, caption, mediaId, format, reopenId: canvaReopenId }),
      });
      const j = await r.json().catch(() => ({ error: "Não foi possível abrir o Canva. Tente de novo." }));
      if (!r.ok || !j.url) throw new Error(j.error || "Não foi possível abrir o Canva. Tente de novo.");
      try {
        sessionStorage.setItem(`postador:canva:${j.draftId}`, JSON.stringify({ selected, overrides, showOverrides, formats, firstComment }));
      } catch { /* navegador sem armazenamento: só as contas não voltam marcadas */ }
      // No app de celular o Canva abre no navegador e esta tela continua aqui: se a pessoa voltar sem terminar,
      // libera os botões.
      document.addEventListener("visibilitychange", function back() {
        if (document.visibilityState !== "visible") return;
        document.removeEventListener("visibilitychange", back);
        setBusy(null);
      });
      window.location.href = j.url;
    } catch (err) {
      setError((err as Error).message);
      setBusy(null);
    }
  }

  const chosen = company.accounts.filter((a) => selected.includes(a.id));
  // Menor limite de caracteres entre as redes escolhidas (o Bluesky conta emojis como 1, igual ao contador).
  const LIMITS: Partial<Record<Platform, number>> = { BLUESKY: 300, X: 280, THREADS: 500, PINTEREST: 800 };
  const limit = chosen.reduce<{ n: number; p: Platform } | null>((m, a) => {
    const n = LIMITS[a.platform];
    return n && (!m || n < m.n) ? { n, p: a.platform } : m;
  }, null);
  const tiktokAccounts = chosen.filter((a) => a.platform === "TIKTOK");
  const hasTikTok = tiktokAccounts.length > 0;
  const tiktokInfos = useTikTokInfos(tiktokAccounts);
  const isVideo = !!file?.type.startsWith("video/");
  const tiktokBlock = hasTikTok ? tiktokBlockReason(tiktok, tiktokInfos, tiktokAccounts, isVideo ? videoSec : null) : null;

  // X: cada post usa créditos (mais, se o texto tiver link). Mostra o custo antes de publicar.
  const xTexts = chosen.filter((a) => a.platform === "X").map((a) => overrides[a.id]?.trim() || caption);
  const xCost = xTexts.reduce((sum, t) => sum + xPostCredits(t), 0);
  const xMissing = xCost > xCreditsAvailable;

  const chosenPlatforms = [...new Set(chosen.map((a) => a.platform))];
  // Formato no Facebook e no Instagram (feed, Reels ou Story), conforme foto ou vídeo.
  const metaPlatforms = (["FACEBOOK", "INSTAGRAM"] as const).filter((p) => chosenPlatforms.includes(p));
  const formatOf = (p: "FACEBOOK" | "INSTAGRAM") => {
    const allowed = allowedFormats(p, isVideo ? "VIDEO" : "IMAGE");
    const f = formats[p];
    return f && allowed.includes(f) ? f : allowed[0];
  };

  // Contas que recebem o primeiro comentário (Story não recebe) e as que passam do limite da rede.
  const commentAccounts = chosen.filter((a) => acceptsFirstComment(a.platform, commentPlatforms,
    file && (a.platform === "FACEBOOK" || a.platform === "INSTAGRAM") ? formatOf(a.platform) : undefined));
  const commentTooLong = [...new Set(commentAccounts.map((a) => a.platform))].filter((p) => commentLength(p, firstComment.trim()) > COMMENT_MAX[p]!);

  // Coloca as hashtags escolhidas no fim da legenda (na mesma linha se ela já termina com hashtags).
  function addHashtags(tags: string[]) {
    setCaption((c) => {
      const have = new Set((c.match(/#[\p{L}\p{N}_]+/gu) ?? []).map((t) => t.toLowerCase()));
      const fresh = tags.filter((t) => !have.has(t.toLowerCase()));
      if (!fresh.length) return c;
      const base = c.trimEnd();
      if (!base) return fresh.join(" ");
      const lastLine = base.split("\n").pop() ?? "";
      const endsWithTags = /^(\s*#[\p{L}\p{N}_]+)+\s*$/u.test(lastLine);
      return `${base}${endsWithTags ? " " : "\n\n"}${fresh.join(" ")}`;
    });
  }

  // Aplica o que a IA devolveu: legenda principal e, com mais de uma rede, uma versão por conta.
  function applyAi(mode: "GENERATE" | "ADAPT" | "FIX", r: { main: string; perPlatform: Partial<Record<Platform, string>> }) {
    if (mode === "FIX" || chosenPlatforms.length === 0) return setCaption(r.main);
    if (chosenPlatforms.length === 1) return setCaption(r.perPlatform[chosenPlatforms[0]] ?? r.main);
    setCaption(r.main);
    setOverrides((o) => ({ ...o, ...Object.fromEntries(chosen.map((a) => [a.id, r.perPlatform[a.platform] ?? ""])) }));
    setShowOverrides(true);
  }

  function toggle(id: string) {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const f = new FormData(e.currentTarget);
    const scheduledAt = when === "now" ? null : String(f.get("scheduledAt") || "");
    if (when === "later" && !scheduledAt) return setError("Escolha a data e a hora.");
    if (!file) return setError("Escolha a foto ou o vídeo.");
    if (file.size > maxUploadMB * 1024 * 1024) return setError(`O arquivo passa do limite do seu plano (${maxUploadMB} MB).`);
    if (chosen.length === 0) return setError("Escolha pelo menos uma conta.");
    if (commentTooLong.length) return setError(`O primeiro comentário passa do limite do ${PLATFORM_LABEL[commentTooLong[0]]} (${COMMENT_MAX[commentTooLong[0]]} caracteres).`);
    if (tiktokBlock) return setError(tiktokBlock);
    if (xMissing) return setError("Créditos do X insuficientes. Compre mais ou desmarque o X.");

    try {
      setBusy("Enviando arquivo…");
      const up = await fetch("/api/media", { method: "POST", headers: { "Content-Type": file.type }, body: file });
      const media = await up.json().catch(() => ({ error: "Falha no envio do arquivo." }));
      if (!up.ok) throw new Error(media.error || "Falha no envio do arquivo.");
      setBusy("Agendando…");
      const res = await createPostAction({
        companyId, mediaId: media.id, caption, scheduledAt,
        accountIds: chosen.map((a) => a.id),
        captionOverrides: Object.fromEntries(Object.entries(overrides).filter(([id, v]) => selected.includes(id) && v.trim())),
        tiktokPrivacy: hasTikTok ? tiktok.privacy : undefined,
        tiktok: hasTikTok ? {
          allowComment: tiktok.allowComment, allowDuet: isVideo && tiktok.allowDuet, allowStitch: isVideo && tiktok.allowStitch,
          brandOrganic: tiktok.commercial && tiktok.brandOrganic, brandedContent: tiktok.commercial && tiktok.brandedContent,
        } : undefined,
        firstComment: firstComment.trim() && commentAccounts.length ? firstComment : undefined,
        formats: Object.fromEntries(metaPlatforms.map((p) => [p, formatOf(p)])),
      });
      if (res?.error) throw new Error(res.error);
    } catch (err) {
      // redirect() do Next também passa por aqui; ele precisa seguir adiante.
      if ((err as { digest?: string })?.digest?.startsWith("NEXT_REDIRECT")) throw err;
      setError((err as Error).message);
      setBusy(null);
    }
  }

  const previewAccounts = chosen.map((a) => ({
    id: a.id, platform: a.platform, name: a.name,
    caption: (showOverrides && overrides[a.id]?.trim()) || caption,
    format: a.platform === "FACEBOOK" || a.platform === "INSTAGRAM" ? formatOf(a.platform) : undefined,
  }));

  return (
    <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
    <form onSubmit={onSubmit} className="flex flex-col gap-6 rounded-2xl border border-black/10 bg-white p-6">
      {companies.length > 1 && (
        <label className="text-sm font-medium">Empresa
          <select value={companyId} onChange={(e) => { setCompanyId(e.target.value); setSelected([]); }} className={`${input} mt-1`}>
            {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
      )}

      <fieldset>
        <div className="flex items-center justify-between gap-3">
          <legend className="text-sm font-medium">Onde publicar</legend>
          {company.accounts.length > 1 && (() => {
            const all = company.accounts.every((a) => selected.includes(a.id));
            return (
              <button type="button" onClick={() => setSelected(all ? [] : company.accounts.map((a) => a.id))}
                className="rounded-full border border-brand/30 px-3 py-1 text-xs font-semibold text-brand hover:bg-brand-soft">
                {all ? "Limpar seleção" : "Selecionar todas"}
              </button>
            );
          })()}
        </div>
        {company.accounts.length === 0
          ? <p className="mt-2 text-sm text-black/60">Esta empresa ainda não tem contas conectadas. <a href="/app/contas" className="text-brand">Conectar contas</a></p>
          : (
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {company.accounts.map((a) => (
                <label key={a.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 p-3 text-sm transition-colors ${selected.includes(a.id) ? "border-brand bg-brand-soft" : "border-black/10 hover:border-black/25"}`}>
                  <input type="checkbox" checked={selected.includes(a.id)} onChange={() => toggle(a.id)} className="size-4 accent-brand" />
                  <PlatformIcon platform={a.platform} size="md" />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{a.name}</span>
                    <span className="block text-xs text-black/55">{PLATFORM_LABEL[a.platform]}</span>
                  </span>
                </label>
              ))}
            </div>
          )}
      </fieldset>

      <MediaPicker accept={ACCEPT} maxUploadMB={maxUploadMB} file={file} preview={preview} onPick={pickFile} onVideoDuration={setVideoSec} onImageSize={setImageSize} />
      {canva && <CanvaButton canva={canva} hasImage={!!file && !isVideo} isVideo={isVideo} busy={!!busy} onOpen={openCanva} />}
      {!isVideo && imageSize && chosenPlatforms.includes("INSTAGRAM") && instagramFrame(imageSize.width, imageSize.height) && (
        <p className="-mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          O Instagram só aceita fotos entre 4:5 (em pé) e 1,91:1 (deitada). No Instagram, esta foto vai com bordas desfocadas para caber, sem cortar nada. Nas outras redes ela sai como está.
        </p>
      )}

      <label className="text-sm font-medium">Legenda
        <textarea value={caption} onChange={(e) => setCaption(e.target.value)} rows={5} required className={`${input} mt-1`} />
        <span className={`mt-1 block text-xs font-normal ${limit && [...caption].length > limit.n ? "text-red-600" : "text-black/50"}`}>
          {[...caption].length} caracteres{limit ? ` (o ${PLATFORM_LABEL[limit.p]} aceita até ${limit.n})` : ""}
        </span>
      </label>

      {xTexts.length > 0 && (
        <p className={`-mt-3 rounded-xl p-3 text-sm ${xMissing ? "bg-red-50 text-red-800" : "bg-paper text-black/70"}`}>
          <strong>X: este post usa {formatCredits(xCost)}</strong>{xTexts.some(hasXLink) ? " (tem link no texto)" : ""}. Você tem {formatCredits(xCreditsAvailable)} {xCreditsAvailable === 1 ? "livre" : "livres"}.{" "}
          {xMissing && <a href="/app/plano/creditos-x" className="font-semibold underline">Comprar créditos</a>}
        </p>
      )}

      <CaptionAssistant ai={ai} caption={caption} platforms={chosenPlatforms} onResult={applyAi} onAddHashtags={addHashtags} />

      {chosen.length > 1 && (
        <div>
          <button type="button" onClick={() => setShowOverrides((v) => !v)} className="text-sm text-brand">
            {showOverrides ? "Usar a mesma legenda em todas" : "Legenda diferente por rede"}
          </button>
          {showOverrides && (
            <div className="mt-3 flex flex-col gap-3">
              {chosen.map((a) => (
                <label key={a.id} className="text-sm">{PLATFORM_LABEL[a.platform]} · {a.name}
                  <textarea rows={3} placeholder="Vazio = usa a legenda principal" value={overrides[a.id] ?? ""}
                    onChange={(e) => setOverrides((o) => ({ ...o, [a.id]: e.target.value }))} className={`${input} mt-1`} />
                </label>
              ))}
            </div>
          )}
        </div>
      )}

      {commentAccounts.length > 0 && (
        <div className="text-sm">
          <label className="font-medium">Primeiro comentário <span className="font-normal text-black/50">(opcional)</span>
            <textarea value={firstComment} onChange={(e) => setFirstComment(e.target.value)} rows={3} placeholder="Ex.: link da loja, hashtags ou uma pergunta para puxar conversa"
              className={`${input} mt-1 font-normal`} />
          </label>
          <p className={`mt-1 flex flex-wrap items-center gap-1.5 text-xs ${commentTooLong.length ? "text-red-600" : "text-black/55"}`}>
            {commentTooLong.length > 0
              ? `Passa do limite: ${commentTooLong.map((p) => `${PLATFORM_LABEL[p]} aceita até ${COMMENT_MAX[p]}`).join("; ")} caracteres.`
              : <>O Postador comenta com a sua conta assim que o post sair em: {[...new Set(commentAccounts.map((a) => a.platform))].map((p) => <PlatformIcon key={p} platform={p} size="xs" />)}</>}
          </p>
        </div>
      )}

      {file && metaPlatforms.length > 0 && (
        <fieldset className="text-sm">
          <legend className="font-medium">Formato</legend>
          <div className="mt-2 flex flex-col gap-2">
            {metaPlatforms.map((p) => (
              <div key={p} className="flex flex-wrap items-center gap-2">
                <PlatformIcon platform={p} size="sm" />
                <span className="w-20 font-medium">{PLATFORM_LABEL[p]}</span>
                {allowedFormats(p, isVideo ? "VIDEO" : "IMAGE").map((f) => (
                  <button key={f} type="button" onClick={() => setFormats((o) => ({ ...o, [p]: f }))}
                    className={`rounded-full border px-3 py-1 text-xs font-semibold ${formatOf(p) === f ? "border-brand bg-brand text-white" : "border-black/15 hover:border-brand"}`}>
                    {p === "INSTAGRAM" && f === "REELS" ? "Reels (feed)" : FORMAT_LABEL[f]}
                  </button>
                ))}
              </div>
            ))}
          </div>
          {metaPlatforms.some((p) => formatOf(p) === "STORY") && (
            <p className="mt-2 text-xs text-black/55">Story não leva legenda e some depois de 24 horas. Melhor em pé (9:16).</p>
          )}
          {metaPlatforms.some((p) => formatOf(p) === "REELS") && isVideo && (
            <p className="mt-2 text-xs text-black/55">Reels: vídeo em pé (9:16). No Facebook, de 3 a 90 segundos.</p>
          )}
          {isVideo && videoSec !== null && formatOf("FACEBOOK") === "REELS" && metaPlatforms.includes("FACEBOOK") && (videoSec < 3 || videoSec > 90) && (
            <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">Este vídeo tem {Math.round(videoSec)} s: o Reels do Facebook aceita de 3 a 90 segundos.</p>
          )}
        </fieldset>
      )}
      {file && isVideo && chosenPlatforms.includes("YOUTUBE") && (
        <p className="-mt-3 text-xs text-black/55">YouTube: vídeo em pé ou quadrado de até 3 minutos vira Short automaticamente.</p>
      )}

      {hasTikTok && (
        <TikTokSettings accounts={tiktokAccounts} infos={tiktokInfos} isVideo={isVideo} choice={tiktok} onChange={setTiktok} />
      )}

      <fieldset className="text-sm">
        <legend className="font-medium">Quando</legend>
        <div className="mt-2 flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2"><input type="radio" checked={when === "later"} onChange={() => setWhen("later")} className="accent-brand" /> Agendar para</label>
          {when === "later" && <LocalDateTimeInput name="scheduledAt" defaultValue={initialScheduledAt} className="rounded-lg border border-black/15 px-3 py-1.5 outline-none focus:border-brand" />}
          <label className="flex items-center gap-2"><input type="radio" checked={when === "now"} onChange={() => setWhen("now")} className="accent-brand" /> Publicar agora</label>
        </div>
      </fieldset>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {hasTikTok && <TikTokDeclaration brandedContent={tiktok.commercial && tiktok.brandedContent} />}
      <button disabled={!!busy || !!tiktokBlock} title={tiktokBlock ?? undefined} className="rounded-xl bg-brand font-semibold py-2.5 font-medium text-white hover:bg-brand-dark disabled:opacity-60">
        {busy ?? (when === "now" ? "Publicar agora" : "Agendar publicação")}
      </button>
    </form>
    <aside className="lg:sticky lg:top-6">
      <PostPreview accounts={previewAccounts} src={preview} isVideo={isVideo} imageSize={imageSize} />
    </aside>
    </div>
  );
}
