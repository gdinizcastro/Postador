import Image from "next/image";
import { PlatformIcon } from "@/components/PlatformIcon";
import { IconCheck, IconLock } from "@/components/site/icons";
import { Frame, Tag, Visual } from "./shared";

// Primeira dobra: uma conversa com a IA que agenda um post no Postador.
export function McpHero() {
  return (
    <Visual label="Conversa com um assistente de IA: a pessoa pede para agendar um vídeo para sexta às 18h e o assistente agenda no Postador.site">
      <Frame title="Assistente de IA conectado ao Postador.site" dark>
        <div className="space-y-3">
          <p className="seq-1 ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-md bg-brand px-4 py-2.5 text-sm">Agenda o vídeo da promoção para sexta às 18h no Instagram e no TikTok da Padaria, com uma legenda animada.</p>
          <div className="seq-2 flex flex-wrap gap-1.5">
            {["listar_empresas", "enviar_midia"].map((t) => <span key={t} className="rounded-full bg-white/8 px-2.5 py-1 font-mono text-[11px] text-white/70">{t} ✓</span>)}
          </div>
          <div className="seq-3 flex flex-wrap gap-1.5">
            <span className="rounded-full bg-[#163A2A] px-2.5 py-1 font-mono text-[11px] text-go">agendar_publicacao ✓</span>
          </div>
          <div className="seq-4 w-fit max-w-[88%] rounded-2xl rounded-bl-md bg-white/8 px-4 py-3 text-sm text-white/90">
            Pronto! Agendei para <strong>sexta, 18:00</strong>:
            <p className="mt-2 rounded-xl bg-white/6 p-2.5 text-[13px] text-white/75">“Só hoje: pão de queijo em dobro! 🧀 Corre que a fornada acaba rápido.”</p>
          </div>
          <div className="seq-5 flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[.04] p-2.5">
            <span className="flex size-8 items-center justify-center rounded-lg bg-white"><Image src="/postador-icone.png" alt="" width={26} height={26} /></span>
            <span className="min-w-0 flex-1 text-xs"><strong className="block text-sm">Promoção · Padaria do Bairro</strong><span className="text-white/55">Sexta, 18:00</span></span>
            <PlatformIcon platform="INSTAGRAM" size="xs" /><PlatformIcon platform="TIKTOK" size="xs" />
            <span className="rounded-full bg-[#16305A] px-2 py-0.5 text-[11px] font-bold text-[#8DB8FA]">Agendado</span>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-xs text-white/40">Escreva uma mensagem<span className="anim-caret ml-0.5 h-4 w-px bg-white/60" /></div>
      </Frame>
    </Visual>
  );
}

// O Postador no meio, conectado aos assistentes e automações.
export function CompatVisual() {
  const apps = ["ChatGPT", "Claude", "n8n", "Cursor", "Outros apps com MCP"];
  return (
    <Visual label="O Postador.site conectado a assistentes de IA e automações: ChatGPT, Claude, n8n, Cursor e outros apps compatíveis com MCP">
      <div className="relative mx-auto flex aspect-square max-w-sm items-center justify-center">
        <div className="absolute inset-[14%] rounded-full border-2 border-dashed border-brand/25" />
        <div className="absolute inset-[30%] rounded-full bg-brand/5" />
        <span className="anim-pulse relative flex size-24 items-center justify-center rounded-[28px] bg-white shadow-[0_18px_40px_rgba(14,17,22,.18)]">
          <Image src="/postador-icone.png" alt="" width={72} height={72} />
        </span>
        {apps.map((a, i) => {
          const ang = (i / apps.length) * Math.PI * 2 - Math.PI / 2;
          return (
            <span key={a} className="anim-bob absolute whitespace-nowrap rounded-full border border-black/8 bg-white px-3.5 py-2 text-sm font-extrabold shadow-[0_10px_24px_rgba(14,17,22,.1)]"
              style={{ left: `${50 + Math.cos(ang) * 40}%`, top: `${50 + Math.sin(ang) * 40}%`, translate: "-50% -50%", animationDelay: `${i * 0.5}s` }}>
              {a}
            </span>
          );
        })}
      </div>
    </Visual>
  );
}

// O que a IA consegue fazer no Postador.
export function ToolsVisual() {
  const tools = [
    ["Ver suas empresas e redes conectadas", "listar_empresas"],
    ["Enviar a foto ou o vídeo", "enviar_midia"],
    ["Agendar ou publicar na hora", "agendar_publicacao"],
    ["Editar ou cancelar um agendamento", "editar_publicacao"],
    ["Ver o que foi publicado e o que deu erro", "listar_publicacoes"],
    ["Guardar ideias no mural de post-its", "salvar_ideia"],
  ];
  return (
    <Visual label="Lista do que a IA pode fazer no Postador.site: ver empresas, enviar mídia, agendar, editar, ver publicações e guardar ideias">
      <Frame title="O que a IA pode fazer">
        <ul className="space-y-2.5">
          {tools.map(([t, code], i) => (
            <li key={code} className={`seq-${i + 1} flex items-center gap-3 rounded-xl bg-[#F6F7F9] px-3 py-2.5`}>
              <span className="flex size-6 flex-none items-center justify-center rounded-full bg-go text-night"><IconCheck className="size-3" /></span>
              <span className="min-w-0 flex-1 text-sm font-semibold">{t}</span>
              <code className="hidden rounded bg-white px-1.5 py-0.5 text-[11px] text-black/50 sm:block">{code}</code>
            </li>
          ))}
        </ul>
      </Frame>
    </Visual>
  );
}

// Tela de autorização e chave pessoal: a IA só entra com a sua permissão.
export function SecurityVisual() {
  return (
    <Visual label="Tela de autorização do Postador.site pedindo permissão para um assistente de IA, e uma chave de acesso pessoal escondida">
      <div className="relative mx-auto max-w-sm">
        <div className="rounded-3xl border border-black/8 bg-white p-6 text-center shadow-[0_24px_60px_rgba(14,17,22,.12)]">
          <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-white shadow-md"><Image src="/postador-icone.png" alt="" width={44} height={44} /></span>
          <p className="mt-4 text-lg font-extrabold">Um assistente de IA quer acessar sua conta do Postador.site</p>
          <p className="mt-2 text-sm text-black/60">Ele poderá ver suas empresas, enviar mídias e agendar publicações.</p>
          <div className="mt-5 flex gap-2">
            <span className="flex-1 rounded-xl border border-black/15 py-2.5 text-sm font-bold text-black/60">Recusar</span>
            <span className="anim-glow flex-1 rounded-xl bg-brand py-2.5 text-sm font-bold text-white">Permitir</span>
          </div>
        </div>
        <div className="anim-bob absolute -bottom-10 -right-2 flex items-center gap-2.5 rounded-2xl bg-night px-3.5 py-2.5 text-white shadow-[0_16px_34px_rgba(0,0,0,.3)] sm:-right-10">
          <IconLock className="size-4 text-go" />
          <span className="font-mono text-xs">pst_••••••••••••3f9a</span>
          <Tag>Ativa</Tag>
        </div>
      </div>
    </Visual>
  );
}
