=== Postador: publicar nas redes sociais ===
Contributors: postador
Tags: redes sociais, instagram, facebook, agendamento, publicar
Requires at least: 6.2
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: 1.0.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Publique no seu site e envie o post para Facebook, Instagram, Threads, TikTok, Pinterest e Bluesky, na hora ou com data marcada.

== Description ==

O plugin liga o seu site ao [Postador.site](https://postador.site). Ao publicar um post, ele vai para as redes que você escolher, com a imagem destacada, uma legenda e o link.

* Escolha em cada post se ele vai para as redes, ou ligue o envio automático.
* Use um modelo de legenda com título, resumo, link e hashtags, ou escreva uma legenda para cada post.
* Envie na hora, algum tempo depois ou em uma data marcada.
* Veja no próprio post o que saiu em cada rede, com o link, e o motivo quando algo dá errado.
* Se você tirar o post do ar antes da hora marcada, o envio às redes é cancelado.

É preciso ter uma conta no Postador. Funciona também com a conta grátis, dentro dos limites dela. O TikTok pede que você confirme cada post no Postador antes de ele sair. YouTube e X não recebem posts pelo plugin.

== Installation ==

1. Em Plugins › Adicionar novo › Enviar plugin, escolha o arquivo .zip e ative.
2. No Postador, conecte as suas redes e crie uma chave na tela API do Postador (https://postador.site/app/api).
3. No WordPress, abra Configurações › Postador e cole a chave.

Para não guardar a chave no banco de dados, defina POSTADOR_API_KEY no arquivo wp-config.php.

== Serviço externo ==

O plugin envia dados ao Postador.site, o serviço que publica nas redes. Isso acontece quando você conecta a conta, abre as configurações do plugin, envia um post ou consulta o andamento dele. São enviados a chave da API, a legenda (título, resumo, link e tags do post), a imagem e a data escolhida. A cada algumas horas, o plugin também consulta se há uma versão nova.

* Termos: https://postador.site/termos
* Privacidade: https://postador.site/privacidade

== Frequently Asked Questions ==

= O post não tem imagem. O que acontece? =

As redes pedem uma imagem. O plugin usa a imagem destacada, a primeira imagem do texto ou a imagem padrão das configurações. Sem nenhuma delas, o post não é enviado e o motivo aparece na tela.

= Os posts antigos vão para as redes? =

Não. O envio automático vale só para posts novos. Para enviar um antigo, abra o post e clique em "Enviar às redes".

== Changelog ==

= 1.0.0 =
* Primeira versão.
