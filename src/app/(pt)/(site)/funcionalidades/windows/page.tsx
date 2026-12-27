import { FeaturePage } from "@/components/site/features/FeaturePage";
import { SameAccountVisual, ShortcutVisual, WindowsHero } from "@/components/site/features/visuals/windows";
import { WindowsDownload } from "@/components/site/WindowsDownload";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "App para Windows",
  description: "Instale o Postador.site no seu computador com Windows: abre direto na tela de entrar e mostra o seu painel para agendar posts nas redes sociais.",
  path: "/funcionalidades/windows",
});

export default function WindowsPage() {
  return (
    <FeaturePage
      slug="windows"
      eyebrow="Postador.site para Windows"
      title={<>O Postador.site no seu computador, <span className="text-brand-light">a um clique.</span></>}
      lead="Instale o app no Windows e abra o Postador.site direto da área de trabalho ou da barra de tarefas. Ele abre na tela de entrar e, depois, mostra o seu painel de sempre."
      action={<WindowsDownload />}
      hero={<WindowsHero />}
      blocks={[
        {
          kicker: "Sempre à mão",
          title: "Um ícone na área de trabalho",
          text: "Nada de procurar a aba certa no navegador. O Postador.site fica com ícone próprio, em janela própria, e pode ser fixado na barra de tarefas.",
          bullets: ["Atalho na área de trabalho e no menu Iniciar", "Janela só do Postador.site, sem distrações", "Continua logado quando você abre de novo"],
          visual: <ShortcutVisual />,
        },
        {
          kicker: "A mesma conta",
          title: "O mesmo painel do site, sempre atualizado",
          text: "O app mostra o mesmo painel que você usa no navegador, com as suas empresas, redes e publicações. As novidades do Postador.site aparecem nele na hora, sem reinstalar.",
          bullets: ["Agende, edite e acompanhe as publicações", "Funções de IA, calendário, insights e post-its", "Links para as redes abrem no seu navegador"],
          visual: <SameAccountVisual />,
        },
      ]}
      steps={[
        { t: "Baixe o instalador", d: "Clique em “Baixar para Windows” e abra o arquivo Postador-Setup.exe." },
        { t: "Instale", d: "Siga as telas do instalador. No fim, o atalho do Postador.site aparece na área de trabalho." },
        { t: "Entre na sua conta", d: "Abra o app e entre com o seu e-mail e senha, ou crie a sua conta grátis ali mesmo." },
      ]}
      faq={[
        { q: "O app é pago?", a: "Não. O app é grátis e usa a mesma conta e o mesmo plano do site." },
        { q: "Quais versões do Windows funcionam?", a: "Windows 10 e Windows 11, de 64 bits." },
        { q: "O Windows mostrou um aviso azul ao abrir o instalador. É seguro?", a: "Sim. O aviso do SmartScreen aparece para apps novos que ainda não têm muitos downloads. Clique em “Mais informações” e depois em “Executar assim mesmo”." },
        { q: "Preciso atualizar o app?", a: "Quase nunca. O painel vem direto do Postador.site, então as novidades aparecem sozinhas. Quando houver uma versão nova do instalador, avisamos no site." },
        { q: "Tem para Mac ou celular?", a: "Por enquanto, só para Windows. No Mac e no celular, use o Postador.site pelo navegador." },
      ]}
      closing="Deixe o Postador.site a um clique de distância."
    />
  );
}
