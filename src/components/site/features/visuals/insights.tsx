import type { Platform } from "@/generated/prisma/enums";
import { PlatformIcon } from "@/components/PlatformIcon";
import { IconChart, IconClock, IconExternal, IconRetry } from "@/components/site/icons";
import { FakePhoto, Frame, Tag, Visual } from "./shared";

// Números de exemplo (ilustração): nada aqui vem de clientes reais.
const FOLLOWERS = [11.9, 12.0, 11.98, 12.06, 12.1, 12.08, 12.17, 12.22, 12.2, 12.29, 12.34, 12.4, 12.38, 12.48];
const BARS = [42, 65, 30, 80, 55, 95, 48, 70, 38, 88, 60, 74];

// Linha em SVG normalizada (pathLength=1 deixa a animação "desenhar" de ponta a ponta).
function linePath(values: number[], w: number, h: number) {
  const lo = Math.min(...values), hi = Math.max(...values);
  return values
    .map((v, i) => `${i === 0 ? "M" : "L"}${((i / (values.length - 1)) * w).toFixed(1)},${(h - ((v - lo) / (hi - lo)) * (h - 8) - 4).toFixed(1)}`)
    .join(" ");
}

// Primeira dobra: a tela de Insights com os números do período e os gráficos se montando.
export function InsightsHero() {
  const tiles = [
    { l: "Seguidores", v: "12.480", n: "+326 no período", good: true },
    { l: "Visualizações", v: "48,2 mil", n: "dos posts do período" },
    { l: "Interações", v: "3.915", n: "curtidas, comentários…" },
    { l: "Engajamento", v: "8,1%", n: "interações ÷ visualizações" },
  ];
  const d = linePath(FOLLOWERS, 300, 90);
  return (
    <Visual label="Tela de Insights do Postador.site com seguidores, visualizações, interações e taxa de engajamento do mês, um gráfico de seguidores subindo e outro de interações por dia">
      <Frame title="Insights · últimos 30 dias" dark>
        <div className="flex items-center justify-between gap-2">
          <div className="flex rounded-full bg-white/8 p-0.5 text-[11px] font-bold">
            <span className="rounded-full px-2.5 py-1 text-white/55">7 dias</span>
            <span className="rounded-full bg-white px-2.5 py-1 text-ink">30 dias</span>
            <span className="rounded-full px-2.5 py-1 text-white/55">90 dias</span>
          </div>
          <span className="flex gap-1">
            {(["INSTAGRAM", "FACEBOOK", "YOUTUBE"] as Platform[]).map((p) => <PlatformIcon key={p} platform={p} size="xs" />)}
          </span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          {tiles.map((t, i) => (
            <div key={t.l} className={`seq-${i + 1} rounded-2xl bg-white/[.05] p-3`}>
              <p className="text-[11px] font-semibold text-white/55">{t.l}</p>
              <p className="text-xl font-black">{t.v}</p>
              <p className={`truncate text-[10.5px] font-semibold ${t.good ? "text-[#3DDC84]" : "text-white/40"}`}>{t.n}</p>
            </div>
          ))}
        </div>
        <div className="mt-2.5 grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-white/[.05] p-3">
            <p className="text-[11px] font-bold text-white/55">Seguidores</p>
            <svg viewBox="0 0 300 90" preserveAspectRatio="xMidYMax meet" className="mt-2 h-20 w-full overflow-visible">
              <path d={`${d} L300,90 L0,90 Z`} fill="rgba(79,155,255,.14)" className="seq-3" />
              <path d={d} pathLength={1} fill="none" stroke="#4F9BFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="anim-draw" />
            </svg>
          </div>
          <div className="rounded-2xl bg-white/[.05] p-3">
            <p className="text-[11px] font-bold text-white/55">Interações por dia</p>
            <div className="mt-2 flex h-20 items-end gap-1">
              {BARS.map((h, i) => (
                <span key={i} className="anim-grow flex-1 rounded-t-[3px] bg-brand-light" style={{ height: `${h}%`, animationDelay: `${i * 0.06}s`, opacity: h === 95 ? 1 : 0.75 }} />
              ))}
            </div>
          </div>
        </div>
      </Frame>
    </Visual>
  );
}

// Posts que mais deram resultado, do primeiro ao quarto.
const TOP: { caption: string; net: Platform; views: string; inter: string; photo: number }[] = [
  { caption: "Bastidores da fornada das 6h 🥖", net: "INSTAGRAM", views: "9.840", inter: "1.212", photo: 0 },
  { caption: "Promoção de sexta: 2 cafés por 1", net: "FACEBOOK", views: "6.310", inter: "734", photo: 1 },
  { caption: "Como fazemos o pão de fermentação natural", net: "YOUTUBE", views: "5.120", inter: "498", photo: 2 },
  { caption: "Receita de bolo de fubá da vó", net: "PINTEREST", views: "3.775", inter: "301", photo: 4 },
];

export function TopPostsVisual() {
  return (
    <Visual label="Ranking dos quatro posts com mais interações do mês, cada um com a rede, visualizações e interações">
      <Frame title="Posts com mais interações">
        <ol className="space-y-2.5">
          {TOP.map((p, i) => (
            <li key={p.caption} className={`seq-${i + 1} flex items-center gap-3 rounded-2xl border border-black/6 p-2.5`}>
              <span className={`w-5 flex-none text-center text-sm font-black ${i === 0 ? "text-[#E8590C]" : "text-black/35"}`}>{i + 1}</span>
              <span className="relative flex-none">
                <FakePhoto variant={p.photo} className="size-11 rounded-xl" />
                <PlatformIcon platform={p.net} size="xs" className="absolute -bottom-1 -right-1 ring-2 ring-white" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{p.caption}</span>
                <span className="flex items-center gap-1 text-xs text-black/50">{p.views} visualizações · ver <IconExternal className="size-3" /></span>
              </span>
              <span className="text-right text-[11px] text-black/50"><strong className="block text-base font-black text-ink">{p.inter}</strong>interações</span>
            </li>
          ))}
        </ol>
      </Frame>
    </Visual>
  );
}

// Mapa de calor da semana com o melhor horário destacado.
const DAYS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const SLOTS = ["6h", "9h", "12h", "15h", "18h", "21h"];
const HEAT = [
  [1, 2, 3, 1, 3, 2], [1, 2, 2, 1, 3, 2], [2, 1, 3, 2, 3, 1],
  [1, 2, 3, 2, 4, 3], [1, 1, 2, 2, 3, 3], [2, 3, 2, 1, 2, 1], [1, 2, 1, 1, 2, 2],
];
const SHADE = ["", "bg-brand/10", "bg-brand/25", "bg-brand/50", "bg-brand"];

export function BestTimeVisual() {
  return (
    <Visual label="Mapa de calor dos dias da semana e horários; quinta-feira entre 18h e 21h aparece como o melhor horário para postar">
      <div className="rounded-3xl border border-black/8 bg-white p-5 shadow-[0_24px_60px_rgba(14,17,22,.1)]">
        <div className="grid grid-cols-[auto_repeat(6,1fr)] gap-1.5 text-[11px] font-semibold text-black/45">
          <span />
          {SLOTS.map((s) => <span key={s} className="text-center">{s}</span>)}
          {DAYS.map((d, r) => (
            <div key={d} className="contents">
              <span className="pr-1 leading-7">{d}</span>
              {HEAT[r].map((v, c) => (
                <span key={c} className={`h-7 rounded-md ${SHADE[v]} ${v === 4 ? "anim-glow ring-2 ring-brand ring-offset-2" : ""}`} />
              ))}
            </div>
          ))}
        </div>
        <div className="anim-pop mt-5 flex items-start gap-3 rounded-2xl bg-brand-soft p-4">
          <IconClock className="mt-0.5 size-5 flex-none text-brand" />
          <p className="text-sm text-ink">Seus posts de <strong>quinta</strong> entre <strong>18h e 21h</strong> têm a maior média: 412 interações.</p>
        </div>
      </div>
    </Visual>
  );
}

// Cada rede com os próprios números, lado a lado.
const NETS: { p: Platform; name: string; followers: string; inter: number }[] = [
  { p: "INSTAGRAM", name: "Instagram", followers: "6.920", inter: 100 },
  { p: "FACEBOOK", name: "Facebook", followers: "3.410", inter: 62 },
  { p: "YOUTUBE", name: "YouTube", followers: "1.280", inter: 41 },
  { p: "PINTEREST", name: "Pinterest", followers: "640", inter: 24 },
  { p: "BLUESKY", name: "Bluesky", followers: "230", inter: 12 },
];

export function NetworksVisual() {
  return (
    <Visual label="Comparação entre redes: seguidores e interações do Instagram, Facebook, YouTube, Pinterest e Bluesky">
      <Frame title="Por rede">
        <ul className="space-y-3.5">
          {NETS.map((n, i) => (
            <li key={n.p} className={`seq-${i + 1} flex items-center gap-3`}>
              <PlatformIcon platform={n.p} size="md" />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between text-sm"><strong>{n.name}</strong><span className="text-xs text-black/50">{n.followers} seguidores</span></span>
                <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-black/6">
                  <span className="block h-full rounded-full bg-brand" style={{ width: `${n.inter}%` }} />
                </span>
              </span>
            </li>
          ))}
        </ul>
      </Frame>
    </Visual>
  );
}

// Coleta automática: os números se atualizam sozinhos, e dá para pedir na hora.
export function AutoUpdateVisual() {
  return (
    <Visual label="Os Insights se atualizam sozinhos a cada poucas horas; um botão Atualizar agora busca os números na hora">
      <div className="mx-auto max-w-sm space-y-3">
        <div className="flex items-center gap-3 rounded-3xl border border-black/8 bg-white p-4 shadow-[0_14px_40px_rgba(14,17,22,.08)]">
          <span className="flex size-11 flex-none items-center justify-center rounded-2xl bg-brand-soft text-brand"><IconChart className="size-5" /></span>
          <span className="min-w-0 flex-1">
            <strong className="block text-sm">Atualizado hoje, 14:02</strong>
            <span className="block text-xs text-black/55">Próxima atualização automática em algumas horas</span>
          </span>
          <Tag>em dia</Tag>
        </div>
        <div className="flex items-center justify-center">
          <span className="anim-glow inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-ink ring-1 ring-black/10">
            <IconRetry className="anim-spin size-4 text-brand" /> Atualizar agora
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          {[
            { v: "+38", l: "curtidas" },
            { v: "+12", l: "comentários" },
            { v: "+4", l: "seguidores" },
          ].map((x, i) => (
            <div key={x.l} className={`seq-${i + 2} rounded-2xl bg-[#E7F9EF] p-3`}>
              <p className="text-lg font-black text-[#14915A]">{x.v}</p>
              <p className="text-[11px] font-semibold text-[#14915A]/80">{x.l}</p>
            </div>
          ))}
        </div>
      </div>
    </Visual>
  );
}
