/** Bootstrap ownership proof for the test-only disposable fixture entrypoint. */

import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'bun:test';

const PACKAGE_ROOT = fileURLToPath(new URL('..', import.meta.url));
const CONTAINER_ID = 'a'.repeat(64);

/**
 * A narrowly scoped fake Docker. It logs argv and never opens a database socket.
 */
const FAKE_DOCKER = `#!/bin/sh
d=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
printf '%s\n' "$*" >> "$d/docker.log"
case "$1" in
  context)
    if [ "$2" = "show" ]; then printf 'default\n'; else printf 'unix:///var/run/docker.sock\n'; fi ;;
  info) ;;
  run)
    mode=$(cat "$d/mode")
    if [ "$mode" = "unsupported-recursive" ]; then
      case "$*" in *bind-recursive=readonly*) exit 1 ;; esac
    fi
    for a in "$@"; do
      case "$a" in
        odoo.migration.run=*) printf '%s' "\${a#odoo.migration.run=}" > "$d/label" ;;
        type=bind,source=*,target=/fixture)
          p="\${a#type=bind,source=}"; p="\${p%,target=/fixture}"; printf '%s' "$p" > "$d/socketdir" ;;
        type=bind,source=*,target=/fixture-bun,readonly*)
          q="\${a#type=bind,source=}"; printf '%s' "\${q%,target=/fixture-bun,readonly*}" > "$d/bun" ;;
        type=bind,source=*,target=*,readonly*)
          q="\${a#type=bind,source=}"; printf '%s' "\${q%%,target=*}" > "$d/project" ;;
      esac
    done
    if [ "$mode" = "permissions-changed" ]; then chmod 755 "$(dirname "$p")"; fi
    if [ "$mode" = "socket-replaced" ]; then
      mkdir "$p/other"; rmdir "$p/socket"; ln -s "$p/other" "$p/socket"
    fi
    if [ "$(cat "$d/mode")" = "malformed-id" ]; then printf 'truncated-id\n'; exit 0; fi
    printf '%s\n' ${CONTAINER_ID} ;;
  inspect)
    id=$2
    mode=$(cat "$d/mode")
    case "$4" in
      *json*Mounts*)
        rw=false; if [ "$mode" = "runtime-writable" ]; then rw=true; fi
        propagation=rprivate; if [ "$mode" = "propagation-shared" ]; then propagation=shared; fi
        printf '[{"Type":"bind","Source":"%s","Destination":"%s","RW":%s,"Propagation":"%s"},{"Type":"bind","Source":"%s","Destination":"/fixture-bun","RW":false,"Propagation":"%s"}]\\n' "$(cat "$d/project")" "$(cat "$d/project")" "$rw" "$propagation" "$(cat "$d/bun")" "$propagation"
        exit 0 ;;
      *Mounts*)
        if [ "$mode" = "mount-mismatch" ]; then echo wrong; else printf '%s|bind|true\\n' "$(cat "$d/socketdir")"; fi
        exit 0 ;;
      *NetworkMode*)
        if [ "$mode" = "network-mismatch" ]; then echo bridge; else echo none; fi
        exit 0 ;;
    esac
    count=$(cat "$d/inspect-count" 2>/dev/null || printf 0)
    count=$((count + 1))
    printf '%s' "$count" > "$d/inspect-count"
    label=$(cat "$d/label" 2>/dev/null || printf unknown)
    if [ "$mode" = "missing" ]; then printf 'inspection refused\n' >&2; exit 1; fi
    if [ "$mode" = "cleanup-missing" ] && [ "$count" -ge 3 ]; then
      printf 'cleanup inspection refused\n' >&2; exit 1
    fi
    if [ "$mode" = "mismatch" ]; then label=wrong-label; fi
    printf '%s|%s\n' "$id" "$label" ;;
  exec)
    if [ "$3" = "cat" ]; then
      count=$(cat "$d/pid-count" 2>/dev/null || printf 0)
      count=$((count + 1)); printf '%s' "$count" > "$d/pid-count"
      if [ "$(cat "$d/mode")" = "temporary-server" ] && [ "$count" = 1 ]; then
        echo bash
      else
        echo postgres
      fi
      exit 0
    fi
    if [ "$3" = "createdb" ]; then printf 'synthetic create failure\\n' >&2; exit 1; fi ;;
  rm) ;;
  *) printf 'unexpected fake docker command\n' >&2; exit 1 ;;
esac
`;

const CHILD = `(async () => {
  try {
    const seam = await import(${JSON.stringify(new URL('../src/migration-fixture.ts', import.meta.url).href)});
    const grant = await seam.createMigrationFixture();
    console.log(JSON.stringify({ ok: true, database: grant.database, runLabel: grant.runLabel }));
  } catch (error) {
    console.log(JSON.stringify({
      ok: false,
      name: error && error.name ? error.name : 'Error',
      message: error && error.message ? error.message : String(error),
      errors: error && Array.isArray(error.errors) ? error.errors.map((item) => item.message) : [],
    }));
  }
})();`;

type Outcome = {
  readonly status: number | null;
  readonly result: {
    ok: boolean;
    name?: string;
    message?: string;
    errors?: string[];
  };
  readonly log: string;
};

function scenario(
  mode:
    | 'mismatch'
    | 'missing'
    | 'matching'
    | 'cleanup-missing'
    | 'malformed-id'
    | 'mount-mismatch'
    | 'network-mismatch'
    | 'permissions-changed'
    | 'socket-replaced'
    | 'temporary-server'
    | 'unsupported-recursive'
    | 'runtime-writable'
    | 'propagation-shared',
  replication?: string,
  dotenv = false,
): Outcome {
  const dir = mkdtempSync(join(tmpdir(), 'odoo-fixture-bootstrap-'));
  try {
    writeFileSync(join(dir, 'docker'), FAKE_DOCKER, { mode: 0o755 });
    writeFileSync(join(dir, 'mode'), mode);
    if (dotenv) writeFileSync(join(dir, '.env'), 'PGREPLICATION=database\n');
    const child = spawnSync(process.execPath, ['--no-env-file', '-e', CHILD], {
      cwd: dotenv ? dir : PACKAGE_ROOT,
      encoding: 'utf8',
      env: {
        PATH: `${dir}:${process.env.PATH ?? ''}`,
        HOME: process.env.HOME ?? '',
        TMPDIR: process.env.TMPDIR ?? tmpdir(),
        ...(replication === undefined ? {} : { PGREPLICATION: replication }),
      },
    });
    const logPath = join(dir, 'docker.log');
    const log = existsSync(logPath) ? readFileSync(logPath, 'utf8') : '';
    const line = child.stdout.trim().split('\n').at(-1) ?? '';
    let result: Outcome['result'];
    try {
      result = JSON.parse(line) as Outcome['result'];
    } catch {
      result = {
        ok: false,
        name: 'ParseError',
        message: `${child.stdout} ${child.stderr}`,
      };
    }
    return { status: child.status, result, log };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('a mismatched bootstrap inspection refuses before any endpoint write or removal', () => {
  const outcome = scenario('mismatch');
  expect(outcome.status).toBe(0);
  expect(outcome.result.ok).toBe(false);
  expect(outcome.result.name).toBe('MigrationOwnershipError');
  expect(outcome.result.message).toContain('ownership mismatch');
  expect(outcome.result.message).toContain(CONTAINER_ID);
  expect(outcome.result.message).toContain('run label');
  expect(outcome.result.message).toContain('directory');
  expect(outcome.log).toContain('inspect');
  expect(outcome.log).not.toMatch(/^exec /m);
  expect(outcome.log).not.toMatch(/^port /m);
  expect(outcome.log).not.toMatch(/^rm /m);
});

test('a malformed Docker run ID reports the generated name and label without removing anything', () => {
  const outcome = scenario('malformed-id');
  const name = outcome.log.match(/--name (odoo-migration-\S+)/)?.[1];
  const label = outcome.log.match(/odoo\.migration\.run=(\S+)/)?.[1];
  expect(name).toBeDefined();
  expect(label).toBeDefined();
  expect(outcome.result.ok).toBe(false);
  expect(outcome.result.message).toContain(name);
  expect(outcome.result.message).toContain(label);
  expect(outcome.log).not.toMatch(/^rm /m);
});

test('a missing bootstrap inspection refuses before any endpoint write or removal', () => {
  const outcome = scenario('missing');
  expect(outcome.status).toBe(0);
  expect(outcome.result.ok).toBe(false);
  expect(outcome.result.name).toBe('MigrationOwnershipError');
  expect(outcome.result.message).toContain('docker failed');
  expect(outcome.result.message).toContain(CONTAINER_ID);
  expect(outcome.result.message).toContain('run label');
  expect(outcome.log).toContain('inspect');
  expect(outcome.log).not.toMatch(/^exec /m);
  expect(outcome.log).not.toMatch(/^port /m);
  expect(outcome.log).not.toMatch(/^rm /m);
});

test('a matching bootstrap inspection reaches owned creation and cleanup re-proves ownership', () => {
  const outcome = scenario('matching');
  expect(outcome.status).toBe(0);
  expect(outcome.result.ok).toBe(false);
  expect(outcome.result.message).toContain('synthetic create failure');
  expect(outcome.log).toMatch(/^exec .* createdb /m);
  expect(outcome.log).not.toMatch(/^port /m);
  const lines = outcome.log.trim().split('\n');
  const removal = lines.findIndex((line) => /^rm -f [0-9a-f]{64}$/.test(line));
  expect(removal).toBeGreaterThan(0);
  const removedId = lines[removal]?.split(' ')[2];
  expect(lines[removal - 1]).toMatch(/^inspect [0-9a-f]{64} --format /);
  expect(lines[removal - 1]).toContain(removedId);
});

test('migration fixture requires recursively read-only runtime mounts', () => {
  const outcome = scenario('matching');
  const run = outcome.log.split('\n').find((line) => line.startsWith('run ')) ?? '';
  expect(run.match(/,readonly,bind-recursive=readonly/g)).toHaveLength(2);
  expect(outcome.log).toMatch(/^exec .* createdb /m);
});

test('migration fixture refuses unsupported recursive read-only mounts before database creation', () => {
  const outcome = scenario('unsupported-recursive');
  expect(outcome.result.name).toBe('MigrationOwnershipError');
  expect(outcome.result.ok).toBe(false);
  expect(outcome.log).toMatch(/^run /m);
  expect(outcome.log).not.toMatch(/^exec /m);
  expect(outcome.log).not.toMatch(/^rm /m);
});

test('failed cleanup reports the original setup failure and the owned container', () => {
  const outcome = scenario('cleanup-missing');
  expect(outcome.result.ok).toBe(false);
  expect(outcome.result.message).toContain(CONTAINER_ID);
  expect(outcome.result.message).toContain('run label');
  expect(outcome.result.message).toContain('directory');
  expect(
    outcome.result.errors?.some((message) => message.includes('synthetic create failure')),
  ).toBe(true);
  expect(
    outcome.result.errors?.some((message) => message.includes('cleanup inspection refused')),
  ).toBe(true);
  expect(outcome.log).not.toMatch(/^rm /m);
});

test('the temporary initialization server is not treated as ready', () => {
  const outcome = scenario('temporary-server');
  const lines = outcome.log.trim().split('\n');
  const checks = lines.filter((line) => line.includes('cat /proc/1/comm'));
  expect(checks).toHaveLength(2);
  expect(lines.findIndex((line) => / createdb /.test(line))).toBeGreaterThan(
    lines.lastIndexOf(checks[1] ?? ''),
  );
  expect(outcome.result.message).toContain('synthetic create failure');
});

test('replication-mode environment is refused before Docker is invoked', () => {
  const outcome = scenario('matching', 'database');
  expect(outcome.result.ok).toBe(false);
  expect(outcome.result.name).toBe('MigrationPreflightError');
  expect(outcome.log).toBe('');
});

test('the allowlisted fixture child ignores a local dotenv file', () => {
  const outcome = scenario('matching', undefined, true);
  expect(outcome.result.message).toContain('synthetic create failure');
  expect(outcome.log).toMatch(/^exec .* createdb /m);
});

test.each([
  'mount-mismatch',
  'network-mismatch',
  'permissions-changed',
  'socket-replaced',
  'runtime-writable',
  'propagation-shared',
] as const)('a %s refuses before database creation', (mode) => {
  const outcome = scenario(mode);
  expect(outcome.result.ok).toBe(false);
  expect(outcome.result.name).toBe('MigrationOwnershipError');
  expect(outcome.log).not.toMatch(/^exec /m);
});
