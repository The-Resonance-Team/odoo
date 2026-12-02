# Reproduction results for published evidence

Date: 2026-11-28. The three checks used fresh, uniquely named disposable
PostgreSQL 17 containers created by this worker. No existing container,
database, snapshot, or credential was read or changed. Each container was
removed after its check; no container with those task-specific names remained
afterwards.

## Inputs and provenance

Machine-specific source and environment paths are not part of this record.
Supply them at reproduction time:

- `ODOO_SOURCE_DIR` — clean, read-only Odoo Server 20 checkout at commit
  `67611077d3eee3553491e6e6a8afe5d538dbeb7b`, containing `odoo-bin`, `addons/`,
  and `odoo/addons/`.
- `ODOO_PYTHON` — Python 3.13.1 with that checkout's `requirements.txt`
  installed.
- `REPO_ROOT` — this evidence worktree root. The workspace must be outside it.
- `WORK_DIR` — absolute path that does not exist yet. The procedure creates it
  and rejects a symlinked or in-repo path before creating anything.
- Docker with the image pinned by digest
  `sha256:97fb53376be3e4fb1a8a61421daa69dcc3bf2fa39bda3259f5245f9a455af1a9`.
  Server version was `PostgreSQL 17.12 (Debian 17.12-1.pgdg13+1)`.

The historical runs used the floating `postgres:17` tag, which resolved to that
digest. The commands below pin the digest so a reproduction cannot silently
use a different image. They are a reproduction procedure, not a new claim that
the historical commands were digest-pinned.

Prerequisites: pick a unique container name, a unique run label, and a free host
port for every check. The persistent `odoo-rewrite-stable` instance on
`127.0.0.1:55432` is out of bounds. Never connect to, stop, remove, migrate, or
mutate it. Never attach to a container that was not created by the current run.
No external reference runner interface is assumed.

## Fail-closed procedure

This block is the only executable procedure. It refuses a `WORK_DIR` that
already exists, is relative, contains a symlink in its parent path, or lies
inside the source checkout or the repository. It creates the workspace only
after those checks, sets `noclobber`, pins the image digest, and exits on error.
All generated output goes inside the workspace. The workspace is never removed
automatically.

```sh
# --- guard-begin ---
set -e

RESERVED_PORT=55432
IMAGE='postgres:17@sha256:97fb53376be3e4fb1a8a61421daa69dcc3bf2fa39bda3259f5245f9a455af1a9'

fail() {
  printf '%s\n' "$1" >&2
  exit 1
}

require_inputs() {
  [ -n "${ODOO_SOURCE_DIR:-}" ] && [ -d "$ODOO_SOURCE_DIR" ] || fail "ODOO_SOURCE_DIR must exist"
  [ -f "$ODOO_SOURCE_DIR/odoo-bin" ] || fail "odoo-bin missing in ODOO_SOURCE_DIR"
  [ -n "${ODOO_PYTHON:-}" ] && [ -x "$ODOO_PYTHON" ] || fail "ODOO_PYTHON must be executable"
  [ -n "${REPO_ROOT:-}" ] && [ -d "$REPO_ROOT" ] || fail "REPO_ROOT must exist"
  export PYTHONDONTWRITEBYTECODE=1
}

make_workspace() {
  [ -n "${WORK_DIR:-}" ] || fail "WORK_DIR must be supplied"
  case "$WORK_DIR" in /*) ;; *) fail "WORK_DIR must be absolute" ;; esac
  [ ! -e "$WORK_DIR" ] && [ ! -L "$WORK_DIR" ] || fail "WORK_DIR already exists"
  parent=$(dirname "$WORK_DIR")
  parent_real=$(cd "$parent" 2>/dev/null && pwd -P) || fail "WORK_DIR parent must exist"
  [ "$parent" = "$parent_real" ] || fail "WORK_DIR parent path contains a symlink"
  src_real=$(cd "$ODOO_SOURCE_DIR" && pwd -P)
  repo_real=$(cd "$REPO_ROOT" && pwd -P)
  case "$parent_real/" in
    "$src_real/"*) fail "workspace would be inside the source checkout" ;;
    "$repo_real/"*) fail "workspace would be inside the repository" ;;
  esac
  mkdir "$WORK_DIR" || fail "cannot create WORK_DIR"
  set -C
}

guard_profile() {
  run_id="$1"; name="$2"; port="$3"; db="$4"
  [ -n "$run_id" ] || fail "empty run id"
  [ -n "$name" ] || fail "empty container name"
  [ -n "$port" ] || fail "empty port"
  [ -n "$db" ] || fail "empty database name"
  case "$port" in *[!0-9]*) fail "port must be digits only" ;; esac
  if ! { [ "$port" -ge 1024 ] && [ "$port" -le 65535 ]; }; then fail "port out of range"; fi
  [ "$port" -ne "$RESERVED_PORT" ] || fail "port 55432 is reserved"
  case "$name" in *odoo-rewrite-stable*) fail "reserved container name" ;; esac
  case "$db" in *odoo-rewrite-stable*) fail "reserved database name" ;; esac
  if docker inspect "$name" >/dev/null 2>&1; then fail "container name already exists"; fi
  if command -v ss >/dev/null 2>&1; then
    if ss -ltn "sport = :$port" 2>/dev/null | grep -q LISTEN; then
      fail "port is already in use"
    fi
  fi
  return 0
}

remove_owned_container() {
  cid="$1"; run_id="$2"
  [ -n "$cid" ] || { printf '%s\n' "empty container id; left untouched" >&2; return 1; }
  [ -n "$run_id" ] || { printf '%s\n' "empty run label; left untouched" >&2; return 1; }
  actual_id=$(docker inspect -f '{{.Id}}' "$cid" 2>/dev/null || true)
  actual_label=$(docker inspect -f '{{index .Config.Labels "odoo-evidence-run"}}' "$cid" 2>/dev/null || true)
  [ -n "$actual_id" ] || { printf '%s\n' "no container id; left untouched" >&2; return 1; }
  [ "$actual_id" = "$cid" ] || { printf '%s\n' "container id mismatch; left untouched" >&2; return 1; }
  [ "$actual_label" = "$run_id" ] || { printf '%s\n' "run label mismatch; left untouched" >&2; return 1; }
  docker rm -f "$cid"
}
# --- guard-end ---

require_inputs
make_workspace
```

`PYTHONDONTWRITEBYTECODE=1` prevents bytecode writes into the read-only source.
Bash arrays keep paths with spaces in one argument. `noclobber` prevents an
existing output file from being overwritten. Leave the workspace in place after
the run; do not delete it automatically.

## 1. Synthetic stock oracle

Historical container `odoo-evidence-oracle-1168374c`, host port 32860, database
`odoo_oracle_verify_1168374c`. Initialization:
`-i stock --without-demo=True --stop-after-init`.

```sh
RUN_ID=odoo-evidence-oracle-<unique-run-id>
NAME=odoo-evidence-oracle-<unique-run-id>
PORT=<free-numeric-port>
DB=odoo_evidence_oracle_<unique-run-id>

guard_profile "$RUN_ID" "$NAME" "$PORT" "$DB"

CID=$(docker run -d --name "$NAME" --label "odoo-evidence-run=$RUN_ID" \
  -e POSTGRES_DB="$DB" -e POSTGRES_USER=odoo -e POSTGRES_PASSWORD=odoo \
  -p "127.0.0.1:${PORT}:5432" --tmpfs /var/lib/postgresql "$IMAGE")
[ -n "$CID" ] || fail "container creation failed"

ready=0
for _ in $(seq 1 60); do
  if docker exec "$CID" pg_isready -U odoo -d "$DB" >/dev/null 2>&1; then
    ready=1
    break
  fi
  sleep 1
done
[ "$ready" -eq 1 ] || fail "PostgreSQL in the new container did not become ready"

ODOO_ARGS=(
  -d "$DB"
  --db_host=127.0.0.1
  --db_port="$PORT"
  --db_user=odoo
  --db_password=odoo
  --no-http
  --addons-path="$ODOO_SOURCE_DIR/addons,$ODOO_SOURCE_DIR/odoo/addons"
  --data-dir="$WORK_DIR/oracle-filestore"
)

"$ODOO_PYTHON" "$ODOO_SOURCE_DIR/odoo-bin" "${ODOO_ARGS[@]}" \
  --stop-after-init --without-demo=True -i stock \
  > "$WORK_DIR/oracle-init.log" 2>&1
"$ODOO_PYTHON" "$ODOO_SOURCE_DIR/odoo-bin" shell "${ODOO_ARGS[@]}" \
  < oracle-synthetic.py > "$WORK_DIR/oracle-output.txt" 2>&1

remove_owned_container "$CID" "$RUN_ID"
```

The six `ORACLE_` lines in `$WORK_DIR/oracle-output.txt` matched
`oracle-synthetic-results.txt` exactly:

```text
ORACLE_RECEIPT_STATE=done
ORACLE_RECEIPT_MOVE_STATE=done
ORACLE_QUANT_COUNT=1
ORACLE_QUANT_QTY=5.0
ORACLE_DELIVERY_STATE=done
ORACLE_QUANT_QTY_AFTER=3.0
```

## 2. Consume/produce direction capture

Historical container `odoo-evidence-dir-1168374c`, host port 32861, database
`odoo_dir_verify_1168374c`. This was a **separate** stock profile with its own
name, port, database, and data directory.

```sh
DIR_RUN_ID=odoo-evidence-dir-<unique-run-id>
DIR_NAME=odoo-evidence-dir-<unique-run-id>
DIR_PORT=<another-free-numeric-port>
DIR_DB=odoo_evidence_dir_<unique-run-id>

guard_profile "$DIR_RUN_ID" "$DIR_NAME" "$DIR_PORT" "$DIR_DB"

DIR_CID=$(docker run -d --name "$DIR_NAME" \
  --label "odoo-evidence-run=$DIR_RUN_ID" \
  -e POSTGRES_DB="$DIR_DB" -e POSTGRES_USER=odoo -e POSTGRES_PASSWORD=odoo \
  -p "127.0.0.1:${DIR_PORT}:5432" --tmpfs /var/lib/postgresql "$IMAGE")
[ -n "$DIR_CID" ] || fail "direction container creation failed"

dir_ready=0
for _ in $(seq 1 60); do
  if docker exec "$DIR_CID" pg_isready -U odoo -d "$DIR_DB" >/dev/null 2>&1; then
    dir_ready=1
    break
  fi
  sleep 1
done
[ "$dir_ready" -eq 1 ] || fail "PostgreSQL in the new direction container did not become ready"

DIR_ARGS=(
  -d "$DIR_DB"
  --db_host=127.0.0.1
  --db_port="$DIR_PORT"
  --db_user=odoo
  --db_password=odoo
  --no-http
  --addons-path="$ODOO_SOURCE_DIR/addons,$ODOO_SOURCE_DIR/odoo/addons"
  --data-dir="$WORK_DIR/direction-filestore"
)

"$ODOO_PYTHON" "$ODOO_SOURCE_DIR/odoo-bin" "${DIR_ARGS[@]}" \
  --stop-after-init --without-demo=True -i stock \
  > "$WORK_DIR/direction-init.log" 2>&1
"$ODOO_PYTHON" "$ODOO_SOURCE_DIR/odoo-bin" shell "${DIR_ARGS[@]}" \
  < direction-synthetic.py > "$WORK_DIR/direction-output.txt" 2>&1
grep '^DIR_' "$WORK_DIR/direction-output.txt" \
  | diff -u direction-synthetic-results.txt -

remove_owned_container "$DIR_CID" "$DIR_RUN_ID"
```

Result: `MATCH`. The fresh run emitted:

```text
DIR_RAW_ID=1
DIR_FINISHED_ID=2
DIR_PHYSICAL_ROWS=2:1
DIR_FINISHED_CONSUME_IDS=1
DIR_RAW_PRODUCE_IDS=2
```

This confirms the physical row `consume_line_id=2, produce_line_id=1` for raw
line 1 and finished line 2. It does not prove the rewrite's API direction is
correct; that is a separate test concern.

## 3. UTM PostgreSQL 17 metadata capture

Historical container `odoo-evidence-utm-1168374c`, host port 32862, database
`odoo_utm_verify_1168374c`. This was a **separate** profile, not the stock
container from check 1. Initialization:
`-i utm,sales_team --without-demo=True --stop-after-init`.

```sh
UTM_RUN_ID=odoo-evidence-utm-<unique-run-id>
UTM_NAME=odoo-evidence-utm-<unique-run-id>
UTM_PORT=<another-free-numeric-port>
UTM_DB=odoo_evidence_utm_<unique-run-id>

guard_profile "$UTM_RUN_ID" "$UTM_NAME" "$UTM_PORT" "$UTM_DB"

UTM_CID=$(docker run -d --name "$UTM_NAME" \
  --label "odoo-evidence-run=$UTM_RUN_ID" \
  -e POSTGRES_DB="$UTM_DB" -e POSTGRES_USER=odoo -e POSTGRES_PASSWORD=odoo \
  -p "127.0.0.1:${UTM_PORT}:5432" --tmpfs /var/lib/postgresql "$IMAGE")
[ -n "$UTM_CID" ] || fail "UTM container creation failed"

utm_ready=0
for _ in $(seq 1 60); do
  if docker exec "$UTM_CID" pg_isready -U odoo -d "$UTM_DB" >/dev/null 2>&1; then
    utm_ready=1
    break
  fi
  sleep 1
done
[ "$utm_ready" -eq 1 ] || fail "PostgreSQL in the new UTM container did not become ready"

UTM_ARGS=(
  -d "$UTM_DB"
  --db_host=127.0.0.1
  --db_port="$UTM_PORT"
  --db_user=odoo
  --db_password=odoo
  --no-http
  --addons-path="$ODOO_SOURCE_DIR/addons,$ODOO_SOURCE_DIR/odoo/addons"
  --data-dir="$WORK_DIR/utm-filestore"
)

"$ODOO_PYTHON" "$ODOO_SOURCE_DIR/odoo-bin" "${UTM_ARGS[@]}" \
  --stop-after-init --without-demo=True -i utm,sales_team \
  > "$WORK_DIR/utm-init.log" 2>&1
docker exec -i "$UTM_CID" psql -U odoo -d "$UTM_DB" \
  < utm-ref.sql > "$WORK_DIR/utm-output.txt"
diff -u utm-ref-pg17.txt "$WORK_DIR/utm-output.txt"

remove_owned_container "$UTM_CID" "$UTM_RUN_ID"
```

Result: the diff was empty. The published capture matches a fresh profile with
the same source commit, module list, and server version. The other eight
metadata captures were **not re-run** in this worker; their byte-identical
copies and checksums are recorded in `CHECKSUMS.sha256`.

## Guard verification in an isolated harness

The guard block was extracted verbatim from this file and sourced with its own
`set -e` in a temporary harness. The harness stubbed `docker`, `ss`, and
`sleep`. It did not touch a Docker daemon, container, database, network, or the
repository. All 29 checks passed.

The success path returned status 0 with `ss` installed and the port free. The
negative paths rejected empty run id, name, port, and database; port `55432`;
a non-numeric port; ports below 1024 and above 65535; a reserved container or
database name; an existing container name; and a busy port. Cleanup rejected
an empty ID, an empty run label, a missing ID, a prefix-like ID that a
substring match would have accepted, and a wrong label. It removed exactly
once when the full ID and label matched. `make_workspace` rejected an empty or
relative path, an existing path, a symlinked parent, a path inside the source
checkout, and a path inside the repository; it created a fresh workspace and
`noclobber` blocked an overwrite. The readiness loop failed closed when
`pg_isready` never succeeded.

This harness checked guard logic only. It did not create a container and does
not replace the three real profile checks recorded above.

## Limits

These checks verify reference evidence only. They do not run the rewrite test
suite, migrate any rewrite database, or establish behavioral parity. The
synthetic IDs come from a new disposable database, not from customer data.
