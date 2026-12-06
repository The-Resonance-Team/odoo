#!/usr/bin/env bash
# Recapture a localization differential vector from a disposable Odoo 20 (not run in CI).
#
#   scripts/capture-l10n.sh vn|uk|cn|us
#
# Writes packages/addon-l10n-<template>/tests/vectors/odoo-<template>.json.
# Environment: ODOO_OLD (Odoo 20 checkout; default: an `odoo-old` directory next to the repository).
# The Odoo image is the pkg-tax capture runtime (same pinned Dockerfile and constraints); the Odoo
# commit, PostgreSQL image digest and Python base digest are pinned. Only the named localization
# module plus account are installed, empty database, no demo data. The database password is
# random per run and never written anywhere. Container lifecycle goes through scripts/engine.ts.
set -euo pipefail

ODOO_COMMIT=67611077d3eee3553491e6e6a8afe5d538dbeb7b
PG_IMAGE=postgres@sha256:4ea94de574c17f0372722806c949757050fbb1cd7648410fe45d6bba275cc00e # postgres:19

TEMPLATE=${1:-}
case "$TEMPLATE" in
  vn) MODULE=l10n_vn; COUNTRY=base.vn ;;
  uk) MODULE=l10n_uk; COUNTRY=base.uk ;;
  cn) MODULE=l10n_cn; COUNTRY=base.cn ;;
  us) MODULE=l10n_us_account; COUNTRY=base.us ;;
  *) echo "usage: $0 vn|uk|cn|us" >&2; exit 1 ;;
esac

HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$HERE/.." && pwd)
ENGINE=(bun "$ROOT/scripts/engine.ts")
OUT_DIR="$ROOT/packages/addon-l10n-$TEMPLATE/tests/vectors"

if [ -z "${ODOO_OLD:-}" ]; then
  for candidate in "$ROOT/../odoo-old" "$ROOT/../../odoo-old"; do
    [ -d "$candidate" ] && ODOO_OLD=$candidate && break
  done
fi
: "${ODOO_OLD:?set ODOO_OLD to the Odoo 20 checkout (commit $ODOO_COMMIT)}"
ODOO_OLD=$(cd "$ODOO_OLD" && pwd)

RUN_ID=$$
NET=l10n-capture-net-$RUN_ID
PG=l10n-capture-pg-$RUN_ID
DB=capture

actual=$(git -C "$ODOO_OLD" rev-parse HEAD)
if [ "$actual" != "$ODOO_COMMIT" ]; then
  echo "refusing to run: $ODOO_OLD is at $actual, expected $ODOO_COMMIT" >&2
  exit 1
fi
if [ -n "$(git -C "$ODOO_OLD" status --porcelain --untracked-files=no)" ]; then
  echo "refusing to run: $ODOO_OLD has local modifications" >&2
  exit 1
fi

cleanup() {
  "${ENGINE[@]}" capture-cleanup --container "$PG" --network "$NET" || true
  rm -rf "$BUILD_DIR"
}
BUILD_DIR=$(mktemp -d)
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

cp "$ROOT/packages/pkg-tax/scripts/Dockerfile" "$ROOT/packages/pkg-tax/scripts/pip-constraints.txt" "$BUILD_DIR/"
cp "$ODOO_OLD/requirements.txt" "$BUILD_DIR/requirements.txt"
INPUTS_SHA=$(cat "$BUILD_DIR/Dockerfile" "$BUILD_DIR/pip-constraints.txt" "$BUILD_DIR/requirements.txt" | sha256sum | cut -d' ' -f1)
IMAGE_TAG=pkg-tax-capture:$INPUTS_SHA
IMAGE_ID=$("${ENGINE[@]}" capture-image --tag "$IMAGE_TAG" --context "$BUILD_DIR")

PGPW=$(head -c 12 /dev/urandom | od -An -tx1 | tr -d " \n")
"${ENGINE[@]}" capture-network --name "$NET"
CAPTURE_PG_PASSWORD="$PGPW" "${ENGINE[@]}" capture-pg-start --name "$PG" --network "$NET" --image "$PG_IMAGE"
"${ENGINE[@]}" capture-pg-ready --name "$PG"

ODOO_USER="$(id -u):$(id -g)"
run_odoo() {
  "${ENGINE[@]}" capture-run --network "$NET" --image "$IMAGE_TAG" --user "$ODOO_USER" --mount "$ODOO_OLD" -- "$@"
}
ODOO_ARGS=(--db_host="$PG" --db_user=odoo --db_password="$PGPW" -d "$DB" --data-dir=/tmp/odoo-data)

# 1. Base, then pin the company country so the chart auto-install hook picks the wanted template.
run_odoo python /odoo/odoo-bin "${ODOO_ARGS[@]}" --without-demo=True --stop-after-init --log-level=warn -i base
printf "env.company.partner_id.country_id = env.ref('%s')\nenv.cr.commit()\n" "$COUNTRY" |
  run_odoo python /odoo/odoo-bin shell "${ODOO_ARGS[@]}" --log-level=warn

# 2. Install account and the localization; the hook loads the matching chart.
run_odoo python /odoo/odoo-bin "${ODOO_ARGS[@]}" --without-demo=True --stop-after-init --log-level=warn -i "account,$MODULE"

# 3. Dump the loaded chart objects as JSON.
mkdir -p "$OUT_DIR"
{
  printf 'CAPTURE_META = %s\n' "$(printf '{"odooCommit":"%s","imageId":"%s","imageInputsSha256":"%s","template":"%s","module":"%s"}' \
    "$ODOO_COMMIT" "$IMAGE_ID" "$INPUTS_SHA" "$TEMPLATE" "$MODULE")"
  cat "$HERE/capture-l10n.py"
} | run_odoo python /odoo/odoo-bin shell "${ODOO_ARGS[@]}" --log-level=warn > "$OUT_DIR/odoo-$TEMPLATE.json.tmp"
mv "$OUT_DIR/odoo-$TEMPLATE.json.tmp" "$OUT_DIR/odoo-$TEMPLATE.json"
echo "wrote $OUT_DIR/odoo-$TEMPLATE.json (image inputs $INPUTS_SHA)"
