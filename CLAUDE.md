# Postador.site — contexto do projeto

> **Atualização (dez/2026):** o projeto virou o **Postador.site**, um SaaS multiusuário para vender (site público, plano grátis limitado + plano pago mensal via Mercado Pago). A nova aplicação (Next.js + Postgres/Prisma + Redis/BullMQ) fica na raiz do repo; o protótipo original fica isolado em `legacy/social-publisher/` como referência da lógica de publicação por rede. As seções abaixo descrevem o contexto original do protótipo — partes sobre "dois usuários" e "perguntas em aberto" estão desatualizadas.

## Objetivo
Ferramenta simples (visual limpo) para conectar contas de **Facebook (Páginas), Instagram, TikTok e X** e **publicar foto ou vídeo com descrição automaticamente**.
Requisito importante: **Facebook e Instagram são publicados de forma individual e independente** (chamadas de API separadas), e NÃO pelo recurso padrão do Facebook de "compartilhar no Instagram".

## Usuários e cenário
- Dois usuários: o dono do projeto e a esposa.
- Dono: 1 empresa (Facebook, Instagram, TikTok); futuramente outra empresa com outras redes.
- Esposa: 4 empresas (Instagram, Facebook, X, TikTok); pode abrir novas.
- Querem painel que mostre o que está **agendado** em cada rede.

## Decisões já tomadas
- **Uma única instalação** (não copiar o app por empresa).
- Modelo: `Usuário (login próprio) → Empresa(s) → Contas de rede → Publicações`. Seletor de empresa no topo; cada empresa pertence a um usuário (compartilhamento opcional no futuro).
- **Hospedagem em VPS** (decidido pelo usuário): app 24h, login, HTTPS público (exigido pelo Instagram), agendamento confiável.
- **Agendamento com fila própria**: só o Facebook agenda nativamente pela API; Instagram, TikTok e X não. Worker em segundo plano publica na hora marcada; mídia guardada até publicar e depois apagada.
- Painel mostra, por empresa/rede: agendadas, publicadas (com link se possível) e com erro (motivo + tentar de novo). Só dá para listar o que foi agendado pelo próprio app.
- Tokens guardados criptografados no servidor.

## Protótipo (`legacy/social-publisher/`)
Node.js 20+, **sem dependências**, interface em HTML puro. Sobe sem erros no Node 20 e tem teste básico (`npm test` dentro da pasta, usa `node --test`). **Não foi testado contra as APIs reais** das redes.
- `server.js`: servidor HTTP; OAuth Meta (token longo; lista Páginas e Instagram Business vinculados), OAuth TikTok, OAuth2 PKCE do X; endpoints `/api/config`, `/api/accounts`, `/api/upload` (corpo bruto), `/api/publish`, `/api/tiktok/options`, `/media/*` (público); armazenamento em `data/accounts.json`.
- `public/index.html`: tela única (contas, upload, legenda, seleção de contas, resultado por conta).
- `.env.example`, `package.json`, `README.md`.
- Hoje é de **uma só pessoa/empresa**: sem login, empresas, banco, fila ou agendamento. Precisa ser reestruturado.

### Como cada rede publica (implementado)
- **Facebook:** `POST /{page-id}/photos` ou `graph-video.facebook.com/{page-id}/videos` com upload multipart, token da Página.
- **Instagram:** cria container (`image_url` ou `media_type=REELS` + `video_url`), espera `status_code=FINISHED`, depois `media_publish`. Exige URL pública HTTPS; foto só JPEG.
- **TikTok:** Content Posting API (`video/init` com FILE_UPLOAD em blocos de 10 MB; foto via `content/init` PULL_FROM_URL; `creator_info` para privacidade; polling de status).
- **X:** API v2 (`/2/media/upload` para imagem; initialize/append/finalize/status para vídeo; `/2/tweets`).

## Limites e riscos conhecidos
- **Meta:** escopos `pages_show_list, pages_manage_posts, pages_read_engagement, business_management, instagram_basic, instagram_content_publish`. Instagram precisa ser conta Profissional vinculada a uma Página. Em modo desenvolvimento funciona para quem tem papel no app (usuário + esposa como admins/testadores), sem App Review.
- **TikTok:** sem auditoria do app, posts saem privados (SELF_ONLY); foto por URL exige domínio verificado. Maior gargalo — iniciar a auditoria cedo.
- **X:** postar via API exige plano com escrita; texto até 280 caracteres.
- Nomes de campos/escopos das APIs mudam: validar na documentação oficial ao implementar.

## Roteiro proposto
1. Banco (SQLite ou Postgres), login por usuário (senha com hash; sessão), empresas, contas por empresa, tokens criptografados.
2. Publicar escolhendo a empresa (reaproveitar a lógica por rede do protótipo).
3. Fila + worker de agendamento; painel de agendadas / publicadas / com erro; retry.
4. Calendário; legenda diferente por rede; repetição de posts.
5. Deploy no VPS: HTTPS (domínio + proxy reverso), processo supervisionado (systemd/pm2), backup do banco, `.env` fora do git.

## Perguntas em aberto para o início da próxima sessão
- Stack da versão com banco/login (manter Node puro ou adotar framework, ex.: Express/Fastify + SQLite)?
- Domínio e sistema do VPS (Linux?) para planejar o deploy.
- Já existem os apps de desenvolvedor (Meta, TikTok, X) criados?

## Segurança
Nunca commitar `.env`, `data/` nem `uploads/` (adicionar ao `.gitignore`).
