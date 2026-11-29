/** Fail-closed regressions for the pinned Bun CI bootstrap. */

import { expect, test } from 'bun:test';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const INSTALLER = fileURLToPath(
  new URL('../../../.github/scripts/install-pinned-bun.sh', import.meta.url),
);

const FAKE_CURL = `#!/bin/sh
printf '%s\\n' "$*" >> "$FAKE_BIN_DIR/curl.log"
while [ $# -gt 0 ]; do
  if [ "$1" = --output ]; then cp "$FAKE_ZIP_SOURCE" "$2"; exit 0; fi
  shift
done
exit 1
`;

const FAKE_UNZIP = `#!/bin/sh
printf '%s\\n' "$*" >> "$FAKE_BIN_DIR/unzip.log"
while [ $# -gt 0 ]; do
  if [ "$1" = -d ]; then
    mkdir -p "$2/bun-linux-x64"
    cp "$FAKE_BUN_SOURCE" "$2/bun-linux-x64/bun"
    chmod 755 "$2/bun-linux-x64/bun"
    exit 0
  fi
  shift
done
exit 1
`;

type Options = {
  readonly revision?: string;
  readonly expectedRevision?: string;
  readonly zipDigest?: string;
  readonly binaryDigest?: string;
};

function scenario(options: Options = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'odoo-pinned-bun-test-'));
  const bin = join(dir, 'bin');
  const runnerTemp = join(dir, 'runner-temp');
  const githubPath = join(dir, 'github-path');
  mkdirSync(bin);
  mkdirSync(runnerTemp);
  writeFileSync(githubPath, '');
  writeFileSync(join(bin, 'curl'), FAKE_CURL, { mode: 0o755 });
  writeFileSync(join(bin, 'unzip'), FAKE_UNZIP, { mode: 0o755 });
  const zipPath = join(dir, 'fake.zip');
  writeFileSync(zipPath, 'synthetic zip bytes');
  const bunSource = join(dir, 'fake-bun');
  const revision = options.revision ?? '1.4.6-canary.1+618c2546e';
  writeFileSync(bunSource, `#!/bin/sh\nprintf '%s\\n' '${revision}'\n`, { mode: 0o755 });
  const zipDigest = createHash('sha256').update(readFileSync(zipPath)).digest('hex');
  const binaryDigest = createHash('sha256').update(readFileSync(bunSource)).digest('hex');
  const child = spawnSync('bash', [INSTALLER], {
    cwd: dir,
    encoding: 'utf8',
    env: {
      PATH: `${bin}:/usr/local/bin:/usr/bin:/bin`,
      HOME: process.env.HOME ?? '',
      RUNNER_TEMP: runnerTemp,
      GITHUB_PATH: githubPath,
      FAKE_BIN_DIR: bin,
      FAKE_ZIP_SOURCE: zipPath,
      FAKE_BUN_SOURCE: bunSource,
      PINNED_BUN_ASSET_ID: '806649343',
      PINNED_BUN_ZIP_SHA256: options.zipDigest ?? zipDigest,
      PINNED_BUN_BINARY_SHA256: options.binaryDigest ?? binaryDigest,
      PINNED_BUN_REVISION: options.expectedRevision ?? revision,
    },
  });
  return { child, dir, bin, githubPath, runnerTemp };
}

function pathEntry(result: ReturnType<typeof scenario>): string {
  const line = readFileSync(result.githubPath, 'utf8').trim();
  return line;
}

test('the pinned installer verifies the archive, binary, and full revision', () => {
  const result = scenario();
  try {
    expect(result.child.status).toBe(0);
    expect(result.child.stderr).toBe('');
    expect(result.child.stdout).toContain('1.4.6-canary.1+618c2546e');
    const entry = pathEntry(result);
    expect(entry).toMatch(/odoo-pinned-bun\.[A-Za-z0-9]+\/unpacked\/bun-linux-x64$/);
    const installed = spawnSync(join(entry, 'bun'), ['--revision'], { encoding: 'utf8' });
    expect(installed.stdout.trim()).toBe('1.4.6-canary.1+618c2546e');
    const bunx = spawnSync(join(entry, 'bunx'), ['--revision'], { encoding: 'utf8' });
    expect(bunx.stdout.trim()).toBe('1.4.6-canary.1+618c2546e');
    const curl = readFileSync(join(result.bin, 'curl.log'), 'utf8');
    expect(curl).toContain('Accept: application/octet-stream');
    expect(curl).toContain('releases/assets/806649343');
    expect(readFileSync(join(result.bin, 'unzip.log'), 'utf8')).toContain('-d');
  } finally {
    rmSync(result.dir, { recursive: true, force: true });
  }
});

test('the pinned installer refuses an archive digest mismatch before extraction', () => {
  const result = scenario({ zipDigest: '0'.repeat(64) });
  try {
    expect(result.child.status).not.toBe(0);
    expect(pathEntry(result)).toBe('');
    expect(() => readFileSync(join(result.bin, 'unzip.log'))).toThrow();
  } finally {
    rmSync(result.dir, { recursive: true, force: true });
  }
});

test('the pinned installer refuses a binary digest mismatch before PATH update', () => {
  const result = scenario({ binaryDigest: '1'.repeat(64) });
  try {
    expect(result.child.status).not.toBe(0);
    expect(pathEntry(result)).toBe('');
  } finally {
    rmSync(result.dir, { recursive: true, force: true });
  }
});

test('the pinned installer refuses a wrong full revision before PATH update', () => {
  const result = scenario({ expectedRevision: '1.4.6-canary.1+deadbeef0' });
  try {
    expect(result.child.status).not.toBe(0);
    expect(result.child.stderr).toContain('full Bun revision');
    expect(pathEntry(result)).toBe('');
  } finally {
    rmSync(result.dir, { recursive: true, force: true });
  }
});

test('CI workflows use the pinned installer instead of a floating or strict setup-bun tag', () => {
  const root = fileURLToPath(new URL('../../../', import.meta.url));
  const workflows = ['ci.yml', 'force-gate.yml'].map((name) =>
    readFileSync(join(root, '.github', 'workflows', name), 'utf8'),
  );
  for (const workflow of workflows) {
    expect(workflow).not.toContain('uses: oven-sh/setup-bun');
    expect(workflow).not.toContain('bun-version: canary');
    expect(workflow).not.toContain('bun-version: 1.4.6-canary.1+618c2546e');
    expect(workflow).toContain('bash .github/scripts/install-pinned-bun.sh');
  }
  const installer = readFileSync(INSTALLER, 'utf8');
  expect(installer).toContain('806649343');
  expect(installer).toContain('72009759babe8da9005b05a477e68434eb8c3efc1b53c7d5bc7c07b0bc806523');
  expect(installer).toContain('b813d051a32ddfc78b2828ea56383e00b5302beb068167ef8c6c56fb7980de77');
  expect(installer).toContain('1.4.6-canary.1+618c2546e');
});
