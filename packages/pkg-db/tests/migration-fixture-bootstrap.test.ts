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
 * A narrowly scoped fake docker. It logs argv, never opens a network socket,
 * and reports a reserved loopback port so no test can reach a real database.
 */
const FAKE_DOCKER = `#!/bin/sh
d=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
printf '%s\n' "$*" >> "$d/docker.log"
case "$1" in
  context)
    if [ "$2" = "show" ]; then printf 'default\n'; else printf 'unix:///var/run/docker.sock\n'; fi ;;
  info) ;;
  run)
    for a in "$@"; do
      case "$a" in
        odoo.migration.run=*) printf '%s' "\${a#odoo.migration.run=}" > "$d/label" ;;
      esac
    done
    printf '%s\n' ${CONTAINER_ID} ;;
  inspect)
    id=$2
    mode=$(cat "$d/mode")
    count=$(cat "$d/inspect-count" 2>/dev/null || printf 0)
    count=$((count + 1))
    printf '%s' "$count" > "$d/inspect-count"
    label=$(cat "$d/label" 2>/dev/null || printf unknown)
    if [ "$mode" = "missing" ]; then printf 'inspection refused\n' >&2; exit 1; fi
    if [ "$mode" = "cleanup-missing" ] && [ "$count" -ge 2 ]; then
      printf 'cleanup inspection refused\n' >&2; exit 1
    fi
    if [ "$mode" = "mismatch" ]; then label=wrong-label; fi
    printf '%s|%s\n' "$id" "$label" ;;
  port) printf '127.0.0.1:5432\n' ;;
  exec) ;;
  rm) ;;
  *) printf 'unexpected fake docker command\n' >&2; exit 1 ;;
esac
`;

const CHILD = `(async () => {
  try {
    const seam = await import('@odoo/pkg-db/migration-fixture');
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
  mode: 'mismatch' | 'missing' | 'matching' | 'cleanup-missing',
  replication = '',
): Outcome {
  const dir = mkdtempSync(join(tmpdir(), 'odoo-fixture-bootstrap-'));
  try {
    writeFileSync(join(dir, 'docker'), FAKE_DOCKER, { mode: 0o755 });
    writeFileSync(join(dir, 'mode'), mode);
    const child = spawnSync(process.execPath, ['-e', CHILD], {
      cwd: PACKAGE_ROOT,
      encoding: 'utf8',
      env: {
        PATH: `${dir}:${process.env.PATH ?? ''}`,
        HOME: process.env.HOME ?? '',
        TMPDIR: process.env.TMPDIR ?? tmpdir(),
        PGREPLICATION: replication,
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
  expect(outcome.log).toContain('inspect');
  expect(outcome.log).not.toMatch(/^exec /m);
  expect(outcome.log).not.toMatch(/^port /m);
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

test('a matching bootstrap inspection reaches the port check and cleanup re-proves ownership', () => {
  const outcome = scenario('matching');
  expect(outcome.status).toBe(0);
  expect(outcome.result.ok).toBe(false);
  expect(outcome.result.message).toContain('fixture port is reserved');
  expect(outcome.log).toMatch(/^exec /m);
  expect(outcome.log).toMatch(/^port /m);
  const lines = outcome.log.trim().split('\n');
  const removal = lines.findIndex((line) => /^rm -f [0-9a-f]{64}$/.test(line));
  expect(removal).toBeGreaterThan(0);
  const removedId = lines[removal]?.split(' ')[2];
  expect(lines[removal - 1]).toMatch(/^inspect [0-9a-f]{64} --format /);
  expect(lines[removal - 1]).toContain(removedId);
});

test('failed cleanup reports the original setup failure and the owned container', () => {
  const outcome = scenario('cleanup-missing');
  expect(outcome.result.ok).toBe(false);
  expect(outcome.result.message).toContain(CONTAINER_ID);
  expect(outcome.result.message).toContain('run label');
  expect(
    outcome.result.errors?.some((message) => message.includes('fixture port is reserved')),
  ).toBe(true);
  expect(
    outcome.result.errors?.some((message) => message.includes('cleanup inspection refused')),
  ).toBe(true);
  expect(outcome.log).not.toMatch(/^rm /m);
});

test('replication-mode environment is refused before Docker is invoked', () => {
  const outcome = scenario('matching', 'database');
  expect(outcome.result.ok).toBe(false);
  expect(outcome.result.name).toBe('MigrationPreflightError');
  expect(outcome.log).toBe('');
});
