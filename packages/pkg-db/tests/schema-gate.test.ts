/** Fail-closed regressions for the committed isolated schema runner. */

import { expect, test } from 'bun:test';
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const GATE = fileURLToPath(new URL('../scripts/isolated-schema-gate.sh', import.meta.url));
const PACKAGE_ROOT = fileURLToPath(new URL('..', import.meta.url));
const BUN = realpathSync(process.execPath);
const ID = 'c'.repeat(64);

const FAKE_DOCKER = `#!/bin/sh
d=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
printf '%s\\n' "$*" >> "$d/calls"
a="$*"
case "$a" in
  "--context default "*) a="\${a#--context default }" ;;
esac
mode=$(cat "$d/mode")
case "$a" in
  "context show") echo default ;;
  context\\ inspect\\ default*) echo unix:///var/run/docker.sock ;;
  image\\ inspect*) ;;
  run*)
    if [ "$mode" = no-recursive ]; then
      case "$a" in *bind-recursive=readonly*) exit 1 ;; esac
    fi
    for arg in "$@"; do
      case "$arg" in
        odoo.schema-gate.run=*) label="\${arg#odoo.schema-gate.run=}" ;;
        type=bind,source=*,target=/fixture-bun,*) q="\${arg#type=bind,source=}"; bun="\${q%%,target=*}" ;;
        type=bind,source=*,target=*,readonly,*) q="\${arg#type=bind,source=}"; project="\${q%%,target=*}" ;;
      esac
    done
    printf '%s' "$label" > "$d/label"
    printf '%s' "$project" > "$d/project"
    printf '%s' "$bun" > "$d/fake-bun"
    echo ${ID}
    ;;
  inspect*)
    case "$a" in
      *Mounts*)
        rw=false
        propagation=rprivate
        [ "$mode" = rw ] && rw=true
        [ "$mode" = propagation ] && propagation=shared
        printf '[{"Type":"bind","Source":"%s","Destination":"%s","RW":%s,"Propagation":"%s"},{"Type":"bind","Source":"%s","Destination":"/fixture-bun","RW":%s,"Propagation":"%s"}]\\n' "$(cat "$d/project")" "$(cat "$d/project")" "$rw" "$propagation" "$(cat "$d/fake-bun")" "$rw" "$propagation"
        ;;
      *)
        bindings='{}'
        [ "$mode" = published-port ] && bindings='{"55493/tcp":[{"HostIp":"127.0.0.1","HostPort":"55493"}]}'
        inspected_id=${ID}
        inspected_label=$(cat "$d/label")
        [ "$mode" = ownership ] && inspected_id=wrong
        [ "$mode" = ownership-label ] && inspected_label=wrong
        printf '%s|%s|%s|%s\\n' "$inspected_id" "$inspected_label" "$(cat "$d/network-mode" 2>/dev/null || printf none)" "$bindings"
        ;;
    esac
    ;;
  exec*)
    case "$a" in
      *cat\\ /proc/1/comm*) echo postgres ;;
      *pg_isready*) ;;
      *createdb*) ;;
      *psql*) printf '%s\\n' "$FAKE_APPLIED" ;;
      *migrate\\ deploy*)
        printf '%s migrations found in prisma/migrations\\n' "$FAKE_MIGRATIONS"
        printf 'All migrations have been successfully applied.\\n'
        ;;
      *migrate\\ diff*) printf 'No difference detected.\\n' ;;
      *test*)
        printf ' 154 pass\\n'
        printf ' 0 fail\\n'
        printf ' 702 expect() calls\\n'
        printf 'Ran 154 tests across 50 files.\\n'
        ;;
    esac
    ;;
  rm*) ;;
  *) exit 1 ;;
esac`;

type Scenario = {
  readonly mode?: string;
  readonly network?: string;
  readonly migrations?: string;
  readonly applied?: string;
  readonly extra?: Record<string, string>;
};

function runGate(dir: string, shared: string, extra: Record<string, string> = {}) {
  return spawnSync('bash', [GATE], {
    cwd: PACKAGE_ROOT,
    encoding: 'utf8',
    env: {
      PATH: `${dir}:${dirname(BUN)}:/usr/local/bin:/usr/bin:/bin`,
      HOME: process.env.HOME ?? '',
      CI: 'true',
      TMPDIR: shared,
      FAKE_MIGRATIONS: '500',
      FAKE_APPLIED: '500|500',
      ...extra,
    },
  });
}

function scenario(options: Scenario = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'odoo-schema-gate-test-'));
  const shared = join(dir, 'shared-temp');
  try {
    mkdirSync(shared, { mode: 0o700 });
    writeFileSync(join(dir, 'docker'), FAKE_DOCKER, { mode: 0o755 });
    writeFileSync(join(dir, 'mode'), options.mode ?? 'matching');
    if (options.network) writeFileSync(join(dir, 'network-mode'), options.network);
    const child = runGate(dir, shared, {
      FAKE_MIGRATIONS: options.migrations ?? '500',
      FAKE_APPLIED: options.applied ?? '500|500',
      DOCKER_HOST: 'tcp://127.0.0.1:1',
      DOCKER_CONTEXT: 'remote',
      ...options.extra,
    });
    const callsPath = join(dir, 'calls');
    const calls = readFileSync(callsPath, 'utf8').trim().split('\n').filter(Boolean);
    return { child, calls, dir, shared };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('the schema runner uses the default Docker context and preserves existing temp files', () => {
  const dir = mkdtempSync(join(tmpdir(), 'odoo-schema-gate-files-'));
  try {
    const shared = join(dir, 'shared-temp');
    mkdirSync(shared, { mode: 0o700 });
    const names = ['deploy.log', 'drift.log', 'files', 'schema-tests.log'].sort();
    for (const name of names) writeFileSync(join(shared, name), 'owned sentinel');
    writeFileSync(join(dir, 'docker'), FAKE_DOCKER, { mode: 0o755 });
    writeFileSync(join(dir, 'mode'), 'matching');
    writeFileSync(join(dir, 'network-mode'), 'none');
    const child = runGate(dir, shared);
    expect(child.status).toBe(0);
    expect(child.stderr).toBe('');
    expect(readdirSync(shared).sort()).toEqual(names);
    for (const name of names)
      expect(readFileSync(join(shared, name), 'utf8')).toBe('owned sentinel');
    const calls = readFileSync(join(dir, 'calls'), 'utf8').trim().split('\n');
    expect(calls.every((line) => line.startsWith('--context default '))).toBe(true);
    expect(calls.some((line) => line.includes('image inspect'))).toBe(true);

    writeFileSync(join(dir, 'mode'), 'rw');
    expect(runGate(dir, shared).status).not.toBe(0);
    expect(readdirSync(shared).sort()).toEqual(names);

    writeFileSync(join(dir, 'network-mode'), 'bridge');
    const unowned = runGate(dir, shared);
    expect(unowned.status).not.toBe(0);
    expect(unowned.stderr).toContain('left untouched');
    expect(readdirSync(shared).sort()).toEqual(names);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the schema runner refuses a private temp below a group-writable non-sticky parent', () => {
  const dir = mkdtempSync(join(tmpdir(), 'odoo-schema-gate-parent-'));
  try {
    const runnerWork = join(dir, 'runner-8', '_work');
    const shared = join(runnerWork, '_temp');
    mkdirSync(shared, { recursive: true, mode: 0o700 });
    chmodSync(runnerWork, 0o775);
    writeFileSync(join(dir, 'docker'), FAKE_DOCKER, { mode: 0o755 });
    writeFileSync(join(dir, 'mode'), 'matching');
    const child = runGate(dir, shared);
    expect(child.status).not.toBe(0);
    expect(child.stderr).toContain('untrusted temporary directory');
    expect(() => readFileSync(join(dir, 'calls'), 'utf8')).toThrow();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the schema runner refuses an untrusted temp parent before Docker runs', () => {
  const dir = mkdtempSync(join(tmpdir(), 'odoo-schema-gate-unsafe-'));
  try {
    const shared = join(dir, 'shared-temp');
    mkdirSync(shared, { mode: 0o700 });
    chmodSync(shared, 0o777);
    writeFileSync(join(dir, 'docker'), FAKE_DOCKER, { mode: 0o755 });
    writeFileSync(join(dir, 'mode'), 'matching');
    const child = runGate(dir, shared);
    expect(child.status).not.toBe(0);
    expect(child.stderr).toContain('untrusted temporary directory');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test.each([{ migrations: '155' }, { applied: '155|155' }])(
  'the schema runner refuses an incomplete migration history before drift %#',
  (options) => {
    const { child, calls } = scenario(options);
    expect(child.status).not.toBe(0);
    expect(calls.some((line) => line.includes('migrate diff'))).toBe(false);
  },
);

test('the schema runner requires recursive read-only mounts at creation', () => {
  const { child, calls } = scenario({ mode: 'no-recursive' });
  expect(child.status).not.toBe(0);
  expect(calls.some((line) => line.startsWith('--context default run '))).toBe(true);
  expect(calls.some((line) => line.includes('createdb'))).toBe(false);
  expect(calls.some((line) => line.startsWith('--context default rm '))).toBe(false);
});

test.each(['rw', 'propagation'])(
  'the schema runner refuses changed runtime mount state %#',
  (mode) => {
    const { child, calls } = scenario({ mode });
    expect(child.status).not.toBe(0);
    expect(calls.some((line) => line.includes('createdb'))).toBe(false);
    expect(calls.some((line) => line.includes('test --no-env-file --check'))).toBe(false);
    expect(calls.some((line) => line.startsWith('--context default rm '))).toBe(false);
  },
);

test.each(['ownership', 'ownership-label', 'published-port'])(
  'the schema runner refuses changed isolation or ownership %#',
  (mode) => {
    const { child, calls } = scenario({ mode });
    expect(child.status).not.toBe(0);
    expect(child.stderr).toContain('left untouched');
    expect(calls.some((line) => line.includes('createdb'))).toBe(false);
    expect(calls.some((line) => line.includes('test --no-env-file --check'))).toBe(false);
    expect(calls.some((line) => line.startsWith('--context default rm '))).toBe(false);
  },
);

test('the schema runner refuses a changed network before database creation', () => {
  const { child, calls } = scenario({ network: 'bridge' });
  expect(child.status).not.toBe(0);
  expect(calls.some((line) => line.includes('createdb'))).toBe(false);
  expect(calls.some((line) => line.includes('test --no-env-file --check'))).toBe(false);
});

test('the schema runner invokes the guard before writes and covers the exact suite inventory', () => {
  const { child, calls } = scenario();
  expect(child.status).toBe(0);
  const guard = calls.findIndex((line) => line.includes('testDatabaseUrl'));
  const write = calls.findIndex((line) => line.includes('createdb'));
  expect(guard).toBeGreaterThanOrEqual(0);
  expect(write).toBeGreaterThan(guard);
  const line = calls.find((call) => call.includes('test --no-env-file --check')) ?? '';
  const files = line.split(' ').slice(line.split(' ').indexOf('--check') + 1);
  const packageJson = JSON.parse(readFileSync(join(PACKAGE_ROOT, 'package.json'), 'utf8'));
  const expected = (packageJson.scripts['test:integration'] as string)
    .split(/\s+/)
    .slice(3)
    .filter(
      (name) =>
        name !== './tests/migration-catalog.integration.ts' &&
        name !== './tests/legacy-public-upgrade.integration.ts',
    )
    .sort();
  expect(files.sort()).toEqual(expected);
  expect(files).toHaveLength(108);
  const run = calls.find((call) => call.startsWith('--context default run ')) ?? '';
  expect(run).toContain('--network none');
  const dockerArgs = run.split(' postgres:19@', 1)[0] ?? '';
  expect(dockerArgs).not.toMatch(/(?:^|\s)(?:-p|--publish)(?:\s|$)/);
  expect(calls.some((call) => call.includes('-e SCHEMA_TEST_FIXTURE_PROOF'))).toBe(true);
});

test('CI uses the isolated runner and no host-published PostgreSQL service', () => {
  const ci = readFileSync(
    fileURLToPath(new URL('../../../.github/workflows/ci.yml', import.meta.url)),
    'utf8',
  );
  expect(ci).not.toContain('job.services.postgres');
  expect(ci).not.toContain('SCHEMA_TEST_DATABASE_URL: postgresql://odoo:odoo@');
  expect(ci).toContain('bash scripts/isolated-schema-gate.sh');
  expect(ci).toContain(
    './tests/migration-catalog.integration.ts ./tests/legacy-public-upgrade.integration.ts',
  );
  expect(ci).not.toContain('bun --filter @odoo/pkg-db test:integration');
  expect(ci).toContain('uses: oven-sh/setup-bun@0c5077e51419868618aeaa5fe8019c62421857d6 # v2');
  expect(ci).toContain('bun-version: canary');
  expect(ci).not.toContain('install-pinned-bun.sh');
});
