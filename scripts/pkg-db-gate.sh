#!/usr/bin/env bash
# Verification gate for @odoo/pkg-db schema changes.
# Mirrors CI: static checks, unit tests, then the isolated schema runner
# (packages/pkg-db/scripts/isolated-schema-gate.sh), which owns a disposable
# postgres:19 container with no published port, deploys every migration,
# checks drift and runs the schema suites with its fixture proof. The two
# owned migration fixture suites create their own containers.
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PKG="$ROOT/packages/pkg-db"
BUN="$(command -v bun)"
GATE_TMP="${GATE_TMPDIR:-/tmp/odoo-ci-tmp}"
FAILED=()

step() {
  local label="$1"
  shift
  echo "==> $label"
  if "$@"; then echo "PASS $label"; else echo "FAIL $label"; FAILED+=("$label"); fi
}

in_pkg() { (cd "$PKG" && "$@"); }
in_root() { (cd "$ROOT" && "$@"); }
# Same clean environment CI gives the isolated runner and fixture suites.
isolated() { env -i PATH="$(dirname "$BUN"):$PATH" HOME="$HOME" CI=true TMPDIR="$GATE_TMP" "$@"; }

install -d -m 0700 "$GATE_TMP"

step generate in_root env \
  DATABASE_URL=postgresql://placeholder:placeholder@127.0.0.1:5432/placeholder \
  SHADOW_DATABASE_URL=postgresql://placeholder:placeholder@127.0.0.1:5432/placeholder_shadow \
  bun --filter @odoo/pkg-db generate
step fmt in_root bun fmt --check
step lint in_root bun lint
step lint:boundaries in_root bun lint:boundaries
step check in_root bun check
step test in_root bun --filter @odoo/pkg-db test
step isolated-schema-gate in_pkg isolated bash scripts/isolated-schema-gate.sh
step owned-fixture-suites in_pkg isolated bun test --no-env-file --check \
  ./tests/migration-catalog.integration.ts ./tests/legacy-public-upgrade.integration.ts

echo
if [ "${#FAILED[@]}" -eq 0 ]; then
  echo "GATE GREEN"
  exit 0
fi
echo "GATE RED: ${FAILED[*]}"
exit 1
