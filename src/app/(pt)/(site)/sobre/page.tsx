import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";
import { JsonLd } from "@/components/site/JsonLd";
import { networksText } from "@/lib/features";
import { LEGAL } from "@/lib/legal";
import { FREE_LIMITS, TRIAL_DAYS } from "@/lib/plans";
import { pageMetadata } from "@/lib/seo";
import { breadcrumbLd } from "@/lib/structured-data";

export const metadata = pageMetadata({
  title: "Sobre o Postador.site",
  description: "Conheça o Postador.site, o agendador de posts brasileiro para pequenos negócios e agências: o que ele faz, quem é a empresa responsável e como falar com a gente.",
  path: "/sobre",
});

export default function Sobre() {
  return (
    <>
      <JsonLd data={breadcrumbLd([{ name: "Sobre", path: "/sobre" }])} />
      <LegalPage title="Sobre o Postador.site" updated={false}>
        <p>
          O Postador.site é um agendador de posts para redes sociais, feito no Brasil. Você envia a foto ou o vídeo uma vez,
          escreve a legenda e escolhe a hora, e ele publica no {networksText()}.
        </p>
        <h2>Para quem é</h2>
        <p>
          Para quem cuida das redes do próprio negócio, no meio de todas as outras tarefas, e para quem cuida das redes de
          vários clientes. Cada <Link href="/funcionalidades/empresas">empresa</Link> fica separada, com as próprias contas,
          calendário e resultados.
        </p>
        <h2>Como trabalhamos</h2>
        <ul>
          <li><strong>Conexões oficiais:</strong> usamos os canais que cada rede oferece para aplicativos e não guardamos a senha das suas redes.</li>
          <li><strong>Cada rede por conta própria:</strong> Facebook e Instagram, por exemplo, são publicados separadamente. Se uma falhar, as outras saem.</li>
          <li><strong>Sem surpresa na cobrança:</strong> o teste de {TRIAL_DAYS.PRO} dias não pede cartão e, depois dele, existe o plano {FREE_LIMITS.label}. Os valores estão em <Link href="/precos">Planos</Link>.</li>
          <li><strong>Seus dados são seus:</strong> você pode desconectar as redes e pedir a <Link href="/exclusao-de-dados">exclusão dos dados</Link> quando quiser. Veja a <Link href="/privacidade">Política de Privacidade</Link>.</li>
        </ul>
        <h2>Quem é a empresa</h2>
        <p>
          O Postador.site é um produto da {LEGAL.billingName}, CNPJ {LEGAL.cnpj}. É esse o nome que aparece na fatura do
          cartão de quem assina.
        </p>
        <h2>Fale com a gente</h2>
        <p>
          Escreva para <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a> ou use a página
          de <Link href="/suporte">Suporte</Link>. Respondemos em até 2 dias úteis.
        </p>
        <p>
          O endereço oficial é sempre <strong>postador.site</strong>. Existem outros serviços com nome parecido, sem relação com o nosso.
        </p>
      </LegalPage>
    </>
  );
}
