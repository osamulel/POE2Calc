#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
umask 077
destination=${1:-./backups}
mkdir -p "$destination"
output="$destination/poe2-$(date -u +%Y%m%dT%H%M%SZ).bak"
set -C
docker compose exec -T db pg_dump -U poe2 -d poe2 -Fc >"$output"
docker compose exec -T db pg_restore --list <"$output" >/dev/null
printf '%s\n' "$output"
