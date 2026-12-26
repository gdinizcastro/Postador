#!/bin/bash
# Mantém só as 2 versões anteriores mais novas do Postador (postador:pre-prNN), para voltar se algo falhar.
# Apaga também as versões baixadas com o código do merge no nome, menos as que são a versão no ar ou uma das 2.
# Não mexe em outras imagens, em volumes nem nos backups do banco.
set -euo pipefail
MANTER=2
REPO=ghcr.io/gdinizcastro/postador

tags=$(docker image ls --format '{{.Repository}}:{{.Tag}}')
pre=$(grep -E '^postador:pre-pr[0-9]+$' <<<"$tags" | sort -Vr || true)
tail -n +$((MANTER + 1)) <<<"$pre" | xargs -r -n1 docker rmi

# Imagens que ficam: latest, as 2 anteriores e as usadas por qualquer contêiner.
docker image inspect "$REPO:latest" >/dev/null   # sem a latest, para aqui sem apagar mais nada
ficam=$(
  { echo "$REPO:latest"; head -n "$MANTER" <<<"$pre"; } | xargs -r docker image inspect --format '{{.Id}}'
  docker ps -aq | xargs -r docker inspect --format '{{.Image}}'
)
for tag in $(grep -E "^$REPO:[0-9a-f]{40}\$" <<<"$tags" || true); do
  id=$(docker image inspect --format '{{.Id}}' "$tag")
  grep -qxF "$id" <<<"$ficam" || docker rmi "$tag"
done
