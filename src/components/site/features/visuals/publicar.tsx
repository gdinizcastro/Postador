import type { Platform } from "@/generated/prisma/enums";
import { PlatformIcon } from "@/components/PlatformIcon";
import { IconCheck, IconClock, IconPlane, IconRetry, IconSparkle, IconExternal } from "@/components/site/icons";
import { PLATFORM_LABEL } from "@/lib/format";
import { FakePhoto, Frame, Tag, Visual } from "./shared";

// Primeira dobra: a tela de nova publicação, com a legenda sendo escrita e as redes sendo marcadas.
export function PublishHero({ platforms }: { platforms: Platform[] }) {
  return (
    <Visual label={`Tela de nova publicação do Postador.site: uma foto, a legenda e ${platforms.length} redes marcadas para publicar ao mesmo tempo`}>
      <Frame title="Nova publicação" dark>
        <div className="flex gap-4">
          <div className="relative w-28 flex-none sm:w-36">
            <FakePhoto className="aspect-[4/5] rounded-xl" />
            <span className="absolute left-2 top-2 rounded-full bg-night/75 px-2 py-0.5 text-[10px] font-bold">VÍDEO 0:30</span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-white/45">Legenda</p>
            <div className="mt-1.5 rounded-xl border border-white/10 bg-white/[.04] p-3">
              <div className="anim-type text-[13px] font-semibold" style={{ animationDuration: "6s" }}>Fornada nova saindo agora! 🥖</div>
              <p className="mt-1 text-xs text-brand-light">#padaria #pãoquentinho</p>
            </div>
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#2A2350] px-2.5 py-1 text-[11px] font-bold text-[#C3B5FD]"><IconSparkle className="size-3.5" /> Escrever com IA</p>
          </div>
        </div>
        <p className="mt-4 text-[11px] font-bold uppercase tracking-wider text-white/45">Onde publicar</p>
        <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {platforms.map((p, i) => (
            <li key={p} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[.04] px-2 py-1.5">
              <PlatformIcon platform={p} size="xs" />
              <span className="min-w-0 flex-1 truncate text-xs font-semibold">{PLATFORM_LABEL[p]}</span>
              <span className="anim-pop flex size-4 items-center justify-center rounded-full bg-go text-night" style={{ animationDelay: `${(0.4 + i * 0.25).toFixed(2)}s` }}><IconCheck className="size-2.5" /></span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <span className="anim-glow inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-bold"><IconPlane className="size-4" /> Agendar para sexta, 18:00</span>
          <span className="text-xs text-white/50">ou publicar agora</span>
        </div>
      </Frame>
      <div className="anim-bob absolute -bottom-8 right-4 flex items-center gap-2.5 rounded-2xl bg-white px-3.5 py-2.5 text-ink shadow-[0_16px_34px_rgba(0,0,0,.35)]">
        <span className="flex size-9 items-center justify-center rounded-xl bg-[#E7F9EF] text-[#14915A]"><IconCheck className="size-5" /></span>
        <span className="text-[13px] leading-tight"><strong>Publicado em {platforms.length} redes</strong><br /><span className="text-black/55">com um envio só</span></span>
      </div>
    </Visual>
  );
}

const FORMATS: { p: Platform; name: string; spec: string }[] = [
  { p: "INSTAGRAM", name: "Reels", spec: "Vídeo em pé, 9:16" },
  { p: "FACEBOOK", name: "Story", spec: "Some em 24 horas" },
  { p: "YOUTUBE", name: "Shorts", spec: "Até 3 minutos" },
];

// Um celular que troca de formato: Reels, Story e Shorts.
export function FormatsVisual() {
  return (
    <Visual label="Celular mostrando o mesmo vídeo como Reels no Instagram, Story no Facebook e Shorts no YouTube" className="flex justify-center">
      <div className="relative w-56 rounded-[2.4rem] border-[7px] border-night bg-night shadow-[0_30px_60px_rgba(14,17,22,.25)]">
        <div className="absolute left-1/2 top-2 z-10 h-4 w-16 -translate-x-1/2 rounded-full bg-night" />
        <div className="relative overflow-hidden rounded-[1.9rem]">
          <FakePhoto variant={1} className="aspect-[9/16]" />
          {FORMATS.map((f, i) => (
            <div key={f.name} className="anim-cycle3 absolute inset-x-3 bottom-4 flex items-center gap-2.5 rounded-2xl bg-white/95 p-2.5 shadow-lg" style={{ animationDelay: `${i * 3}s` }}>
              <PlatformIcon platform={f.p} size="sm" />
              <span className="leading-tight"><strong className="block text-sm">{f.name}</strong><span className="text-xs text-black/55">{f.spec}</span></span>
            </div>
          ))}
        </div>
      </div>
      <div className="absolute left-0 top-10 hidden flex-col gap-2 sm:flex">
        {FORMATS.map((f, i) => (
          <span key={f.name} className="anim-cycle3 rounded-full bg-brand px-3 py-1 text-xs font-bold text-white" style={{ animationDelay: `${i * 3}s` }}>{f.name}</span>
        ))}
      </div>
    </Visual>
  );
}

// Pré-visualização: como o post fica no feed, antes de agendar.
export function PreviewVisual() {
  return (
    <Visual label="Pré-visualização do post no celular, como vai aparecer no feed do Instagram">
      <Frame title="Pré-visualização · Instagram">
        <div className="mx-auto max-w-[280px] rounded-2xl border border-black/10">
          <div className="flex items-center gap-2 p-2.5">
            <span className="size-7 rounded-full bg-gradient-to-tr from-[#FEDA75] via-[#D62976] to-[#4F5BD5] p-[2px]"><span className="block size-full rounded-full bg-white" /></span>
            <span className="text-xs font-bold">padariadobairro</span>
          </div>
          <div className="relative">
            <FakePhoto variant={0} className="aspect-square" />
            <span className="anim-pop absolute inset-0 m-auto flex size-16 items-center justify-center text-5xl text-white drop-shadow" style={{ animationDelay: "1.5s" }}>♥</span>
          </div>
          <div className="space-y-1 p-3 text-xs">
            <p className="font-bold">128 curtidas</p>
            <p><strong>padariadobairro</strong> Fornada nova saindo agora! 🥖 Passa aqui antes que acabe.</p>
            <p className="text-brand">#padaria #pãoquentinho</p>
          </div>
        </div>
        <div className="mt-4 flex justify-center gap-2">
          <span className="rounded-full bg-ink px-3 py-1 text-xs font-bold text-white">Celular</span>
          <span className="rounded-full border border-black/15 px-3 py-1 text-xs font-bold text-black/60">Computador</span>
        </div>
      </Frame>
    </Visual>
  );
}

// Facebook e Instagram saem separados, cada um pela própria API.
export function IndependentVisual() {
  const rows: { p: Platform; t: string; d: string }[] = [
    { p: "FACEBOOK", t: "Página no Facebook", d: "Publicado pela Página, com legenda própria" },
    { p: "INSTAGRAM", t: "Perfil no Instagram", d: "Publicado direto no perfil, no formato do Instagram" },
  ];
  return (
    <Visual label="Facebook e Instagram recebendo o post separadamente, cada um com sua própria publicação">
      <div className="space-y-4">
        {rows.map((r, i) => (
          <div key={r.p} className={`seq-${i * 2 + 1} flex items-center gap-4 rounded-3xl border border-black/8 bg-white p-5 shadow-[0_14px_40px_rgba(14,17,22,.08)]`}>
            <PlatformIcon platform={r.p} size="lg" />
            <div className="min-w-0 flex-1">
              <p className="font-extrabold">{r.t}</p>
              <p className="text-sm text-black/60">{r.d}</p>
            </div>
            <span className={`seq-${i * 2 + 2} flex size-8 items-center justify-center rounded-full bg-go text-night`}><IconCheck className="size-4" /></span>
          </div>
        ))}
        <p className="seq-5 rounded-2xl bg-[#FEECEB] px-4 py-3 text-center text-sm font-semibold text-[#B42318] line-through decoration-2">“Compartilhar também no Instagram”</p>
      </div>
    </Visual>
  );
}

// Lista de publicações com o andamento de cada rede.
export function StatusVisual() {
  return (
    <Visual label="Lista de publicações: publicadas com link, na fila e uma com erro e o botão tentar de novo">
      <Frame title="Publicações">
        <ul className="divide-y divide-black/6">
          <li className="seq-1 flex items-center gap-3 py-3">
            <PlatformIcon platform="INSTAGRAM" size="sm" />
            <span className="min-w-0 flex-1 truncate text-sm font-semibold">Fornada nova saindo agora!</span>
            <Tag>Publicado</Tag><IconExternal className="size-4 text-brand" />
          </li>
          <li className="seq-2 flex items-center gap-3 py-3">
            <PlatformIcon platform="TIKTOK" size="sm" />
            <span className="min-w-0 flex-1 truncate text-sm font-semibold">Fornada nova saindo agora!</span>
            <Tag>Publicado</Tag><IconExternal className="size-4 text-brand" />
          </li>
          <li className="seq-3 flex items-center gap-3 py-3">
            <PlatformIcon platform="YOUTUBE" size="sm" />
            <span className="min-w-0 flex-1 truncate text-sm font-semibold">Receita do pão de queijo</span>
            <Tag tone="wait"><IconClock className="mr-1 size-3" />Sexta, 18:00</Tag>
          </li>
          <li className="seq-4 flex flex-wrap items-center gap-3 py-3">
            <PlatformIcon platform="PINTEREST" size="sm" />
            <span className="min-w-0 flex-1 truncate text-sm font-semibold">Cardápio da semana</span>
            <Tag tone="err">Erro: reconecte a conta</Tag>
            <span className="seq-5"><span className="anim-glow inline-flex items-center gap-1 rounded-lg bg-brand px-2.5 py-1 text-xs font-bold text-white"><IconRetry className="size-3.5" /> Tentar de novo</span></span>
          </li>
        </ul>
      </Frame>
    </Visual>
  );
}
