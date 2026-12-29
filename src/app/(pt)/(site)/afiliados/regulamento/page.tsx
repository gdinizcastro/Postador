import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";
import { AFFILIATE_COOKIE_DAYS, COMMISSION_HOLD_DAYS, formatCents, MIN_PAYOUT_CENTS, PAYOUT_DAY } from "@/lib/affiliates-shared";
import { LEGAL } from "@/lib/legal";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Regulamento do programa de afiliados",
  description: "Regras do programa de afiliados do Postador.site: comissões, prazos, pagamento por Pix e o que não é permitido.",
  path: "/afiliados/regulamento",
});

export default function Regulamento() {
  return (
    <LegalPage title="Regulamento do programa de afiliados" updated={false}>
      <p className="text-sm text-black/50">Versão de 29 de dezembro de 2026</p>
      <p>
        Este regulamento vale para quem participa do programa de afiliados do {LEGAL.product}, da {LEGAL.billingName}, CNPJ {LEGAL.cnpj}.
        Ele complementa os <Link href="/termos">Termos de Serviço</Link>.
      </p>
      <h2>1. Quem pode participar</h2>
      <p>Pessoas com 18 anos ou mais e empresas, com conta no {LEGAL.product}, CPF ou CNPJ válido e chave Pix do mesmo titular. Não é preciso ter um plano pago. A participação não cria vínculo de emprego, sociedade ou representação.</p>
      <h2>2. Quando um cliente é seu</h2>
      <ul>
        <li>O cliente precisa clicar no seu link e criar uma conta nova, no mesmo navegador, em até {AFFILIATE_COOKIE_DAYS} dias.</li>
        <li>Se ele clicar em links de afiliados diferentes, vale o último antes do cadastro.</li>
        <li>Contas que já existiam antes do clique não contam.</li>
      </ul>
      <h2>3. Comissão</h2>
      <ul>
        <li><strong>Plano mensal:</strong> o valor da segunda mensalidade que o cliente pagar. A primeira não gera comissão.</li>
        <li><strong>Plano anual:</strong> o valor de 2 mensalidades, ou seja, 2 de cada 10 mensalidades cobradas no anual.</li>
        <li>Com desconto, vale o valor que o cliente pagou de fato.</li>
        <li>Cada cliente gera uma única comissão, no primeiro pagamento que se encaixar nas regras acima. Créditos do X não geram comissão.</li>
      </ul>
      <h2>4. Liberação e pagamento</h2>
      <ul>
        <li>A comissão é liberada {COMMISSION_HOLD_DAYS} dias depois do pagamento do cliente. Se o pagamento for devolvido ou contestado antes de a comissão ser paga a você, ela é cancelada.</li>
        <li>Pagamos por Pix todo dia {PAYOUT_DAY} o que estiver liberado até essa data, a partir de {formatCents(MIN_PAYOUT_CENTS)}. Abaixo disso, o valor continua acumulando para o mês seguinte.</li>
        <li>Se o dia {PAYOUT_DAY} não for dia útil, o Pix pode sair no próximo dia útil.</li>
        <li>Você é responsável por manter a chave Pix correta e pelos impostos sobre o que receber. Quando a lei exigir, faremos a retenção de impostos ou pediremos nota fiscal.</li>
      </ul>
      <h2>5. O que não é permitido</h2>
      <ul>
        <li>Indicar a si mesmo ou criar contas falsas ou combinadas só para gerar comissão.</li>
        <li>Enviar spam ou mensagens para quem não autorizou.</li>
        <li>Anunciar em buscadores usando a marca “Postador” ou “Postador.site” como palavra-chave, ou se passar por canal oficial.</li>
        <li>Prometer preços, funções ou resultados que não existem.</li>
        <li>Esconder que o link é de afiliado. Deixe claro que você pode ganhar comissão.</li>
      </ul>
      <p>Nesses casos, podemos cancelar as comissões envolvidas e suspender sua participação, informando o motivo.</p>
      <h2>6. Seus dados</h2>
      <p>Usamos seu nome, CPF ou CNPJ, e-mail e chave Pix para pagar as comissões e cumprir obrigações fiscais. O CPF ou CNPJ e a chave Pix ficam criptografados. Você não recebe os dados pessoais dos clientes que indicar. Veja a <Link href="/privacidade">Política de Privacidade</Link>.</p>
      <h2>7. Mudanças e encerramento</h2>
      <p>Podemos mudar as regras ou encerrar o programa, avisando por e-mail ou no painel com pelo menos 30 dias de antecedência. Comissões de pagamentos feitos antes da mudança seguem a regra antiga. Se o programa acabar, o saldo já liberado é pago mesmo abaixo do mínimo.</p>
      <p>Dúvidas: <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>.</p>
    </LegalPage>
  );
}
