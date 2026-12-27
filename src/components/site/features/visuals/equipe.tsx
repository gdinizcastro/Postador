import { IconAlert, IconCalendar, IconCheck, IconClock, IconLock, IconUsers } from "@/components/site/icons";
import { FakePhoto, Frame, Tag, Visual } from "./shared";

// Ilustrações da página Equipe e aprovação (plano Agência). Nomes e empresas são fictícios.

const TEAM: { name: string; initials: string; color: string; role: string; tone: "info" | "ai" | "wait" | "ok"; can: string }[] = [
  { name: "Você", initials: "VC", color: "#0A6CF0", role: "Dono", tone: "info", can: "Tudo, inclusive o pagamento" },
  { name: "Marina Alves", initials: "MA", color: "#7A5AF8", role: "Administrador", tone: "ai", can: "Tudo, menos pagar ou cancelar" },
  { name: "Rafael Souza", initials: "RS", color: "#E8590C", role: "Editor", tone: "wait", can: "Cria, agenda e usa a IA" },
  { name: "Júlia Lima", initials: "JL", color: "#14915A", role: "Leitor", tone: "ok", can: "Só acompanha" },
];

const Avatar = ({ initials, color, size = "size-9" }: { initials: string; color: string; size?: string }) => (
  <span className={`flex ${size} flex-none items-center justify-center rounded-full text-xs font-black text-white`} style={{ background: color }}>{initials}</span>
);

// Primeira dobra: o post vai para o cliente, ele aprova pelo WhatsApp e o post fica agendado.
export function ApprovalHero({ whatsapp }: { whatsapp: boolean }) {
  const where = whatsapp ? "WhatsApp" : "e-mail";
  return (
    <Visual label={`Um post criado pela agência é enviado ao cliente, que recebe a mensagem no ${where}, toca em Aprovar e o post fica agendado`}>
      <Frame title="Aprovação do cliente" dark>
        <div className="flex gap-4">
          <FakePhoto variant={4} className="aspect-[4/5] w-24 flex-none rounded-xl sm:w-32" />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-white/45">Studio Pilates · sexta, 18:00</p>
            <p className="mt-1.5 text-[13px] font-semibold">Aula experimental grátis nesta semana! Marque quem vai com você 💜</p>
            <div className="relative mt-3 h-7">
              <span className="anim-cycle3 absolute inset-0 inline-flex w-fit items-center gap-1.5 rounded-full bg-[#3A2F12] px-2.5 py-1 text-[11px] font-bold text-[#F5C451]" style={{ animationDelay: "0s" }}><IconClock className="size-3.5" /> Aguardando o cliente</span>
              <span className="anim-cycle3 absolute inset-0 inline-flex w-fit items-center gap-1.5 rounded-full bg-[#12341F] px-2.5 py-1 text-[11px] font-bold text-go" style={{ animationDelay: "3s" }}><IconCheck className="size-3.5" /> Aprovado pelo cliente</span>
              <span className="anim-cycle3 absolute inset-0 inline-flex w-fit items-center gap-1.5 rounded-full bg-[#14284A] px-2.5 py-1 text-[11px] font-bold text-brand-light" style={{ animationDelay: "6s" }}><IconCalendar className="size-3.5" /> Agendado para sexta</span>
            </div>
          </div>
        </div>
        <div className="mt-5 rounded-2xl bg-[#0B1F17] p-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#6EE7A8]/70">{where} do cliente</p>
          <div className="seq-1 mt-2 max-w-[85%] rounded-2xl rounded-tl-sm bg-[#1E3A2C] px-3 py-2 text-[13px]">
            Olá, Ana! A agência preparou um post do <strong>Studio Pilates</strong> para sexta, 18:00. Pode dar uma olhada?
            <span className="mt-2 block rounded-lg bg-white/10 py-1.5 text-center text-xs font-bold text-[#6EE7A8]">Ver e aprovar</span>
          </div>
          <div className="seq-3 ml-auto mt-2 w-fit rounded-2xl rounded-tr-sm bg-[#2F5D45] px-3 py-2 text-[13px] font-semibold">{whatsapp ? "Aprovado ✅" : "Ana tocou em Aprovar ✅"}</div>
        </div>
      </Frame>
      <div className="anim-bob absolute -bottom-8 right-4 flex items-center gap-2.5 rounded-2xl bg-white px-3.5 py-2.5 text-ink shadow-[0_16px_34px_rgba(0,0,0,.35)]">
        <span className="flex size-9 items-center justify-center rounded-xl bg-[#E7F9EF] text-[#14915A]"><IconCheck className="size-5" /></span>
        <span className="text-[13px] leading-tight"><strong>Cliente aprovou</strong><br /><span className="text-black/55">sem precisar de login</span></span>
      </div>
    </Visual>
  );
}

// A equipe com os papéis de cada pessoa.
export function RolesVisual({ max }: { max: number }) {
  return (
    <Visual label="Tela Equipe com quatro pessoas: o dono, uma administradora, um editor e uma leitora, cada uma com o que pode fazer">
      <Frame title="Equipe">
        <div className="mb-3 flex items-center justify-between">
          <span className="inline-flex items-center gap-2 text-sm font-extrabold"><IconUsers className="size-4 text-brand" /> {TEAM.length} de {max} pessoas</span>
          <span className="rounded-xl bg-brand px-3 py-1.5 text-xs font-bold text-white">Convidar</span>
        </div>
        <ul className="space-y-2">
          {TEAM.map((m, i) => (
            <li key={m.name} className={`seq-${i + 1} flex items-center gap-3 rounded-2xl border border-black/6 px-3 py-2.5`}>
              <Avatar initials={m.initials} color={m.color} />
              <span className="min-w-0 flex-1">
                <strong className="block truncate text-sm">{m.name}</strong>
                <span className="block truncate text-xs text-black/55">{m.can}</span>
              </span>
              <Tag tone={m.tone}>{m.role}</Tag>
            </li>
          ))}
        </ul>
      </Frame>
    </Visual>
  );
}

const CLIENTS = [
  { name: "Padaria do Bairro", on: true },
  { name: "Studio Pilates", on: true },
  { name: "Pet Shop Amigo", on: false },
  { name: "Clínica Sorriso", on: false },
];

// O dono escolhe quais empresas cada pessoa vê.
export function AccessVisual() {
  return (
    <Visual label="Acesso do editor Rafael: ele vê só a Padaria do Bairro e o Studio Pilates; as outras empresas ficam bloqueadas">
      <div className="mx-auto max-w-sm rounded-3xl border border-black/8 bg-white p-5 shadow-[0_24px_60px_rgba(14,17,22,.12)]">
        <div className="flex items-center gap-3">
          <Avatar initials="RS" color="#E8590C" size="size-11" />
          <span className="flex-1"><strong className="block">Rafael Souza</strong><span className="text-sm text-black/55">Editor</span></span>
        </div>
        <p className="mt-4 text-[11px] font-bold uppercase tracking-wider text-black/45">Empresas que ele vê</p>
        <ul className="mt-2 space-y-2">
          {CLIENTS.map((c, i) => (
            <li key={c.name} className="flex items-center gap-3 rounded-xl bg-[#F7F9FC] px-3 py-2.5 text-sm font-semibold">
              {c.on ? (
                <span className="anim-pop flex size-5 items-center justify-center rounded-md bg-brand text-white" style={{ animationDelay: `${(0.3 + i * 0.4).toFixed(1)}s` }}><IconCheck className="size-3" /></span>
              ) : (
                <span className="flex size-5 items-center justify-center rounded-md border border-black/15 text-black/35"><IconLock className="size-3" /></span>
              )}
              <span className={c.on ? "" : "text-black/40"}>{c.name}</span>
            </li>
          ))}
        </ul>
      </div>
    </Visual>
  );
}

// A página que o cliente abre pelo link: aprovar ou pedir ajuste.
export function ClientPageVisual() {
  return (
    <Visual label="Página de aprovação aberta pelo cliente no celular, com o post, o botão Aprovar e o botão Pedir ajuste com um comentário" className="flex justify-center">
      <div className="relative w-60 rounded-[2.4rem] border-[7px] border-night bg-white shadow-[0_30px_60px_rgba(14,17,22,.25)]">
        <div className="absolute left-1/2 top-2 z-10 h-4 w-16 -translate-x-1/2 rounded-full bg-night" />
        <div className="px-4 pb-5 pt-8">
          <p className="text-[11px] font-bold uppercase tracking-wider text-black/45">Postador.site · aprovação</p>
          <p className="mt-1 text-sm font-extrabold">Padaria do Bairro</p>
          <FakePhoto className="mt-3 aspect-square rounded-xl" />
          <p className="mt-2 text-xs text-black/70">Fornada nova saindo agora! 🥖 #padaria</p>
          <p className="mt-1 text-[11px] text-black/45">Instagram e Facebook · sábado, 9:00</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <span className="anim-glow rounded-xl bg-[#14915A] py-2 text-center text-xs font-bold text-white">Aprovar</span>
            <span className="rounded-xl border border-black/15 py-2 text-center text-xs font-bold">Pedir ajuste</span>
          </div>
          <div className="seq-3 mt-2 rounded-xl bg-[#FFF6DB] px-2.5 py-2 text-[11px] text-[#7A5600]">“Troquem a foto pela do pão de queijo, por favor.”</div>
        </div>
      </div>
    </Visual>
  );
}

const TIMELINE: { t: string; d: string; Icon: typeof IconClock; tone: string }[] = [
  { t: "Post enviado ao cliente", d: "Por e-mail", Icon: IconCheck, tone: "bg-[#EEF5FF] text-brand" },
  { t: "Lembrete 24 horas antes", d: "Se ainda não respondeu", Icon: IconClock, tone: "bg-[#FFF6DB] text-[#9A6B00]" },
  { t: "Lembrete 2 horas antes", d: "Último aviso ao cliente", Icon: IconClock, tone: "bg-[#FFF6DB] text-[#9A6B00]" },
  { t: "Sem resposta: post retido", d: "Nada sai sem aprovação, e sua equipe é avisada", Icon: IconAlert, tone: "bg-[#FEECEB] text-[#B42318]" },
  { t: "Aprovou depois? Escolha a nova data", d: "Publicar agora ou reagendar", Icon: IconCalendar, tone: "bg-[#E7F9EF] text-[#14915A]" },
];

// Lembretes automáticos e o que acontece sem resposta.
export function RemindersVisual({ whatsapp }: { whatsapp: boolean }) {
  const steps = TIMELINE.map((s, i) => (i === 0 && whatsapp ? { ...s, d: "Por e-mail e WhatsApp" } : s));
  return (
    <Visual label="Linha do tempo: post enviado, lembretes 24 horas e 2 horas antes, post retido sem resposta e escolha de nova data depois da aprovação">
      <ol className="relative space-y-3 rounded-3xl border border-black/8 bg-white p-5 shadow-[0_24px_60px_rgba(14,17,22,.1)]">
        {steps.map((s, i) => (
          <li key={s.t} className={`seq-${i + 1} flex items-center gap-3`}>
            <span className={`flex size-10 flex-none items-center justify-center rounded-xl ${s.tone}`}><s.Icon className="size-5" /></span>
            <span><strong className="block text-sm">{s.t}</strong><span className="block text-xs text-black/55">{s.d}</span></span>
          </li>
        ))}
      </ol>
    </Visual>
  );
}
