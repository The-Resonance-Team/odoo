#!/usr/bin/env bash
# Verification gate for @odoo/pkg-db schema changes.
# Runs static checks, then migrations + integration tests against a throwaway postgres:19.
# Env: GATE_PORT (default 5434), GATE_IMAGE (default postgres:19), GATE_KEEP=1 keeps the container.
# On exit (also on failure, INT, TERM) the run's container is removed together with its anonymous
# volumes, then unused anonymous volumes are pruned (never named volumes, images or build cache).
# Container lifecycle goes through scripts/engine.ts (dockerode). This shell does not invoke docker.
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PKG="$ROOT/packages/pkg-db"
PORT="${GATE_PORT:-5434}"
IMAGE="${GATE_IMAGE:-postgres:19}"
NAME="odoo-pkg-db-gate-$$"
BASE="postgresql://odoo:odoo@127.0.0.1:$PORT"
ENGINE=(bun "$ROOT/scripts/engine.ts")
FAILED=()

cleanup() {
  "${ENGINE[@]}" gate-cleanup --name "$NAME" || true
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
if ! "${ENGINE[@]}" gate-start --name "$NAME" --image "$IMAGE" --port "$PORT"; then
  echo "FAIL docker-start (is port $PORT busy? set GATE_PORT)"
  exit 1
fi
if ! "${ENGINE[@]}" gate-ready --port "$PORT"; then
  echo "FAIL postgres-ready"
  exit 1
fi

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
