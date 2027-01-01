#!/usr/bin/env bash
# Publica o plugin no SVN do WordPress.org: trunk/, tags/<versão>/ e assets/.
# Uma versão já publicada não muda: nesse caso, só as imagens de assets/ são atualizadas.
# A senha do SVN vem da variável WPORG_SVN_PASSWORD e nunca aparece no comando.
set -euo pipefail

slug=postador-site-social-publisher
url=${WPORG_SVN_URL:-https://plugins.svn.wordpress.org/$slug}
here=$(cd "$(dirname "$0")" && pwd)
if [ -z "${WPORG_SVN_PASSWORD:-}" ]; then
  echo "Falta a senha do SVN: segredo PLUGIN_WORDPRESS (GitHub › Settings › Secrets and variables › Actions)." >&2
  exit 1
fi

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
python3 "$here/build.py" --wporg "$work/plugin.zip"
unzip -q "$work/plugin.zip" -d "$work/new"
new=$work/new/$slug
version=$(sed -n 's/^Stable tag: *//p' "$new/readme.txt" | tr -d '\r')
[[ $version =~ ^[0-9]+(\.[0-9]+)+$ ]] || { echo "Versão inválida: $version" >&2; exit 1; }

svn checkout -q --non-interactive "$url" "$work/svn"
cd "$work/svn"
mkdir -p trunk tags assets
svn add -q --force trunk tags assets

rsync -rc --delete --exclude=.svn "$here/diretorio-wordpress/" assets/
if [ -e "tags/$version" ]; then
  echo "A versão $version já está publicada; só as imagens são conferidas."
else
  rsync -rc --delete --exclude=.svn "$new/" trunk/
fi

svn add -q --force trunk assets
svn status | sed -n 's/^! *//p' | while IFS= read -r gone; do svn delete -q "$gone"; done
find assets -name '*.png' -exec svn propset -q svn:mime-type image/png {} +
[ -e "tags/$version" ] || svn copy -q trunk "tags/$version"

if [ -z "$(svn status -q)" ]; then
  echo "Nada a publicar."
  exit 0
fi
svn status -q
printf '%s' "$WPORG_SVN_PASSWORD" | svn commit --non-interactive --no-auth-cache \
  --username "${WPORG_SVN_USERNAME:-gcastro}" --password-from-stdin -m "Version $version"
