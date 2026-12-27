import Image from "next/image";
import { PlatformIcon } from "@/components/PlatformIcon";
import { IconCheck, IconLock, IconWindows } from "@/components/site/icons";
import { Tag, Visual } from "./shared";

// Janela no estilo do Windows (barra com minimizar, maximizar e fechar).
function WinFrame({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-xl border border-black/10 bg-white text-ink shadow-[0_30px_60px_rgba(0,0,0,.35)]">
      <div className="flex items-center gap-2 border-b border-black/6 bg-[#F3F3F3] pl-3 text-xs">
        <Image src="/postador-icone.png" alt="" width={16} height={16} />
        <span className="flex-1 truncate font-semibold text-black/60">{title}</span>
        <span className="px-3.5 py-2 text-black/50">—</span>
        <span className="px-3.5 py-2 text-black/50">▢</span>
        <span className="px-3.5 py-2 text-black/50">✕</span>
      </div>
      {children}
    </div>
  );
}

// Primeira dobra: o app aberto no Windows, na tela de entrar.
export function WindowsHero() {
  return (
    <Visual label="O app do Postador.site aberto no Windows, mostrando a tela de entrar com e-mail e senha e o link para criar conta">
      <WinFrame title="Postador">
        <div className="grid place-items-center bg-[#F2F5FA] px-6 py-10">
          <div className="w-full max-w-xs rounded-2xl bg-white p-6 shadow-[0_12px_30px_rgba(14,17,22,.08)]">
            <div className="flex items-center gap-2">
              <Image src="/postador-icone.png" alt="" width={28} height={28} />
              <strong className="text-lg">Entrar</strong>
            </div>
            <div className="mt-5 space-y-2.5">
              <div className="rounded-lg border border-black/10 px-3 py-2 text-sm text-black/40">seu@email.com</div>
              <div className="rounded-lg border border-black/10 px-3 py-2 text-sm text-black/40">••••••••</div>
              <div className="seq-2 rounded-lg bg-brand px-3 py-2 text-center text-sm font-bold text-white">Entrar</div>
            </div>
            <p className="mt-4 text-center text-xs text-black/55">Ainda não tem conta? <span className="font-bold text-brand">Criar conta</span></p>
          </div>
        </div>
      </WinFrame>
    </Visual>
  );
}

// Atalho na área de trabalho e na barra de tarefas.
export function ShortcutVisual() {
  return (
    <Visual label="Ícone do Postador.site na área de trabalho e fixado na barra de tarefas do Windows">
      <div className="overflow-hidden rounded-3xl bg-[linear-gradient(135deg,#0B3B8C,#0A6CF0_55%,#5AA7FF)] shadow-[0_24px_60px_rgba(14,17,22,.18)]">
        <div className="flex h-64 items-start gap-6 p-6">
          <div className="anim-bob flex w-20 flex-col items-center gap-1.5 rounded-lg bg-white/15 p-2 text-center text-xs font-semibold text-white">
            <span className="flex size-12 items-center justify-center rounded-xl bg-white"><Image src="/postador-icone.png" alt="" width={40} height={40} /></span>
            Postador
          </div>
        </div>
        <div className="flex items-center justify-center gap-2 bg-white/80 py-2.5 backdrop-blur">
          <span className="flex size-9 items-center justify-center rounded-lg text-[#0078D4]"><IconWindows className="size-5" /></span>
          {["#E8590C", "#14915A", "#7A5AF8"].map((c) => <span key={c} className="size-7 rounded-md" style={{ background: c, opacity: 0.55 }} />)}
          <span className="relative flex size-9 items-center justify-center rounded-lg bg-white shadow">
            <Image src="/postador-icone.png" alt="" width={26} height={26} />
            <span className="absolute -bottom-1 h-1 w-4 rounded-full bg-[#0078D4]" />
          </span>
        </div>
      </div>
    </Visual>
  );
}

// O mesmo painel do site, sempre atualizado.
export function SameAccountVisual() {
  return (
    <Visual label="O painel do Postador.site no app do Windows, com publicações agendadas no Instagram e no TikTok, igual ao do site">
      <WinFrame title="Postador.site · Publicações">
        <div className="space-y-2.5 p-5">
          {[
            { t: "Promoção de sexta", d: "Sexta, 18:00", p: ["INSTAGRAM", "TIKTOK"] as const, tag: <Tag tone="info">Agendado</Tag> },
            { t: "Bastidores da loja", d: "Ontem, 12:00", p: ["FACEBOOK", "INSTAGRAM"] as const, tag: <Tag>Publicado</Tag> },
          ].map((r, i) => (
            <div key={r.t} className={`seq-${i + 1} flex items-center gap-3 rounded-xl border border-black/8 p-3`}>
              <span className="min-w-0 flex-1 text-sm"><strong className="block">{r.t}</strong><span className="text-black/55">{r.d}</span></span>
              {r.p.map((p) => <PlatformIcon key={p} platform={p} size="xs" />)}
              {r.tag}
            </div>
          ))}
          <div className="seq-3 flex items-center gap-2 rounded-xl bg-[#E7F9EF] px-3 py-2 text-sm font-semibold text-[#14915A]"><IconCheck className="size-4" /> Mesma conta e mesmos posts do site</div>
          <div className="seq-4 flex items-center gap-2 rounded-xl bg-[#EEF5FF] px-3 py-2 text-sm font-semibold text-brand"><IconLock className="size-4" /> Conexão segura (HTTPS)</div>
        </div>
      </WinFrame>
    </Visual>
  );
}
