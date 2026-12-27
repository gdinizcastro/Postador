import type { Platform } from "@/generated/prisma/enums";
import { PlatformIcon } from "@/components/PlatformIcon";
import { IconBuilding, IconCheck, IconEye, IconLock } from "@/components/site/icons";
import { PLATFORM_LABEL } from "@/lib/format";
import { FakePhoto, Frame, Tag, Visual } from "./shared";

// Primeira dobra: o sistema da pessoa manda um pedido e o post aparece agendado.
export function ApiHero() {
  return (
    <Visual label="Uma loja virtual envia um pedido para a API do Postador.site e o post aparece agendado no Instagram e no Facebook" className="pb-10">
      <Frame title="Sua loja virtual" dark>
        <div className="overflow-hidden rounded-2xl bg-night p-4 font-mono text-[11px] leading-relaxed text-white/80 sm:text-xs">
          <p className="seq-1"><span className="font-bold text-go">POST</span> /api/v1/posts</p>
          <div className="seq-2 mt-2">
            <p>{"{"}</p>
            <p className="pl-4">&quot;caption&quot;: <span className="text-[#8DB8FA]">&quot;Chegou tênis novo!&quot;</span>,</p>
            <p className="pl-4">&quot;scheduled_at&quot;: <span className="text-[#8DB8FA]">&quot;2027-01-20T18:30&quot;</span></p>
            <p>{"}"}</p>
          </div>
          <p className="seq-3 mt-3 text-go">201 · agendado</p>
        </div>
      </Frame>
      <div className="seq-4 absolute bottom-0 right-3 flex items-center gap-3 rounded-2xl bg-white p-3 text-ink shadow-[0_16px_34px_rgba(0,0,0,.35)]">
        <FakePhoto variant={1} className="size-11 flex-none rounded-xl" />
        <span className="text-[13px] leading-tight"><strong>Chegou tênis novo!</strong><br /><span className="text-black/55">Quarta, 18:30</span></span>
        <PlatformIcon platform="INSTAGRAM" size="xs" /><PlatformIcon platform="FACEBOOK" size="xs" />
      </div>
    </Visual>
  );
}

// Exemplos do que dá para automatizar.
export function UseCasesVisual() {
  const rows = [
    ["Loja virtual", "Produto novo vira post"],
    ["Planilha", "Cada linha vira um agendamento"],
    ["Site ou blog", "Artigo publicado vira chamada nas redes"],
    ["n8n", "Um fluxo pronto agenda a semana"],
  ];
  return (
    <Visual label="Exemplos de automação: loja virtual, planilha, site e n8n criando posts no Postador.site">
      <Frame title="O que dá para automatizar">
        <ul className="space-y-2.5">
          {rows.map(([a, b], i) => (
            <li key={a} className={`seq-${i + 1} flex items-center gap-3 rounded-xl bg-[#F6F7F9] px-3 py-3`}>
              <span className="flex size-6 flex-none items-center justify-center rounded-full bg-go text-night"><IconCheck className="size-3" /></span>
              <span className="text-sm"><strong className="block">{a}</strong><span className="text-black/60">{b}</span></span>
            </li>
          ))}
        </ul>
      </Frame>
    </Visual>
  );
}

// Chaves separadas por sistema, com acesso limitado.
export function KeysVisual() {
  const keys = [
    { n: "Loja virtual", d: "Só Padaria do Bairro", Icon: IconBuilding, tag: <Tag>Ativa</Tag> },
    { n: "Relatório", d: "Só leitura", Icon: IconEye, tag: <Tag>Ativa</Tag> },
    { n: "Site antigo", d: "Não publica mais", Icon: IconLock, tag: <Tag tone="err">Apagada</Tag> },
  ];
  return (
    <Visual label="Três chaves de acesso: uma só para uma empresa, uma só de leitura e uma apagada">
      <Frame title="Chaves da API">
        <ul className="divide-y divide-black/6">
          {keys.map((k, i) => (
            <li key={k.n} className={`seq-${i + 1} flex items-center gap-3 py-3.5`}>
              <span className="flex size-9 flex-none items-center justify-center rounded-xl bg-[#FFF0F5] text-[#C2255C]"><k.Icon className="size-4.5" /></span>
              <span className="min-w-0 flex-1 text-sm font-semibold leading-tight">{k.n}<span className="block text-xs font-normal text-black/50">{k.d}</span></span>
              {k.tag}
            </li>
          ))}
        </ul>
      </Frame>
    </Visual>
  );
}

// Redes da API (as que ainda esperam a aprovação da rede vêm marcadas) e as que continuam só no painel.
export function ApiNetworksVisual({ inApi, pending, panelOnly }: { inApi: Platform[]; pending: Platform[]; panelOnly: Platform[] }) {
  const row = (p: Platform, tag: React.ReactNode) => (
    <li key={p} className="flex items-center gap-3 py-2.5 text-sm font-semibold"><PlatformIcon platform={p} size="xs" /><span className="flex-1">{PLATFORM_LABEL[p]}</span>{tag}</li>
  );
  const ready = inApi.filter((p) => !pending.includes(p));
  const names = (list: Platform[]) => list.map((p) => PLATFORM_LABEL[p]).join(", ");
  return (
    <Visual label={`Pela API: ${names(ready)}. ${pending.length ? `Falta a rede aprovar: ${names(pending)}. ` : ""}Só pelo painel: ${names(panelOnly)}`}>
      <Frame title="Redes">
        <ul className="divide-y divide-black/6">
          {ready.map((p) => row(p, <Tag>{p === "TIKTOK" ? "Com a sua confirmação" : "Pela API"}</Tag>))}
          {pending.map((p) => row(p, <Tag tone="wait">Falta a rede aprovar</Tag>))}
          {panelOnly.map((p) => row(p, <Tag tone="wait">Só pelo painel</Tag>))}
        </ul>
      </Frame>
    </Visual>
  );
}
