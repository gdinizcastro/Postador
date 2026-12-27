# Postador.site

SaaS para agendar e publicar fotos e vídeos no **Instagram, Facebook (Páginas), TikTok, YouTube, Pinterest, Threads e Bluesky** (o X tem integração pronta, mas fica escondido: `X_ENABLED`) a partir de um painel único. Cada rede é publicada de forma independente (Facebook e Instagram usam chamadas separadas).

## Stack

| Parte | Escolha |
|---|---|
| Site público + painel | Next.js 16 (App Router) + Tailwind |
| Banco | PostgreSQL + Prisma 7 |
| Login | Better Auth (e-mail/senha, Google opcional) |
| Agendamento | Redis + BullMQ, worker em processo separado |
| Cobrança | Mercado Pago (Assinaturas / preapproval) |
| Deploy | Docker Compose + Caddy (HTTPS automático) no VPS |

## Estrutura

```
prisma/schema.prisma       modelo multi-tenant (User → Workspace → Company → SocialAccount → Post → PostTarget)
src/app/(pt)/              páginas em português (layout raiz com <html lang="pt-BR">; o grupo não aparece no endereço)
src/app/(pt)/(site)/       site público: landing, /precos e guias
src/app/(pt)/(auth)/       /entrar e /cadastrar
src/app/(pt)/app/          painel logado (/app, /app/plano)
src/app/en/                página em inglês (layout raiz próprio)
src/app/api/auth/          rotas do Better Auth
src/app/api/webhooks/      webhook do Mercado Pago
src/app/media/[file]       mídia pública (Instagram/Threads/TikTok baixam daqui)
src/lib/plans.ts           limites de cada plano (Grátis / Pro)
src/lib/limits.ts          checagens de limite (empresas, contas, publicações/mês)
src/lib/social/            publicação por rede (portada do protótipo) + OAuth
src/lib/queue.ts           fila BullMQ (agendar, reagendar, tirar da fila)
src/lib/posts.ts           criar, cancelar, reagendar e tentar de novo uma publicação
src/lib/media.ts           upload em streaming e limpeza da mídia depois de publicar
src/worker/index.ts        worker que publica na hora marcada
src/worker/process-post.ts publicação de um post (cada rede independente) e conferência na partida
src/app/(pt)/app/publicacoes/ painel (agendadas / publicadas / com erro) e nova publicação
```

## Rodar localmente

```bash
cp .env.example .env            # preencha BETTER_AUTH_SECRET e TOKEN_ENCRYPTION_KEY (openssl rand -base64 32)
docker compose -f docker-compose.dev.yml up -d   # Postgres + Redis
npm install
npm run db:migrate
npm run dev                      # http://localhost:3000
npm run worker                   # em outro terminal
```

## Testes

Os testes usam o `node --test`, um PostgreSQL de verdade e, nos testes da fila, um Redis (o CI sobe os dois).
As APIs das redes são sempre mockadas (fetch falso): nenhum teste publica de verdade.
Localmente: `npx prisma migrate deploy` num banco de teste e depois `npm test`
(padrão: `postgresql://postador:postador@localhost:5432/postador_test`, ou defina `DATABASE_URL`).

## Como funciona o agendamento

1. O arquivo é enviado para `/api/media` (gravado em disco aos poucos, respeitando o limite do plano).
2. Ao agendar, o post e um destino por conta vão para o banco e um job entra na fila com atraso até a hora marcada.
3. Na hora, o worker publica cada destino de forma independente. Se uma rede falhar, as outras seguem;
   a que falhou é tentada de novo automaticamente (3 tentativas, com espera de 1 e 2 min) e, se ainda falhar,
   aparece em "Com erro" com o motivo e o botão "Tentar de novo".
4. Quando todas as redes publicam, o arquivo é apagado do disco. Com erro, ele fica guardado para o retry.
5. Ao subir, o worker recoloca na fila posts agendados que tenham sumido do Redis e apaga uploads abandonados (+24 h).

## Importar contas do protótipo antigo

Para trazer as contas do `data/accounts.json` do social-publisher para uma empresa:
`npm run import:legacy -- caminho/para/accounts.json <id-da-empresa>`.
Os tokens são criptografados ao salvar. Depois de conferir no painel, apague o arquivo antigo.

## Deploy no VPS (1 core / 2 GB)

1. A cada push na `main`, o GitHub Actions constrói a imagem e publica em `ghcr.io/gdinizcastro/postador` (o VPS não precisa compilar).
2. No VPS: instale Docker, crie um swap de 2 GB, copie `docker-compose.yml`, `Caddyfile` e `.env`.
3. Aponte o DNS de `postador.site` e `www` para o IP do VPS.
4. `docker compose pull && docker compose up -d`. As migrations rodam ao subir o app.

## Antes de abrir para clientes

- **Meta:** App Review das permissões e verificação da empresa.
- **TikTok:** auditoria do app (sem ela os posts saem privados) e verificação do domínio para fotos.
- **Threads:** no app da Meta, adicionar o caso de uso "Acessar a API do Threads" (permissões `threads_basic` e `threads_content_publish`). Redirect: `https://postador.site/api/connect/threads/callback`; desinstalar: `/api/connect/threads/deauthorize`; exclusão: `/api/connect/threads/data-deletion`. Sem App Review só conectam os testadores do Threads.
- **YouTube:** no Google Cloud, ativar a "YouTube Data API v3", criar cliente OAuth (Aplicativo da Web) com redirect `https://postador.site/api/connect/youtube/callback` e escopos `youtube.upload` e `youtube.readonly` na tela de consentimento. Cota padrão: 100 envios de vídeo por dia somando todos os clientes (aumento pelo formulário de auditoria). Para passar de 100 usuários, verificar o app OAuth no Google. Só vídeo.
- **Pinterest:** em developers.pinterest.com, criar o app (conta Business), redirect `https://postador.site/api/connect/pinterest/callback`, escopos `user_accounts:read`, `boards:read`, `boards:write`, `pins:read`, `pins:write`. Chaves em `PINTEREST_APP_ID`/`PINTEREST_APP_SECRET`. No acesso Trial deixe `PINTEREST_SANDBOX=true` (pins só visíveis para quem criou, sem vídeo); para clientes, pedir o acesso Standard (vídeo demo do OAuth + criação de pin) e trocar para `false` (os clientes reconectam a conta). Cada conta publica numa pasta escolhida em Contas.
- **Bluesky:** nada a configurar no servidor; o cliente conecta com usuário e senha de app. Texto até 300 caracteres; fotos acima de 1 MB são reduzidas automaticamente (sharp).
- **X:** a API cobra por uso; por isso o X fica só no plano Pro e escondido (`X_ENABLED`).
- **Mercado Pago:** configurar o webhook `https://postador.site/api/webhooks/mercadopago` (evento de assinaturas) e o `MERCADOPAGO_WEBHOOK_SECRET`.
- **Legendas com IA (Claude):** criar a chave em https://platform.claude.com/settings/keys e colocar em `ANTHROPIC_API_KEY`. Limite de usos por mês em `src/lib/plans.ts` (`aiCaptionsPerMonth`); teto geral opcional em `AI_GLOBAL_MONTHLY_LIMIT`. Defina também um limite de gasto mensal no Console da Claude.
