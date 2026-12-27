import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";
import { LEGAL } from "@/lib/legal";
import { X_ENABLED } from "@/lib/features";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Exclusão de dados",
  description: "Saiba como pedir a exclusão da sua conta e dos dados guardados pelo Postador.site, inclusive os das redes sociais conectadas.",
  path: "/exclusao-de-dados",
});

export default function ExclusaoDeDados() {
  const mail = <a href={`mailto:${LEGAL.contactEmail}?subject=Exclus%C3%A3o%20de%20dados`}>{LEGAL.contactEmail}</a>;
  return (
    <LegalPage title="Exclusão de dados">
      <p>Você pode apagar seus dados do {LEGAL.product} a qualquer momento, de três formas:</p>

      <h2>1. Desconectar uma rede social</h2>
      <p>
        No painel, em <strong>Contas</strong>, clique em desconectar na conta desejada. Os tokens de acesso daquela
        rede são apagados na hora e nada mais será publicado nela.
      </p>

      <h2>2. Revogar o acesso pela própria rede</h2>
      <ul>
        <li><strong>TikTok:</strong> Configurações e privacidade › Segurança e permissões › Apps e serviços › remova o {LEGAL.product}.</li>
        <li><strong>Facebook e Instagram:</strong> Configurações › Integrações comerciais (ou Apps e sites) › remova o {LEGAL.product}.</li>
        <li><strong>Threads:</strong> Configurações › Conta › Permissões de sites › Ativos › remova o {LEGAL.product}.</li>
        <li><strong>YouTube:</strong> em <a href="https://myaccount.google.com/permissions" target="_blank" rel="noreferrer">myaccount.google.com/permissions</a>, remova o acesso do {LEGAL.product}.</li>
        <li><strong>Pinterest:</strong> Configurações › Segurança e acesso › Apps conectados › remova o {LEGAL.product}.</li>
        <li><strong>Bluesky:</strong> Configurações › Privacidade e segurança › Senhas de app › apague a senha criada para o {LEGAL.product}.</li>
        {X_ENABLED && <li><strong>X:</strong> Configurações › Segurança e acesso à conta › Apps e sessões › Apps conectados › revogue o acesso.</li>}
      </ul>
      <p>
        Na Meta (Facebook, Instagram e Threads), a rede nos avisa da remoção e apagamos os dados daquela conta
        automaticamente. {X_ENABLED ? "No TikTok, YouTube, Pinterest, Bluesky e X" : "No TikTok, YouTube, Pinterest e Bluesky"}, o acesso deixa de funcionar na hora e nada mais é publicado; para apagar
        também os dados guardados, desconecte a conta no painel (opção 1) ou peça a exclusão (opção 3).
      </p>

      <h2>3. Excluir sua conta inteira</h2>
      <p>
        Envie um e-mail para {mail} a partir do e-mail cadastrado, com o assunto “Exclusão de dados”. Apagamos sua
        conta, as contas de redes conectadas (inclusive todos os dados recebidos do YouTube), os tokens, as mídias e o
        histórico de publicações o quanto antes, em até 7 dias corridos, e confirmamos por e-mail. Só mantemos o que a lei exigir (por exemplo, registros fiscais de pagamentos).
      </p>

      <p>Mais detalhes na <Link href="/privacidade">Política de Privacidade</Link>.</p>
    </LegalPage>
  );
}
