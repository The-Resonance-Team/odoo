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
      *) printf '%s|%s|%s|{}\\n' ${ID} "$(cat "$d/label")" "$(cat "$d/network-mode" 2>/dev/null || printf none)" ;;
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
  readonly migrations?: string;
  readonly applied?: string;
  readonly extra?: Record<string, string>;
};

function scenario(options: Scenario = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'odoo-schema-gate-test-'));
  const shared = join(dir, 'shared-temp');
  try {
    mkdirSync(shared, { mode: 0o700 });
    writeFileSync(join(dir, 'docker'), FAKE_DOCKER, { mode: 0o755 });
    writeFileSync(join(dir, 'mode'), options.mode ?? 'matching');
    const bunDir = dirname(BUN);
    const child = spawnSync('bash', [GATE], {
      cwd: PACKAGE_ROOT,
      encoding: 'utf8',
      env: {
        PATH: `${dir}:${bunDir}:/usr/local/bin:/usr/bin:/bin`,
        HOME: process.env.HOME ?? '',
        CI: 'true',
        TMPDIR: shared,
        FAKE_MIGRATIONS: options.migrations ?? '34',
        FAKE_APPLIED: options.applied ?? '34|34',
        DOCKER_HOST: 'tcp://127.0.0.1:1',
        DOCKER_CONTEXT: 'remote',
        ...options.extra,
      },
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
    const child = spawnSync('bash', [GATE], {
      cwd: PACKAGE_ROOT,
      encoding: 'utf8',
      env: {
        PATH: `${dir}:${dirname(BUN)}:/usr/local/bin:/usr/bin:/bin`,
        HOME: process.env.HOME ?? '',
        CI: 'true',
        TMPDIR: shared,
        FAKE_MIGRATIONS: '34',
        FAKE_APPLIED: '34|34',
      },
    });
    expect(child.status).toBe(0);
    expect(child.stderr).toBe('');
    expect(readdirSync(shared).sort()).toEqual(names);
    for (const name of names)
      expect(readFileSync(join(shared, name), 'utf8')).toBe('owned sentinel');
    const calls = readFileSync(join(dir, 'calls'), 'utf8').trim().split('\n');
    expect(calls.every((line) => line.startsWith('--context default '))).toBe(true);
    expect(calls.some((line) => line.includes('image inspect'))).toBe(true);

    writeFileSync(join(dir, 'mode'), 'rw');
    const failed = spawnSync('bash', [GATE], {
      cwd: PACKAGE_ROOT,
      encoding: 'utf8',
      env: {
        PATH: `${dir}:${dirname(BUN)}:/usr/local/bin:/usr/bin:/bin`,
        HOME: process.env.HOME ?? '',
        CI: 'true',
        TMPDIR: shared,
        FAKE_MIGRATIONS: '34',
        FAKE_APPLIED: '34|34',
      },
    });
    expect(failed.status).not.toBe(0);
    expect(readdirSync(shared).sort()).toEqual(names);

    writeFileSync(join(dir, 'network-mode'), 'bridge');
    const unowned = spawnSync('bash', [GATE], {
      cwd: PACKAGE_ROOT,
      encoding: 'utf8',
      env: {
        PATH: `${dir}:${dirname(BUN)}:/usr/local/bin:/usr/bin:/bin`,
        HOME: process.env.HOME ?? '',
        CI: 'true',
        TMPDIR: shared,
        FAKE_MIGRATIONS: '34',
        FAKE_APPLIED: '34|34',
      },
    });
    expect(unowned.status).not.toBe(0);
    expect(unowned.stderr).toContain('left untouched');
    expect(readdirSync(shared).sort()).toEqual(names);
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
    const child = spawnSync('bash', [GATE], {
      cwd: PACKAGE_ROOT,
      encoding: 'utf8',
      env: {
        PATH: `${dir}:${dirname(BUN)}:/usr/local/bin:/usr/bin:/bin`,
        HOME: process.env.HOME ?? '',
        CI: 'true',
        TMPDIR: shared,
      },
    });
    expect(child.status).not.toBe(0);
    expect(child.stderr).toContain('untrusted temporary directory');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the schema runner refuses a wrong migration count before drift', () => {
  const { child, calls } = scenario({ migrations: '35' });
  expect(child.status).not.toBe(0);
  expect(calls.some((line) => line.includes('migrate diff'))).toBe(false);
});

test('the schema runner refuses an incomplete migration ledger before drift', () => {
  const { child, calls } = scenario({ applied: '33|33' });
  expect(child.status).not.toBe(0);
  expect(calls.some((line) => line.includes('migrate diff'))).toBe(false);
});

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

test('the schema runner covers every suite except the two self-owning fixture suites', () => {
  const { child, calls } = scenario();
  expect(child.status).toBe(0);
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
  expect(files).toHaveLength(50);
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
  expect(ci).toContain('bash .github/scripts/install-pinned-bun.sh');
  expect(ci).not.toContain('uses: oven-sh/setup-bun');
});
