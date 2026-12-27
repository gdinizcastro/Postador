import type { Platform } from "@/generated/prisma/enums";
import { PlatformIcon } from "@/components/PlatformIcon";
import { IconCalendar, IconCheck, IconChevronDown, IconNote } from "@/components/site/icons";
import { Frame, Tag, Visual } from "./shared";

const COMPANIES: { name: string; initials: string; color: string; nets: Platform[]; scheduled: number }[] = [
  { name: "Padaria do Bairro", initials: "PB", color: "#E8590C", nets: ["INSTAGRAM", "FACEBOOK", "TIKTOK"], scheduled: 12 },
  { name: "Studio Pilates", initials: "SP", color: "#7A5AF8", nets: ["INSTAGRAM", "YOUTUBE", "THREADS", "PINTEREST"], scheduled: 8 },
  { name: "Pet Shop Amigo", initials: "PA", color: "#14915A", nets: ["INSTAGRAM", "FACEBOOK", "TIKTOK", "YOUTUBE", "BLUESKY"], scheduled: 15 },
];

const Avatar = ({ c, size = "size-9" }: { c: (typeof COMPANIES)[number]; size?: string }) => (
  <span className={`flex ${size} flex-none items-center justify-center rounded-xl text-xs font-black text-white`} style={{ background: c.color }}>{c.initials}</span>
);

// Primeira dobra: o seletor de empresa e o painel de cada uma mudando.
export function CompaniesHero() {
  return (
    <Visual label="Painel do Postador.site trocando entre três empresas; cada uma mostra as próprias redes conectadas e posts agendados">
      <Frame title="Painel" dark>
        <div className="relative h-14">
          {COMPANIES.map((c, i) => (
            <div key={c.name} className="anim-cycle3 absolute inset-0 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[.05] px-3" style={{ animationDelay: `${i * 3}s` }}>
              <Avatar c={c} />
              <span className="min-w-0 flex-1"><span className="block text-[11px] text-white/50">Empresa</span><strong className="block truncate text-sm">{c.name}</strong></span>
              <IconChevronDown className="size-4 text-white/50" />
            </div>
          ))}
        </div>
        <div className="relative mt-4 h-52">
          {COMPANIES.map((c, i) => (
            <div key={c.name} className="anim-cycle3 absolute inset-0 grid grid-cols-2 gap-3" style={{ animationDelay: `${i * 3}s` }}>
              <div className="col-span-2 rounded-2xl bg-white/[.05] p-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-white/45">Redes conectadas</p>
                <div className="mt-2 flex flex-wrap gap-2">{c.nets.map((p) => <PlatformIcon key={p} platform={p} size="md" />)}</div>
              </div>
              <div className="rounded-2xl bg-white/[.05] p-3">
                <IconCalendar className="size-5 text-brand-light" />
                <p className="mt-2 text-2xl font-black">{c.scheduled}</p>
                <p className="text-xs text-white/55">posts agendados</p>
              </div>
              <div className="rounded-2xl bg-white/[.05] p-3">
                <IconNote className="size-5 text-[#F5C451]" />
                <p className="mt-2 text-2xl font-black">{c.nets.length + 3}</p>
                <p className="text-xs text-white/55">ideias no mural</p>
              </div>
            </div>
          ))}
        </div>
      </Frame>
    </Visual>
  );
}

// Cada empresa com as próprias contas, sem misturar nada.
export function SeparateVisual() {
  return (
    <Visual label="Três empresas lado a lado, cada uma com as suas próprias redes sociais conectadas">
      <div className="space-y-3">
        {COMPANIES.map((c, i) => (
          <div key={c.name} className={`seq-${i + 1} flex items-center gap-4 rounded-3xl border border-black/8 bg-white p-4 shadow-[0_14px_40px_rgba(14,17,22,.07)]`}>
            <Avatar c={c} size="size-12" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-extrabold">{c.name}</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">{c.nets.map((p) => <PlatformIcon key={p} platform={p} size="xs" />)}</div>
            </div>
            <Tag>{c.nets.length} redes</Tag>
          </div>
        ))}
      </div>
    </Visual>
  );
}

// Trocar de empresa em um clique, sem sair e entrar de novo.
export function SwitchVisual() {
  return (
    <Visual label="Menu de troca de empresa aberto, com a empresa escolhida marcada">
      <div className="mx-auto max-w-xs">
        <div className="flex items-center gap-3 rounded-2xl border border-black/10 bg-white px-3 py-2.5 shadow-sm">
          <Avatar c={COMPANIES[0]} />
          <strong className="flex-1 text-sm">Padaria do Bairro</strong>
          <IconChevronDown className="size-4 rotate-180 text-black/50" />
        </div>
        <ul className="mt-2 overflow-hidden rounded-2xl border border-black/10 bg-white shadow-[0_24px_60px_rgba(14,17,22,.14)]">
          {COMPANIES.map((c, i) => (
            <li key={c.name} className={`flex items-center gap-3 px-3 py-2.5 ${i === 0 ? "bg-[#F0F6FF]" : ""}`}>
              <Avatar c={c} size="size-8" />
              <span className="flex-1 text-sm font-semibold">{c.name}</span>
              {i === 0 && <IconCheck className="size-4 text-brand" />}
            </li>
          ))}
          <li className="border-t border-black/6 px-3 py-2.5 text-sm font-bold text-brand">+ Nova empresa</li>
        </ul>
      </div>
    </Visual>
  );
}

// Quantas empresas cabem em cada plano.
export function LimitsVisual({ plans }: { plans: { label: string; companies: number }[] }) {
  const max = Math.max(...plans.map((p) => p.companies));
  return (
    <Visual label={`Empresas por plano: ${plans.map((p) => `${p.label} com ${p.companies}`).join(", ")}`}>
      <div className="space-y-5 rounded-3xl border border-black/8 bg-white p-6 shadow-[0_24px_60px_rgba(14,17,22,.1)]">
        {plans.map((p, i) => (
          <div key={p.label}>
            <div className="flex items-baseline justify-between">
              <span className="font-extrabold">{p.label}</span>
              <span className="text-2xl font-black text-brand">{p.companies} <span className="text-sm font-bold text-black/50">empresas</span></span>
            </div>
            <div className="mt-2 flex gap-1">
              {Array.from({ length: max }, (_, k) => (
                <span key={k} className={`h-3 flex-1 rounded-full ${k < p.companies ? (i === 0 ? "bg-brand-light" : "bg-brand") : "bg-black/6"}`} />
              ))}
            </div>
          </div>
        ))}
        <p className="text-sm text-black/55">Contas de redes sociais ilimitadas em todas as empresas.</p>
      </div>
    </Visual>
  );
}
