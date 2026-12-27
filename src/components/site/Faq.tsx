import { APPROVAL_CHANNELS } from "@/lib/approvals-shared";
import { CANVA_SOON_PT } from "@/lib/canva-shared";
import Link from "next/link";
import { LEGAL, YOUTUBE_AI_NOTE } from "@/lib/legal";
import { X_ENABLED } from "@/lib/features";
import { AGENCY_ENABLED, formatBRL, FREE_LIMITS, FREE_SUMMARY, TIERS, TRIAL_DAYS } from "@/lib/plans";
import { X_PACK } from "@/lib/x-credits-pack";
import { formatCredits, X_LINK_POST_CREDITS, X_POST_CREDITS } from "@/lib/x-credits-shared";

const ITEMS = [
  {
    q: "Como funciona o teste grátis?",
    a: `Você usa tudo do ${TIERS.PRO.label} por ${TRIAL_DAYS.PRO} dias (ou do ${TIERS.PRO_AI.label} por ${TRIAL_DAYS.PRO_AI} dias${AGENCY_ENABLED ? `, ou do ${TIERS.AGENCY.label} por ${TRIAL_DAYS.AGENCY} dias` : ""}, com menos usos de IA no teste), sem cadastrar cartão de crédito. Nada é cobrado automaticamente: no fim do teste, você escolhe se assina. Se não assinar, a conta passa para o plano ${FREE_LIMITS.label}, sem apagar nada.`,
    open: true,
  },
  {
    q: "O que tem no plano Grátis?",
    a: `${FREE_SUMMARY}. Não tem prazo e não pede cartão. Também inclui a API, com até ${FREE_LIMITS.apiPostsPerMonth} posts por mês. Cada agendamento ocupa uma vaga, que libera quando o post é publicado.`,
  },
  {
    q: "Como aparece a cobrança no cartão?",
    a: `A assinatura é cobrada pelo Mercado Pago, todo mês ou uma vez por ano no plano anual. Na fatura, a cobrança aparece como “${LEGAL.billingName}”, a empresa responsável pelo ${LEGAL.product}.`,
    open: true,
  },
  {
    q: "Posso pagar com Pix?",
    a: "Sim. O Pix paga 1 mês (ou 12 meses, no anual) e não renova sozinho: 3 dias antes de vencer, mandamos um e-mail para você renovar. No cartão de crédito, a renovação é automática.",
  },
  {
    q: "Como funciona o plano anual?",
    a: "Você paga 10 mensalidades e usa 12 meses: são 2 meses grátis. Pode pagar no cartão de crédito (renova a cada 12 meses) ou no Pix.",
  },
  {
    q: "O que o Pro + IA tem a mais?",
    a: `Um estúdio de IA dentro do Postador.site: crie imagens (${TIERS.PRO_AI.aiImagesPerMonth} por mês) e vídeos curtos de 8 segundos (${TIERS.PRO_AI.aiVideosPerMonth} por mês) a partir de uma descrição, e receba análises de concorrentes (${TIERS.PRO_AI.aiAnalysesPerMonth} por mês) com ideias de posts. Também libera até ${TIERS.PRO_AI.maxCompanies} empresas e o botão Editar no Canva${CANVA_SOON_PT}: a foto do post abre no Canva e a arte pronta volta sozinha para o Postador.site.`,
  },
  ...(AGENCY_ENABLED
    ? [
        {
          q: `O que o ${TIERS.AGENCY.label} tem a mais?`,
          a: `Tudo do ${TIERS.PRO_AI.label}, com mais usos de IA e até ${TIERS.AGENCY.maxCompanies} empresas, mais equipe de até ${TIERS.AGENCY.maxTeamMembers} pessoas (Administrador, Editor e Leitor) e aprovação dos posts pelo seu cliente ${APPROVAL_CHANNELS}: sem aprovação a tempo, o post fica retido e sua equipe é avisada.`,
        },
      ]
    : []),
  ...(X_ENABLED
    ? [{
        q: "Por que o X (Twitter) é cobrado à parte?",
        a: `Porque o X é a única rede que cobra do Postador.site por cada post enviado. O pacote de ${formatCredits(X_PACK.credits)} custa ${formatBRL(X_PACK.priceBRL)}: cada post comum usa ${X_POST_CREDITS} créditos e cada post com link usa ${X_LINK_POST_CREDITS}. Os créditos não vencem, e você só compra se quiser publicar no X.`,
      }]
    : []),
  { q: "Posso cancelar quando quiser?", a: "Sim, sem multa. Cancele em Meus dados. Você continua no plano até o fim do período pago. Depois, a conta passa para o plano Grátis: nada é apagado, mas as redes e os agendamentos que passarem dos limites dele não são publicados." },
  { q: "Facebook e Instagram saem juntos?", a: "Saem na mesma hora, mas cada um é publicado direto na sua rede, sem o recurso de compartilhar do Facebook." },
  { q: "O Instagram precisa ser conta profissional?", a: "Sim. A Meta só permite publicar por aplicativos em contas profissionais (Criador ou Empresa) ligadas a uma Página do Facebook." },
  {
    q: "O que o Postador.site faz com a minha conta do YouTube?",
    a: "Ao conectar seu canal com o login do Google, o Postador.site lê só o nome e o identificador do canal e envia a ele os vídeos que você mandar publicar, com o título e a descrição que você escreveu. Não lemos nem mexemos em outros vídeos, comentários ou inscritos, e os dados do Google não são compartilhados com terceiros nem usados para treinar IA. Você pode desconectar a qualquer momento. Detalhes na Política de Privacidade.",
  },
  {
    q: "A IA ou o MCP mexem no meu YouTube?",
    a: YOUTUBE_AI_NOTE,
  },
  { q: "Meus dados ficam seguros?", a: "Não guardamos a senha das suas redes. As permissões de acesso ficam criptografadas e você pode desconectar a qualquer momento." },
];

// Na home vão só as dúvidas de quem ainda não conhece o site (e as do YouTube, exigidas pelo Google).
const SHORT = new Set([
  "Como funciona o teste grátis?", "O que tem no plano Grátis?", "Posso cancelar quando quiser?", "O Instagram precisa ser conta profissional?",
  "O que o Postador.site faz com a minha conta do YouTube?", "A IA ou o MCP mexem no meu YouTube?", "Meus dados ficam seguros?",
]);

export function Faq({ short = false }: { short?: boolean }) {
  const items = short ? ITEMS.filter((f) => SHORT.has(f.q)) : ITEMS;
  return (
    <section id="duvidas" className="scroll-mt-6 bg-white">
      <div className="mx-auto max-w-3xl px-6 py-24">
        <h2 className="text-center text-4xl font-black tracking-tight">Dúvidas frequentes</h2>
        <div className="mt-10 flex flex-col gap-3">
          {items.map((f) => (
            <details key={f.q} open={f.open} className="group rounded-2xl bg-paper px-6 py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-bold [&::-webkit-details-marker]:hidden">
                {f.q}
                <span className="text-2xl font-normal text-brand transition-transform group-open:rotate-45" aria-hidden>+</span>
              </summary>
              <p className="mt-2.5 leading-relaxed text-black/65">{f.a}</p>
            </details>
          ))}
        </div>
        {short && <p className="mt-6 text-center"><Link href="/precos#duvidas" className="font-bold text-brand hover:underline">Ver todas as dúvidas sobre planos e pagamento</Link></p>}
        <p className="mt-8 rounded-2xl border border-black/10 px-6 py-5 text-sm leading-relaxed text-black/65">
          <strong className="text-black/80">YouTube e IA:</strong> {YOUTUBE_AI_NOTE}{" "}
          <Link href="/privacidade" className="font-semibold text-brand underline">Política de Privacidade</Link>.
        </p>
      </div>
    </section>
  );
}
