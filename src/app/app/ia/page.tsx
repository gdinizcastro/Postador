import Link from "next/link";
import { Flash } from "@/components/Flash";
import { IconImage, IconSparkle, IconTrash, IconVideo } from "@/components/site/icons";
import { AutoRefresh } from "@/components/studio/AutoRefresh";
import { PendingButton } from "@/components/studio/PendingButton";
import { SimpleMarkdown } from "@/components/studio/SimpleMarkdown";
import {
  analysisConfigured, ANALYSIS_NETWORKS, IMAGE_FORMATS, MAX_IMAGE_REFS, MAX_REF_MB, IMAGE_STYLES, imagesConfigured, KEEP_DAYS, videosConfigured, studioUsage, VIDEO_FORMATS, VIDEO_SECONDS,
} from "@/lib/ai-studio";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { TIERS, TRIAL_DAYS, TRIALS, tierOf } from "@/lib/plans";
import { requireWorkspace } from "@/lib/session";
import { can, permissionMessage } from "@/lib/team-shared";
import type { AiCreationKind } from "@/generated/prisma/enums";
import { createImageAction, deleteCreationAction, requestAnalysisAction, requestVideoAction } from "./actions";

export const metadata = { title: "Estúdio de IA" };

const TABS = [
  { aba: "imagens", label: "Imagens", kind: "IMAGE", Icon: IconImage },
  { aba: "videos", label: "Vídeos", kind: "VIDEO", Icon: IconVideo },
  { aba: "concorrencia", label: "Análise da concorrência", kind: "ANALYSIS", Icon: IconSparkle },
] as const;

const input = "w-full rounded-xl border border-black/15 px-3 py-2.5 outline-none focus:border-brand";
const label = "block text-sm font-medium";
const fileInput = "block w-full text-sm text-black/70 file:mr-3 file:rounded-lg file:border-0 file:bg-black/5 file:px-3 file:py-2 file:text-sm file:font-semibold hover:file:bg-black/10";

export default async function EstudioPage({ searchParams }: PageProps<"/app/ia">) {
  const q = await searchParams;
  const { workspace, role } = await requireWorkspace();
  const readOnly = !can(role, "publish");
  const current = tierOf(workspace);
  const tab = TABS.find((t) => t.aba === q.aba) ?? TABS[0];
  const usage = await studioUsage(workspace.id);
  const u = usage[tab.kind];
  const creations = await db.aiCreation.findMany({
    where: { workspaceId: workspace.id, kind: tab.kind as AiCreationKind },
    orderBy: { createdAt: "desc" },
    take: 30,
    include: { media: true },
  });
  const processing = creations.some((c) => c.status === "PROCESSING");
  const locked = u.limit === 0;
  const left = Math.max(0, u.limit - u.used);
  const configured = tab.kind === "ANALYSIS" ? analysisConfigured() : tab.kind === "VIDEO" ? videosConfigured() : imagesConfigured();
  const canTrial = workspace.plan === "TRIAL" && !workspace.aiTrialEndsAt;

  return (
    <div className="max-w-6xl">
      {processing && <AutoRefresh />}
      <h1 className="text-2xl font-black tracking-tight">Estúdio de IA</h1>
      <p className="mt-1 text-black/60">Crie imagens e vídeos curtos para os seus posts e entenda o que a concorrência está fazendo.</p>
      <Flash ok={q.ok} erro={q.erro} />
      {workspace.plan === "TRIAL" && current && (
        // Pedido do Gustavo (18/12): deixar claro que a IA tem menos usos por ser teste.
        <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          <strong>IA reduzida no teste grátis.</strong> Por ser um período de teste, você tem {TRIALS[current].aiImagesPerMonth} imagens,
          {" "}{TRIALS[current].aiVideosPerMonth} vídeos e {TRIALS[current].aiAnalysesPerMonth} análises. No {TIERS[current].label} pago são
          {" "}{TIERS[current].aiImagesPerMonth} imagens, {TIERS[current].aiVideosPerMonth} vídeos e {TIERS[current].aiAnalysesPerMonth} análises por mês.
        </p>
      )}

      <div className="mt-5 flex flex-wrap gap-2" role="tablist">
        {TABS.map((t) => (
          <Link key={t.aba} href={`/app/ia?aba=${t.aba}`} role="tab" aria-selected={t.aba === tab.aba}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold ${t.aba === tab.aba ? "bg-night text-white" : "bg-white text-black/70 ring-1 ring-black/10 hover:text-black"}`}>
            <t.Icon className="size-4" /> {t.label}
            <span className={`rounded-full px-2 py-0.5 text-xs ${t.aba === tab.aba ? "bg-white/15" : "bg-black/5"}`}>{usage[t.kind].used}/{usage[t.kind].limit}</span>
          </Link>
        ))}
      </div>

      <div className="mt-5 grid items-start gap-6 lg:grid-cols-[380px_minmax(0,1fr)]">
        <section className="rounded-3xl border border-black/10 bg-white p-6">
          {locked ? (
            <div>
              <p className="text-lg font-extrabold">Disponível no {TIERS.PRO_AI.label}</p>
              <p className="mt-2 text-sm text-black/65">
                {tab.kind === "VIDEO" && `Vídeos de ${VIDEO_SECONDS} segundos criados a partir de uma descrição: ${TIERS.PRO_AI.aiVideosPerMonth} por mês.`}
                {tab.kind === "ANALYSIS" && `A IA pesquisa o concorrente na internet e devolve o que ele publica, o que funciona e 10 ideias de posts para você: ${TIERS.PRO_AI.aiAnalysesPerMonth} por mês.`}
                {tab.kind === "IMAGE" && `Imagens criadas com IA: ${TIERS.PRO_AI.aiImagesPerMonth} por mês.`}
              </p>
              {canTrial ? (
                <Link href="/app/plano?testar=pro-ia" className="cta mt-4 block rounded-xl bg-brand py-3 text-center font-bold text-white hover:bg-brand-dark">Testar {TRIAL_DAYS.PRO_AI} dias grátis</Link>
              ) : (
                <Link href="/app/plano" className="cta mt-4 block rounded-xl bg-brand py-3 text-center font-bold text-white hover:bg-brand-dark">Ver o {TIERS.PRO_AI.label}</Link>
              )}
            </div>
          ) : readOnly ? (
            <p className="text-sm text-black/60">{permissionMessage("publish")}</p>
          ) : !configured ? (
            <p className="text-sm text-black/60">Esta função está sendo ativada. Volte em breve.</p>
          ) : tab.kind === "IMAGE" ? (
            <form action={createImageAction} className="space-y-4">
              <label className={label}>Descreva a imagem
                <textarea name="prompt" required maxLength={1500} rows={5} className={`${input} mt-1`}
                  placeholder="Ex.: uma xícara de café cremoso numa mesa de madeira, com luz da manhã e um croissant ao lado" />
              </label>
              <label className={label}>Fotos de referência <span className="font-normal text-black/50">(opcional, até {MAX_IMAGE_REFS})</span>
                <input type="file" name="refs" accept="image/jpeg,image/png,image/webp" multiple className={`${fileInput} mt-1`} />
                <span className="mt-1 block text-xs font-normal text-black/50">Foto do seu produto, da loja, de uma pessoa ou do logo. A IA cria a imagem a partir dela. Ex.: &quot;este bolo numa mesa de festa&quot;. Até {MAX_REF_MB} MB cada.</span>
              </label>
              <label className={label}>Estilo
                <select name="style" className={`${input} mt-1`} defaultValue="foto">
                  {Object.keys(IMAGE_STYLES).map((s) => <option key={s} value={s}>{STYLE_LABEL[s as keyof typeof STYLE_LABEL]}</option>)}
                </select>
              </label>
              <label className={label}>Formato
                <select name="format" className={`${input} mt-1`} defaultValue="1:1">
                  {Object.entries(IMAGE_FORMATS).map(([k, v]) => <option key={k} value={k}>{v} · {k}</option>)}
                </select>
              </label>
              <PendingButton className="cta w-full rounded-xl bg-brand py-3 font-bold text-white hover:bg-brand-dark" disabled={left === 0} pendingText="Gerando a imagem…">Criar imagem</PendingButton>
              <p className="text-xs text-black/50">A IA pode mudar detalhes das fotos de referência (cores, rótulos, textos): confira antes de publicar. Leva de 10 a 30 segundos. {left} de {u.limit} imagens restantes neste mês.</p>
            </form>
          ) : tab.kind === "VIDEO" ? (
            <form action={requestVideoAction} className="space-y-4">
              <label className={label}>Descreva o vídeo ({VIDEO_SECONDS} segundos)
                <textarea name="prompt" required maxLength={1500} rows={5} className={`${input} mt-1`}
                  placeholder="Ex.: câmera passeando devagar por uma vitrine de bolos coloridos, música alegre, no fim aparece o texto 'Encomende já'" />
              </label>
              <label className={label}>Animar uma foto <span className="font-normal text-black/50">(opcional)</span>
                <input type="file" name="photo" accept="image/jpeg,image/png,image/webp" className={`${fileInput} mt-1`} />
                <span className="mt-1 block text-xs font-normal text-black/50">A foto vira o começo do vídeo e a IA dá movimento a ela, seguindo a sua descrição. Ela é cortada no formato escolhido abaixo. Até {MAX_REF_MB} MB.</span>
              </label>
              <label className={label}>Formato
                <select name="format" className={`${input} mt-1`} defaultValue="9:16">
                  {Object.entries(VIDEO_FORMATS).map(([k, v]) => <option key={k} value={k}>{v} · {k}</option>)}
                </select>
              </label>
              <PendingButton className="cta w-full rounded-xl bg-brand py-3 font-bold text-white hover:bg-brand-dark" disabled={left === 0} pendingText="Enviando o pedido…">Criar vídeo</PendingButton>
              <p className="text-xs text-black/50">Vídeo de {VIDEO_SECONDS} s, sem som. Leva alguns minutos: pode sair desta página. {left} de {u.limit} vídeos restantes neste mês.</p>
            </form>
          ) : (
            <form action={requestAnalysisAction} className="space-y-4">
              <label className={label}>Concorrente
                <input name="competitor" required maxLength={200} className={`${input} mt-1`} placeholder="Nome, @perfil ou site" />
              </label>
              <label className={label}>Onde analisar
                <select name="network" className={`${input} mt-1`} defaultValue="Instagram">
                  {ANALYSIS_NETWORKS.map((n) => <option key={n}>{n}</option>)}
                </select>
              </label>
              <label className={label}>Sobre a sua empresa (opcional)
                <textarea name="business" maxLength={600} rows={3} className={`${input} mt-1`} placeholder="Ex.: confeitaria em Campinas, bolos de festa e encomendas" />
              </label>
              <PendingButton className="cta w-full rounded-xl bg-brand py-3 font-bold text-white hover:bg-brand-dark" disabled={left === 0} pendingText="Enviando o pedido…">Analisar concorrente</PendingButton>
              <p className="text-xs text-black/50">A IA pesquisa o que é público na internet (não tem acesso a dados internos das redes). Leva de 1 a 3 minutos. {left} de {u.limit} análises restantes neste mês.</p>
            </form>
          )}
        </section>

        <section>
          {creations.length === 0 ? (
            <p className="rounded-3xl border border-dashed border-black/15 bg-white p-10 text-center text-sm text-black/55">
              Suas criações aparecem aqui. Ficam guardadas por {KEEP_DAYS} dias.
            </p>
          ) : tab.kind === "ANALYSIS" ? (
            <div className="space-y-4">
              {creations.map((c) => (
                <details key={c.id} open={c === creations[0]} className="rounded-3xl border border-black/10 bg-white p-5">
                  <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 [&::-webkit-details-marker]:hidden">
                    <span className="font-bold">{c.prompt} <span className="font-normal text-black/50">· {(c.options as { network?: string } | null)?.network}</span></span>
                    <span className="text-xs text-black/50">{status(c.status)} · {formatDateTime(c.createdAt)}</span>
                  </summary>
                  <div className="mt-3">
                    {c.status === "DONE" && c.result && <SimpleMarkdown text={c.result} />}
                    {c.status === "PROCESSING" && <p className="text-sm text-black/60">Pesquisando e escrevendo a análise…</p>}
                    {c.status === "FAILED" && <p className="text-sm text-red-700">{c.error}</p>}
                    {!readOnly && c.status !== "PROCESSING" && <DeleteButton id={c.id} aba={tab.aba} />}
                  </div>
                </details>
              ))}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {creations.map((c) => (
                <article key={c.id} className="flex flex-col overflow-hidden rounded-3xl border border-black/10 bg-white">
                  <div className="flex aspect-square items-center justify-center bg-night/95">
                    {c.status === "DONE" && c.media && !c.media.expiredAt ? (
                      c.media.kind === "VIDEO"
                        ? <video src={`/media/${c.media.fileName}`} controls muted playsInline className="max-h-full max-w-full" />
                        // eslint-disable-next-line @next/next/no-img-element
                        : <img src={`/media/${c.media.fileName}`} alt={c.prompt} className="max-h-full max-w-full object-contain" />
                    ) : (
                      <p className="p-6 text-center text-sm text-white/70">
                        {c.status === "PROCESSING" ? "Criando… pode levar alguns minutos." : c.status === "FAILED" ? c.error : "Arquivo expirado."}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col gap-3 p-4">
                    <p className="line-clamp-3 text-sm text-black/70">{c.prompt}</p>
                    <p className="text-xs text-black/45">{formatDateTime(c.createdAt)}</p>
                    <div className="mt-auto flex flex-wrap items-center gap-2">
                      {c.status === "DONE" && c.media && !c.media.expiredAt && (
                        <>
                          <Link href={`/app/publicacoes/nova?midia=${c.media.id}`} className="rounded-xl bg-brand px-3 py-2 text-sm font-bold text-white hover:bg-brand-dark">Usar num post</Link>
                          <a href={`/media/${c.media.fileName}`} download className="rounded-xl border border-black/15 px-3 py-2 text-sm font-semibold hover:border-brand hover:text-brand">Baixar</a>
                        </>
                      )}
                      {!readOnly && c.status !== "PROCESSING" && <DeleteButton id={c.id} aba={tab.aba} />}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
          <p className="mt-4 text-xs text-black/45">O conteúdo criado com IA pode ter erros: confira antes de publicar. Criações com erro não contam no limite do mês.</p>
        </section>
      </div>
    </div>
  );
}

const STYLE_LABEL = { foto: "Foto realista", ilustracao: "Ilustração", minimalista: "Minimalista", produto: "Foto de produto", divertido: "Divertido e colorido" } as const;
const status = (s: string) => (s === "DONE" ? "Pronta" : s === "PROCESSING" ? "Em andamento" : "Erro");

function DeleteButton({ id, aba }: { id: string; aba: string }) {
  return (
    <form action={deleteCreationAction} className="inline">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="aba" value={aba} />
      <button aria-label="Apagar" title="Apagar" className="mt-2 inline-flex items-center gap-1 rounded-xl px-2 py-2 text-sm text-black/50 hover:text-red-600"><IconTrash className="size-4" /></button>
    </form>
  );
}
