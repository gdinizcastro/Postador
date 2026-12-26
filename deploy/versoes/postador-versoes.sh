#!/bin/bash
# Mantém só as 2 versões anteriores mais novas do Postador (postador:pre-prNN), para voltar se algo falhar.
# Não mexe na versão no ar, em outras imagens, em volumes nem nos backups do banco.
set -euo pipefail
MANTER=2
docker image ls --format '{{.Repository}}:{{.Tag}}' \
  | { grep -E '^postador:pre-pr[0-9]+$' || true; } \
  | sort -Vr | tail -n +$((MANTER + 1)) | xargs -r -n1 docker rmi
