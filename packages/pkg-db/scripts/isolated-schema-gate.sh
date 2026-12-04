#!/usr/bin/env bash
set -euo pipefail

package_root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)
project_root=$(cd -- "$package_root/../.." && pwd -P)
image=postgres:19@sha256:4ea94de574c17f0372722806c949757050fbb1cd7648410fe45d6bba275cc00e
bun=$(realpath "$(command -v bun)")
port=55493
label="odoo-schema-$(cat /proc/sys/kernel/random/uuid)"
name="odoo-schema-$$"
password=$(cat /proc/sys/kernel/random/uuid)

if [[ "$(pwd -P)" != "$package_root" ]]; then
  printf 'Refusing an unexpected package directory.\n' >&2
  exit 1
fi

dc() {
  docker --context default "$@"
}

temp_root=$(
  "$bun" --no-env-file -e '
import { lstatSync, realpathSync } from "node:fs";
import { dirname } from "node:path";
const p = realpathSync(process.argv[1]);
const check = (path, rootOk) => {
  const stat = lstatSync(path);
  const owner = stat.uid === process.getuid();
  const rootOwner = rootOk && stat.uid === 0;
  const sticky = rootOk && (stat.mode & 0o1000) !== 0;
  if (!stat.isDirectory() || (!owner && !rootOwner) || (stat.mode & 0o022 && !sticky)) {
    throw new Error("Refusing an untrusted temporary directory.");
  }
};
check(p, false);
let parent = p;
while (parent !== "/") {
  parent = dirname(parent);
  check(parent, true);
}
console.log(p);
' "${TMPDIR:-/tmp}"
)
scratch=$(mktemp -d "$temp_root/odoo-schema-gate.XXXXXXXX")
cleanup_early() {
  local previous=$?
  trap - EXIT
  if ! rm -rf -- "$scratch"; then
    printf 'Fixture scratch cleanup failed; directory %s, previous status %s.\n' "$scratch" "$previous" >&2
    exit 1
  fi
  exit "$previous"
}
trap cleanup_early EXIT

if [[ "$(dc context show)" != default ]] ||
  [[ "$(dc context inspect default --format '{{.Endpoints.docker.Host}}')" != 'unix:///var/run/docker.sock' ]]; then
  printf 'Refusing a non-local Docker context or endpoint.\n' >&2
  exit 1
fi
dc image inspect "$image" >/dev/null

export POSTGRES_PASSWORD="$password"
cid=$(
  dc run -d --pull=never --name "$name" \
    --label "odoo.schema-gate.run=$label" --network none --tmpfs /var/lib/postgresql \
    --mount "type=bind,source=$project_root,target=$project_root,readonly,bind-recursive=readonly,bind-propagation=rprivate" \
    --mount "type=bind,source=$bun,target=/fixture-bun,readonly,bind-recursive=readonly,bind-propagation=rprivate" \
    -e POSTGRES_PASSWORD -e POSTGRES_USER=odoo_test -e POSTGRES_DB=odoo_test \
    "$image" postgres -c listen_addresses=127.0.0.1 -p "$port"
)
if [[ ! "$cid" =~ ^[0-9a-f]{64}$ ]]; then
  printf 'Fixture id unavailable; name %s, label %s left untouched.\n' "$name" "$label" >&2
  exit 1
fi
proof="${cid}:${password}:${port}"

verify_owner() {
  local identity mounts
  identity=$(dc inspect --format '{{.Id}}|{{index .Config.Labels "odoo.schema-gate.run"}}|{{.HostConfig.NetworkMode}}|{{json .HostConfig.PortBindings}}' "$cid") || return 1
  [[ "$identity" == "$cid|$label|none|{}" ]] || return 1
  mounts=$(dc inspect --format '{{json .Mounts}}' "$cid") || return 1
  "$bun" --no-env-file -e '
const mounts = JSON.parse(process.argv[1]);
const expected = [
  [process.argv[2], process.argv[3]],
  [process.argv[4], process.argv[5]],
];
if (!Array.isArray(mounts)) throw new Error("Invalid fixture mounts.");
for (const [source, destination] of expected) {
  const found = mounts.filter(
    (mount) =>
      mount.Type === "bind" &&
      mount.Source === source &&
      mount.Destination === destination,
  );
  if (
    found.length !== 1 ||
    found[0].RW !== false ||
    found[0].Propagation !== "rprivate"
  ) {
    throw new Error("Fixture runtime mount changed.");
  }
}
' "$mounts" "$project_root" "$project_root" "$bun" /fixture-bun || return 1
}

cleanup() {
  local previous=$?
  trap - EXIT
  local failure=0
  if verify_owner; then
    if ! dc rm -f -v "$cid" >/dev/null; then
      printf 'Fixture cleanup failed; container %s, label %s, previous status %s.\n' "$cid" "$label" "$previous" >&2
      failure=1
    fi
  else
    printf 'Fixture left untouched; container %s, label %s, previous status %s.\n' "$cid" "$label" "$previous" >&2
    failure=1
  fi
  if ! rm -rf -- "$scratch"; then
    printf 'Fixture scratch cleanup failed; directory %s, previous status %s.\n' "$scratch" "$previous" >&2
    failure=1
  fi
  if [[ "$failure" -ne 0 ]]; then exit 1; fi
  exit "$previous"
}
trap cleanup EXIT

verify_owner || {
  printf 'Refusing an unowned fixture.\n' >&2
  exit 1
}

ready=0
for _ in $(seq 1 80); do
  if [[ "$(dc exec "$cid" cat /proc/1/comm 2>/dev/null || true)" == postgres ]] &&
    dc exec "$cid" pg_isready -h /var/run/postgresql -p "$port" -U odoo_test >/dev/null 2>&1; then
    ready=1
    break
  fi
  sleep 0.25
done
[[ "$ready" == 1 ]] || {
  printf 'Fixture did not become ready.\n' >&2
  exit 1
}
verify_owner || {
  printf 'Fixture ownership changed.\n' >&2
  exit 1
}
export DATABASE_URL="postgresql://odoo_test:$password@127.0.0.1:$port/odoo_test"
export SHADOW_DATABASE_URL="postgresql://odoo_test:$password@127.0.0.1:$port/odoo_shadow"
export SCHEMA_TEST_DATABASE_URL="$DATABASE_URL"
export SCHEMA_TEST_FIXTURE_PROOF="$proof"

fixture_bun() {
  dc exec -w "$package_root" \
    -e DATABASE_URL -e SHADOW_DATABASE_URL -e SCHEMA_TEST_DATABASE_URL \
    -e SCHEMA_TEST_FIXTURE_PROOF \
    "$cid" /fixture-bun --no-env-file "$@"
}

if ! fixture_bun -e 'import { testDatabaseUrl } from "./tests/test-database"; testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL);' >/dev/null 2>&1; then
  printf 'Refusing a fixture without verified runner context.\n' >&2
  exit 1
fi
verify_owner || {
  printf 'Fixture ownership changed before database creation.\n' >&2
  exit 1
}
dc exec "$cid" createdb -h /var/run/postgresql -p "$port" -U odoo_test odoo_shadow

cli=$(bun --no-env-file -e 'import { fileURLToPath } from "node:url"; console.log(fileURLToPath(import.meta.resolve("prisma/build/index.js")));')
[[ "$cli" == "$project_root"/* ]] || {
  printf 'Refusing a Prisma CLI outside the mounted project.\n' >&2
  exit 1
}

verify_owner || {
  printf 'Fixture ownership changed before deployment.\n' >&2
  exit 1
}
if ! fixture_bun "$cli" migrate deploy >"$scratch/deploy.log" 2>&1; then
  printf 'Prisma deployment failed on the owned fixture.\n' >&2
  exit 1
fi
grep -Fx '501 migrations found in prisma/migrations' "$scratch/deploy.log"
grep -Fx 'All migrations have been successfully applied.' "$scratch/deploy.log"
verify_owner || {
  printf 'Fixture ownership changed after deployment.\n' >&2
  exit 1
}
ledger=$(dc exec "$cid" psql -X -A -t -v ON_ERROR_STOP=1 \
  -h /var/run/postgresql -p "$port" -U odoo_test -d odoo_test \
  -c 'SELECT count(*) FILTER (WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL)::text || '"'"'|'"'"' || count(*)::text FROM "_prisma_migrations"')
[[ "$ledger" == '501|501' ]] || {
  printf 'Unexpected migration ledger.\n' >&2
  exit 1
}
printf 'APPLIED_MIGRATIONS 501\n'

if ! fixture_bun "$cli" migrate diff --from-migrations prisma/migrations --to-schema prisma --exit-code >"$scratch/drift.log" 2>&1; then
  printf 'Schema drift check failed on the owned fixture.\n' >&2
  exit 1
fi
grep -E '^No difference detected' "$scratch/drift.log"

"$bun" --no-env-file -e '
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
const root = process.cwd();
const script = (JSON.parse(readFileSync(join(root, "package.json"), "utf8")).scripts["test:integration"] ?? "").trim();
const parts = script.split(/\s+/);
if (parts.slice(0, 3).join(" ") !== "bun test --check") throw new Error("Unexpected test inventory.");
const args = parts.slice(3);
const actual = readdirSync(join(root, "tests"))
  .filter((name) => name.endsWith(".integration.ts"))
  .map((name) => `./tests/${name}`)
  .sort();
let listed = [];
if (args.length === 1 && args[0] === "./tests/*.integration.ts") {
  listed = actual;
} else {
  listed = [...args].sort();
  if (listed.length !== args.length) throw new Error("Duplicate schema test file.");
  if (JSON.stringify(listed) !== JSON.stringify(actual)) throw new Error("Schema test inventory does not cover every suite.");
}
const excluded = [
  "./tests/migration-catalog.integration.ts",
  "./tests/legacy-public-upgrade.integration.ts",
];
if (!excluded.every((name) => actual.includes(name))) throw new Error("Owned fixture suite missing from inventory.");
const files = listed.filter((name) => !excluded.includes(name));
if (files.length !== actual.length - excluded.length) throw new Error("Unexpected schema test inventory.");
console.log(files.join("\n"));
' >"$scratch/files"
mapfile -t files <"$scratch/files"
[[ "${#files[@]}" == 108 ]] || {
  printf 'Unexpected test inventory.\n' >&2
  exit 1
}
verify_owner || {
  printf 'Fixture ownership changed before tests.\n' >&2
  exit 1
}
if ! fixture_bun test --no-env-file --check "${files[@]}" >"$scratch/schema-tests.log" 2>&1; then
  printf 'Schema integration tests failed on the owned fixture.\n' >&2
  exit 1
fi
grep -Eq '^ 0 fail$' "$scratch/schema-tests.log"
grep -E '^[[:space:]]*[0-9]+ (pass|fail)|expect\(\) calls|^Ran ' "$scratch/schema-tests.log" | tail -n 4
