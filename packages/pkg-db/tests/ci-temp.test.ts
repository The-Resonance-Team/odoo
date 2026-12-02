import { expect, test } from 'bun:test';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const TRUSTED_TEMP = '/tmp/odoo-ci-tmp';
const PREPARE_STEP = 'Create trusted CI temp root';
const ISOLATED_STEPS = [
  'Isolated schema gate',
  'Owned migration fixture suites',
  'Test analytic-plan fixture integration',
  'Test currency fixture integration',
  'Test partner fixture integration',
] as const;

type Workflow = {
  jobs: { gates: { steps: Array<{ name?: string; run?: string }> } };
};

test('CI creates the private temp root before the isolated steps', async () => {
  const workflow = Bun.YAML.parse(
    await Bun.file(join(ROOT, '.github/workflows/ci.yml')).text(),
  ) as Workflow;
  const steps = workflow.jobs.gates.steps;
  expect(steps.filter((step) => step.name === PREPARE_STEP)).toHaveLength(1);
  const prepare = steps.findIndex((step) => step.name === PREPARE_STEP);
  expect(prepare).toBeGreaterThanOrEqual(0);
  expect(steps[prepare]?.run).toBe('install -d -m 0700 /tmp/odoo-ci-tmp');
  for (const name of ISOLATED_STEPS) {
    expect(steps.findIndex((step) => step.name === name)).toBeGreaterThan(prepare);
  }
});

for (const name of ISOLATED_STEPS) {
  test(`CI uses a trusted TMPDIR for ${name}, not the runner temp chain`, async () => {
    const workflow = Bun.YAML.parse(
      await Bun.file(join(ROOT, '.github/workflows/ci.yml')).text(),
    ) as Workflow;
    const step = workflow.jobs.gates.steps.find((item) => item.name === name);
    if (!step?.run) throw new Error(`missing CI step: ${name}`);

    const dir = mkdtempSync(join(tmpdir(), 'odoo-ci-temp-test-'));
    try {
      const runnerWork = join(dir, 'runner-8', '_work');
      const runnerTemp = join(runnerWork, '_temp');
      mkdirSync(runnerTemp, { recursive: true, mode: 0o700 });
      chmodSync(runnerWork, 0o775);
      const stub = '#!/bin/sh\nprintf "%s\\n" "$TMPDIR"\n';
      writeFileSync(join(dir, 'bash'), stub, { mode: 0o755 });
      writeFileSync(join(dir, 'bun'), stub, { mode: 0o755 });
      const child = spawnSync('/bin/bash', ['-c', step.run], {
        cwd: ROOT,
        encoding: 'utf8',
        env: {
          PATH: dir + ':/usr/bin:/bin',
          HOME: dir,
          RUNNER_TEMP: runnerTemp,
          DATABASE_URL: 'ambient-database-sentinel',
          DOCKER_HOST: 'ambient-docker-sentinel',
          TURBO_TOKEN: 'ambient-token-sentinel',
        },
      });
      expect(child.status).toBe(0);
      expect(child.stderr).toBe('');
      expect(child.stdout).toBe(TRUSTED_TEMP + '\n');
      expect(step.run).not.toContain('RUNNER_TEMP');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
}
