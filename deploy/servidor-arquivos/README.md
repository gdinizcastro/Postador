# Monitor do servidor de arquivos (painel admin)

O painel `/admin` mostra o espaço do servidor de arquivos lendo um `status.json` gerado lá.

## Instalar no servidor de arquivos (root)
1. Copiar `postador-status.sh` para `/usr/local/bin/` (chmod 755) e os arquivos `.service` e `.timer` para `/etc/systemd/system/`.
2. `systemctl daemon-reload && systemctl enable --now postador-status.timer`; conferir `/var/lib/postador-status/status.json`.
3. Gerar um token (`openssl rand -hex 32`) e, no bloco `arquivos.postador.site` do Caddyfile, antes do proxy do Garage:

```
@postador_status {
	path /_status
	header Authorization "Bearer TOKEN_AQUI"
}
handle @postador_status {
	rewrite * /status.json
	root * /var/lib/postador-status
	file_server
}
handle /_status {
	respond 404
}
```
4. `caddy validate` e `systemctl reload caddy`.

## No VPS do site
No `.env`: `STORAGE_STATUS_URL=https://arquivos.postador.site/_status` e `STORAGE_STATUS_TOKEN=<o mesmo token>`; recriar app.

# Instalador do app Windows (download público)

O site manda `/download/windows` para `https://arquivos.postador.site/download/Postador-Setup.exe` (ver `src/lib/desktop.ts`).

## Instalar no servidor de arquivos (root), uma vez
1. `mkdir -p /var/www/postador-downloads`
2. No bloco `arquivos.postador.site` do Caddyfile, antes do proxy do Garage:

```
handle /download/* {
	root * /var/www/postador-downloads
	uri strip_prefix /download
	header Content-Disposition attachment
	header Cache-Control "public, max-age=300"
	file_server
}
```
3. `caddy validate --config /etc/caddy/Caddyfile` e `systemctl reload caddy`.

## A cada versão nova
1. Baixar o `.exe` da Release `desktop-v<versão>` do GitHub.
2. Copiar para `/var/www/postador-downloads/` com o nome da versão (`Postador-Setup-1.0.0.exe`) e também como `Postador-Setup.exe` (o link fixo).
3. Trocar `version` (e `sizeMB`) em `src/lib/desktop.ts`.
