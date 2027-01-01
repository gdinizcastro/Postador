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

## Textos e tradução

O código tem os textos em inglês. O português fica em `postador/languages/postador-pt_BR.po`; o `build.py` atualiza o arquivo, para se faltar alguma tradução e gera o `.mo`. Precisa do `gettext`.

## Diretório do WordPress.org

- `python3 wordpress/build.py --wporg pasta/postador-site-social-publisher.zip` gera a versão do diretório: pasta e arquivo principal com o slug `postador-site-social-publisher`, sem o `updater.php` e o `Update URI` (não são aceitos lá) e sem `languages/` (as traduções ficam em translate.wordpress.org). Antes de enviar, passe o Plugin Check (plugin oficial).
- O .zip baixado do Postador.site continua na pasta `postador/`: se ela mudar, a atualização desativa o plugin de quem já instalou.
- Depois da aprovação, importe o `postador-pt_BR.po` em translate.wordpress.org; até ser aprovado lá, as telas dessa versão ficam em inglês.
- Conta: `gcastro` (campo Contributors do `readme.txt`). O `readme.txt` precisa ficar em inglês.
- Publicação: a Action "Plugin WordPress.org" roda o `publicar.sh` a cada merge na `main` que mude `wordpress/`. Versão nova vai para `trunk/` e `tags/<versão>/`, e as imagens de `diretorio-wordpress/` vão para `assets/`. Para publicar uma mudança no código ou no `readme.txt`, é preciso trocar a versão.
- A senha do SVN fica no segredo `WPORG_SVN_PASSWORD` do GitHub. Ela é gerada no perfil do WordPress.org, em Account & Security, e não é a senha da conta.

## Testar

Aponte um WordPress local para um Postador local, no `wp-config.php`: `define( 'POSTADOR_SITE', 'http://localhost:3000' );`
