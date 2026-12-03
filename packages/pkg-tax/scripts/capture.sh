#!/usr/bin/env bash
# Recapture the pkg-tax differential vectors from a disposable Odoo 20 (not run in CI).
#
#   packages/pkg-tax/scripts/capture.sh            # writes packages/pkg-tax/tests/vectors/tracer.json; then run `bun fmt`
#
# Environment: ODOO_OLD (Odoo 20 checkout; default: an `odoo-old` directory next to the repository or its worktree parent).
# Deterministic inputs: Odoo commit, PostgreSQL image digest and Python base digest are pinned below.
# Only module `account`, empty database, no demo data. Refuses to run if the checkout is not at the
# recorded commit. The database password is random per run and never written anywhere.
set -euo pipefail

ODOO_COMMIT=67611077d3eee3553491e6e6a8afe5d538dbeb7b
PG_IMAGE=postgres@sha256:4ea94de574c17f0372722806c949757050fbb1cd7648410fe45d6bba275cc00e # postgres:19
PY_BASE_DIGEST=sha256:44cf1793efa7c7a476bb0f2cff81443f4a072c90c1cb127e2924933daa3e8c64     # python:3.12-slim-bookworm
SEED=${SEED:-20260101}
CASES=${CASES:-200}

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
  docker rm -f "$PG" >/dev/null 2>&1 || true
  docker network rm "$NET" >/dev/null 2>&1 || true
  rm -rf "$BUILD_DIR"
}
BUILD_DIR=$(mktemp -d)
trap cleanup EXIT

cp "$HERE/Dockerfile" "$BUILD_DIR/Dockerfile"
cp "$ODOO_OLD/requirements.txt" "$BUILD_DIR/requirements.txt"
# A rebuild yields a new image ID (apt and pip layers are not bit-reproducible), so an existing local
# image is reused; set REBUILD=1 to build again. The image ID is recorded in the vector header.
if [ "${REBUILD:-0}" = 1 ] || ! docker image inspect pkg-tax-capture:local >/dev/null 2>&1; then
  docker build -q -t pkg-tax-capture:local "$BUILD_DIR" >/dev/null
fi
IMAGE_ID=$(docker image inspect pkg-tax-capture:local --format '{{.Id}}')

PGPW=$(head -c 12 /dev/urandom | od -An -tx1 | tr -d " \n")
docker network create "$NET" >/dev/null
docker run -d --name "$PG" --network "$NET" \
  -e POSTGRES_USER=odoo -e POSTGRES_PASSWORD="$PGPW" -e POSTGRES_DB=postgres \
  "$PG_IMAGE" >/dev/null
until docker exec "$PG" pg_isready -U odoo >/dev/null 2>&1; do sleep 1; done
sleep 3

ODOO_RUN=(docker run --rm -i --network "$NET" -v "$ODOO_OLD":/odoo:ro
  -e PYTHONDONTWRITEBYTECODE=1 -e HOME=/tmp --user "$(id -u):$(id -g)")
ODOO_ARGS=(--db_host="$PG" --db_user=odoo --db_password="$PGPW" -d "$DB" --data-dir=/tmp/odoo-data)

# 1. Install `account` in an empty database, no demo data.
"${ODOO_RUN[@]}" pkg-tax-capture:local python /odoo/odoo-bin "${ODOO_ARGS[@]}" \
  --without-demo=True --stop-after-init --log-level=warn -i account

# 2. Run the capture inside `odoo-bin shell`; the JSON document goes to stdout, logs to stderr.
mkdir -p "$OUT_DIR"
{
  printf 'CAPTURE_META = %s\n' "$(printf '{"odooCommit":"%s","imageId":"%s","pythonBaseDigest":"%s","postgresImage":"%s","seed":%s,"cases":%s}' \
    "$ODOO_COMMIT" "$IMAGE_ID" "$PY_BASE_DIGEST" "${PG_IMAGE#postgres@}" "$SEED" "$CASES")"
  cat "$HERE/capture.py"
} | "${ODOO_RUN[@]}" pkg-tax-capture:local \
  python /odoo/odoo-bin shell "${ODOO_ARGS[@]}" --log-level=warn > "$OUT_DIR/tracer.json.tmp"
mv "$OUT_DIR/tracer.json.tmp" "$OUT_DIR/tracer.json"
echo "wrote $OUT_DIR/tracer.json (image $IMAGE_ID)"
