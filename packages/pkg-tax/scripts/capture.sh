#!/usr/bin/env bash
# Recapture the pkg-tax differential vectors from a disposable Odoo 20 (not run in CI).
#
#   packages/pkg-tax/scripts/capture.sh [scope...]  # scopes: tracer (default), price-included, groups, base-propagation, round-globally, multi-currency, tax-totals, cash-rounding, repartition, reverse-charge, tags, cash-basis, aggregate, fpos-mapping, fpos-matching, formula-check, formula-eval, or all;
#                                                   # writes packages/pkg-tax/tests/vectors/<scope>.json; then run `bun fmt`
#
# Environment: ODOO_OLD (Odoo 20 checkout; default: an `odoo-old` directory next to the repository or its worktree parent).
# Deterministic inputs: Odoo commit, PostgreSQL image digest and Python base digest are pinned below; the
# Dockerfile pins apt (dated snapshot plus versions) and pip (pip-constraints.txt). See scripts/README.md for limits.
# Only module `account` (`account` and `account_tax_python` in a second database for the formula-* scopes), empty database, no demo data. Refuses to run if the checkout is not at the
# recorded commit. The database password is random per run and never written anywhere.
set -euo pipefail

ODOO_COMMIT=67611077d3eee3553491e6e6a8afe5d538dbeb7b
PG_IMAGE=postgres@sha256:4ea94de574c17f0372722806c949757050fbb1cd7648410fe45d6bba275cc00e # postgres:19
PY_BASE_DIGEST=sha256:44cf1793efa7c7a476bb0f2cff81443f4a072c90c1cb127e2924933daa3e8c64     # python:3.12-slim-bookworm
CASES=${CASES:-200}

# Scope -> default seed (SEED overrides it) and the scripts piped to `odoo-bin shell`.
# Each seed is fixed once and written to the vector header; do not change it to make a result pass.
SCOPES_ALL=(tracer price-included groups base-propagation round-globally multi-currency tax-totals cash-rounding repartition reverse-charge tags cash-basis aggregate fpos-mapping fpos-matching formula-check formula-eval)
scope_seed() {
  case "$1" in
    tracer) echo 20260101 ;;
    price-included) echo 20260168 ;;
    groups) echo 20260169 ;;
    base-propagation) echo 20260170 ;;
    round-globally) echo 20260171 ;;
    multi-currency) echo 20260172 ;;
    tax-totals) echo 20260173 ;;
    cash-rounding) echo 20260174 ;;
    repartition) echo 20260175 ;;
    reverse-charge) echo 20260176 ;;
    tags) echo 20260177 ;;
    cash-basis) echo 20260178 ;;
    aggregate) echo 20260179 ;;
    fpos-mapping) echo 20260180 ;;
    fpos-matching) echo 20260181 ;;
    formula-check) echo 20260182 ;;
    formula-eval) echo 20260183 ;;
  esac
}
# Scope -> database. The formula scopes need `account_tax_python`; the others keep the account-only database.
scope_db() {
  case "$1" in
    formula-*) echo capture_formula ;;
    *) echo capture ;;
  esac
}
scope_scripts() {
  case "$1" in
    tracer) echo "capture.py" ;;
    round-globally | multi-currency) echo "capture-common.py capture-document-common.py capture-document-generators.py capture-$1.py" ;;
    tax-totals | cash-rounding) echo "capture-common.py capture-document-common.py capture-document-generators.py capture-totals-common.py capture-$1.py" ;;
    aggregate) echo "capture-common.py capture-document-common.py capture-document-generators.py capture-accounting-common.py capture-aggregate.py" ;;
    fpos-mapping) echo "capture-fpos-common.py capture-fpos-mapping.py" ;;
    fpos-matching) echo "capture-fpos-common.py capture-fpos-matching-base.py capture-fpos-matching.py" ;;
    formula-check | formula-eval) echo "capture-formula-common.py capture-$1.py" ;;
    repartition | reverse-charge | tags | cash-basis) echo "capture-common.py capture-accounting-common.py capture-$1.py" ;;
    *) echo "capture-common.py capture-$1.py" ;;
  esac
}

SCOPES=("$@")
[ ${#SCOPES[@]} -eq 0 ] && SCOPES=(tracer)
[ "${SCOPES[0]}" = all ] && SCOPES=("${SCOPES_ALL[@]}")
for scope in "${SCOPES[@]}"; do
  if [ -z "$(scope_seed "$scope")" ]; then
    echo "unknown scope '$scope' (known: ${SCOPES_ALL[*]}, all)" >&2
    exit 1
  fi
done

HERE=$(cd "$(dirname "$0")" && pwd)
OUT_DIR=$(cd "$HERE/../tests" && pwd)/vectors
if [ -z "${ODOO_OLD:-}" ]; then
  for candidate in "$HERE/../../../../odoo-old" "$HERE/../../../../../odoo-old"; do
    [ -d "$candidate" ] && ODOO_OLD=$candidate && break
  done
fi
: "${ODOO_OLD:?set ODOO_OLD to the Odoo 20 checkout (commit $ODOO_COMMIT)}"
ODOO_OLD=$(cd "$ODOO_OLD" && pwd)
RUN_ID=$$
NET=pkg-tax-capture-net-$RUN_ID
PG=pkg-tax-capture-pg-$RUN_ID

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
  docker rm -f -v "$PG" >/dev/null 2>&1 || true
  docker network rm "$NET" >/dev/null 2>&1 || true
  rm -rf "$BUILD_DIR"
}
BUILD_DIR=$(mktemp -d)
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

cp "$HERE/Dockerfile" "$HERE/pip-constraints.txt" "$BUILD_DIR/"
cp "$ODOO_OLD/requirements.txt" "$BUILD_DIR/requirements.txt"
# The image is identified by the digest of its build inputs (Dockerfile, pip constraints, Odoo
# requirements.txt), which is reproducible; the local image ID is not and is recorded for information only.
INPUTS_SHA=$(cat "$BUILD_DIR/Dockerfile" "$BUILD_DIR/pip-constraints.txt" "$BUILD_DIR/requirements.txt" | sha256sum | cut -d' ' -f1)
IMAGE_TAG=pkg-tax-capture:$INPUTS_SHA
if [ "${REBUILD:-0}" = 1 ] || ! docker image inspect "$IMAGE_TAG" >/dev/null 2>&1; then
  docker build -q -t "$IMAGE_TAG" "$BUILD_DIR" >/dev/null
fi
IMAGE_ID=$(docker image inspect "$IMAGE_TAG" --format '{{.Id}}')

PGPW=$(head -c 12 /dev/urandom | od -An -tx1 | tr -d " \n")
docker network create "$NET" >/dev/null
docker run -d --name "$PG" --network "$NET" \
  -e POSTGRES_USER=odoo -e POSTGRES_PASSWORD="$PGPW" -e POSTGRES_DB=postgres \
  "$PG_IMAGE" >/dev/null
until docker exec "$PG" pg_isready -U odoo >/dev/null 2>&1; do sleep 1; done
sleep 3

ODOO_RUN=(docker run --rm -i --network "$NET" -v "$ODOO_OLD":/odoo:ro
  -e PYTHONDONTWRITEBYTECODE=1 -e HOME=/tmp --user "$(id -u):$(id -g)")
ODOO_ARGS=(--db_host="$PG" --db_user=odoo --db_password="$PGPW" --data-dir=/tmp/odoo-data)

# 1. Install `account` in an empty database, no demo data (and `account,account_tax_python` in a second one
# when a formula scope is requested). A database is only created when one of the requested scopes uses it.
for db in capture capture_formula; do
  modules=account
  [ "$db" = capture_formula ] && modules=account,account_tax_python
  uses=0
  for scope in "${SCOPES[@]}"; do [ "$(scope_db "$scope")" = "$db" ] && uses=1; done
  [ "$uses" = 1 ] || continue
  "${ODOO_RUN[@]}" "$IMAGE_TAG" python /odoo/odoo-bin "${ODOO_ARGS[@]}" -d "$db" \
    --without-demo=True --stop-after-init --log-level=warn -i "$modules"
done

# 2. Run each scope inside `odoo-bin shell` against the same database (each scope rolls back); the JSON
# document goes to stdout, logs to stderr.
mkdir -p "$OUT_DIR"
for scope in "${SCOPES[@]}"; do
  seed=${SEED:-$(scope_seed "$scope")}
  {
    printf 'CAPTURE_META = %s\n' "$(printf '{"odooCommit":"%s","imageId":"%s","imageInputsSha256":"%s","pythonBaseDigest":"%s","postgresImage":"%s","seed":%s,"cases":%s}' \
      "$ODOO_COMMIT" "$IMAGE_ID" "$INPUTS_SHA" "$PY_BASE_DIGEST" "${PG_IMAGE#postgres@}" "$seed" "$CASES")"
    for script in $(scope_scripts "$scope"); do cat "$HERE/$script"; done
  } | "${ODOO_RUN[@]}" "$IMAGE_TAG" \
    python /odoo/odoo-bin shell "${ODOO_ARGS[@]}" -d "$(scope_db "$scope")" --log-level=warn > "$OUT_DIR/$scope.json.tmp"
  mv "$OUT_DIR/$scope.json.tmp" "$OUT_DIR/$scope.json"
  echo "wrote $OUT_DIR/$scope.json (seed $seed, image inputs $INPUTS_SHA)"
done
