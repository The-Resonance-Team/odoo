#!/usr/bin/env bash
# Recapture a tax-option differential vector from disposable Odoo 20 (not run in CI).
#
#   packages/pkg-tax/scripts/capture-tax-options.sh [us|withholding|pt|ar]
#
# The default, us, installs l10n_us_account. Withholding also installs
# l10n_account_withholding_tax and exercises both addons together; pt installs l10n_pt;
# the ar scope installs l10n_ar_withholding and exercises its shared withholding dependency.
# Environment: ODOO_OLD (Odoo 20 checkout; default: an `odoo-old` directory next to the repository).
# The Odoo image is the pkg-tax capture runtime (same pinned Dockerfile and constraints); the Odoo
# commit, PostgreSQL image digest and Python base digest are pinned. The database password is
# random per run and never written anywhere. Container lifecycle goes through scripts/engine.ts.
set -euo pipefail

ODOO_COMMIT=67611077d3eee3553491e6e6a8afe5d538dbeb7b
PG_IMAGE=postgres@sha256:4ea94de574c17f0372722806c949757050fbb1cd7648410fe45d6bba275cc00e # postgres:19
PY_BASE_DIGEST=sha256:44cf1793efa7c7a476bb0f2cff81443f4a072c90c1cb127e2924933daa3e8c64     # python:3.12-slim-bookworm

HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$HERE/../../.." && pwd)
ENGINE=(bun "$ROOT/scripts/engine.ts")
OUT_DIR=$(cd "$HERE/../tests" && pwd)/vectors
SCOPE=${1:-us}
PREFIX_SCRIPT=
if [ "$#" -gt 1 ]; then
  echo "usage: $0 [us|withholding|pt|ar]" >&2
  exit 2
fi
case "$SCOPE" in
  us)
    MODULES=account,l10n_us_account
    CAPTURE_SCRIPT=capture-tax-options.py
    COUNTRY=us
    ;;
  withholding)
    MODULES=account,l10n_us_account,l10n_account_withholding_tax
    CAPTURE_SCRIPT=capture-tax-options-withholding.py
    COUNTRY=us
    ;;
  pt)
    MODULES=account,l10n_pt
    PREFIX_SCRIPT=capture-tax-options-pt-cases.py
    CAPTURE_SCRIPT=capture-tax-options-pt.py
    COUNTRY=pt
    ;;
  ar)
    MODULES=account,l10n_ar_withholding
    CAPTURE_SCRIPT=capture-tax-options-ar.py
    COUNTRY=ar
    ;;
  *)
    echo "unknown tax option capture scope: $SCOPE (expected us, withholding, pt or ar)" >&2
    exit 2
    ;;
esac
OUT="$OUT_DIR/tax-options-$SCOPE.json"

if [ -z "${ODOO_OLD:-}" ]; then
  for candidate in "$ROOT/../odoo-old" "$ROOT/../../odoo-old"; do
    [ -d "$candidate" ] && ODOO_OLD=$candidate && break
  done
fi
: "${ODOO_OLD:?set ODOO_OLD to the Odoo 20 checkout (commit $ODOO_COMMIT)}"
ODOO_OLD=$(cd "$ODOO_OLD" && pwd)

RUN_ID=$$
NET=pkg-tax-options-net-$RUN_ID
PG=pkg-tax-options-pg-$RUN_ID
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

cp "$HERE/Dockerfile" "$HERE/pip-constraints.txt" "$BUILD_DIR/"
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

# 1. Base, then pin the company country so the chart auto-install hook picks the template.
run_odoo python /odoo/odoo-bin "${ODOO_ARGS[@]}" --without-demo=True --stop-after-init --log-level=warn -i base
printf "env.company.partner_id.country_id = env.ref('base.%s')\nenv.cr.commit()\n" "$COUNTRY" |
  run_odoo python /odoo/odoo-bin shell "${ODOO_ARGS[@]}" --log-level=warn

# 2. Install the selected addons and load the country's chart.
run_odoo python /odoo/odoo-bin "${ODOO_ARGS[@]}" --without-demo=True --stop-after-init --log-level=warn -i "$MODULES"

# 3. Dump the tax option evidence as JSON.
mkdir -p "$OUT_DIR"
{
  printf 'CAPTURE_META = %s\n' "$(printf '{"odooCommit":"%s","imageId":"%s","imageInputsSha256":"%s","pythonBaseDigest":"%s","postgresImage":"%s","template":"%s","modules":"%s"}' \
    "$ODOO_COMMIT" "$IMAGE_ID" "$INPUTS_SHA" "$PY_BASE_DIGEST" "${PG_IMAGE#postgres@}" "$COUNTRY" "$MODULES")"
  if [ -n "${PREFIX_SCRIPT:-}" ]; then
    cat "$HERE/$PREFIX_SCRIPT"
  fi
  cat "$HERE/$CAPTURE_SCRIPT"
} | run_odoo python /odoo/odoo-bin shell "${ODOO_ARGS[@]}" --log-level=warn > "$OUT.tmp"
mv "$OUT.tmp" "$OUT"
echo "wrote $OUT (image inputs $INPUTS_SHA)"
