import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  chmodSync,
  cpSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'bun:test';

const packageRoot = fileURLToPath(new URL('..', import.meta.url));
const bootEnv = { PATH: process.env.PATH ?? '', HOME: process.env.HOME ?? '' };
const generationTimeoutMs = 120_000;

/** Space in the prefix is deliberate: the check must tolerate such paths. */
function copyPackage(): string {
  const root = mkdtempSync(join(tmpdir(), 'pkg db check test-'));
  for (const name of [
    'package.json',
    'tsconfig.json',
    'prisma.config.ts',
    'prisma',
    'src',
    'scripts',
  ]) {
    cpSync(join(packageRoot, name), join(root, name), { recursive: true });
  }
  symlinkSync(join(packageRoot, 'node_modules'), join(root, 'node_modules'), 'dir');
  return root;
}

function hashTree(dir: string): string {
  const names: string[] = [];
  const collect = (current: string, prefix: string): void => {
    for (const entry of readdirSync(current)) {
      const path = join(current, entry);
      const relative = prefix ? `${prefix}/${entry}` : entry;
      if (statSync(path).isDirectory()) collect(path, relative);
      else names.push(relative);
    }
  };
  collect(dir, '');
  const hash = createHash('sha256');
  for (const name of names.sort()) {
    hash.update(name);
    hash.update('\0');
    hash.update(readFileSync(join(dir, name)));
  }
  return hash.digest('hex');
}

function runCheck(root: string): {
  status: number | null;
  stderr: string;
  stdout: string;
} {
  const result = spawnSync(process.execPath, [join(root, 'scripts', 'check-generated.ts')], {
    cwd: root,
    env: bootEnv,
    encoding: 'utf8',
  });
  return {
    status: result.status,
    stderr: result.stderr ?? '',
    stdout: result.stdout ?? '',
  };
}

test(
  'a stale generated client fails without changing the original tree',
  () => {
    const root = copyPackage();
    try {
      const generated = join(root, 'src', 'generated', 'prisma');
      const clientPath = join(generated, 'client.ts');
      writeFileSync(clientPath, `${readFileSync(clientPath, 'utf8')}\n// stale\n`);
      const before = hashTree(generated);

      const result = runCheck(root);
      expect(result.status).not.toBe(0);
      expect(result.stderr).toContain('stale');
      expect(readFileSync(clientPath, 'utf8')).toContain('// stale');
      expect(hashTree(generated)).toBe(before);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  },
  generationTimeoutMs,
);

test('a missing generated tree fails closed and is not recreated', () => {
  const root = copyPackage();
  try {
    rmSync(join(root, 'src', 'generated'), { recursive: true, force: true });
    const result = runCheck(root);
    expect(result.status).not.toBe(0);
    expect(statSync(join(root, 'src', 'generated'), { throwIfNoEntry: false })).toBeUndefined();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test(
  'a current generated client passes without changing the tree',
  () => {
    const root = copyPackage();
    try {
      const generated = join(root, 'src', 'generated', 'prisma');
      const before = hashTree(generated);
      const result = runCheck(root);
      expect(result.status).toBe(0);
      expect(result.stdout).toContain('current');
      expect(hashTree(generated)).toBe(before);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  },
  generationTimeoutMs,
);

test('generation never inherits real database URLs from the environment', () => {
  const root = copyPackage();
  const bin = mkdtempSync(join(tmpdir(), 'fake bin '));
  const capture = join(root, 'captured-env.txt');
  try {
    const fakeBunx = join(bin, 'bunx');
    writeFileSync(
      fakeBunx,
      `#!/usr/bin/env bash\nprintf '%s|%s' "$DATABASE_URL" "$SHADOW_DATABASE_URL" > ${JSON.stringify(capture)}\n`,
    );
    chmodSync(fakeBunx, 0o755);

    const sentinel = 'postgresql://real:secret@db.internal:5432/production';
    const result = spawnSync(process.execPath, [join(root, 'scripts', 'check-generated.ts')], {
      cwd: root,
      env: {
        PATH: `${bin}:${process.env.PATH ?? ''}`,
        HOME: process.env.HOME ?? '',
        DATABASE_URL: sentinel,
        SHADOW_DATABASE_URL: `${sentinel}_shadow`,
      },
      encoding: 'utf8',
    });
    expect(result.status).not.toBe(0);
    expect(readFileSync(capture, 'utf8')).toBe(
      'postgresql://stub:stub@127.0.0.1:5432/stub|postgresql://stub:stub@127.0.0.1:5432/stub_shadow',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(bin, { recursive: true, force: true });
  }
}, 30_000);
