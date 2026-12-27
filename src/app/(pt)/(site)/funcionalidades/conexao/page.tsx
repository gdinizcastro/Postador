import { FeaturePage } from "@/components/site/features/FeaturePage";
import { ConnectHero, ManyAccountsVisual, NoLoginVisual, SecurityVisual, StepsVisual } from "@/components/site/features/visuals/conexao";
import { ACTIVE_PLATFORMS, networksText } from "@/lib/features";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Conecte suas redes sociais com segurança",
  description: `Conecte ${networksText()} em poucos cliques, pelo login oficial de cada rede. Conectou uma vez, publica sem precisar entrar de novo.`,
  path: "/funcionalidades/conexao",
});

export default function ConexaoPage() {
  return (
    <FeaturePage
      slug="conexao"
      eyebrow="Conexão com as redes"
      title={<>Conecte uma vez. <span className="text-brand-light">Publique sempre.</span></>}
      lead={`${networksText()}: conecte cada rede em poucos cliques e pare de entrar e sair de conta toda hora. O Postador.site cuida do resto, com segurança.`}
      hero={<ConnectHero platforms={ACTIVE_PLATFORMS} />}
      blocks={[
        {
          kicker: "Fácil de conectar",
          title: "Poucos cliques por rede",
          text: "Clique em “Conectar”, entre na página oficial da rede e autorize. Pronto: a conta aparece no painel e já pode receber posts.",
          bullets: ["Sem configuração técnica", "Escolha quais Páginas e perfis quer usar"],
          visual: <StepsVisual />,
        },
        {
          kicker: "Sem login toda hora",
          title: "Chega de entrar em cada rede para postar",
          text: "Depois de conectada, a conta fica disponível no Postador.site. Você agenda tudo de um lugar só e os posts saem na hora marcada, sem precisar abrir o app de cada rede nem digitar senha de novo.",
          bullets: ["Os posts saem mesmo com o computador desligado", "Se uma rede pedir para reconectar, avisamos na hora"],
          visual: <NoLoginVisual />,
        },
        {
          kicker: "Segurança",
          title: "Suas contas protegidas",
          text: "O Postador.site usa as APIs oficiais de cada rede. Você entra direto na página da rede, então nunca passamos a sua senha. As autorizações ficam guardadas criptografadas no nosso servidor.",
          bullets: ["APIs oficiais, aprovadas pelas próprias redes", "Só pedimos as permissões necessárias para publicar", "Desconecte quando quiser"],
          visual: <SecurityVisual />,
        },
        {
          kicker: "Várias contas",
          title: "Cada empresa com as próprias contas",
          text: "Cuida de mais de uma marca? Cada empresa tem as suas próprias contas conectadas, sem misturar nada.",
          visual: <ManyAccountsVisual />,
        },
      ]}
      steps={[
        { t: "Abra a tela Contas", d: "Ela fica no menu do painel, na empresa que você escolher." },
        { t: "Clique em Conectar", d: "Entre na página oficial da rede e autorize o Postador.site." },
        { t: "Pronto para publicar", d: "A conta já aparece na hora de criar um post." },
      ]}
      faq={[
        { q: "Quais redes posso conectar?", a: `Hoje: ${networksText()}.` },
        { q: "O Postador.site vê ou guarda a minha senha?", a: "Não. O login é feito na página oficial de cada rede, que só entrega ao Postador.site uma autorização para publicar. No Bluesky, você usa uma senha de app, criada só para isso, que pode ser apagada quando quiser." },
        { q: "Preciso conectar de novo de tempos em tempos?", a: "Normalmente não. Algumas redes podem pedir uma nova autorização, por exemplo depois de você trocar a senha. Quando isso acontece, o Postador.site avisa e é só clicar em Reconectar." },
        { q: "Que tipo de conta do Instagram eu preciso?", a: "Uma conta Profissional (Comercial ou Criador de conteúdo) ligada a uma Página do Facebook. É uma exigência da própria Meta para publicar por aplicativos." },
        { q: "Como desconecto uma conta?", a: "Na tela Contas, clique em Desconectar. Você também pode tirar o acesso pelas configurações da própria rede." },
      ]}
      closing="Conecte suas redes em minutos."
    />
  );
}
