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
