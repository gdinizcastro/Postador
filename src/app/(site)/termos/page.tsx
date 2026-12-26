import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";
import { LEGAL } from "@/lib/legal";
import { AGENCY_ENABLED, FREE_LIMITS, FREE_SUMMARY, priceOf, TIERS, TRIAL_DAYS, formatBRL } from "@/lib/plans";
import { X_ENABLED, networksText } from "@/lib/features";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Termos de Serviço",
  description: "Termos de Serviço do Postador.site: regras de uso, planos, pagamentos, cancelamento e responsabilidades ao publicar nas redes sociais.",
  path: "/termos",
});

export default function Termos() {
  const mail = <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>;
  return (
    <LegalPage title="Termos de Serviço">
      <p>
        Estes termos regem o uso do {LEGAL.product} ({LEGAL.site}), oferecido por {LEGAL.controller}. Ao criar uma
        conta, você concorda com eles e com a <Link href="/privacidade">Política de Privacidade</Link>.
      </p>

      <h2>1. O serviço</h2>
      <p>
        O {LEGAL.product} é uma ferramenta para publicar e agendar fotos e vídeos com legenda em contas de redes
        sociais que você conecta ({networksText()}). Cada publicação é enviada de forma independente
        para cada rede escolhida, usando as APIs oficiais dessas plataformas.
      </p>

      <h2>2. Sua conta</h2>
      <ul>
        <li>Você precisa ter 18 anos ou mais e informar dados verdadeiros.</li>
        <li>Você é responsável por manter sua senha em segredo e por tudo o que for feito na sua conta.</li>
        <li>Você só pode conectar contas de redes sociais que tem o direito de administrar.</li>
      </ul>

      <h2>3. Seu conteúdo</h2>
      <ul>
        <li>O conteúdo que você publica é seu e é de sua responsabilidade. Você nos autoriza a guardá-lo temporariamente e enviá-lo às redes que você escolher, apenas para executar o serviço.</li>
        <li>Você declara ter os direitos sobre fotos, vídeos, músicas e textos que publicar.</li>
        <li>É proibido usar o serviço para spam, conteúdo ilegal, que viole direitos de terceiros ou as regras de cada rede social (por exemplo, as Diretrizes da Comunidade do TikTok e os Padrões da Comunidade da Meta).</li>
      </ul>

      <h2>4. Redes sociais de terceiros</h2>
      <p>
        O {LEGAL.product} não é afiliado, patrocinado nem endossado pelo TikTok, Meta (Facebook, Instagram e Threads), Google (YouTube), Pinterest, Bluesky{X_ENABLED ? " ou X" : ""}.
        Ao conectar um canal do YouTube, você também concorda com os{" "}
        <a href="https://www.youtube.com/t/terms" target="_blank" rel="noreferrer">Termos de Serviço do YouTube</a>.
        As redes podem mudar suas APIs, limitar ou recusar publicações, e não temos controle sobre isso. Ao conectar
        uma conta, você também está sujeito aos termos de cada rede. Você pode revogar o acesso a qualquer momento.
      </p>

      <h2>5. Planos e pagamento</h2>
      <ul>
        <li>Toda conta nova tem um teste grátis do <strong>{TIERS.PRO.label}</strong> por {TRIAL_DAYS.PRO} dias, sem cadastro de cartão e sem cobrança automática. Durante esse teste, é possível ativar uma vez o teste do <strong>{TIERS.PRO_AI.label}</strong> por {TRIAL_DAYS.PRO_AI} dias, com limites de IA menores que os do plano pago.{AGENCY_ENABLED && <> Da mesma forma, é possível ativar uma vez o teste do <strong>{TIERS.AGENCY.label}</strong> por {TRIAL_DAYS.AGENCY} dias, também com limites de IA menores.</>} Os limites estão na página de <Link href="/precos">preços</Link>. É um teste por conta.</li>
        <li>Sem teste nem assinatura ativos, a conta passa para o plano <strong>{FREE_LIMITS.label}</strong>, sem prazo e sem cobrança: {FREE_SUMMARY}, com até {FREE_LIMITS.apiPostsPerMonth} posts por mês pela API. Nada é apagado por pelo menos 90 dias, mas as contas de redes e as publicações agendadas que passarem desses limites ficam retidas até a assinatura.</li>
        <li>O plano <strong>{TIERS.PRO.label}</strong> custa {formatBRL(TIERS.PRO.priceBRL)} por mês ou {formatBRL(priceOf("PRO", "YEARLY"))} por ano, e o plano <strong>{TIERS.PRO_AI.label}</strong> custa {formatBRL(TIERS.PRO_AI.priceBRL)} por mês ou {formatBRL(priceOf("PRO_AI", "YEARLY"))} por ano{AGENCY_ENABLED && <>, e o plano <strong>{TIERS.AGENCY.label}</strong> custa {formatBRL(TIERS.AGENCY.priceBRL)} por mês ou {formatBRL(priceOf("AGENCY", "YEARLY"))} por ano</>} (no anual, 12 meses pelo preço de 10). A cobrança é recorrente pelo Mercado Pago (todo mês ou a cada 12 meses) até você cancelar. Na fatura do cartão, a cobrança aparece como <strong>{LEGAL.billingName}</strong>.</li>
        <li>Os usos de IA (legendas, imagens, vídeos e análises) têm limite mensal por plano, renovado no dia 1º de cada mês e sem acúmulo. O conteúdo criado com IA pode conter erros: confira antes de publicar. Você é responsável pelo que publica.</li>
        <li>Ao trocar de plano com dias já pagos, os dias que sobram são convertidos para o novo plano proporcionalmente ao preço.</li>
        <li>Também é possível pagar com <strong>Pix</strong>: cada Pix paga 1 mês (ou 12 meses, no anual) e não há renovação automática. Avisamos por e-mail 3 dias antes do vencimento; sem renovação, a conta passa para o plano {FREE_LIMITS.label}.</li>
        <li>Você pode cancelar quando quiser no painel. O acesso Pro continua até o fim do período já pago e depois a conta passa para o plano {FREE_LIMITS.label}. Não há multa.</li>
        <li>Na primeira contratação, você pode desistir em até 7 dias e receber o valor de volta, conforme o Código de Defesa do Consumidor (art. 49).</li>
        <li>Preços e limites podem mudar; avisaremos com pelo menos 30 dias de antecedência quem já for assinante.</li>
        <li>“Ilimitado” significa uso razoável de uma pessoa ou empresa; podemos limitar usos abusivos que prejudiquem o serviço.</li>
      </ul>

      <h2>6. API e assistentes de IA</h2>
      <ul>
        <li>A API, o servidor MCP e as chaves servem para automatizar as contas das suas empresas ou das que você administra. É proibido revender o acesso, oferecê-lo a terceiros ou usá-lo como parte de outro serviço de publicação.</li>
        <li>Você é responsável por guardar as chaves e por tudo o que for publicado com elas. Se uma chave vazar, apague-a no painel.</li>
        <li>É proibido usar a automação para spam, posts repetidos em massa ou para contornar os limites do plano ou as regras das redes.</li>
        <li>Algumas redes exigem a sua confirmação antes do envio ou não permitem publicar por essas ferramentas. A lista de redes pode mudar conforme as regras delas.</li>
        <li>Podemos limitar ou suspender a API e o MCP de uma conta que descumpra estas regras ou coloque o serviço em risco. O painel pode continuar disponível.</li>
      </ul>

      <h2>7. Disponibilidade</h2>
      <p>
        Trabalhamos para que as publicações saiam no horário marcado, mas não garantimos funcionamento sem
        interrupções ou que toda publicação será aceita pelas redes. Quando uma publicação falhar, você verá o motivo
        no painel e poderá tentar de novo.
      </p>

      <h2>8. Suspensão e encerramento</h2>
      <p>
        Você pode excluir sua conta a qualquer momento (veja <Link href="/exclusao-de-dados">exclusão de dados</Link>).
        Podemos suspender contas que violem estes termos ou a lei, avisando sempre que possível.
      </p>

      <h2>9. Responsabilidade</h2>
      <p>
        Na medida permitida pela lei, não respondemos por danos indiretos, perda de seguidores, de vendas ou de
        oportunidades decorrentes de falhas das redes sociais ou de publicações não realizadas. Nada nestes termos
        afasta direitos garantidos ao consumidor pela legislação brasileira.
      </p>

      <h2>10. Mudanças nos termos</h2>
      <p>Podemos atualizar estes termos. Mudanças importantes serão avisadas por e-mail ou no painel.</p>

      <h2>11. Lei e foro</h2>
      <p>Aplicam-se as leis do Brasil. Fica eleito o foro do domicílio do consumidor.</p>

      <p>Contato: {mail}.</p>
    </LegalPage>
  );
}
