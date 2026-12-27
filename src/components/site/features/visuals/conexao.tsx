import type { Platform } from "@/generated/prisma/enums";
import { PlatformIcon } from "@/components/PlatformIcon";
import { IconArrowRight, IconCheck, IconClock, IconLock, IconShield, IconUnlink } from "@/components/site/icons";
import { Frame, Tag, Visual } from "./shared";

const NAMES: Record<Platform, string> = {
  FACEBOOK: "Facebook", INSTAGRAM: "Instagram", TIKTOK: "TikTok", X: "X", BLUESKY: "Bluesky", THREADS: "Threads", YOUTUBE: "YouTube", PINTEREST: "Pinterest",
};

// Primeira dobra: a tela Contas com cada rede passando de "Conectar" para "Conectada".
export function ConnectHero({ platforms }: { platforms: Platform[] }) {
  return (
    <Visual label={`Tela Contas do Postador.site: ${platforms.map((p) => NAMES[p]).join(", ")} sendo conectados um depois do outro`}>
      <Frame title="Contas" dark>
        <ul className="grid gap-2 sm:grid-cols-2">
          {platforms.map((p, i) => (
            <li key={p} className="relative flex items-center gap-3 rounded-2xl bg-white/[.05] p-2.5">
              <PlatformIcon platform={p} size="md" />
              <strong className="min-w-0 flex-1 truncate text-sm">{NAMES[p]}</strong>
              <span className="relative h-7 w-[92px] flex-none">
                <span className="absolute inset-0 flex items-center justify-center rounded-full bg-brand text-[11px] font-bold">Conectar</span>
                <span className={`seq-${Math.min(i + 1, 6)} absolute inset-0 flex items-center justify-center gap-1 rounded-full bg-[#14915A] text-[11px] font-bold`}>
                  <IconCheck className="size-3" /> Conectada
                </span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 flex items-center gap-2 rounded-xl bg-white/[.04] px-3 py-2 text-xs text-white/60">
          <IconLock className="size-3.5 text-[#3DDC84]" /> Login feito na página oficial de cada rede
        </p>
      </Frame>
    </Visual>
  );
}

// Conectar em 3 passos: botão, login oficial da rede, pronto.
export function StepsVisual() {
  return (
    <Visual label="Três passos: clicar em Conectar Instagram, entrar na página oficial do Instagram e autorizar, e a conta aparece conectada">
      <div className="mx-auto flex max-w-xs flex-col items-stretch gap-3 sm:max-w-none sm:flex-row sm:items-center">
        <div className="seq-1 min-w-0 flex-1 rounded-3xl border border-black/8 bg-white p-4 text-center shadow-[0_14px_40px_rgba(14,17,22,.08)]">
          <div className="flex justify-center"><PlatformIcon platform="INSTAGRAM" size="lg" /></div>
          <span className="anim-glow mt-3 inline-block rounded-full bg-brand px-3 py-1.5 text-xs font-bold text-white">Conectar</span>
        </div>
        <IconArrowRight className="seq-2 size-5 flex-none self-center text-black/30 max-sm:rotate-90" />
        <div className="seq-2 min-w-0 flex-[1.2] overflow-hidden rounded-3xl border border-black/8 bg-white shadow-[0_14px_40px_rgba(14,17,22,.08)]">
          <div className="flex items-center gap-1.5 border-b border-black/6 bg-[#FAFBFC] px-3 py-2 text-[10px] font-semibold text-black/50">
            <IconLock className="size-3 text-[#14915A]" /> facebook.com
          </div>
          <div className="p-3 text-center">
            <p className="text-xs font-bold">Permitir que o Postador.site publique?</p>
            <span className="mt-2.5 inline-block rounded-lg bg-[#0866FF] px-3 py-1 text-[11px] font-bold text-white">Continuar</span>
          </div>
        </div>
        <IconArrowRight className="seq-3 size-5 flex-none self-center text-black/30 max-sm:rotate-90" />
        <div className="seq-3 min-w-0 flex-1 rounded-3xl border border-black/8 bg-white p-4 text-center shadow-[0_14px_40px_rgba(14,17,22,.08)]">
          <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-go text-night"><IconCheck className="size-6" /></span>
          <p className="mt-2 text-sm font-extrabold">Conectada!</p>
          <p className="text-[11px] text-black/50">@padariadobairro</p>
        </div>
      </div>
    </Visual>
  );
}

// Conectou uma vez, publica por meses sem login.
export function NoLoginVisual() {
  const rows: { p: Platform; when: string }[] = [
    { p: "INSTAGRAM", when: "Hoje, 09:00" },
    { p: "TIKTOK", when: "Hoje, 12:30" },
    { p: "YOUTUBE", when: "Hoje, 18:00" },
    { p: "FACEBOOK", when: "Amanhã, 09:00" },
  ];
  return (
    <Visual label="Contas conectadas há meses continuam publicando os posts agendados sem pedir login de novo">
      <Frame title="Publicações da semana">
        <div className="mb-3 flex items-center gap-2 rounded-2xl bg-[#E7F9EF] px-3 py-2 text-sm font-semibold text-[#14915A]">
          <IconClock className="size-4" /> Contas conectadas há 4 meses · nenhum login pedido
        </div>
        <ul className="divide-y divide-black/6">
          {rows.map((r, i) => (
            <li key={r.p} className={`seq-${i + 1} flex items-center gap-3 py-2.5`}>
              <PlatformIcon platform={r.p} size="sm" />
              <span className="flex-1 text-sm font-semibold">{NAMES[r.p]}</span>
              <span className="text-xs text-black/50">{r.when}</span>
              <Tag>{i < 3 ? "publicado" : "agendado"}</Tag>
            </li>
          ))}
        </ul>
      </Frame>
    </Visual>
  );
}

// Segurança: o que protege as contas conectadas.
export function SecurityVisual() {
  const items = [
    { t: "Login oficial de cada rede", d: "Você entra na página da própria rede. Nós nunca vemos a sua senha." },
    { t: "Chaves criptografadas", d: "As autorizações ficam guardadas com criptografia AES-256." },
    { t: "Conexão protegida (HTTPS)", d: "Tudo trafega com cadeado, do navegador ao servidor." },
    { t: "Desconecte quando quiser", d: "Um clique no Postador.site ou nas configurações da rede." },
  ];
  return (
    <Visual label="Quatro proteções: login oficial da rede, chaves criptografadas, conexão HTTPS e desconectar quando quiser">
      <div className="relative rounded-3xl border border-black/8 bg-white p-6 shadow-[0_24px_60px_rgba(14,17,22,.1)]">
        <span className="anim-bob absolute -right-3 -top-5 flex size-14 items-center justify-center rounded-2xl bg-[#14915A] text-white shadow-lg"><IconShield className="size-7" /></span>
        <ul className="space-y-4">
          {items.map((x, i) => (
            <li key={x.t} className={`seq-${i + 1} flex gap-3`}>
              <span className="mt-0.5 flex size-7 flex-none items-center justify-center rounded-full bg-[#E7F9EF] text-[#14915A]">
                {i === 3 ? <IconUnlink className="size-3.5" /> : i === 0 ? <IconLock className="size-3.5" /> : <IconCheck className="size-3.5" />}
              </span>
              <span><strong className="block">{x.t}</strong><span className="text-sm text-black/60">{x.d}</span></span>
            </li>
          ))}
        </ul>
      </div>
    </Visual>
  );
}

// Várias contas da mesma rede, em empresas diferentes.
export function ManyAccountsVisual() {
  const rows = [
    { c: "Padaria do Bairro", color: "#E8590C", nets: ["INSTAGRAM", "FACEBOOK", "TIKTOK"] as Platform[] },
    { c: "Studio Pilates", color: "#7A5AF8", nets: ["INSTAGRAM", "YOUTUBE", "PINTEREST"] as Platform[] },
    { c: "Pet Shop Amigo", color: "#14915A", nets: ["INSTAGRAM", "THREADS", "BLUESKY"] as Platform[] },
  ];
  return (
    <Visual label="Três empresas, cada uma com o próprio Instagram e outras redes conectadas">
      <div className="space-y-3">
        {rows.map((r, i) => (
          <div key={r.c} className={`seq-${i + 1} flex items-center gap-3 rounded-3xl border border-black/8 bg-white p-4 shadow-[0_14px_40px_rgba(14,17,22,.07)]`}>
            <span className="size-3 flex-none rounded-full" style={{ background: r.color }} />
            <strong className="min-w-0 flex-1 truncate text-sm">{r.c}</strong>
            <span className="flex gap-1.5">{r.nets.map((p) => <PlatformIcon key={p} platform={p} size="sm" />)}</span>
          </div>
        ))}
      </div>
    </Visual>
  );
}
