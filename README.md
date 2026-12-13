# Postador.site

SaaS para agendar e publicar fotos e vídeos no **Instagram, Facebook (Páginas), TikTok e X** a partir de um painel único. Cada rede é publicada de forma independente (Facebook e Instagram usam chamadas separadas).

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
src/app/(site)/            site público: landing e /precos
src/app/(auth)/            /entrar e /cadastrar
src/app/app/               painel logado (/app, /app/plano)
src/app/api/auth/          rotas do Better Auth
src/app/api/webhooks/      webhook do Mercado Pago
src/app/media/[file]       mídia pública (Instagram/TikTok baixam daqui)
src/lib/plans.ts           limites de cada plano (Grátis / Pro)
src/lib/limits.ts          checagens de limite (empresas, contas, publicações/mês)
src/lib/social/            publicação por rede (portada do protótipo) + OAuth
src/lib/queue.ts           fila BullMQ
src/worker/index.ts        worker que publica na hora marcada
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

Os testes usam o `node --test` e um PostgreSQL de verdade (o CI sobe um).
Localmente: `npx prisma migrate deploy` num banco de teste e depois `npm test`
(padrão: `postgresql://postador:postador@localhost:5432/postador_test`, ou defina `DATABASE_URL`).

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
- **X:** a API cobra por uso; por isso o X fica só no plano Pro.
- **Mercado Pago:** configurar o webhook `https://postador.site/api/webhooks/mercadopago` (evento de assinaturas) e o `MERCADOPAGO_WEBHOOK_SECRET`.
