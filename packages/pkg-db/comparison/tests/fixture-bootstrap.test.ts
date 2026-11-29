import { expect, test } from 'bun:test';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ID = 'b'.repeat(64);
const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const DOCKER = `#!/bin/sh
d=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
printf '%s\\n' "$*" >> "$d/log"
case "$1" in
  context) if [ "$2" = "show" ]; then echo default; else echo unix:///var/run/docker.sock; fi ;;
  info) ;;
  run)
    if [ "$(cat "$d/unsupported")" = true ]; then
      case "$*" in *bind-recursive=readonly*) exit 1 ;; esac
    fi
    for a in "$@"; do
      case "$a" in
        odoo.comparison.run=*) printf '%s' "\${a#odoo.comparison.run=}" > "$d/label" ;;
        type=bind,source=*,target=/fixture-bun,readonly*)
          p="\${a#type=bind,source=}"; printf '%s' "\${p%,target=/fixture-bun,readonly*}" > "$d/bun" ;;
        type=bind,source=*,target=*,readonly*)
          p="\${a#type=bind,source=}"; printf '%s' "\${p%%,target=*}" > "$d/project" ;;
      esac
    done
    echo ${ID} ;;
  inspect)
    case "$*" in
      *NetworkMode*) cat "$d/network" ;;
      *Mounts*)
        rw=$(cat "$d/mount-rw")
        propagation=$(cat "$d/propagation")
        printf '[{"Type":"bind","Source":"%s","Destination":"%s","RW":%s,"Propagation":"%s"},{"Type":"bind","Source":"%s","Destination":"/fixture-bun","RW":false,"Propagation":"%s"}]\\n' "$(cat "$d/project")" "$(cat "$d/project")" "$rw" "$propagation" "$(cat "$d/bun")" "$propagation" ;;
      *) printf '%s|%s\\n' ${ID} "$(cat "$d/label")" ;;
    esac ;;
  port) exit 1 ;;
  exec)
    if [ "$3" = "cat" ]; then echo postgres; fi
    if [ "$3" = "createdb" ]; then echo synthetic-stop >&2; exit 1; fi ;;
  rm) ;;
  *) exit 1 ;;
esac`;

function scenario(
  network: string,
  mountRw = false,
  unsupported = false,
  propagation = 'rprivate',
): string[] {
  const dir = mkdtempSync(join(tmpdir(), 'odoo-comparison-bootstrap-'));
  try {
    writeFileSync(join(dir, 'docker'), DOCKER, { mode: 0o755 });
    writeFileSync(join(dir, 'network'), network);
    writeFileSync(join(dir, 'mount-rw'), String(mountRw));
    writeFileSync(join(dir, 'unsupported'), String(unsupported));
    writeFileSync(join(dir, 'propagation'), propagation);
    const child = spawnSync(
      process.execPath,
      [
        '--no-env-file',
        '-e',
        `const fixture = await import('./comparison/tests/fixture-server');
         try { await fixture.startFixture(); } catch {}`,
      ],
      {
        cwd: ROOT,
        env: {
          HOME: process.env.HOME ?? '',
          PATH: `${dir}:${process.env.PATH ?? ''}`,
          TMPDIR: process.env.TMPDIR ?? tmpdir(),
        },
        encoding: 'utf8',
      },
    );
    expect(child.status).toBe(0);
    return readFileSync(join(dir, 'log'), 'utf8').trim().split('\n');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('comparison fixture never publishes a host PostgreSQL port', () => {
  const lines = scenario('none');
  const run = lines.find((line) => line.startsWith('run ')) ?? '';
  const image = run.indexOf(' postgres:19@');
  expect(image).toBeGreaterThan(0);
  expect({
    isolated: run.includes('--network none'),
    published: run.slice(0, image).includes(' -p '),
  }).toEqual({
    isolated: true,
    published: false,
  });
  expect(lines.some((line) => line.startsWith('port '))).toBe(false);
  expect(lines.some((line) => line.includes(`exec ${ID} createdb`))).toBe(true);
});

test('comparison fixture refuses a non-isolated network before database creation', () => {
  const lines = scenario('bridge');
  expect(lines.some((line) => line.startsWith('exec '))).toBe(false);
  expect(lines.some((line) => line.startsWith('rm '))).toBe(false);
});

test('comparison fixture refuses writable project mounts before database creation', () => {
  const lines = scenario('none', true);
  expect(lines.some((line) => line.startsWith('exec '))).toBe(false);
  expect(lines.some((line) => line.startsWith('rm '))).toBe(false);
});

test('comparison fixture requires recursively read-only runtime mounts', () => {
  const run = scenario('none').find((line) => line.startsWith('run ')) ?? '';
  expect(run.match(/,readonly,bind-recursive=readonly/g)).toHaveLength(2);
});

test('comparison fixture refuses unsupported recursive read-only mounts before database creation', () => {
  const lines = scenario('none', false, true);
  expect(lines.some((line) => line.startsWith('run '))).toBe(true);
  expect(lines.some((line) => line.startsWith('exec '))).toBe(false);
  expect(lines.some((line) => line.startsWith('rm '))).toBe(false);
});

test('comparison fixture refuses shared mount propagation before database creation', () => {
  const lines = scenario('none', false, false, 'shared');
  expect(lines.some((line) => line.startsWith('exec '))).toBe(false);
  expect(lines.some((line) => line.startsWith('rm '))).toBe(false);
});
