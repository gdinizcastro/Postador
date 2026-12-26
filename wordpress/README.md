# Plugin do Postador para WordPress

Código em `postador/`. Usa a API de clientes (`/api/v1`) com uma chave criada em `/app/api`.

- `includes/api.php`: configurações e chamadas à API.
- `includes/content.php`: legenda e imagem (sempre em JPEG, aceito por todas as redes).
- `includes/sender.php`: fila no WP-Cron, tentativas, cancelamento. O pedido e a `Idempotency-Key` são salvos antes do envio: repetir não publica duas vezes.
- `includes/box.php` e `includes/settings.php`: quadro no post e tela Configurações › Postador.
- `includes/updater.php`: avisa de versão nova pelo `public/downloads/postador-wordpress.json`.

## Lançar uma versão

1. Troque a versão em `postador.php` (cabeçalho e `POSTADOR_VERSION`), em `readme.txt` (Stable tag e Changelog) e em `public/downloads/postador-wordpress.json`.
2. Rode `python3 wordpress/build.py`, que grava `public/downloads/postador-wordpress.zip`, e faça commit do zip. O teste `tests/wordpress-plugin.test.ts` confere se está tudo igual.
3. Ao publicar o site, os WordPress com o plugin recebem o aviso de atualização.

Para o diretório do WordPress.org: `python3 wordpress/build.py --wporg pasta/postador.zip` tira o `updater.php` e o cabeçalho `Update URI`, que não são aceitos lá. O diretório também exige a descrição do `readme.txt` em inglês (conferido com o Plugin Check em 26/12/2026: fora esses dois pontos, nenhum erro).

## Testar

Aponte um WordPress local para um Postador local, no `wp-config.php`: `define( 'POSTADOR_SITE', 'http://localhost:3000' );`
