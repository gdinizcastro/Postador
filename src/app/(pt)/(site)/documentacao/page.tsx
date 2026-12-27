import Link from "next/link";
import { AppIcon } from "@/components/Logo";
import { WINDOWS_APP } from "@/lib/desktop";
import { LEGAL, YOUTUBE_AI_NOTE } from "@/lib/legal";
import { API_LAUNCHED, API_PENDING_REVIEW, API_PLATFORMS } from "@/lib/api/shared";
import { networksText, X_ENABLED } from "@/lib/features";
import { WORDPRESS_PLUGIN } from "@/lib/wordpress";
import { X_PACK } from "@/lib/x-credits-pack";
import { formatCredits, X_LINK_POST_CREDITS, X_POST_CREDITS } from "@/lib/x-credits-shared";
import type { PlanTier } from "@/generated/prisma/enums";
import { AGENCY_ENABLED, FREE_LIMITS, FREE_SUMMARY, type PlanLimits, TIER_ORDER, TIERS, TRIAL_DAYS, TRIALS, YEARLY_MONTHS_CHARGED, formatBRL } from "@/lib/plans";
import { ROLE_HELP, ROLE_LABEL } from "@/lib/team-shared";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Documentação",
  description:
    "Como o Postador.site funciona por dentro: publicação e agendamento nas redes, formatos, limites de cada rede, planos, IA, MCP, equipe, aprovação, segurança e privacidade.",
  path: "/documentacao",
});

// Documentação pública do Postador.site: cada função do site, com os dados técnicos que interessam a quem usa
// (limites, formatos, prazos, segurança). Não colocar aqui nada de infraestrutura privada (servidores, IPs,
// chaves, nomes de máquinas, painéis internos). Números de planos vêm de src/lib/plans.ts para não ficarem velhos.

const SECTIONS = [
  ["visao-geral", "Visão geral"],
  ["conta", "Conta e acesso"],
  ["empresas", "Empresas"],
  ["conexao", "Conexão das redes"],
  ["publicar", "Publicar e agendar"],
  ["redes", "Detalhes por rede"],
  ["fila", "Fila, tentativas e erros"],
  ["midias", "Mídias e armazenamento"],
  ["calendario", "Calendário e publicações"],
  ["ideias", "Mural de ideias (post-its)"],
  ["ia", "Funções de IA"],
  ["canva", "Canva"],
  ["insights", "Insights"],
  ["mcp", "Servidor MCP"],
  ...(API_LAUNCHED ? [["api", "API"] as const, ["wordpress", "Plugin para WordPress"] as const] : []),
  ["equipe", "Equipe e aprovação"],
  ["windows", "App para Windows"],
  ["planos", "Planos, teste e pagamento"],
  ["seguranca", "Segurança"],
  ["privacidade", "Privacidade e dados"],
  ["tecnologia", "Tecnologia usada"],
] as const;

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const lim = (n: number) => (n === Infinity ? "ilimitado" : n === 0 ? "—" : String(n));

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

const API_CALLS = [
  ["GET /me", "Plano, limites, posts do mês já usados e quantos agendamentos estão na fila."],
  ["GET /companies", "Suas empresas, com o id de cada uma."],
  ["GET /companies/{id}/accounts", "Contas de redes conectadas na empresa. needs_reconnect = a conta precisa ser reconectada no painel."],
  ["POST /media", "Envia uma foto ou um vídeo e devolve o id. Mande {\"url\": \"https://…\"} em JSON ou o arquivo no corpo, com o Content-Type dele (image/jpeg, image/png, video/mp4, video/quicktime ou video/webm)."],
  ["POST /posts", "Agenda ou publica agora."],
  ["GET /posts", "Lista as publicações. Filtros: company_id, status, from, to, limit (até 100) e cursor (o next_cursor da página anterior)."],
  ["GET /posts/{id}", "Mostra o andamento e o link do post em cada rede."],
  ["PATCH /posts/{id}", "Troca caption e/ou scheduled_at de um post que ainda não saiu."],
  ["DELETE /posts/{id}", "Cancela um post que ainda não saiu em nenhuma rede."],
  ["POST /posts/{id}/retry", "Tenta de novo só as redes que deram erro."],
];

const API_FIELDS = [
  ["company_id", "Obrigatório. A empresa."],
  ["media_id", "Obrigatório. O id devolvido por POST /media. Arquivo que não vira post é apagado depois de 24 horas."],
  ["account_ids", "Obrigatório. Lista de contas da empresa."],
  ["caption", "Obrigatório. A legenda."],
  ["scheduled_at", "Data e hora em ISO 8601, ex.: 2027-01-20T18:30. Sem fuso, vale o horário de Brasília. Sem este campo, publica agora."],
  ["captions", "Legenda diferente por conta: {\"id_da_conta\": \"texto\"}."],
  ["facebook_format, instagram_format", "feed, reels ou story."],
];

const API_ERRORS = [
  ["400", "invalid_request: campo faltando, com nome errado ou data no passado."],
  ["401", "unauthorized: chave ausente, inválida ou apagada."],
  ["403", "plan_required, forbidden, read_only ou suspended: o plano, a pessoa que criou a chave ou a própria chave não permite."],
  ["404", "not_found: não existe ou a chave não tem acesso."],
  ["409", "idempotency_conflict, in_progress ou post_canceled: a Idempotency-Key já foi usada em outro pedido, ainda está sendo processada ou o post foi cancelado."],
  ["413 e 415", "too_large ou unsupported_media: arquivo grande demais ou de um tipo que não aceitamos."],
  ["422", "post_rejected, limit_reached, network_unavailable ou download_failed: o pedido está certo, mas uma regra do post, do plano ou da rede impede."],
  ["429", "rate_limited, monthly_limit ou media_limit: limite atingido. Nos limites por minuto e de arquivos, o cabeçalho Retry-After diz quantos segundos esperar."],
];

function WordPressSection() {
  return (
    <Section id="wordpress" title="Plugin para WordPress">
      <p>
        Publique no seu site em WordPress e o post vai para as suas redes, com a imagem, a legenda e o link.
        Baixe o <a href={WORDPRESS_PLUGIN.href} download>plugin do Postador.site</a> (versão {WORDPRESS_PLUGIN.version}, para WordPress 6.2 ou mais novo).
      </p>
      <h3>Instalar</h3>
      <ol className="passos">
        <li>No WordPress, abra Plugins › Adicionar novo › Enviar plugin, escolha o arquivo .zip e ative.</li>
        <li>No Postador.site, crie uma chave em <Link href="/app/api">API do Postador.site</Link>, sem marcar “Só leitura”.</li>
        <li>No WordPress, abra Configurações › Postador, cole a chave e escolha a empresa e as contas.</li>
      </ol>
      <h3>Como funciona</h3>
      <ul>
        <li><strong>Em cada post</strong>: marque se ele vai para as redes, escolha as contas, a legenda e a data. Também dá para ligar o envio automático de todo post novo.</li>
        <li><strong>Legenda</strong>: um modelo com título, resumo, link e hashtags (as tags do post). Onde o texto não couber, o plugin encurta e mantém o link.</li>
        <li><strong>Imagem</strong>: a destacada, a primeira do texto ou uma imagem padrão. Sem imagem, o post não é enviado.</li>
        <li><strong>Andamento</strong>: o próprio post mostra o que saiu em cada rede, com o link ou o motivo do erro.</li>
        <li><strong>Tirou o post do ar?</strong> O que ainda estava agendado nas redes é cancelado.</li>
        <li><strong>Limites e redes</strong>: valem os mesmos da <a href="#api">API</a>. No TikTok, você confirma cada post no painel.</li>
      </ul>
    </Section>
  );
}

function ApiSection() {
  const pre = "mb-4 overflow-x-auto rounded-xl bg-night p-4 text-xs leading-relaxed text-white/90 [&_code]:bg-transparent [&_code]:p-0";
  const n = (v: number) => v.toLocaleString("pt-BR");
  const apiPlans = [FREE_LIMITS, { ...TRIALS.PRO, label: "Teste grátis" }, TIERS.PRO, TIERS.PRO_AI, ...(AGENCY_ENABLED ? [TIERS.AGENCY] : [])];
  const table = (head: [string, string], rows: string[][]) => (
    <table>
      <thead><tr><th>{head[0]}</th><th>{head[1]}</th></tr></thead>
      <tbody>{rows.map(([a, b]) => <tr key={a}><td><code>{a}</code></td><td>{b}</td></tr>)}</tbody>
    </table>
  );
  return (
    <Section id="api" title="API">
      <p>
        Com a API, a sua loja, site ou sistema publica nas suas contas sem ninguém abrir o painel. Ela faz parte do {TIERS.PRO_AI.label}
        {AGENCY_ENABLED && <> e do {TIERS.AGENCY.label}</>}, inclusive no teste grátis. Endereço: <code>{LEGAL.site}/api/v1</code>.
      </p>
      <h3>Chave</h3>
      <p>
        Crie a chave em <Link href="/app/api">API do Postador.site</Link>, no painel, e envie em todas as chamadas no cabeçalho{" "}
        <code>Authorization: Bearer pak_…</code>. Ela aparece uma vez só. Você pode limitar a chave a uma empresa ou só à leitura, e apagar quando quiser.
        Use a chave só no seu servidor, nunca em uma página ou aplicativo que outras pessoas abrem.
      </p>
      <h3>Publicar em dois passos</h3>
      <pre className={pre}><code>{`curl ${LEGAL.site}/api/v1/media \\
  -H "Authorization: Bearer pak_SUA_CHAVE" \\
  -H "Content-Type: application/json" \\
  -d '{"url": "https://seusite.com.br/foto.jpg"}'

curl ${LEGAL.site}/api/v1/posts \\
  -H "Authorization: Bearer pak_SUA_CHAVE" \\
  -H "Content-Type: application/json" \\
  -H "Idempotency-Key: pedido-123" \\
  -d '{
    "company_id": "ID_DA_EMPRESA",
    "media_id": "ID_DO_PRIMEIRO_PASSO",
    "account_ids": ["ID_DA_CONTA"],
    "caption": "Promoção de hoje!",
    "scheduled_at": "2027-01-20T18:30"
  }'`}</code></pre>
      <p>
        Mande uma <code>Idempotency-Key</code> diferente para cada post. Se a conexão cair e o seu sistema repetir o mesmo pedido com a mesma chave,
        ele recebe o post que já existe, em vez de publicar duas vezes.
      </p>
      <h3>Chamadas</h3>
      {table(["Chamada", "O que faz"], API_CALLS)}
      <h3>Campos de POST /posts</h3>
      {table(["Campo", "Uso"], API_FIELDS)}
      <h3>Status do post</h3>
      <p>
        <code>scheduled</code> (agendado), <code>publishing</code> (saindo), <code>published</code> (saiu em todas as redes), <code>partial</code> (saiu em
        parte delas), <code>failed</code> (erro) e <code>awaiting_confirmation</code> (só falta confirmar o TikTok). Cada rede tem o próprio status, link e motivo do erro em <code>targets</code>.
      </p>
      <h3>TikTok</h3>
      <p>
        O TikTok exige que você veja o post antes de cada envio. A resposta traz <code>confirm_url</code>: abra o link, veja a prévia, escolha quem pode ver e confirme.
        As outras redes do mesmo post saem na hora marcada.
      </p>
      <h3>Erros</h3>
      <p>Todo erro vem como <code>{`{"error": {"code": "…", "message": "…"}}`}</code>, com a mensagem em português.</p>
      {table(["HTTP", "Códigos"], API_ERRORS)}
      <h3>Limites</h3>
      <ul>
        {apiPlans.map((p) => <li key={p.label}>{p.label}: {n(p.apiPostsPerMonth)} posts por mês e {p.automationRequestsPerMinute} chamadas por minuto.</li>)}
        <li>Um post em várias redes conta uma vez. Cancelar não devolve o uso do mês.</li>
        <li>Valem também os limites do seu plano, como o tamanho do arquivo, e os de cada rede.</li>
      </ul>
      <h3>Redes</h3>
      <p>
        {networksText(API_PLATFORMS)}. YouTube{X_ENABLED ? " e X ficam" : " fica"} de fora por regra da própria rede: publique pelo painel.
        {API_PENDING_REVIEW.length > 0 && <> <strong>{networksText(API_PENDING_REVIEW)} ainda precisam aprovar o nosso app</strong>: até a aprovação, pode não ser possível conectar ou publicar nessas redes.</>}
      </p>
      <p>A API é para as contas das suas empresas ou das que você administra. As regras estão nos <Link href="/termos">Termos de Serviço</Link>.</p>
    </Section>
  );
}

type Column = { plan: PlanLimits; tier?: PlanTier };

export default function Documentacao() {
  const plans: Column[] = [{ plan: FREE_LIMITS }, ...TIER_ORDER.map((tier) => ({ plan: TIERS[tier], tier }))];
  const rows: [string, (c: Column) => string][] = [
    ["Preço mensal", ({ plan }) => brl(plan.priceBRL)],
    [`Preço anual (${YEARLY_MONTHS_CHARGED} mensalidades)`, ({ plan }) => brl(Math.round(plan.priceBRL * YEARLY_MONTHS_CHARGED * 100) / 100)],
    ["Teste grátis", ({ tier }) => (tier ? `${TRIAL_DAYS[tier]} dias` : "sem prazo")],
    ["Empresas (marcas)", ({ plan }) => lim(plan.maxCompanies)],
    ["Contas de redes", ({ plan }) => lim(plan.maxSocialAccounts)],
    ["Agendamentos ao mesmo tempo", ({ plan }) => lim(plan.maxScheduledAtOnce)],
    ["Tamanho máximo de arquivo", ({ plan }) => `${plan.maxUploadMB} MB`],
    ["Legendas e hashtags com IA / mês", ({ plan }) => lim(plan.aiCaptionsPerMonth)],
    ["Imagens com IA / mês", ({ plan }) => lim(plan.aiImagesPerMonth)],
    ["Vídeos com IA (8 s) / mês", ({ plan }) => lim(plan.aiVideosPerMonth)],
    ["Análises da concorrência / mês", ({ plan }) => lim(plan.aiAnalysesPerMonth)],
    ["Servidor MCP", ({ plan }) => (plan.mcp ? "sim" : "—")],
    ...(API_LAUNCHED ? [["Posts pela API / mês", ({ plan }) => (plan.apiPostsPerMonth ? plan.apiPostsPerMonth.toLocaleString("pt-BR") : "—")] as [string, (c: Column) => string]] : []),
    ["Canva", ({ plan }) => (plan.canva ? "sim" : "—")],
    ["Pessoas na equipe", ({ plan }) => lim(plan.maxTeamMembers)],
    ["Aprovação pelo cliente", ({ plan }) => (plan.approvals ? "sim" : "—")],
  ];

  return (
    <div className="mx-auto flex max-w-6xl gap-10 px-6 py-14">
      <aside className="hidden w-60 shrink-0 lg:block">
        <nav aria-label="Nesta página" className="sticky top-6 text-sm">
          <p className="mb-3 font-semibold text-ink">Nesta página</p>
          <ol className="space-y-1.5 border-l border-black/10 pl-4 text-black/60">
            {SECTIONS.map(([id, label]) => (
              <li key={id}><a href={`#${id}`} className="hover:text-brand">{label}</a></li>
            ))}
          </ol>
        </nav>
      </aside>

      <article className="min-w-0 flex-1 leading-relaxed text-black/80 [&_h2]:mt-12 [&_h2]:mb-3 [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:text-ink [&_h3]:mt-6 [&_h3]:mb-2 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-ink [&_p]:mb-4 [&_ul]:mb-4 [&_ul]:list-disc [&_ul]:pl-6 [&_ol.passos]:mb-4 [&_ol.passos]:list-decimal [&_ol.passos]:pl-6 [&_li]:mb-1.5 [&_a]:text-brand [&_a]:underline [&_code]:rounded [&_code]:bg-black/5 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-[0.9em] [&_table]:mb-6 [&_table]:w-full [&_table]:text-sm [&_th]:border-b [&_th]:border-black/15 [&_th]:py-2 [&_th]:pr-3 [&_th]:text-left [&_th]:font-semibold [&_th]:text-ink [&_td]:border-b [&_td]:border-black/5 [&_td]:py-2 [&_td]:pr-3 [&_td]:align-top">
        <div className="mb-6 flex items-center gap-3">
          <AppIcon size={72} />
          <span className="text-xl font-semibold text-ink">{LEGAL.product}</span>
        </div>
        <h1 className="text-4xl font-bold text-ink">Documentação</h1>
        <p className="mt-2 text-sm text-black/50">Como o {LEGAL.product} funciona, função por função. Atualizada em 26 de dezembro de 2026.</p>

        <details className="mt-6 rounded-xl border border-black/10 p-4 text-sm lg:hidden">
          <summary className="cursor-pointer font-semibold text-ink">Nesta página</summary>
          <ol className="mt-3 space-y-1.5 pl-1">
            {SECTIONS.map(([id, label]) => <li key={id}><a href={`#${id}`}>{label}</a></li>)}
          </ol>
        </details>

        <Section id="visao-geral" title="Visão geral">
          <p>
            O {LEGAL.product} é um painel brasileiro para <strong>publicar e agendar posts</strong> (foto, vídeo, Reels,
            Stories e Shorts) em várias redes sociais de uma vez: {networksText()}. Você envia o arquivo uma vez, escreve a
            legenda, escolhe as contas e a data, e o sistema publica em cada rede na hora marcada.
          </p>
          <p>A organização segue esta ordem:</p>
          <ul>
            <li><strong>Conta</strong>: quem assina o plano (e, no Agência, a equipe que trabalha nela).</li>
            <li><strong>Empresas</strong>: cada marca ou cliente fica separado, com as próprias redes e publicações.</li>
            <li><strong>Contas de redes</strong>: os perfis e páginas conectados a cada empresa.</li>
            <li><strong>Publicações</strong>: um post pode ir para várias contas; cada rede tem o próprio status.</li>
          </ul>
          <p>
            Todos os horários do painel são mostrados no horário de Brasília (America/Sao_Paulo). Para conhecer cada função
            com imagens, veja também <Link href="/funcionalidades">Funcionalidades</Link>.
          </p>
        </Section>

        <Section id="conta" title="Conta e acesso">
          <ul>
            <li><strong>Cadastro</strong> em <Link href="/cadastrar">/cadastrar</Link> com nome, e-mail e senha. O teste grátis começa na hora, sem cartão.</li>
            <li><strong>Entrar</strong> em <Link href="/entrar">/entrar</Link> com e-mail e senha. A senha é guardada só como hash (nunca em texto). Com <strong>Manter-me conectado</strong> marcado, o login fica ativo por até 400 dias desde o último uso; desmarcado, termina ao fechar o navegador ou em 24 horas.</li>
            <li><strong>Esqueci a senha</strong>: um link de redefinição chega por e-mail e vale por 1 hora.</li>
            <li><strong>Minha conta</strong>: dados da conta e de cobrança e conexão com o Canva.</li>
            <li><strong>Suporte</strong>: mande sua dúvida ou problema pelo painel. Você recebe um protocolo e a resposta chega por e-mail.</li>
            <li><strong>Apagar a conta e os dados</strong>: pelo pedido em <Link href="/exclusao-de-dados">Exclusão de dados</Link>.</li>
          </ul>
        </Section>

        <Section id="empresas" title="Empresas">
          <p>
            Cada empresa (marca) tem as próprias contas de redes, publicações, calendário, mural de ideias e Insights. No
            topo do painel há um seletor para trocar de empresa. O número de empresas depende do plano (veja{" "}
            <a href="#planos">Planos</a>). Criar, renomear e excluir empresas é feito no painel, em <strong>Empresas</strong>.
          </p>
          <p>Excluir uma empresa apaga as contas conectadas e as publicações dela no painel (o que já saiu continua nas redes).</p>
        </Section>

        <Section id="conexao" title="Conexão das redes">
          <p>
            As redes são conectadas na tela <strong>Contas</strong>, pela autorização oficial de cada rede (OAuth). Você entra
            no site da própria rede e escolhe o que liberar: o {LEGAL.product} <strong>nunca vê a sua senha</strong> das redes
            (a exceção é o Bluesky, que usa uma <em>senha de app</em> criada nas configurações do Bluesky, nunca a senha principal).
          </p>
          <ul>
            <li><strong>Facebook</strong>: Páginas que você administra.</li>
            <li><strong>Instagram</strong>: contas Profissionais (Empresa ou Criador de conteúdo) vinculadas a uma Página do Facebook.</li>
            <li><strong>Threads</strong>, <strong>TikTok</strong>, <strong>YouTube</strong> e <strong>Pinterest</strong>: pela autorização de cada rede.</li>
            {X_ENABLED && <li><strong>X</strong>: pela autorização OAuth 2.0 do X.</li>}
          </ul>
          <p>
            Os tokens de acesso devolvidos pelas redes ficam guardados criptografados. Quando uma rede invalida o acesso (troca
            de senha, permissão removida, token vencido), a conta aparece com aviso e basta clicar em <strong>Reconectar</strong>.
            Desconectar apaga os tokens.
          </p>
        </Section>

        <Section id="publicar" title="Publicar e agendar">
          <ol className="passos">
            <li>Em <strong>Nova publicação</strong>, envie uma foto (JPEG ou PNG) ou um vídeo (MP4, MOV ou WEBM).</li>
            <li>Escreva a legenda. Se quiser, use uma <strong>legenda diferente por rede</strong> ou peça ajuda à IA.</li>
            <li>Marque as contas e, no Facebook e no Instagram, o formato: post no feed, Reels ou Story.</li>
            <li>Veja a <strong>pré-visualização</strong> de como o post fica no computador e no celular.</li>
            <li>Escolha <strong>Publicar agora</strong> ou uma data e hora para agendar.</li>
          </ol>
          <p>
            <strong>Cada rede é publicada de forma independente</strong>, com uma chamada própria à API oficial dela. O post do
            Instagram, por exemplo, não é o “compartilhar no Instagram” do Facebook: são duas publicações separadas. Se uma rede
            falhar, as outras saem normalmente.
          </p>
          <h3>Formatos no Facebook e no Instagram</h3>
          <table>
            <thead><tr><th>Rede</th><th>Foto</th><th>Vídeo</th></tr></thead>
            <tbody>
              <tr><td>Facebook</td><td>Feed, Story</td><td>Feed, Reels, Story</td></tr>
              <tr><td>Instagram</td><td>Feed, Story</td><td>Reels, Story (vídeo no feed sai como Reels)</td></tr>
            </tbody>
          </table>
        </Section>

        <Section id="redes" title="Detalhes por rede">
          <p>Limites impostos pelas próprias redes, que o {LEGAL.product} confere antes de publicar:</p>
          <table>
            <thead><tr><th>Rede</th><th>Legenda</th><th>Observações</th></tr></thead>
            <tbody>
              <tr><td>Facebook</td><td>—</td><td>Foto ou vídeo enviados direto para a Página.</td></tr>
              <tr><td>Instagram</td><td>—</td><td>Fotos convertidas para JPEG (até 2160 px no maior lado) e ajustadas à proporção aceita (até 1,91:1); o sistema espera o Instagram processar a mídia antes de publicar.</td></tr>
              <tr><td>Threads</td><td>até 500 caracteres</td><td>Foto ou vídeo com texto.</td></tr>
              <tr><td>TikTok</td><td>até 2.200 caracteres</td><td>Você escolhe quem pode ver (todos, amigos, seguidores ou só eu) e se permite dueto e costura, como exige o TikTok.</td></tr>
              <tr><td>YouTube</td><td>descrição até 5.000 bytes</td><td>Só vídeo; vídeos verticais curtos aparecem como Shorts. O YouTube limita o número de envios por dia; se o limite for atingido, o sistema tenta de novo depois.</td></tr>
              <tr><td>Pinterest</td><td>título até 100 e descrição até 800 caracteres</td><td>O título é a primeira linha da legenda.</td></tr>
              <tr><td>Bluesky</td><td>até 300 caracteres</td><td>Fotos de até 1 MB; se for maior, o sistema reduz automaticamente.</td></tr>
              {X_ENABLED && <tr><td>X</td><td>até 280 caracteres</td><td>Foto ou vídeo com texto. Usa créditos comprados à parte: {X_POST_CREDITS} por post ou {X_LINK_POST_CREDITS} se tiver link (pacote de {formatCredits(X_PACK.credits)} por {formatBRL(X_PACK.priceBRL)}). <Link href="/entenda-cobranca-x">Entenda essa cobrança</Link>.</td></tr>}
            </tbody>
          </table>
        </Section>

        <Section id="fila" title="Fila, tentativas e erros">
          <p>
            Só o Facebook tem agendamento nativo pela API; as outras redes não. Por isso o {LEGAL.product} tem a{" "}
            <strong>própria fila de agendamento</strong>: um processo em segundo plano, ligado 24 horas, publica cada post na
            hora marcada, mesmo com o seu computador desligado.
          </p>
          <ul>
            <li>Se uma rede falhar por um problema temporário, o sistema tenta de novo até <strong>3 vezes</strong>, com espera crescente (a partir de 1 minuto).</li>
            <li>Erros permanentes (por exemplo, conta desconectada ou legenda acima do limite) não são repetidos: o post fica com <strong>erro</strong> e o motivo em português.</li>
            <li>Nos posts com erro, o botão <strong>Tentar de novo</strong> repete só as redes que falharam; as que já saíram não são publicadas duas vezes.</li>
            <li>Quando sai, o post mostra o link da publicação em cada rede (quando a rede devolve o link).</li>
          </ul>
        </Section>

        <Section id="midias" title="Mídias e armazenamento">
          <ul>
            <li>Formatos aceitos: JPEG, PNG, MP4, MOV e WEBM. Tamanho máximo conforme o plano (veja <a href="#planos">Planos</a>).</li>
            <li>A mídia fica guardada só até ser publicada. <strong>Depois de publicado em todas as redes, o arquivo é apagado</strong> dos nossos servidores (o post continua nas redes). Fica só uma miniatura pequena (até 320 px) para a lista de Publicações.</li>
            <li>Uploads que nunca viraram post são apagados em 24 horas.</li>
            <li>Mídia de post com erro, sem nova tentativa, é apagada depois de 30 dias.</li>
            <li>Para o Instagram e o TikTok, que buscam o arquivo pela internet, a mídia é entregue por um endereço HTTPS temporário com nome aleatório.</li>
          </ul>
        </Section>

        <Section id="calendario" title="Calendário e publicações">
          <ul>
            <li><strong>Calendário</strong>: visão do mês com todos os posts da empresa. Arraste um post para outro dia para reagendar.</li>
            <li><strong>Publicações</strong>: lista com filtros de agendadas, publicadas e com erro, status por rede, miniatura da mídia e link do post publicado.</li>
            <li>Posts ainda não publicados podem ser editados (legenda, horário) ou cancelados.</li>
            <li>O painel só mostra o que foi agendado pelo {LEGAL.product}; posts feitos direto na rede não aparecem.</li>
          </ul>
        </Section>

        <Section id="ideias" title="Mural de ideias (post-its)">
          <p>
            Cada empresa tem um mural de post-its para guardar ideias de posts. Dá para arrastar e reorganizar os post-its e
            transformar uma ideia em publicação com um clique. A IA também pode salvar ideias no mural pelo{" "}
            <a href="#mcp">MCP</a>.
          </p>
        </Section>

        <Section id="ia" title="Funções de IA">
          <ul>
            <li><strong>Legendas e hashtags</strong>: a IA sugere legendas e hashtags a partir de uma ideia ou da legenda que você já escreveu.</li>
            <li><strong>Imagens</strong>: criadas a partir de um texto, nos formatos quadrado (1:1), vertical (9:16) e outros; aceita fotos de referência (por exemplo, o seu produto). Clique na imagem para ver em tamanho grande.</li>
            <li><strong>Vídeos curtos</strong> de 8 segundos, vertical (9:16) ou horizontal (16:9), a partir de um texto ou animando uma foto.</li>
            <li><strong>Análise da concorrência</strong>: a IA pesquisa na web um perfil ou marca e devolve pontos fortes, ideias de conteúdo e oportunidades.</li>
          </ul>
          <p>
            A IA não cria textos, logos ou marcas na imagem se você não pedir. Os limites de uso são mensais e por plano;
            nenhum plano tem IA ilimitada. Modelos usados: Claude, da Anthropic (texto e análise), e modelos de imagem e vídeo
            pela plataforma fal.ai.
          </p>
        </Section>

        <Section id="canva" title="Canva">
          <p>
            No {TIERS.PRO_AI.label} e no Agência, a nova publicação tem os botões <strong>Editar no Canva</strong> (com foto) e{" "}
            <strong>Criar no Canva</strong> (sem foto), pela API oficial do Canva (Canva Connect). A foto vai para a sua conta
            do Canva, você edita e, ao clicar em <strong>Voltar para Postador</strong>, a arte é exportada em JPEG e entra no
            post com a legenda e as contas que você já tinha escolhido. Conectar e desconectar o Canva é feito em{" "}
            <strong>Minha conta</strong>; desconectar revoga o acesso e apaga os tokens na hora.{" "}
            <Link href="/funcionalidades/canva">Mais detalhes</Link>.
          </p>
        </Section>

        <Section id="insights" title="Insights">
          <p>
            A tela <strong>Insights</strong> mostra, por empresa e por rede, seguidores e o desempenho dos posts feitos pelo{" "}
            {LEGAL.product} (curtidas, comentários, compartilhamentos e, quando a rede libera, visualizações e alcance). Os números são coletados das APIs oficiais a cada 6 horas. Algumas métricas dependem de
            permissões que as redes ainda estão analisando e aparecem quando forem liberadas.
          </p>
          <p>
            O <strong>mapa de calor da semana</strong> mostra em quais dias e horários você mais publica e quais têm a maior
            média de interações por post, e compara os dias com e sem publicação.
          </p>
        </Section>

        <Section id="mcp" title="Servidor MCP">
          <p>
            MCP (Model Context Protocol) é o padrão aberto que permite que assistentes de IA, como ChatGPT, Claude, Cursor e
            n8n, usem outros serviços com a sua autorização. O {LEGAL.product} tem um servidor MCP no endereço{" "}
            <code>{LEGAL.site}/mcp</code>, disponível no {TIERS.PRO_AI.label} e no Agência (inclusive no teste grátis).
          </p>
          <p><strong>YouTube fica de fora:</strong> {YOUTUBE_AI_NOTE}</p>
          <h3>Como conectar</h3>
          <ul>
            <li><strong>ChatGPT, Claude e outros apps</strong>: adicione o endereço como conector. Na primeira vez abre uma tela do {LEGAL.product} para você entrar e autorizar (OAuth 2.1, com registro dinâmico de cliente).</li>
            <li><strong>n8n e scripts</strong>: crie um token pessoal em <strong>IA e API</strong> no painel e envie no cabeçalho <code>Authorization: Bearer pst_…</code>. Guardamos só o hash do token; você pode apagá-lo a qualquer hora.</li>
          </ul>
          <h3>Ferramentas</h3>
          <table>
            <thead><tr><th>Ferramenta</th><th>O que faz</th></tr></thead>
            <tbody>
              <tr><td><code>listar_empresas</code></td><td>Lista as empresas da conta.</td></tr>
              <tr><td><code>listar_contas</code></td><td>Lista as contas de redes conectadas a uma empresa.</td></tr>
              <tr><td><code>ver_plano</code></td><td>Mostra o plano, os limites e o uso atual.</td></tr>
              <tr><td><code>enviar_midia</code></td><td>Envia foto ou vídeo por link público ou em base64 (até 15 MB em base64).</td></tr>
              <tr><td><code>agendar_publicacao</code></td><td>Agenda ou publica agora, em uma ou mais contas, com legenda por conta e formato do Facebook/Instagram. No TikTok, você recebe um link para ver o post, escolher quem pode ver e confirmar.</td></tr>
              <tr><td><code>listar_publicacoes</code></td><td>Lista agendadas, publicadas e com erro.</td></tr>
              <tr><td><code>ver_publicacao</code></td><td>Status de uma publicação em cada rede, com link ou motivo do erro.</td></tr>
              <tr><td><code>editar_publicacao</code></td><td>Troca legenda e/ou horário de um post que ainda não saiu.</td></tr>
              <tr><td><code>cancelar_publicacao</code></td><td>Cancela um post que ainda não saiu em nenhuma rede.</td></tr>
              <tr><td><code>tentar_de_novo</code></td><td>Repete só as redes que deram erro.</td></tr>
              <tr><td><code>salvar_ideia</code></td><td>Guarda um rascunho no mural de ideias.</td></tr>
              <tr><td><code>ver_estatisticas</code></td><td>Mostra os números da empresa no período.</td></tr>
              <tr><td><code>analisar_concorrente</code></td><td>Pede uma análise de um concorrente, com busca na web.</td></tr>
              <tr><td><code>ver_analise</code></td><td>Mostra o relatório da análise quando fica pronto.</td></tr>
            </tbody>
          </table>
          <p>
            A lista acima mostra as ferramentas principais; ao se conectar, o assistente sempre recebe a lista completa e atual.
            Criar imagens e vídeos com IA é só pelo painel.
            Conectar uma rede social sempre passa por você no navegador, porque a autorização é feita no site da própria rede.
            Pagamento, plano e equipe ficam só no painel. A IA respeita os limites do seu plano e nenhuma senha
            das redes passa por ela. <Link href="/funcionalidades/mcp">Mais detalhes</Link>.
          </p>
        </Section>

        {API_LAUNCHED && <><ApiSection /><WordPressSection /></>}

        <Section id="equipe" title="Equipe e aprovação">
          <p>No plano Agência, até {TIERS.AGENCY.maxTeamMembers} pessoas trabalham na mesma conta, por convite enviado por e-mail. Papéis:</p>
          <table>
            <thead><tr><th>Papel</th><th>O que pode</th></tr></thead>
            <tbody>
              <tr><td>{ROLE_LABEL.OWNER}</td><td>Tudo, inclusive pagar e cancelar o plano.</td></tr>
              <tr><td>{ROLE_LABEL.ADMIN}</td><td>{ROLE_HELP.ADMIN}</td></tr>
              <tr><td>{ROLE_LABEL.EDITOR}</td><td>{ROLE_HELP.EDITOR}</td></tr>
              <tr><td>{ROLE_LABEL.VIEWER}</td><td>{ROLE_HELP.VIEWER}</td></tr>
            </tbody>
          </table>
          <p>Editores e leitores podem ter acesso só a algumas empresas.</p>
          <h3>Aprovação pelo cliente</h3>
          <ul>
            <li>Ao agendar, você pode pedir aprovação de um ou mais aprovadores (por exemplo, o seu cliente), que recebem um link seguro por e-mail. Não precisam ter conta no {LEGAL.product}.</li>
            <li>No link, o aprovador vê a prévia do post e aprova ou pede ajustes com um comentário.</li>
            <li>Se ainda não aprovou, recebe lembretes 24 horas e 2 horas antes do horário.</li>
            <li>Post sem aprovação na hora marcada <strong>não é publicado</strong>: fica retido até ser aprovado ou reagendado.</li>
            <li>Aprovação pelo WhatsApp (API oficial da Meta): em breve.</li>
          </ul>
        </Section>

        <Section id="windows" title="App para Windows">
          <p>
            O Postador.site tem um app para Windows 10 e 11 (64 bits). Baixe em <a href={WINDOWS_APP.href}>Baixar para Windows</a> (versão {WINDOWS_APP.version},
            cerca de {WINDOWS_APP.sizeMB} MB) ou veja a página <Link href="/funcionalidades/windows">App para Windows</Link>.
          </p>
          <ul>
            <li><strong>Ao abrir</strong>: mostra só a tela de entrar, com o link para criar conta. Depois de entrar, mostra o painel do Postador.site.</li>
            <li><strong>Mesma conta</strong>: usa a mesma conta, plano, empresas e publicações do site. Não há nada a configurar à parte.</li>
            <li><strong>Atualizações</strong>: o painel vem direto do Postador.site, então as novidades aparecem no app sem reinstalar.</li>
            <li><strong>Links externos</strong>: páginas públicas do site (preços, termos, suporte) e os links “ver na rede” abrem no seu navegador.</li>
            <li><strong>Sair</strong>: ao sair da conta, o app volta para a tela de entrar.</li>
            <li><strong>Instalação</strong>: o instalador cria atalhos na área de trabalho e no menu Iniciar. Na primeira vez, o Windows pode mostrar o aviso do SmartScreen: clique em “Mais informações” e “Executar assim mesmo”.</li>
            <li><strong>Desinstalar</strong>: em Configurações › Aplicativos, como qualquer programa.</li>
          </ul>
        </Section>

        <Section id="planos" title="Planos, teste e pagamento">
          <div className="overflow-x-auto">
            <table>
              <thead><tr><th></th>{plans.map((c) => <th key={c.plan.label}>{c.plan.label}</th>)}</tr></thead>
              <tbody>
                {rows.map(([label, f]) => (
                  <tr key={label}><td>{label}</td>{plans.map((c) => <td key={c.plan.label}>{f(c)}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul>
            <li>
              <strong>Teste grátis sem cartão.</strong> Durante o teste, a IA tem limites menores (no {TIERS.PRO_AI.label}:{" "}
              {TRIALS.PRO_AI.aiImagesPerMonth} imagens, {TRIALS.PRO_AI.aiVideosPerMonth} vídeos e{" "}
              {TRIALS.PRO_AI.aiAnalysesPerMonth} análises). Quando o teste acaba, a conta passa sozinha para o plano {FREE_LIMITS.label}.
            </li>
            <li>
              <strong>Plano {FREE_LIMITS.label}</strong>, sem prazo e sem cartão: {FREE_SUMMARY}. Cada agendamento ocupa uma vaga, que libera quando o post é publicado.
              Se a conta tiver mais do que isso (por exemplo, no fim do teste), nada é apagado: publicam as {FREE_LIMITS.maxSocialAccounts} primeiras contas de redes conectadas da empresa
              mais antiga e os {FREE_LIMITS.maxScheduledAtOnce} próximos agendamentos; o resto fica retido até você assinar. Para trocar as contas, desconecte uma das que estão valendo.
            </li>
            <li><strong>Pagamento</strong> pelo Mercado Pago: cartão de crédito (assinatura recorrente, sem precisar de conta no Mercado Pago) ou Pix (pagamento avulso por período, com aviso 3 dias antes de vencer). Na fatura aparece “{LEGAL.billingName}”.</li>
            <li><strong>Plano anual</strong> = 12 meses pelo preço de {YEARLY_MONTHS_CHARGED}.</li>
            <li><strong>Trocar de plano</strong>: os dias já pagos são convertidos para o plano novo.</li>
            <li><strong>Cancelar</strong> a qualquer momento em <strong>Plano</strong>; o acesso continua até o fim do período pago.</li>
          </ul>
          <p>Preços e condições atuais em <Link href="/precos">Planos</Link>; regras completas nos <Link href="/termos">Termos de Serviço</Link>.</p>
        </Section>

        <Section id="seguranca" title="Segurança">
          <ul>
            <li>Todo o tráfego usa HTTPS.</li>
            <li>Tokens das redes sociais e do Canva são guardados criptografados com AES-256-GCM.</li>
            <li>Senhas das contas são guardadas só como hash; tokens pessoais do MCP e chaves da API, também só como hash.</li>
            <li>Verificação em duas etapas opcional: ligue em <strong>Meus dados</strong> para o login com e-mail e senha pedir também um código do app autenticador.</li>
            <li>Pagamentos com cartão são processados pelo Mercado Pago; o número do cartão não passa pelos nossos servidores (o formulário gera um token direto no Mercado Pago).</li>
            <li>Avisos do Mercado Pago (webhooks) são aceitos só com assinatura válida.</li>
            <li>Cópia de segurança diária do banco de dados, guardada em outro servidor.</li>
          </ul>
          <p>Encontrou uma falha de segurança? Escreva para <a href={`mailto:${LEGAL.contactEmail}?subject=Seguran%C3%A7a`}>{LEGAL.contactEmail}</a>.</p>
        </Section>

        <Section id="privacidade" title="Privacidade e dados">
          <ul>
            <li>Usamos os dados das redes só para publicar o que você pediu e mostrar os resultados dos seus posts. Não vendemos dados.</li>
            <li>A mídia é apagada depois de publicada (veja <a href="#midias">Mídias</a>).</li>
            <li>Você pode desconectar uma rede a qualquer momento, o que apaga os tokens dela, ou pedir a exclusão de todos os dados em <Link href="/exclusao-de-dados">Exclusão de dados</Link>.</li>
            <li>Serviços que processam dados para o {LEGAL.product} funcionar: Mercado Pago (pagamentos), Brevo (e-mails), Anthropic e fal.ai (funções de IA, só com o que você envia para a IA) e as APIs oficiais das redes que você conectar.</li>
          </ul>
          <p>Detalhes na <Link href="/privacidade">Política de Privacidade</Link>.</p>
        </Section>

        <Section id="tecnologia" title="Tecnologia usada">
          <table>
            <tbody>
              <tr><td>Site e painel</td><td>Next.js 16 e React 19</td></tr>
              <tr><td>Banco de dados</td><td>PostgreSQL, com Prisma</td></tr>
              <tr><td>Login</td><td>Better Auth (e-mail e senha; OAuth 2.1 para o MCP)</td></tr>
              <tr><td>Fila de agendamento</td><td>Redis e BullMQ, com processo próprio de publicação</td></tr>
              <tr><td>Armazenamento de mídia</td><td>Armazenamento de objetos compatível com S3</td></tr>
              <tr><td>Tratamento de imagens</td><td>sharp</td></tr>
              <tr><td>Integrações</td><td>APIs oficiais: Meta Graph (Facebook, Instagram), Threads, TikTok Content Posting, YouTube Data, Pinterest, AT Protocol (Bluesky){X_ENABLED ? ", X API v2" : ""}, Canva Connect</td></tr>
              <tr><td>IA</td><td>Anthropic (Claude) e fal.ai</td></tr>
              <tr><td>App para Windows</td><td>Electron, com instalador NSIS</td></tr>
              <tr><td>MCP</td><td>Model Context Protocol (transporte HTTP)</td></tr>
              <tr><td>Hospedagem</td><td>Contêineres Docker em servidor dedicado ao {LEGAL.product}, com HTTPS automático</td></tr>
            </tbody>
          </table>
          <p>
            Dúvidas que esta página não responde? Veja o <Link href="/suporte">Suporte</Link> ou escreva para{" "}
            <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>.
          </p>
        </Section>
      </article>
    </div>
  );
}
