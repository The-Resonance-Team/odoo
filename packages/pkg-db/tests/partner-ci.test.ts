import { expect, test } from 'bun:test';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const STEP = 'Test partner fixture integration';
const COMMAND = [
  'env -i PATH="$PATH" HOME="$HOME" CI=true TMPDIR="/tmp/odoo-ci-tmp" \\',
  '  bun --no-env-file --filter @odoo/addon-base test:partner --no-env-file --check --max-concurrency=2',
  '',
].join('\n');

test('CI runs the partner suite with a clean, capped environment', async () => {
  const workflow = Bun.YAML.parse(
    await Bun.file(join(ROOT, '.github/workflows/ci.yml')).text(),
  ) as {
    jobs: { gates: { steps: Array<{ name?: string; run?: string }> } };
  };
  const step = workflow.jobs.gates.steps.find((item) => item.name === STEP);
  expect(step).toEqual({ name: STEP, run: COMMAND });
  if (!step?.run) throw new Error('partner integration step is missing');
  const dir = mkdtempSync(join(tmpdir(), 'odoo-partner-ci-'));
  try {
    writeFileSync(
      join(dir, 'bun'),
      [
        '#!/bin/sh',
        'printf "arg=%s\\n" "$@"',
        'printf "env=%s|%s|%s|%s|%s\\n" "$CI" "$TMPDIR" "${DATABASE_URL-unset}" "${DOCKER_HOST-unset}" "${TURBO_TOKEN-unset}"',
        '',
      ].join('\n'),
      { mode: 0o755 },
    );
    const child = spawnSync('bash', ['-c', step.run], {
      cwd: ROOT,
      encoding: 'utf8',
      env: {
        PATH: dir + ':/usr/bin:/bin',
        HOME: dir,
        RUNNER_TEMP: dir,
        DATABASE_URL: 'ambient-database-sentinel',
        DOCKER_HOST: 'ambient-docker-sentinel',
        TURBO_TOKEN: 'ambient-token-sentinel',
      },
    });
    expect(child.status).toBe(0);
    expect(child.stderr).toBe('');
    expect(child.stdout).toBe(
      [
        'arg=--no-env-file',
        'arg=--filter',
        'arg=@odoo/addon-base',
        'arg=test:partner',
        'arg=--no-env-file',
        'arg=--check',
        'arg=--max-concurrency=2',
        'env=true|/tmp/odoo-ci-tmp|unset|unset|unset',
        '',
      ].join('\n'),
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the actual partner command names every discovered integration suite', async () => {
  const pkg = (await Bun.file(join(ROOT, 'packages/addon-base/package.json')).json()) as {
    scripts: { 'test:partner': string };
  };
  const names = readdirSync(join(ROOT, 'packages/addon-base/tests'))
    .filter((name) => /^migration-partner.*\.integration\.ts$/.test(name))
    .sort();
  expect(names).toEqual(
    expect.arrayContaining([
      'migration-partner.integration.ts',
      'migration-partner-identity.integration.ts',
      'migration-partner-replay.integration.ts',
      'migration-partner-evidence.integration.ts',
      'migration-partner-safety.integration.ts',
    ]),
  );
  const args = pkg.scripts['test:partner'].split(/\s+/);
  expect(args.slice(0, 2)).toEqual(['bun', 'test']);
  expect(args.slice(2).sort()).toEqual(names.map((name) => './tests/' + name).sort());
  expect(args).not.toContain('--pass-with-no-tests');
});
