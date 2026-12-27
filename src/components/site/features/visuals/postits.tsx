import { IconPlus, IconTrash } from "@/components/site/icons";
import { Frame, Visual } from "./shared";

const C = { yellow: "#FFF4B8", pink: "#FFD9E6", blue: "#D6E9FF", green: "#D5F5E0" } as const;
type Color = keyof typeof C;

function Note({ color, text, rot = 0, className = "", style }: { color: Color; text: string; rot?: number; className?: string; style?: React.CSSProperties }) {
  return (
    <div className={`relative min-h-24 rounded-md p-3 text-[13px] font-semibold leading-snug text-ink shadow-[0_8px_18px_rgba(14,17,22,.12)] ${className}`} style={{ background: C[color], rotate: `${rot}deg`, ...style }}>
      <span className="absolute left-1/2 top-1 h-2 w-8 -translate-x-1/2 rounded-full bg-black/8" />
      <span className="mt-1.5 block">{text}</span>
    </div>
  );
}

// Primeira dobra: o mural de ideias com um post-it novo caindo.
export function PostitsHero() {
  return (
    <Visual label="Mural de ideias com post-its coloridos; um post-it novo é colado no mural">
      <Frame title="Mural de ideias · Padaria do Bairro">
        <div className="flex items-center gap-2 rounded-xl border border-black/10 p-2.5">
          <span className="anim-type flex-1 text-xs text-black/60" style={{ animationDuration: "6s" }}>Vídeo do pão saindo do forno, sexta</span>
          <span className="flex gap-1">
            {(Object.keys(C) as Color[]).map((c) => <span key={c} className="size-4 rounded-full ring-1 ring-black/10" style={{ background: C[c] }} />)}
          </span>
          <span className="rounded-lg bg-brand px-2.5 py-1 text-[11px] font-bold text-white">Colar</span>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-[#F6F1E7] p-4 sm:grid-cols-3" style={{ backgroundImage: "radial-gradient(rgba(0,0,0,.06) 1px, transparent 1px)", backgroundSize: "14px 14px" }}>
          <Note color="yellow" text="Vídeo do pão saindo do forno, sexta" rot={-2} className="anim-drop" />
          <Note color="pink" text="Sorteio de Natal: cesta de pães" rot={2} />
          <Note color="blue" text="Bastidores: a equipe às 5h da manhã" rot={-1} />
          <Note color="green" text="Receita do pão de queijo (Reels)" rot={1.5} />
          <Note color="yellow" text="Depoimento de cliente antigo" rot={-1.5} />
          <Note color="pink" text="Novo horário de domingo" rot={2.5} className="hidden sm:block" />
        </div>
      </Frame>
    </Visual>
  );
}

// Cores: amarelo, rosa, azul e verde para separar os tipos de ideia.
export function ColorsVisual() {
  const items: { color: Color; text: string; tag: string }[] = [
    { color: "pink", text: "Promoção da semana", tag: "Rosa = promoções" },
    { color: "blue", text: "Dica: como guardar o pão", tag: "Azul = dicas" },
    { color: "green", text: "Bastidores da cozinha", tag: "Verde = bastidores" },
  ];
  return (
    <Visual label="Post-its mudando de cor: rosa para promoções, azul para dicas e verde para bastidores" className="flex justify-center">
      <div className="relative h-64 w-64">
        {items.map((it, i) => (
          <div key={it.color} className="anim-cycle3 absolute inset-0" style={{ animationDelay: `${i * 3}s` }}>
            <Note color={it.color} text={it.text} rot={-3} className="h-52 text-lg" />
            <span className="absolute -bottom-2 right-0 rounded-full bg-ink px-3 py-1 text-xs font-bold text-white">{it.tag}</span>
          </div>
        ))}
      </div>
    </Visual>
  );
}

// Arrastar ou usar as setas para pôr as ideias em ordem.
export function ReorderVisual() {
  return (
    <Visual label="Dois post-its trocando de lugar no mural, com os botões de mover para cima e para baixo">
      <div className="mx-auto max-w-sm space-y-3">
        <div className="anim-swap" style={{ "--d": "calc(100% + 12px)" } as React.CSSProperties}>
          <div className="flex items-center gap-3">
            <Note color="blue" text="Dica: como guardar o pão" className="min-h-20 flex-1" />
            <Arrows />
          </div>
        </div>
        <div className="anim-swap" style={{ "--d": "calc(-100% - 12px)" } as React.CSSProperties}>
          <div className="flex items-center gap-3">
            <Note color="yellow" text="Vídeo do pão saindo do forno (prioridade!)" className="min-h-20 flex-1" />
            <Arrows />
          </div>
        </div>
        <div className="flex items-center gap-3 opacity-70">
          <Note color="green" text="Bastidores da cozinha" className="min-h-20 flex-1" />
          <Arrows />
        </div>
      </div>
    </Visual>
  );
}

function Arrows() {
  return (
    <span className="flex flex-col gap-1 text-black/50">
      <span className="flex size-7 items-center justify-center rounded-lg border border-black/10 bg-white text-sm">↑</span>
      <span className="flex size-7 items-center justify-center rounded-lg border border-black/10 bg-white text-sm">↓</span>
      <span className="flex size-7 items-center justify-center rounded-lg border border-black/10 bg-white"><IconTrash className="size-3.5" /></span>
    </span>
  );
}

// Cada empresa tem o próprio mural.
export function PerCompanyVisual() {
  const boards: { name: string; notes: [Color, string][] }[] = [
    { name: "Padaria do Bairro", notes: [["yellow", "Pão saindo do forno"], ["pink", "Cesta de Natal"], ["green", "Equipe às 5h"]] },
    { name: "Studio Pilates", notes: [["blue", "3 exercícios para as costas"], ["green", "Aula experimental"], ["yellow", "Depoimento da Ana"]] },
    { name: "Pet Shop Amigo", notes: [["pink", "Banho e tosa com desconto"], ["yellow", "Antes e depois do Thor"], ["blue", "Dica de ração"]] },
  ];
  return (
    <Visual label="O mural de ideias muda quando você troca de empresa: Padaria, Studio de Pilates e Pet Shop">
      <Frame title="Mural de ideias">
        <div className="relative h-60">
          {boards.map((b, i) => (
            <div key={b.name} className="anim-cycle3 absolute inset-0" style={{ animationDelay: `${i * 3}s` }}>
              <p className="inline-flex items-center gap-2 rounded-full bg-[#F1F2F4] px-3 py-1 text-xs font-bold">
                <span className="size-2 rounded-full bg-brand" /> {b.name}
              </p>
              <div className="mt-4 grid grid-cols-3 gap-3">
                {b.notes.map(([c, t], k) => <Note key={t} color={c} text={t} rot={k % 2 ? 2 : -2} className="min-h-32" />)}
              </div>
            </div>
          ))}
        </div>
      </Frame>
    </Visual>
  );
}

// Com o MCP, dá para guardar uma ideia pedindo para a IA.
export function IdeaFromChatVisual() {
  return (
    <Visual label="Uma conversa com a IA pedindo para guardar uma ideia, que aparece como post-it no mural do Postador.site">
      <div className="mx-auto max-w-md space-y-3">
        <p className="seq-1 ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-brand px-4 py-2.5 text-sm text-white">Guarda no mural da padaria: fazer um vídeo do sonho de doce de leite.</p>
        <p className="seq-2 w-fit rounded-full bg-[#F1F2F4] px-3 py-1 font-mono text-[11px] text-black/60">salvar_ideia ✓</p>
        <p className="seq-3 w-fit max-w-[85%] rounded-2xl rounded-bl-md bg-white px-4 py-2.5 text-sm shadow-[0_8px_20px_rgba(14,17,22,.08)]">Pronto! Colei no mural da Padaria do Bairro.</p>
        <div className="seq-4 flex items-center gap-3 pt-2">
          <span className="flex size-9 items-center justify-center rounded-full bg-[#FFF8D6] text-[#A07A00]"><IconPlus className="size-4" /></span>
          <Note color="yellow" text="Vídeo do sonho de doce de leite" rot={-2} className="w-48" />
        </div>
      </div>
    </Visual>
  );
}
