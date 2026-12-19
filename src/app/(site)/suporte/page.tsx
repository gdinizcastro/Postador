import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";
import { LEGAL } from "@/lib/legal";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Suporte",
  description: "Fale com o suporte do Postador.site e veja respostas rápidas sobre contas, redes sociais, planos e a integração com o Canva.",
  path: "/suporte",
});

// Página de suporte (o Canva exige um link de suporte próprio, separado da página inicial).
export default function Suporte() {
  const mail = (subject: string) => <a href={`mailto:${LEGAL.contactEmail}?subject=${encodeURIComponent(subject)}`}>{LEGAL.contactEmail}</a>;
  return (
    <LegalPage title="Suporte">
      <p>
        Precisa de ajuda com o {LEGAL.product}? Escreva para {mail("Suporte")} contando o que aconteceu, o e-mail da sua
        conta e, se puder, um print da tela. Respondemos em até 2 dias úteis.
      </p>
      <p>
        Dentro do painel, você também pode usar <strong>Minha conta › Reportar um problema</strong>: a mensagem já chega com
        os dados da sua conta.
      </p>

      <h2>Respostas rápidas</h2>
      <ul>
        <li><strong>Esqueci a senha:</strong> use <Link href="/esqueci-senha">Esqueci minha senha</Link> na tela de entrar.</li>
        <li><strong>Uma rede social parou de publicar:</strong> em <strong>Contas</strong>, clique em reconectar na conta com aviso.</li>
        <li><strong>Planos, cobrança e cancelamento:</strong> veja <Link href="/precos">Planos</Link> ou, no painel, <strong>Plano</strong>.</li>
        <li><strong>Apagar meus dados:</strong> veja <Link href="/exclusao-de-dados">Exclusão de dados</Link>.</li>
      </ul>

      <h2>Canva</h2>
      <p>
        Com o plano Pro + IA ou Agência, você edita as imagens dos posts no Canva e a arte pronta volta sozinha para o
        post. <Link href="/funcionalidades/canva">Veja como funciona</Link>.
      </p>
      <ul>
        <li><strong>Conectar:</strong> no painel, abra <strong>Minha conta</strong> e clique em <strong>Conectar o Canva</strong>.</li>
        <li><strong>Usar:</strong> em <strong>Nova publicação</strong>, clique em <strong>Editar no Canva</strong> (com foto) ou <strong>Criar no Canva</strong> (sem foto). No Canva, clique em <strong>Voltar para Postador</strong> quando terminar.</li>
        <li><strong>A imagem não voltou:</strong> abra o post de novo e clique em <strong>Editar no Canva</strong> para reabrir o mesmo design; ao voltar, a imagem é exportada outra vez.</li>
        <li><strong>Desconectar:</strong> em <strong>Minha conta</strong>, clique em <strong>Desconectar o Canva</strong>. O acesso é revogado e os tokens são apagados na hora.</li>
      </ul>

      <h2 lang="en">Support in English</h2>
      <p lang="en">
        Need help with {LEGAL.product}, including the Canva integration? Email {mail("Support")} with a short
        description of the problem and the email of your account. We reply within 2 business days.
      </p>
    </LegalPage>
  );
}
