#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
if [ ! -f .env ] && [ -z "${POSTGRES_PASSWORD:-}" ]; then
  umask 077
  password=$(od -An -N 32 -tx1 /dev/urandom | tr -d ' \n')
  test "${#password}" = 64
  (set -C; printf 'POSTGRES_PASSWORD=%s\n' "$password" >.env)
fi
docker compose up -d --build --wait
