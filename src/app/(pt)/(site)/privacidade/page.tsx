import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";
import { LEGAL } from "@/lib/legal";
import { X_ENABLED, networksText } from "@/lib/features";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Política de Privacidade",
  description: "Como o Postador.site coleta, usa e protege seus dados e os das redes sociais conectadas, conforme a LGPD.",
  path: "/privacidade",
});

export default function Privacidade() {
  const mail = <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>;
  return (
    <LegalPage title="Política de Privacidade">
      <p>
        Esta política explica como o {LEGAL.product} ({LEGAL.site}) coleta, usa, guarda e apaga dados pessoais,
        em conformidade com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018, “LGPD”). O responsável pelo
        tratamento (controlador) é {LEGAL.controller}, que pode ser contatado em {mail}.
      </p>

      <h2>1. O que o Postador.site faz</h2>
      <p>
        O {LEGAL.product} permite que você conecte suas contas de redes sociais ({networksText()})
        e publique ou agende fotos e vídeos com legenda nelas, a partir de um painel único. Só publicamos o que
        você mesmo enviar e mandar publicar, nas contas que você escolher.
      </p>

      <h2>2. Dados que coletamos</h2>
      <ul>
        <li><strong>Cadastro:</strong> nome, e-mail e senha (guardada apenas como hash). Se você entrar com o Google, recebemos nome, e-mail e foto de perfil.</li>
        <li><strong>Contas de redes sociais conectadas:</strong> ao autorizar uma rede, recebemos dela o identificador da conta, o nome de exibição ou usuário e os tokens de acesso necessários para publicar. Exemplos: no TikTok, o identificador (open_id) e o nome de exibição (escopo <code>user.info.basic</code>) e a permissão de publicar (<code>video.publish</code>); na Meta, as Páginas do Facebook e as contas profissionais do Instagram que você administra; no Threads, o identificador e o nome de usuário (<code>threads_basic</code>) e a permissão de publicar (<code>threads_content_publish</code>); no YouTube, o identificador e o nome do canal (<code>youtube.readonly</code>) e a permissão de enviar vídeos (<code>youtube.upload</code>); no Pinterest, o identificador e o nome de usuário (<code>user_accounts:read</code>), a lista das suas pastas (<code>boards:read</code>) e a permissão de criar pins e pastas (<code>pins:write</code>, <code>boards:write</code>); no Bluesky, o identificador (DID), o usuário e o servidor da conta. A senha de app do Bluesky é usada só para abrir a sessão e <strong>não é guardada</strong>{X_ENABLED ? "; no X, seu identificador e nome de usuário" : ""}.</li>
        <li><strong>Métricas das suas publicações e contas (Insights):</strong> para mostrar o desempenho na seção Insights, lemos periodicamente das redes conectadas números como seguidores, visualizações, alcance, curtidas, comentários, compartilhamentos, salvamentos e cliques das publicações feitas pelo Postador. Usamos só as permissões de leitura de cada rede: no Facebook, <code>pages_read_engagement</code> e <code>read_insights</code>; no Instagram, <code>instagram_basic</code> e <code>instagram_manage_insights</code>; no Threads, <code>threads_manage_insights</code>; no TikTok, <code>video.list</code> e <code>user.info.stats</code>; no YouTube, <code>youtube.readonly</code>; no Pinterest, <code>pins:read</code> e <code>user_accounts:read</code>; no Bluesky, dados públicos. As permissões de métricas só são pedidas quando a rede as libera para o Postador. Esses números ficam guardados enquanto a conta estiver conectada e são apagados ao desconectá-la.</li>
        <li><strong>Conteúdo:</strong> as fotos, vídeos e legendas que você envia e a data de agendamento.</li>
        <li><strong>Resultado das publicações:</strong> situação (agendada, publicada, com erro), identificador do post criado na rede e mensagens de erro.</li>
        <li><strong>Pagamento:</strong> se você assinar um plano pago, o pagamento é feito no Mercado Pago. Recebemos apenas o status da assinatura e as datas de cobrança. <strong>Não recebemos nem guardamos dados de cartão.</strong></li>
        <li><strong>Programa de afiliados:</strong> de quem participa, guardamos nome, e-mail, CPF ou CNPJ e chave Pix (os dois últimos criptografados), para pagar as comissões. De quem cria a conta por um link de afiliado, guardamos qual afiliado indicou e os valores e datas dos pagamentos do plano. O afiliado vê só o começo do nome, a data do cadastro e a situação da comissão. Os registros de pagamento podem ser mantidos depois da exclusão da conta, pelo prazo que a lei exigir.</li>
        <li><strong>Suporte:</strong> quando você fala com a gente pelo site, pelo painel ou por e-mail, guardamos seu nome, e-mail, WhatsApp (se informar), a mensagem e nossas respostas, para atender o pedido.</li>
        <li><strong>Dados técnicos:</strong> endereço IP e navegador associados à sua sessão de login, para segurança.</li>
        <li><strong>Estatísticas de uso:</strong> páginas visitadas, cliques, rolagem, tipo de aparelho e navegador, região aproximada e um identificador do navegador ou aparelho guardado em cookie, coletados pelo Google Analytics no site, no painel e nos aplicativos.</li>
      </ul>
      <p>Não lemos suas mensagens, não acessamos sua lista de seguidores e não coletamos dados de outras pessoas nas redes.</p>

      <h2>3. Para que usamos os dados e base legal</h2>
      <ul>
        <li>Criar e manter sua conta e publicar o conteúdo que você pedir: <em>execução de contrato</em> (art. 7º, V, LGPD).</li>
        <li>Cobrar a assinatura e cumprir obrigações fiscais: <em>execução de contrato</em> e <em>obrigação legal</em> (art. 7º, II e V).</li>
        <li>Segurança, prevenção de fraude e suporte: <em>legítimo interesse</em> (art. 7º, IX).</li>
        <li>Entender como o {LEGAL.product} é usado e melhorar o serviço: <em>legítimo interesse</em> (art. 7º, IX).</li>
        <li>Enviar avisos sobre a sua conta (por exemplo, falha numa publicação ou cobrança).</li>
      </ul>
      <p>Não vendemos seus dados e não os usamos para publicidade nem para treinar modelos de inteligência artificial.</p>

      <h2>4. Como os dados das redes sociais são tratados</h2>
      <ul>
        <li>Os tokens de acesso das redes ficam guardados <strong>criptografados</strong> (AES-256) no nosso servidor e só são usados para publicar o que você agendou.</li>
        <li>Fotos e vídeos são guardados só até serem publicados e <strong>apagados do nosso servidor depois da publicação</strong> em todas as redes escolhidas. Para o seu histórico em Publicações, guardamos só uma miniatura pequena (imagem de até 320 pixels da foto ou do primeiro quadro do vídeo), apagada junto com a conta. Enquanto aguardam, ficam num endereço com nome aleatório, necessário para que Instagram, Threads, Pinterest e TikTok baixem a mídia.</li>
        <li>O uso de dados recebidos das APIs das redes ({networksText()}) segue também os termos e políticas dessas plataformas.</li>
        <li>
          <strong>YouTube e Google:</strong> veja a seção 5 abaixo, que explica em detalhe como tratamos os dados recebidos das APIs do Google.
        </li>
        <li>Você pode desconectar uma rede a qualquer momento no painel; os tokens dela são apagados. Também pode revogar o acesso nas configurações da própria rede.</li>
      </ul>

      <h2>5. Dados do Google (YouTube)</h2>
      <p>
        O {LEGAL.product} usa os Serviços de API do YouTube. Ao conectar um canal, você concorda com os{" "}
        <a href="https://www.youtube.com/t/terms" target="_blank" rel="noreferrer">Termos de Serviço do YouTube</a>, e os dados são tratados também conforme a{" "}
        <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">Política de Privacidade do Google</a>.
      </p>
      <ul>
        <li>
          <strong>Quais dados do Google acessamos e para quê:</strong> com o escopo <code>youtube.readonly</code>, lemos só o identificador e o nome do
          seu canal, para mostrar no painel qual canal está conectado e para você escolhê-lo ao publicar. Com o escopo <code>youtube.upload</code>, enviamos
          ao seu canal os vídeos que você mesmo escolheu publicar, com o título e a descrição que você escreveu, na data que você agendou. Não lemos,
          alteramos nem apagamos outros vídeos, comentários, inscritos ou dados do seu canal. Se você entrar no {LEGAL.product} com o Google, recebemos
          apenas nome, e-mail e foto de perfil, para criar e identificar sua conta.
        </li>
        <li>
          <strong>YouTube, IA e MCP:</strong> o YouTube <strong>não faz parte</strong> do servidor MCP do {LEGAL.product}. Assistentes de IA e
          automações conectados por MCP (como ChatGPT, Claude, Cursor ou n8n) não leem dados do YouTube e não enviam, editam, agendam, cancelam ou
          respondem nada no YouTube. O {LEGAL.product} também não oferece nenhuma API ou serviço que dê acesso a dados ou funções do YouTube a
          terceiros. A sugestão de legenda com IA é opcional, usa só o texto que você escreveu e nunca recebe dados do YouTube; você revisa e edita o
          título e a descrição, e nada é enviado ao YouTube sem que você mesmo escolha o canal, o vídeo e confirme o agendamento no painel.
        </li>
        <li>
          <strong>Compartilhamento:</strong> <strong>não vendemos, não transferimos e não compartilhamos dados recebidos das APIs do Google com terceiros</strong>,
          nem de forma agregada ou anônima. Eles ficam apenas nos servidores que contratamos para rodar o {LEGAL.product} (hospedagem e armazenamento
          de arquivos), que só os guardam para nós. Dados do Google <strong>nunca são enviados a provedores de inteligência artificial</strong>{" "}
          (como Anthropic ou fal.ai) e não são usados para publicidade, perfis de anúncio, pesquisa de mercado, análise de crédito nem para
          desenvolver ou treinar modelos de IA. Só os divulgaríamos se a lei ou uma ordem judicial exigisse.
        </li>
        <li>
          <strong>Proteção:</strong> toda comunicação usa HTTPS (TLS). Os tokens de acesso do Google ficam guardados criptografados com AES-256 no nosso banco
          de dados, que não fica exposto à internet, e só são usados pelo sistema para publicar o que você agendou. O acesso aos servidores é restrito ao
          responsável pelo {LEGAL.product}, e o banco tem cópias de segurança diárias.
        </li>
        <li>
          <strong>Por quanto tempo guardamos:</strong> o identificador, o nome do canal e os tokens ficam guardados enquanto o canal estiver conectado.
          Os vídeos são apagados dos nossos servidores logo depois de enviados ao YouTube (fica só uma miniatura pequena do primeiro quadro, no seu histórico). O histórico das publicações no YouTube (situação e link do vídeo)
          fica enquanto o canal estiver conectado. Quando você desconecta o canal, exclui sua conta ou pede a exclusão dos seus dados, apagamos todos os
          dados recebidos do YouTube o quanto antes e <strong>em no máximo 7 dias corridos</strong>.
        </li>
        <li>
          <strong>Como revogar e apagar:</strong> no painel, abra <em>Contas</em> e clique em <em>Desconectar</em> no canal do YouTube: os tokens, os dados do
          canal e o histórico das publicações nele são apagados na hora. Você também pode revogar o acesso a qualquer momento em{" "}
          <a href="https://myaccount.google.com/permissions" target="_blank" rel="noreferrer">myaccount.google.com/permissions</a>. Para apagar todos os
          seus dados, exclua sua conta ou escreva para {mail} (veja <Link href="/exclusao-de-dados">como excluir seus dados</Link>); apagamos em até 7 dias corridos.
        </li>
        <li>
          O uso e a transferência de informações recebidas das APIs do Google para qualquer outro aplicativo seguem a{" "}
          <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer">Política de Dados do Usuário dos Serviços de API do Google</a>,
          incluindo os requisitos de Uso Limitado.
        </li>
      </ul>

      <h2>6. Com quem compartilhamos</h2>
      <ul>
        <li><strong>Redes sociais</strong> ({networksText()}): recebem o conteúdo que você mandou publicar nelas.</li>
        <li><strong>Mercado Pago:</strong> processa os pagamentos das assinaturas.</li>
        <li><strong>Brevo:</strong> envia os e-mails da conta (boas-vindas, recuperação de senha e avisos do plano) e as respostas do suporte, e guarda seu nome, e-mail e tipo de plano para isso.</li>
        <li><strong>Cloudflare:</strong> recebe os e-mails enviados para o nosso endereço de contato e os encaminha para nós.</li>
        <li><strong>Anthropic (Claude):</strong> quando você usa o assistente de legendas com IA, o texto que você escreve (descrição ou legenda) é enviado à API da Claude só para gerar a resposta. Não enviamos fotos, vídeos nem dados das suas contas nas redes.</li>
        <li><strong>fal.ai:</strong> quando você usa o estúdio de IA para criar imagens ou vídeos, a descrição que você escreve é enviada à API do fal.ai só para gerar a criação. Não enviamos dados das suas contas nas redes nem dados recebidos do YouTube.</li>
        <li><strong>Canva:</strong> quando você usa o botão Editar no Canva, a foto da publicação é enviada à sua própria conta do Canva para você editar, e a imagem pronta volta para o Postador. A conexão com o Canva é autorizada por você, fica guardada de forma criptografada e pode ser desfeita em Meus dados.</li>
        <li><strong>Google (Analytics e Tag Manager):</strong> recebe as estatísticas de uso descritas na seção 2, para medir visitas e uso. Não enviamos a ele suas publicações nem os tokens das suas redes.</li>
        <li><strong>Provedores de hospedagem e armazenamento</strong> (servidores onde o sistema e os arquivos ficam), só para guardar os dados para nós.</li>
        <li>Autoridades, quando exigido por lei ou ordem judicial.</li>
      </ul>
      <p>Alguns desses fornecedores podem tratar dados fora do Brasil, sempre com as garantias previstas na LGPD.</p>

      <h2>7. Por quanto tempo guardamos</h2>
      <ul>
        <li>Mídias: até a publicação (ou até você cancelar o agendamento).</li>
        <li>Tokens das redes: enquanto a conta estiver conectada.</li>
        <li>Dados da conta e histórico de publicações: enquanto sua conta existir.</li>
        <li>Registros de pagamento: pelo prazo exigido pela legislação fiscal.</li>
      </ul>
      <p>
        Ao excluir sua conta ou pedir a exclusão dos seus dados, apagamos seus dados, inclusive todos os dados recebidos do YouTube e das demais redes,
        o quanto antes e em até 7 dias corridos, exceto o que a lei nos obrigar a manter (como registros fiscais de pagamentos).
      </p>

      <h2>8. Seus direitos</h2>
      <p>
        Pela LGPD, você pode pedir confirmação e acesso aos seus dados, correção, portabilidade, anonimização,
        exclusão, informação sobre compartilhamento e revogação do consentimento. Basta escrever para {mail}.
        Respondemos em até 15 dias. Veja também como <Link href="/exclusao-de-dados">excluir seus dados</Link>.
        Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).
      </p>

      <h2>9. Segurança</h2>
      <p>
        Usamos conexão HTTPS, senhas com hash, tokens criptografados e acesso restrito ao servidor. Nenhum sistema
        é 100% seguro; se houver um incidente relevante, avisaremos você e a ANPD como a lei exige.
      </p>

      <h2>10. Cookies</h2>
      <p>Usamos três tipos de cookies:</p>
      <ul>
        <li><strong>Necessários:</strong> mantêm você logado e protegem o login nas redes sociais.</li>
        <li><strong>Indicação:</strong> se você chegar pelo link de um afiliado, um cookie guarda por 60 dias quem indicou, para o afiliado receber a comissão.</li>
        <li><strong>Estatísticas:</strong> os do Google Analytics (como <code>_ga</code>), que mostram como o site, o painel e os aplicativos são usados.</li>
      </ul>
      <p>
        Não usamos cookies de publicidade. Você pode apagar ou bloquear os cookies nas configurações do navegador ou instalar o{" "}
        <a href="https://tools.google.com/dlpage/gaoptout" target="_blank" rel="noreferrer">complemento do Google que desativa o Analytics</a>.
        Sem os cookies necessários, o login não funciona.
      </p>

      <h2>11. Crianças</h2>
      <p>O {LEGAL.product} não é destinado a menores de 18 anos.</p>

      <h2>12. Mudanças nesta política</h2>
      <p>Podemos atualizar esta política. Mudanças importantes serão avisadas por e-mail ou no painel.</p>

      <p>Dúvidas: {mail}. Leia também os <Link href="/termos">Termos de Serviço</Link>.</p>
    </LegalPage>
  );
}
