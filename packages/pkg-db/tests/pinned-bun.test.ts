/** Fail-closed regressions for the pinned Bun CI bootstrap. */

import { expect, test } from 'bun:test';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const INSTALLER = join(ROOT, '.github/scripts/install-pinned-bun.sh');
const ASSET_ID = '806649343';
const ZIP_SHA = '72009759babe8da9005b05a477e68434eb8c3efc1b53c7d5bc7c07b0bc806523';
const BINARY_SHA = 'b813d051a32ddfc78b2828ea56383e00b5302beb068167ef8c6c56fb7980de77';
const REVISION = '1.4.6-canary.1+618c2546e';

const FAKE_CURL = `#!/bin/sh
printf '%s\\n' "$*" >> "$FAKE_BIN_DIR/curl.log"
while [ $# -gt 0 ]; do
  if [ "$1" = --output ]; then printf 'synthetic archive' > "$2"; exit 0; fi
  shift
done
exit 1
`;

const FAKE_SHA = `#!/bin/sh
case "$1" in
  *.zip) printf '%s  %s\\n' "$FAKE_ZIP_DIGEST" "$1" ;;
  *) printf '%s  %s\\n' "$FAKE_BINARY_DIGEST" "$1" ;;
esac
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
  readonly zipDigest?: string;
  readonly binaryDigest?: string;
  readonly bunRevision?: string;
  readonly hostile?: boolean;
  readonly script?: string;
};

function scenario(options: Options = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'odoo-pinned-bun-test-'));
  const bin = join(dir, 'bin');
  const runnerTemp = join(dir, 'runner-temp');
  const githubPath = join(dir, 'github-path');
  mkdirSync(bin);
  mkdirSync(runnerTemp);
  writeFileSync(githubPath, '');
  for (const [name, body] of [
    ['curl', FAKE_CURL],
    ['sha256sum', FAKE_SHA],
    ['unzip', FAKE_UNZIP],
  ] as const) {
    writeFileSync(join(bin, name), body, { mode: 0o755 });
  }
  const bunSource = join(dir, 'fake-bun');
  writeFileSync(bunSource, `#!/bin/sh\nprintf '%s\\n' "$FAKE_BUN_REVISION"\n`, {
    mode: 0o755,
  });
  const env = {
    PATH: `${bin}:/usr/local/bin:/usr/bin:/bin`,
    HOME: process.env.HOME ?? '',
    RUNNER_TEMP: runnerTemp,
    GITHUB_PATH: githubPath,
    FAKE_BIN_DIR: bin,
    FAKE_BUN_SOURCE: bunSource,
    FAKE_ZIP_DIGEST: options.zipDigest ?? ZIP_SHA,
    FAKE_BINARY_DIGEST: options.binaryDigest ?? BINARY_SHA,
    FAKE_BUN_REVISION: options.bunRevision ?? REVISION,
    ...(options.hostile
      ? {
          PINNED_BUN_ASSET_ID: '999',
          PINNED_BUN_ZIP_SHA256: '0'.repeat(64),
          PINNED_BUN_BINARY_SHA256: '1'.repeat(64),
          PINNED_BUN_REVISION: '1.4.6-canary.1+deadbeef0',
        }
      : {}),
  };
  const child = spawnSync('bash', [options.script ?? INSTALLER], {
    cwd: dir,
    encoding: 'utf8',
    env,
  });
  return { child, dir, bin, githubPath, runnerTemp, env };
}

function pathEntry(result: ReturnType<typeof scenario>): string {
  return readFileSync(result.githubPath, 'utf8').trim();
}

test('the pinned installer verifies the archive, binary, and full revision', () => {
  const result = scenario();
  try {
    expect(result.child.status).toBe(0);
    expect(result.child.stderr).toBe('');
    expect(result.child.stdout).toContain(REVISION);
    const entry = pathEntry(result);
    expect(entry).toMatch(/odoo-pinned-bun\.[A-Za-z0-9]+\/unpacked\/bun-linux-x64$/);
    for (const name of ['bun', 'bunx']) {
      const child = spawnSync(join(entry, name), ['--revision'], {
        encoding: 'utf8',
        env: result.env,
      });
      expect(child.stdout.trim()).toBe(REVISION);
    }
    const curl = readFileSync(join(result.bin, 'curl.log'), 'utf8');
    expect(curl).toContain('Accept: application/octet-stream');
    expect(curl).toContain(`releases/assets/${ASSET_ID}`);
    expect(readFileSync(join(result.bin, 'unzip.log'), 'utf8')).toContain('-d');
  } finally {
    rmSync(result.dir, { recursive: true, force: true });
  }
});

test('hostile ambient pin overrides cannot substitute another asset or revision', () => {
  const result = scenario({ hostile: true, bunRevision: '1.4.6-canary.1+deadbeef0' });
  try {
    expect(result.child.status).not.toBe(0);
    expect(result.child.stderr).toContain('full Bun revision');
    expect(pathEntry(result)).toBe('');
    expect(readFileSync(join(result.bin, 'curl.log'), 'utf8')).toContain(
      `releases/assets/${ASSET_ID}`,
    );
    expect(readFileSync(join(result.bin, 'curl.log'), 'utf8')).not.toContain('/999');
    const installer = readFileSync(INSTALLER, 'utf8');
    expect(installer).not.toContain('PINNED_BUN_');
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

test('a script copy with substituted pins still enforces its own constants', () => {
  const dir = mkdtempSync(join(tmpdir(), 'odoo-pinned-bun-copy-'));
  try {
    const fakeAsset = '424242';
    const fakeZip = '2'.repeat(64);
    const fakeBinary = '3'.repeat(64);
    const fakeRevision = '1.4.6-canary.1+abcabcabc';
    const text = readFileSync(INSTALLER, 'utf8')
      .replaceAll(ASSET_ID, fakeAsset)
      .replaceAll(ZIP_SHA, fakeZip)
      .replaceAll(BINARY_SHA, fakeBinary)
      .replaceAll(REVISION, fakeRevision);
    expect(text).not.toContain(ASSET_ID);
    const script = join(dir, 'installer-copy.sh');
    writeFileSync(script, text, { mode: 0o755 });
    const result = scenario({
      script,
      zipDigest: fakeZip,
      binaryDigest: fakeBinary,
      bunRevision: fakeRevision,
    });
    try {
      expect(result.child.status).toBe(0);
      expect(readFileSync(join(result.bin, 'curl.log'), 'utf8')).toContain(
        `releases/assets/${fakeAsset}`,
      );
      const installed = spawnSync(join(pathEntry(result), 'bun'), ['--revision'], {
        encoding: 'utf8',
        env: result.env,
      });
      expect(installed.stdout.trim()).toBe(fakeRevision);
    } finally {
      rmSync(result.dir, { recursive: true, force: true });
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

function globMatches(pattern: string, path: string): boolean {
  const escaped = pattern
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replaceAll('**', '\u0000')
    .replaceAll('*', '[^/]*')
    .replaceAll('\u0000', '.*');
  return new RegExp(`^${escaped}$`).test(path);
}

function codePatterns(workflow: string): string[] {
  const lines = workflow.split('\n');
  const start = lines.findIndex((line) => line.trim() === 'code:');
  const patterns: string[] = [];
  for (let index = start + 1; index < lines.length; index += 1) {
    const match = /^\s+-\s+'([^']+)'\s*$/.exec(lines[index]);
    if (!match) break;
    patterns.push(match[1]);
  }
  return patterns;
}

test('an installer-only change still selects the gates job', () => {
  const workflow = readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8');
  const patterns = codePatterns(workflow);
  expect(patterns.length).toBeGreaterThan(0);
  expect(
    patterns.some((pattern) => globMatches(pattern, '.github/scripts/install-pinned-bun.sh')),
  ).toBe(true);
  expect(workflow).toContain("needs.changes.outputs.code == 'true'");
});

test('both workflows call the pinned installer and no setup-bun tag', () => {
  for (const name of ['ci.yml', 'force-gate.yml']) {
    const workflow = readFileSync(join(ROOT, '.github/workflows', name), 'utf8');
    expect(workflow).not.toContain('uses: oven-sh/setup-bun');
    expect(workflow).not.toContain('bun-version: canary');
    expect(workflow).not.toContain('bun-version: 1.4.6-canary.1+618c2546e');
    expect(workflow).toContain('bash .github/scripts/install-pinned-bun.sh');
  }
});
