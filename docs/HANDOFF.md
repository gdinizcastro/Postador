# Postador.site — guia de continuação (handoff)

Atualizado em 19/12/2026 (manhã). Escrito para retomar o desenvolvimento a partir de outra conta do Claude (ou por qualquer pessoa).

> **Repositório público.** Este arquivo não tem senhas, chaves, IPs nem dados pessoais. Esses dados ficam:
> - **Segredos (senhas, tokens, chaves de API):** só no `.env` do VPS, em `/opt/postador/.env`. Nada de segredo no git.
> - **IPs, IDs dos apps, contas usadas, CNPJ e notas completas:** no arquivo `HANDOFF-PRIVADO.md`, guardado no PC do Gustavo em `C:\Users\Gustavo\Desktop\Projetos\Postador.site\` (não vai para o GitHub).

---

## 1. O que é

SaaS multiusuário brasileiro para **publicar e agendar posts** (foto, vídeo, Reels, Stories, Shorts) em várias redes a partir de um painel único, com empresas (marcas) separadas, calendário, mural de ideias, IA (legendas, hashtags, imagens, vídeos, análise de concorrência), Insights, servidor MCP, equipe e aprovação de posts pelo cliente (plano Agência).

- Site: https://postador.site (no ar, vendendo).
- Dono: Gustavo (escreve em português; CNPJ com nome fantasia "GC Tecnologia").
- Protótipo original (Node puro, uso pessoal) preservado em `legacy/social-publisher/`.

## 2. Stack e dependências

| Camada | Tecnologia |
|---|---|
| Site + painel | Next.js 16 (App Router, `src/proxy.ts` no lugar de middleware), React 19, Tailwind 4, fonte Geist |
| Banco | PostgreSQL 17 + Prisma 7 (`@prisma/adapter-pg`). **Fixar Prisma ^7** (o 8 RC quebra o Better Auth) |
| Login | Better Auth 1.7 (e-mail/senha, plugins `twoFactor`, `admin`, `jwt`, `@better-auth/mcp`, `@better-auth/cimd`, `@better-auth/oauth-provider`) |
| Fila | Redis 7 + BullMQ 6, worker separado (`src/worker/index.ts`, roda com `tsx`) |
| Mídias | S3 compatível (Garage) via `@aws-sdk/client-s3`; sem `S3_BUCKET` cai para disco local |
| Imagens | `sharp` (ajuste de proporção/JPEG para o Instagram) |
| Pagamentos | Mercado Pago (Checkout transparente Card Payment Brick + preapproval; Pix avulso) |
| E-mail | Brevo (transacional + listas) |
| IA | Anthropic (`@anthropic-ai/sdk`: legendas/hashtags com Haiku, análise com Opus + web search); fal.ai (imagens FLUX 2, vídeos Kling O3) |
| MCP | `@modelcontextprotocol/server` 2.6 em `/mcp` |
| Infra | Docker Compose + Caddy (HTTPS) num VPS Ubuntu; imagem construída no GitHub Actions (GHCR) |

Comandos (ver `package.json`): `npm run dev`, `npm run build`, `npm run typecheck`, `npm run lint`, `npm test` (precisa de Postgres e Redis reais; o CI sobe os dois), `npm run worker`, `npm run db:migrate`.

Desenvolvimento local: `docker-compose.dev.yml` sobe Postgres/Redis; copiar `.env.example` para `.env`.

## 3. Arquitetura

Modelo: `User → Membership (papel) → Workspace (paga o plano) → Company (empresa/marca) → SocialAccount → Post → PostTarget (um por rede)`.

- **Planos** (`src/lib/plans.ts`): `Plan` = estado (`TRIAL | PRO | FREE | INACTIVE`); `PlanTier` = `PRO | PRO_AI | AGENCY`. Limites por `limitsOf(ws)`. **Grátis** (`FREE_LIMITS`, 26/12): 1 empresa, 2 contas de redes, 10 agendamentos simultâneos, 50 MB, sem IA e sem X, com API. Toda conta nova começa no teste do Pro e cai no Grátis quando o teste ou o plano pago acaba; `INACTIVE` só pelo painel de administração. O que passa do limite não é apagado: `usableAccounts` escolhe as redes que valem e `holdExcessPosts` (worker, de hora em hora) retém os agendamentos a mais.
- **Redes** (`src/lib/social/*.ts`): Facebook, Instagram (publicados separadamente, nunca via "compartilhar no Instagram"), Threads, TikTok, YouTube, Pinterest, Bluesky, X (escondido; usa créditos).
- **Créditos do X** (`src/lib/x-credits.ts`): o X cobra por post, então fica à parte do plano. Pacote de 1.000 créditos por R$ 25 (`X_PACK_CREDITS`, `X_PACK_PRICE_BRL`); post comum usa 10, com link usa 100 (`x-credits-shared.ts`). Saldo em `Workspace.xCredits`, extrato em `XCreditEntry`. Compra por Pix (`PixPayment.xCredits > 0`) ou recarga mensal no cartão (`XCreditSubscription`, preapproval com `external_reference` `xcred:<conta>`). Débito ao publicar, devolvido se o X falhar. Telas: `/app/plano/creditos-x` (aba da página Plano; `/app/creditos-x` redireciona), `/admin/creditos-x`, `/entenda-cobranca-x`. **Para ligar:** `X_ENABLED=true` no `.env` do servidor **e** `ARG X_ENABLED=true` no Dockerfile (páginas públicas são geradas no build). Formatos FEED/REELS/STORY em `formats.ts`.
- **Agendamento:** posts vão para a fila BullMQ; o worker publica na hora (`src/worker/process-post.ts`), com retry; erros permanentes não repetem. Datas exibidas em America/Sao_Paulo.
- **Worker** também roda tarefas periódicas: conferir assinaturas MP, avisos de fim de teste (D-3), expirar testes, lembrete Pix D-3, limpeza de mídias (post com erro apaga mídia após 30 dias; órfãos de hora em hora), coleta de Insights (6 h), lembretes de aprovação (5 min), fila "ai" do estúdio.
- **Servidor de mídia:** `/media/*` é servido pelo worker na porta 3001 (`src/worker/media-server.ts`) porque o Next remove `Content-Length`; o Caddy faz `handle /media/* → worker:3001`.
- **Tokens das redes** criptografados com `TOKEN_ENCRYPTION_KEY` (`src/lib/crypto.ts`).
- **Tickets de suporte** (`src/lib/tickets`): formulário em `/suporte`, tela `/app/suporte` e e-mails para `contato@` viram ticket com protocolo `PS-XXXXXX`; respostas em `/admin/tickets` saem pelo Brevo. E-mail marketing e remetentes bloqueados vão para a lista Filtrados; e-mail de desconhecido não gera confirmação nem aviso (não gasta o Brevo). Os e-mails entram por um Email Worker da Cloudflare: código e passo a passo em `/admin/tickets/email`.
- **Admin** em `/admin` (só e-mails de `ADMIN_EMAILS`; 2FA opcional, ligada em Meus dados): usuários, planos, suspender, acessar conta (impersonation), monitor do servidor de arquivos, uso pesado.
- **Equipe** (Agência): papéis OWNER/ADMIN/EDITOR/VIEWER (`src/lib/team-shared.ts`), convites (`src/lib/team.ts`), acesso por empresa.
- **Aprovação** (Agência): `src/lib/approvals.ts`; página pública `/aprovar/[token]`; sem aprovação a tempo o post fica retido. WhatsApp em `src/lib/whatsapp.ts` (Cloud API oficial da Meta), exibido como "em breve" até `WHATSAPP_APPROVALS_LIVE=true` em `src/lib/approvals-shared.ts`.
- **MCP:** `/mcp` (POST, stateless), OAuth 2.1 (DCR + CIMD) e tokens pessoais `pst_...` (só hash no banco). Página `/app/mcp`. Só Pro + IA e Agência. Para o diretório de conectores da Anthropic: sem criação de imagem/vídeo com IA (só no painel), anotações completas e descrições sem instruções ao modelo; `tests/mcp.db.test.ts` confere.
- **API para clientes** (`src/lib/api`, rotas em `src/app/api/v1`, **liberada em 26/12**): chaves `pak_...` (só hash no banco) criadas em `/app/api`, por empresa e/ou só leitura; empresas, contas, mídia (link ou arquivo) e publicações, com as mesmas regras do painel. Em todos os planos, posts por mês e chamadas por minuto: Grátis 20 e 20, teste 30 e 30, Pro 300 e 40, Pro + IA 1.000 e 60, Agência 3.000 e 120; o limite por minuto vale também no MCP. `ApiPost` guarda o uso do mês, a chave que criou o post e a `Idempotency-Key`. Redes em `API_PLATFORMS` (`src/lib/api/shared.ts`): YouTube e X ficam de fora pelas regras de cada rede; o TikTok espera a confirmação (abaixo). `API_ENABLED`: vazio = desligada; `admin` = só `ADMIN_EMAILS`; `true` = clientes. `API_LAUNCHED` controla o "em breve" do site. `API_PENDING_REVIEW` lista as redes que ainda não aprovaram o app (Meta e Pinterest): **tirar cada uma quando for aprovada**, para o aviso sumir do site, da documentação e da tela. O administrador suspende API e MCP de uma conta em `/admin/usuarios/[id]`. Documentação pública em `/documentacao#api`; regras nos Termos, item 6. Falta: webhooks e limite mensal no MCP.
- **Insights:** `src/lib/insights/`, tela `/app/insights`. Métricas completas desligadas por flags até novas revisões.
- **Confirmação do TikTok** (`src/lib/confirmations.ts`, tela `/app/confirmar`): post do TikTok pedido pela API ou pelo MCP nasce com `PostTarget.needsConfirmation` e só sai depois que a pessoa vê a prévia, escolhe a privacidade e confirma (exigência do TikTok). As outras redes do mesmo post saem na hora. Sem confirmação até a hora, fica retido em "Com erro" e quem cuida da conta recebe um e-mail; confirmado depois, sai na hora. Legenda trocada pela API ou pelo MCP pede nova confirmação. Posts criados no painel não mudam.
- **Comentários** (`src/lib/comments`, **desligados**): primeiro comentário automático (`PostTarget.firstComment*`, enviado pelo worker logo depois de publicar, com novas tentativas) e tela `/app/comentarios` (ler, responder, ocultar, excluir). Os comentários são lidos da rede na hora; nada fica no banco. Facebook, Instagram, Threads, YouTube e Bluesky; TikTok e Pinterest não têm API para isso e o X cobra por leitura. Chaves `COMMENTS_META`, `COMMENTS_THREADS`, `COMMENTS_YOUTUBE`, `COMMENTS_BLUESKY`: vazio = desligado e a conexão não pede nada novo; `admin` = só `ADMIN_EMAILS` (testar e gravar o vídeo da revisão); `true` = todos. **Antes de usar `true`:** permissões aprovadas pela rede, política de privacidade atualizada (hoje ela diz que não lemos comentários do YouTube) e aviso para os clientes reconectarem a conta. Ao ligar para todos, mudar `COMMENTS_LAUNCHED` para `true` em `src/lib/comments/shared.ts`: a página pública `/funcionalidades/comentarios`, o menu e a lista perdem o "em breve". No YouTube, cada leitura usa 2 unidades da cota diária de 10.000 e cada resposta usa cerca de 52, somando todos os clientes.
- **Feature flags no `.env`:** `X_ENABLED`, `AGENCY_ENABLED` (ligado por padrão), `INSIGHTS_META_FULL`, `INSIGHTS_THREADS`, `INSIGHTS_TIKTOK`, `COMMENTS_*`, `API_ENABLED`, `PINTEREST_SANDBOX`. Atenção: páginas estáticas leem algumas flags **no build** da imagem.
- **Preços** vêm do `.env` (`PRO_PRICE_BRL`, `PRO_AI_PRICE_BRL`, `AGENCY_PRICE_BRL`). Sempre conferir o `.env` do VPS ao mudar preço.
- Lista completa de variáveis: `.env.example`.

### Grade de planos atual (18/12/2026)
- **Teste grátis sem cartão:** Pro 14 dias; Pro + IA 7 dias (IA reduzida: 10 imagens, 2 vídeos, 3 análises); Agência 3 dias. Fim do teste = posts retidos, nada apagado, dados guardados 90 dias.
- **Pro R$49,90/mês** (anual R$499): 3 empresas, contas ilimitadas, upload 250 MB, 10 imagens IA/mês. Oferta Google Ads `PRO50` = 50% nos 3 primeiros meses (página `/oferta`, noindex, sem link no site).
- **Pro + IA R$155,90** (anual R$1.559): 10 empresas, 60 imagens, 15 vídeos 8s, 20 análises, 500 MB, MCP.
- **Agência R$339,90** (anual R$3.399): 15 empresas, 500 legendas, 100 imagens, 25 vídeos, 40 análises, equipe até 15, aprovação por e-mail (WhatsApp em breve), MCP.
- Anual = 10 mensalidades. Nenhuma IA ilimitada. X fora de todos os planos: só com créditos comprados à parte.

## 4. Infra e deploy

- **VPS do site** (InterServer, Ubuntu 26.04, 1 core / 2 GB RAM / 40 GB, swap 2 GB, ufw). App em `/opt/postador` com `docker-compose.yml`, `.env`, `Caddyfile` (cópia de `Caddyfile.dominio`; `Caddyfile.ip` é backup). Serviços: `app` (roda `prisma migrate deploy` ao subir), `worker`, `postgres`, `redis`, `caddy`.
- **`/opt/postador` não é um clone git.** O deploy é por imagem `ghcr.io/gdinizcastro/postador:latest`, construída pelo workflow `.github/workflows/docker.yml` a cada push na `main`. O CI (`ci.yml`) roda lint, typecheck e testes.
- **Deploy padrão (depois do merge e do build verde):**
  ```bash
  cd /opt/postador
  docker tag ghcr.io/gdinizcastro/postador:latest postador:pre-prNN   # imagem de rollback
  docker compose pull app worker
  docker compose up -d --force-recreate app worker
  docker image prune -f        # sem -a e sem --volumes (o disco já chegou a 99%)
  ```
  Guardar só as **2** imagens de rollback mais novas (`postador:pre-prNN`; decisão da Paty em 26/12). O servidor apaga as outras, e também as baixadas com o código do merge no nome, sozinho todo dia às 04:30 de Brasília (timer `postador-versoes`, arquivos em `deploy/versoes`); para limpar na hora, rodar `/opt/postador/postador-versoes.sh`. Antes de mexer no `.env`, fazer cópia `.env.bak-<motivo>-<data>`. Editar segredos com `nano` (colar com `read -s` não funciona no terminal do Gustavo).
- **Docker** foi instalado via `apt install docker.io` (o script get.docker.com falha no Ubuntu 26).
- **Como o Claude acessava o VPS:** thread em Remote Control no PC Windows do Gustavo (pasta `C:\Users\Gustavo\Desktop\Projetos\Postador.site`), que tem chave SSH ed25519 para o root do VPS. O PC não tem `gh`.
- **Servidor de arquivos** (outro VPS InterServer, 1 TB em volumes loop): Garage 2.6 (S3) + Caddy TLS em `https://arquivos.postador.site`, dados no volume `/srv/pessoal`, bucket `postador`, chave `postador-app`. Variáveis `S3_ENDPOINT`, `S3_REGION=garage`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`. Monitor: timer `postador-status` + Caddy `/_status` com token (`deploy/servidor-arquivos/README.md`; envs `STORAGE_STATUS_URL/TOKEN`). O volume `/srv/amigavirtual` é de outro projeto: não mexer.
- **Backup do banco:** `/opt/postador/backup.sh` por timer systemd, diário 06:30 UTC (03:30 BRT), `pg_dump` enviado via rsync (`rrsync -wo`, usuário `postadorbkp`) para o servidor de arquivos; retenção 30 dias (não apaga se não houver backup novo em 2 dias). Log em `/var/log/postador-backup.log`. Mídias sem backup por ora.
- **Domínio:** postador.site no Cloudflare (DNS only, sem proxy laranja). Email Routing: `contato@postador.site` → Gmail do Gustavo. SPF único do Cloudflare (se precisar incluir outro, editar o existente). Brevo autenticado (DKIM/DMARC). TXT do TikTok e do Google Search Console.

## 5. Redes sociais: apps e status (18/12/2026, fim da tarde)

IDs completos no `HANDOFF-PRIVADO.md`. Callbacks seguem o padrão `https://postador.site/api/connect/<rede>/callback`.

| Rede | Situação |
|---|---|
| **Meta (Facebook/Instagram)** | App novo "Postador" no perfil FB do Postador (nenhuma ligação com o FB pessoal do Gustavo, decisão dele). Declarado Provedor de Tecnologia. Verificação da empresa (CNPJ, portfólio "Postador.site") **enviada em 17/12, aguardando**. Depois: App Review com textos em `revisoes/textos-revisoes.md` e vídeo `postador-meta-demo-en.mp4`; criar conta de teste para o revisor. Instagram exige conta Profissional vinculada a uma Página. |
| **Threads** | Caso de uso no mesmo app Meta (Threads App ID próprio). Entra no mesmo App Review. Conta da marca @postador.site. |
| **WhatsApp (aprovação)** | **Quase pronto.** Feito: número próprio do Postador comprado e adicionado numa conta WhatsApp Business (WABA) "Postador"; modelos `postador_aprovacao` e `postador_lembrete` (pt_BR, Utilidade, botão URL `https://postador.site/aprovar/{{1}}`) enviados e **em análise**; usuário do sistema `postador-servidor` com token sem expiração; as 5 variáveis `WHATSAPP_*` já estão no `.env` do VPS (app/worker recriados); cartão de pagamento adicionado na Meta. **Bloqueio:** o registro do número na Cloud API (com PIN de 6 dígitos que o Gustavo escolhe) falhou com "conta não verificada", porque depende da verificação da empresa na Meta (em análise). **Depois que aprovar:** rodar de novo o mesmo comando de registro com PIN, fazer um teste real de aprovação e abrir PR mudando `WHATSAPP_APPROVALS_LIVE` para `true` em `src/lib/approvals-shared.ts`. Números e IDs no arquivo privado. |
| **TikTok** | App "PostadorTool". Auditoria **aprovada** em 17/12; chaves de **produção** no `.env`. Falta Gustavo reconectar o TikTok e testar um post real. Ícone oficial = logo da marca. |
| **YouTube (Google)** | Projeto Google Cloud "Postador", app OAuth em produção, escopos `youtube.upload` + `youtube.readonly`. Verificação **enviada, em análise** (vídeo v2 não listado; resposta ao e-mail do Google enviada em 18/12). Cota: 100 uploads/dia por projeto. |
| **Pinterest** | App "Postador.site" na conta Business do Postador, **"Acesso Trial pendente"**. Ao aprovar: adicionar redirect, `PINTEREST_APP_ID/SECRET` no `.env`, testar no Sandbox, gravar vídeo e pedir Standard; depois `PINTEREST_SANDBOX=false` e reconectar contas. |
| **Bluesky** | Funciona com senha de app (sem chave no `.env`, sem revisão). |
| **X** | App "Postador Site" (pay-per-use). **Ligado** a partir do PR que virou `ARG X_ENABLED=true` (exige também `X_ENABLED=true` no `.env`). Cobrado à parte do cliente por créditos do X. Callback: `https://postador.site/api/connect/x/callback`. Não usar o app antigo "SocialLoginRevMax". |
| **LinkedIn** | Não feito (páginas exigem Community Management API com CNPJ). |

Próxima revisão Meta/Google (futura): comentários no painel e Insights completos (`instagram_manage_comments`, `pages_manage_engagement`, `pages_read_user_content`, `threads_read_replies`, `threads_manage_replies`, `read_insights`, `instagram_manage_insights`, `threads_manage_insights`, `youtube.force-ssl`).

## 6. Pagamentos, e-mail e IA

- **Mercado Pago** (app "Postador-App", em **produção**): cartão por preapproval com `card_token_id` (cliente não precisa de conta MP) e Pix avulso por período (`src/lib/pix.ts`, QR em `/app/checkout/pix/[id]`, aviso 3 dias antes). Lógica em `src/lib/billing.ts` e `src/lib/mercadopago.ts`. Webhook `https://postador.site/api/webhooks/mercadopago` (evento "Planos e assinaturas" + `type=payment`), assinatura em `MERCADOPAGO_WEBHOOK_SECRET`. O worker também confere as assinaturas na API de hora em hora. Cancelar mantém o plano até o fim do período. Troca de plano: nova assinatura, antiga cancelada, dias pagos convertidos. A conta MP atual tem nome de empresa antiga; Gustavo quer receber como "GC Tecnologia" (se trocar de conta, gerar credenciais novas e reconfigurar o webhook). Pendente: teste real de Pix e de assinatura Pro + IA / anual.
- **Brevo:** ligado; listas de clientes em teste e pagantes (`BREVO_LIST_FREE_ID`, `BREVO_LIST_PAID_ID`); remetente `contato@postador.site`; IPs do VPS liberados para a chave de API.
- **IA:** legendas/hashtags com `claude-haiku-5-5` (`AI_MODEL`), análise com Opus + web search; imagens FLUX 2 e vídeos Kling O3 Standard 8s via fal.ai (`FAL_KEY`). **fal.ai sem saldo**: Gustavo põe crédito e depois testa. A chave fal.ai atual foi colada num chat: **trocar por uma nova e revogar a antiga**. Teto geral opcional `AI_GLOBAL_MONTHLY_LIMIT`.
- **OpenAI:** o Postador **não usa OpenAI**. Não há chave `OPENAI_*` no código nem no `.env.example`; toda a IA é Anthropic (`ANTHROPIC_API_KEY`) + fal.ai (`FAL_KEY`). O ChatGPT só aparece como cliente que pode se conectar ao servidor MCP, sem chave nossa.
- **Canva** (Pro + IA e Agência): botão "Editar no Canva" / "Criar no Canva" na nova publicação, pela Canva Connect API (`src/lib/canva.ts`). A foto vai para a conta do Canva da pessoa, ela edita, volta pelo botão do Canva e a imagem exportada em JPEG entra no post (legenda, empresa e contas restauradas); "Editar no Canva" de novo reabre o mesmo design. Conexão e desconexão em Meus dados. Precisa de `CANVA_CLIENT_ID` e `CANVA_CLIENT_SECRET` no `.env` (sem eles o botão some). No app do Canva: redirect URL `https://postador.site/api/canva/callback`, Return navigation ligado com return URL `https://postador.site/api/canva/retorno`, escopos `asset:read asset:write design:content:read design:content:write design:meta:read profile:read`. Até a revisão do Canva aprovar, só funciona para quem é da equipe do app no Canva. O preenchimento automático de modelos (autofill) é só para Canva Enterprise e ficou de fora.
- **Google Tag Manager** GTM-P23TPC8J em todas as páginas; sitemap e robots prontos.
- **SEO** (27/12): páginas de busca em `src/components/site/guides.ts` + `GuidePage.tsx` (rodapé e sitemap leem dali); dados estruturados em `src/lib/structured-data.ts` (sem notas ou avaliações enquanto não houver reais); telas do painel na home em `src/assets/painel` (empresa de exemplo). Os valores da mLabs em `/alternativa-ao-mlabs` têm data: conferir de tempos em tempos. Páginas em português ficam em `src/app/(pt)`; `/en` tem layout raiz próprio.

### Programa de afiliados (29/12/2026)
- Regras em `src/lib/affiliates-shared.ts`; lógica em `src/lib/affiliates.ts`. Link `/r/<código>` (cookie de 60 dias, vale o último clique).
- Comissão única por cliente: valor da 2ª mensalidade paga (mensal) ou 2 mensalidades (anual = 1/5 do valor pago). Liberada 7 dias após o pagamento, depois de conferir no Mercado Pago que não houve devolução.
- O worker fecha os pagamentos no dia 10 (mínimo de R$ 100) e avisa os administradores. O Pix é feito à mão e marcado como pago em `/admin/afiliados`.

## 7. Histórico resumido (PRs)

- **13/12:** #1 protótipo para `legacy/`; #2 esqueleto Next.js; #3 empresas; #4 fila/agendamento (entraram via #5). Deploy no VPS por IP.
- **13–14/12:** #6 legendas IA; #7 calendário (arrastar para reagendar); #9–#11 TikTok; #12 X escondido; #13 Bluesky/Threads/YouTube; #14 Mercado Pago; #15 Pinterest; #16–#18 robustez do checkout/webhook. HTTPS no domínio.
- **15–17/12:** #19 identidade visual (logo oficial); #21–#22 Fase 0 (planos, Brevo, MP produção); #23 design novo (site animado, painel com menu lateral); #25 checkout transparente + "Meus dados"; #29–#31 fim do plano Grátis, teste 14 dias, Pix; #32–#34 mídias no Garage e servidor de mídia no worker; #35 ajuste automático de proporção no IG; #36/#38 admin + 2FA; #37 Reels/Stories/Shorts; #39 prévia PC/celular; #40 mural de ideias + admin extra.
- **17–18/12:** #41 números na home + hashtags IA (números retirados em 27/12 a pedido da Paty; voltam quando houver dados reais); #42 página de oferta PRO50; #43 rodapé com redes; #44 arrastar post-its; #45 Insights; #46 servidor MCP; #47 Pro + IA, anual e estúdio de IA; #49 privacidade (dados Google); #50 IA no fal.ai; #51 GTM; #52 sitemap/robots; #54 SEO; #53/#56 ajustes de preço e limites; #55 páginas de funcionalidades; #57 plano Agência; #58 equipe; #59 aprovação por e-mail; #60 aprovação por WhatsApp; #61 Agência à venda no site; #62 Agência com 15 empresas; #63 este guia; #65 Agência R$339,90 (preço vem do código; o `.env` do VPS não define `AGENCY_PRICE_BRL`) + página de funcionalidade Insights; #66 página Conexão, aviso sobre contas restritas pela Meta e WhatsApp oficial; #64 preço anual não vaza do card do plano; #67 atualização deste guia. Todos mergeados; 64 e 66 conferidos no VPS em 19/12 (imagem do merge do #64, `6505df32`). Nenhum PR aberto.

## 8. Decisões e preferências do Gustavo

- Fala português; prefere respostas simples. Quer sites "vivos" e animados (referências: fabapp.ai, mlabs, buffer.com/pt/publish).
- **Consultar antes de escolher qualquer fornecedor ou API paga.** Sempre conferir preços no site oficial.
- **Autorização permanente:** depois que ele faz o merge de um PR, pode publicar no VPS sem pedir de novo. Depois de cada deploy, `docker image prune -f`.
- O Claude executa os comandos no VPS (via Remote Control no PC dele) em vez de mandar comandos para ele colar. Se mandar comandos, mandar cada bloco completo, separado.
- Identidade visual: **sempre** o logo oficial (`marca/logo-postador.png`; ícone 1024 `marca/postador-icone-1024.png`). O "P" laranja antigo não é a marca. Cores: grafite (~#1F2328) e azul (#0A6CF0).
- Nenhuma ligação do Postador com o Facebook pessoal dele.
- Facebook e Instagram sempre publicados por chamadas separadas.
- Depoimentos na página de oferta: só reais (lista vazia por enquanto).
- Fluxo de trabalho: uma branch `claude/...` por thread, PR para a `main`, ele faz o merge, depois deploy.

## 9. Pendências (19/12/2026)

1. **PRs:** nenhum aberto. Tudo até o #66 está no ar; a imagem mais nova (#67, só documentação) entra no próximo deploy. Rollback guardado: `postador:pre-pr66`.
2. **Meta, verificação da empresa** (em análise, ~2 dias úteis): destrava o WhatsApp e o App Review.
3. **WhatsApp:** depois da verificação, rodar o registro com PIN de novo, esperar os modelos aprovados, teste real e PR `WHATSAPP_APPROVALS_LIVE=true`. Depois, **App Review da Meta** (FB, IG, Threads) com conta de teste do revisor.
3b. **Admin:** a troca de plano de uma conta já existe em `/admin`; o Gustavo ia dizer o que faltou (thread "Editar plano da conta no admin").
4. **Google:** aguardar a verificação OAuth do YouTube.
5. **Pinterest:** aguardar Trial → Sandbox → vídeo → Standard.
6. **TikTok:** reconectar e testar post real em produção.
7. **fal.ai:** pôr crédito, trocar a chave, testar imagem e vídeo.
8. Testes reais: Pix, Pro + IA, anual, Reels/Stories, MCP com Claude/ChatGPT.
9. Voltar com a seção de números na home quando houver dados reais (a fictícia saiu em 27/12).
9b. **Canva:** criar o app na Canva Connect API (canva.com/developers), pôr `CANVA_CLIENT_ID/SECRET` no `.env` do VPS, testar com a conta do Postador e enviar para a revisão do Canva (pede conta de teste do Postador com Pro + IA para o revisor).
10. Futuro: comentários no painel e Insights completos (2ª revisão Meta/Google; nova auditoria TikTok), LinkedIn, pacotes extras de IA, blog MDX, Tawk.to, upgrade do VPS ao chegar a 10 clientes pagantes, nome "GC Tecnologia" no MP.

## 10. Como retomar numa conta nova

1. Conectar o GitHub (`gdinizcastro/postador`) na conta nova do Claude.
2. Criar um projeto e anexar o repositório e a pasta local `C:\Users\Gustavo\Desktop\Projetos\Postador.site`.
3. Pedir ao Claude para ler `CLAUDE.md`, este arquivo e o `HANDOFF-PRIVADO.md` (no PC) e salvar o essencial na memória do projeto.
4. Para mexer no VPS: abrir uma thread em Remote Control no PC (a chave SSH já está lá) ou usar o terminal do PC.
5. Arquivos de apoio (logo, vídeos das revisões, textos das revisões, prints) ficavam na pasta de arquivos do projeto da conta antiga; o logo também está no PC (`Logo.png`). Baixar os demais da Biblioteca do projeto antes de perder o acesso.
