// Gráficos dos Insights em SVG puro (sem biblioteca), desenhados no servidor.
// Uma série por gráfico, na cor da marca; ao passar o mouse, cada dia mostra o valor.

type Point = { day: string; value: number | null };

export const fmtNum = (n: number) => n.toLocaleString("pt-BR");
const fmtDay = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

const W = 640, H = 200, PAD_L = 44, PAD_R = 12, PAD_T = 12, PAD_B = 26;

// Escala "bonita": topo arredondado para 1, 2 ou 5 × 10^n.
function niceMax(max: number) {
  if (max <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 5, 10].map((m) => m * p).find((v) => v >= max)!;
}
function niceRange(min: number, max: number) {
  if (min === max) return { lo: Math.max(0, min - 1), hi: max + 1 };
  const span = niceMax(max - min);
  const step = span / 4;
  const lo = Math.floor(min / step) * step;
  return { lo, hi: Math.max(lo + span, Math.ceil(max / step) * step) };
}

function Axes({ lo, hi, points }: { lo: number; hi: number; points: Point[] }) {
  const ticks = [0, 0.5, 1].map((f) => lo + (hi - lo) * f);
  const innerW = W - PAD_L - PAD_R, innerH = H - PAD_T - PAD_B;
  const every = Math.max(1, Math.ceil(points.length / 6));
  return (
    <g className="text-[11px]" fill="currentColor">
      {ticks.map((t) => {
        const y = PAD_T + innerH - ((t - lo) / (hi - lo)) * innerH;
        return (
          <g key={t}>
            <line x1={PAD_L} x2={W - PAD_R} y1={y} y2={y} stroke="currentColor" strokeOpacity={0.1} />
            <text x={PAD_L - 6} y={y + 4} textAnchor="end" fillOpacity={0.55}>{fmtNum(Math.round(t))}</text>
          </g>
        );
      })}
      {points.map((p, i) => (i % every === 0 || i === points.length - 1) && (
        <text key={p.day} x={PAD_L + (innerW * (i + 0.5)) / points.length} y={H - 8} textAnchor="middle" fillOpacity={0.55}>{fmtDay(p.day)}</text>
      ))}
    </g>
  );
}

/** Linha (ex.: seguidores por dia). Dias sem dado ficam sem ponto. */
export function LineChart({ points, unit, label }: { points: Point[]; unit: string; label: string }) {
  const known = points.filter((p) => p.value != null) as { day: string; value: number }[];
  if (known.length === 0) return <EmptyChart text="Ainda sem dados. O histórico começa no primeiro dia de coleta." />;
  const { lo, hi } = niceRange(Math.min(...known.map((p) => p.value)), Math.max(...known.map((p) => p.value)));
  const innerW = W - PAD_L - PAD_R, innerH = H - PAD_T - PAD_B;
  const x = (i: number) => PAD_L + (innerW * (i + 0.5)) / points.length;
  const y = (v: number) => PAD_T + innerH - ((v - lo) / (hi - lo)) * innerH;
  const path = points.map((p, i) => (p.value == null ? null : `${x(i)},${y(p.value)}`)).filter(Boolean).join(" L");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="h-auto w-full text-ink">
      <Axes lo={lo} hi={hi} points={points} />
      <path d={`M${path}`} fill="none" stroke="var(--color-brand)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      {points.map((p, i) => (
        <g key={p.day} className="group">
          <rect x={PAD_L + (innerW * i) / points.length} y={PAD_T} width={innerW / points.length} height={innerH} fill="transparent" />
          <line x1={x(i)} x2={x(i)} y1={PAD_T} y2={PAD_T + innerH} stroke="currentColor" strokeOpacity={0.25} className="opacity-0 group-hover:opacity-100" />
          {p.value != null && <circle cx={x(i)} cy={y(p.value)} r={4} fill="var(--color-brand)" stroke="white" strokeWidth={2} className="opacity-0 group-hover:opacity-100" />}
          <title>{`${fmtDay(p.day)}: ${p.value == null ? "sem dado" : `${fmtNum(p.value)} ${unit}`}`}</title>
        </g>
      ))}
    </svg>
  );
}

/** Barras por dia (ex.: interações dos posts publicados em cada dia). */
export function BarChart({ points, unit, label }: { points: Point[]; unit: string; label: string }) {
  const max = Math.max(0, ...points.map((p) => p.value ?? 0));
  if (max === 0) return <EmptyChart text="Ainda sem interações no período." />;
  const hi = niceMax(max);
  const innerW = W - PAD_L - PAD_R, innerH = H - PAD_T - PAD_B;
  const slot = innerW / points.length;
  const bw = Math.max(2, Math.min(28, slot - 2));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="h-auto w-full text-ink">
      <Axes lo={0} hi={hi} points={points} />
      {points.map((p, i) => {
        const h = ((p.value ?? 0) / hi) * innerH;
        const bx = PAD_L + slot * i + (slot - bw) / 2;
        return (
          <g key={p.day} className="group">
            <rect x={PAD_L + slot * i} y={PAD_T} width={slot} height={innerH} fill="transparent" />
            {h > 0 && <rect x={bx} y={PAD_T + innerH - h} width={bw} height={h} rx={Math.min(4, bw / 2)} fill="var(--color-brand)" className="group-hover:fill-[var(--color-brand-dark)]" />}
            <title>{`${fmtDay(p.day)}: ${fmtNum(p.value ?? 0)} ${unit}`}</title>
          </g>
        );
      })}
    </svg>
  );
}

function EmptyChart({ text }: { text: string }) {
  return <div className="flex h-40 items-center justify-center rounded-xl bg-paper px-4 text-center text-sm text-black/55">{text}</div>;
}
