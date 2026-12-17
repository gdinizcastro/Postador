#!/bin/sh
# Grava o espaço dos volumes do servidor de arquivos em JSON para o painel admin do Postador.
# Rodado a cada 5 minutos por postador-status.timer. Só lê; não mexe em nada.
set -eu
OUT_DIR=/var/lib/postador-status
OUT="$OUT_DIR/status.json"
mkdir -p "$OUT_DIR"
vol() { # nome ponto-de-montagem
  df -B1 --output=size,used,avail "$2" 2>/dev/null | tail -1 | awk -v n="$1" -v m="$2" '{printf "{\"name\":\"%s\",\"mount\":\"%s\",\"total\":%s,\"used\":%s,\"free\":%s}", n, m, $1, $2, $3}'
}
MEDIA=$(vol "Mídias (Garage)" /srv/pessoal)
BACKUP=$(vol "Backups do sistema" /srv/backup-amigavirtual)
ROOT=$(vol "Disco do sistema" /)
MEM_TOTAL=$(awk '/MemTotal/ {print $2*1024}' /proc/meminfo)
MEM_FREE=$(awk '/MemAvailable/ {print $2*1024}' /proc/meminfo)
LOAD=$(cut -d' ' -f2 /proc/loadavg)
CPUS=$(nproc)
VOLS=""
for v in "$MEDIA" "$BACKUP" "$ROOT"; do [ -n "$v" ] && VOLS="${VOLS:+$VOLS,}$v"; done
printf '{"generatedAt":%s,"volumes":[%s],"memTotal":%s,"memFree":%s,"load":%s,"cpus":%s}\n' \
  "$(date +%s)" "$VOLS" "$MEM_TOTAL" "$MEM_FREE" "$LOAD" "$CPUS" > "$OUT.tmp"
mv "$OUT.tmp" "$OUT"
chmod 644 "$OUT"
