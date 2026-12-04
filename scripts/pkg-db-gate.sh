#!/usr/bin/env bash
# Verification gate for @odoo/pkg-db schema changes.
# Runs static checks, then migrations + integration tests against a throwaway postgres:19.
# Env: GATE_PORT (default 5434), GATE_IMAGE (default postgres:19), GATE_KEEP=1 keeps the container.
# On exit (also on failure, INT, TERM) the run's container is removed together with its anonymous
# volumes, then unused anonymous volumes are pruned (never named volumes, images or build cache).
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PKG="$ROOT/packages/pkg-db"
PORT="${GATE_PORT:-5434}"
IMAGE="${GATE_IMAGE:-postgres:19}"
NAME="odoo-pkg-db-gate-$$"
BASE="postgresql://odoo:odoo@127.0.0.1:$PORT"
FAILED=()

cleanup() {
  if [ "${GATE_KEEP:-0}" != 1 ]; then
    docker rm -f -v "$NAME" >/dev/null 2>&1 || true
    docker volume prune -f >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

step() {
  local label="$1"
  shift
  echo "==> $label"
  if "$@"; then echo "PASS $label"; else echo "FAIL $label"; FAILED+=("$label"); fi
}

in_pkg() { (cd "$PKG" && "$@"); }
in_root() { (cd "$ROOT" && "$@"); }

export DATABASE_URL="$BASE/odoo_test_gate"
export SCHEMA_TEST_DATABASE_URL="$BASE/odoo_test_gate"
export SHADOW_DATABASE_URL="$BASE/odoo_shadow"

step generate in_root bun --filter @odoo/pkg-db generate
step fmt in_root bun fmt --check
step lint in_root bun lint
step lint:boundaries in_root bun lint:boundaries
step check in_root bun check

echo "==> start $IMAGE on port $PORT"
if ! docker run -d --name "$NAME" -e POSTGRES_USER=odoo -e POSTGRES_PASSWORD=odoo \
  -e POSTGRES_DB=postgres -p "127.0.0.1:$PORT:5432" "$IMAGE" >/dev/null; then
  echo "FAIL docker-start (is port $PORT busy? set GATE_PORT)"
  exit 1
fi
ready=0
for _ in $(seq 1 60); do
  if docker exec "$NAME" pg_isready -U odoo -d postgres >/dev/null 2>&1 &&
    docker exec "$NAME" psql -U odoo -d postgres -c 'select 1' >/dev/null 2>&1; then
    ready=1
    # the image restarts once during init; require two consecutive successes
    sleep 2
    docker exec "$NAME" psql -U odoo -d postgres -c 'select 1' >/dev/null 2>&1 && break
    ready=0
  fi
  sleep 1
done
if [ "$ready" != 1 ]; then echo "FAIL postgres-ready"; exit 1; fi
docker exec "$NAME" psql -U odoo -d postgres -tAc 'show server_version' | sed 's/^/postgres server_version: /'
docker exec "$NAME" createdb -U odoo odoo_test_gate
docker exec "$NAME" createdb -U odoo odoo_shadow

step migrate-deploy in_pkg bunx --bun prisma migrate deploy
step migrate-diff in_pkg bunx --bun prisma migrate diff --from-migrations prisma/migrations --to-schema prisma --exit-code
step test:integration in_root bun --filter @odoo/pkg-db test:integration
step test in_root bun --filter @odoo/pkg-db test

echo
if [ "${#FAILED[@]}" -eq 0 ]; then
  echo "GATE GREEN"
  exit 0
fi
echo "GATE RED: ${FAILED[*]}"
exit 1
