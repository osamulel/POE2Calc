#!/bin/sh
set -eu
# O destino é sempre um novo banco. O banco ativo continua intacto.
file=${1:?informe o caminho do arquivo de backup}
test -s "$file"
case "$file" in
  /*) ;;
  *) file="$(pwd)/$file" ;;
esac
cd "$(dirname "$0")/../.."
database="poe2_restore_$(date -u +%Y%m%d%H%M%S)"
docker compose exec -T db pg_restore --list <"$file" >/dev/null
docker compose exec -T db createdb -U poe2 "$database"
docker compose exec -T db pg_restore -U poe2 --single-transaction --no-owner -d "$database" <"$file"
docker compose exec -T db psql -U poe2 -d "$database" -c 'SELECT digest, created_at FROM game_versions ORDER BY created_at DESC LIMIT 3'
printf 'Restauração separada em %s\n' "$database"
