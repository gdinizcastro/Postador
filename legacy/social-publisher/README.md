# Social Publisher

App local (Node.js 20+, sem dependências) com interface web simples. Conecta Facebook (Páginas), Instagram, TikTok e X, e publica foto/vídeo + descrição.
Facebook e Instagram usam **chamadas de API separadas** — nada é "compartilhado" do Facebook para o Instagram.

## Rodar
1. Instale o Node.js LTS (https://nodejs.org).
2. Copie `.env.example` para `.env` e preencha (veja abaixo).
3. `node server.js` e abra http://localhost:3000.

## URL pública (HTTPS)
Instagram (e foto no TikTok) baixam a mídia de uma URL pública. Rodando no PC, use um túnel:
`cloudflared tunnel --url http://localhost:3000` → coloque a URL `https://...` em `PUBLIC_BASE_URL` e use-a também nos redirect URIs abaixo.
(Ou hospede o app online; o mesmo código funciona.)

## Criar os apps (precisa fazer uma vez)
Redirect URIs: `PUBLIC_BASE_URL` + `/auth/meta/callback`, `/auth/tiktok/callback`, `/auth/x/callback`.

- **Meta** (developers.facebook.com): app tipo Business; permissões `pages_show_list`, `pages_manage_posts`, `pages_read_engagement`, `business_management`, `instagram_basic`, `instagram_content_publish`. O Instagram precisa ser conta **Profissional (Business/Creator) vinculada a uma Página**. Em modo desenvolvimento funciona para você (admin/testador) sem revisão; para outras pessoas é preciso App Review.
- **TikTok** (developers.tiktok.com): produtos Login Kit + Content Posting API (Direct Post), escopos `user.info.basic`, `video.publish`. Enquanto o app não for auditado pelo TikTok, os posts saem **privados (SELF_ONLY)**. Foto por URL exige domínio verificado.
- **X** (developer.x.com): app OAuth 2.0 com permissão de leitura e escrita; escopos usados: `tweet.read tweet.write users.read media.write offline.access`. Postar via API exige plano com escrita (o gratuito tem limite mensal); texto até 280 caracteres.

## Observações
- Instagram: fotos só JPEG; vídeos são publicados como Reels.
- Tokens ficam em `data/accounts.json` (não compartilhe; use só no seu PC/servidor).
- Código **não testado contra as APIs reais** — espere ajustes finos (nomes de campos/escopos mudam). Erros de cada plataforma aparecem por conta na tela.
