import { LEGAL } from "@/lib/legal";
import { PLANS, TRIAL_DAYS } from "@/lib/plans";

const ITEMS = [
  {
    q: "Como funciona o teste grátis?",
    a: `Você usa tudo do ${PLANS.PRO.label} por ${TRIAL_DAYS.PRO} dias, sem cadastrar cartão de crédito. Nada é cobrado automaticamente: no fim do teste, você escolhe se assina. Se não assinar, nada é apagado, mas as publicações param até você assinar.`,
    open: true,
  },
  {
    q: "Como aparece a cobrança no cartão?",
    a: `O ${PLANS.PRO.label} é cobrado todo mês pelo Mercado Pago. Na fatura, a cobrança aparece como “${LEGAL.billingName}”, a empresa responsável pelo ${LEGAL.product}.`,
    open: true,
  },
  {
    q: "Posso pagar com Pix?",
    a: "Sim. O Pix paga 1 mês por vez e não renova sozinho: 3 dias antes de vencer, mandamos um e-mail para você renovar. No cartão de crédito, a renovação é automática.",
  },
  { q: "Posso cancelar quando quiser?", a: "Sim, sem multa. Cancele na tela Plano. Você continua no Pro até o fim do mês pago. Depois, nada é apagado, mas as publicações param até você assinar de novo." },
  { q: "Facebook e Instagram saem juntos?", a: "Saem na mesma hora, mas cada um é publicado direto na sua rede, sem o recurso de compartilhar do Facebook." },
  { q: "O Instagram precisa ser conta profissional?", a: "Sim. A Meta só permite publicar por aplicativos em contas profissionais (Criador ou Empresa) ligadas a uma Página do Facebook." },
  {
    q: "O que o Postador faz com a minha conta do YouTube?",
    a: "Ao conectar seu canal com o login do Google, o Postador lê só o nome e o identificador do canal e envia a ele os vídeos que você mandar publicar, com o título e a descrição que você escreveu. Não lemos nem mexemos em outros vídeos, comentários ou inscritos, e os dados do Google não são compartilhados com terceiros nem usados para treinar IA. Você pode desconectar a qualquer momento. Detalhes na Política de Privacidade.",
  },
  { q: "Meus dados ficam seguros?", a: "Não guardamos a senha das suas redes. As permissões de acesso ficam criptografadas e você pode desconectar a qualquer momento." },
];

export function Faq() {
  return (
    <section id="duvidas" className="scroll-mt-6 bg-white">
      <div className="mx-auto max-w-3xl px-6 py-24">
        <h2 className="text-center text-4xl font-black tracking-tight">Dúvidas frequentes</h2>
        <div className="mt-10 flex flex-col gap-3">
          {ITEMS.map((f) => (
            <details key={f.q} open={f.open} className="group rounded-2xl bg-paper px-6 py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-bold [&::-webkit-details-marker]:hidden">
                {f.q}
                <span className="text-2xl font-normal text-brand transition-transform group-open:rotate-45" aria-hidden>+</span>
              </summary>
              <p className="mt-2.5 leading-relaxed text-black/65">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
