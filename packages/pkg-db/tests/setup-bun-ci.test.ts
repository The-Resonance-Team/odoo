/** Fail-closed regressions for the CI Bun bootstrap through setup-bun canary. */

import { expect, test } from 'bun:test';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const ACTION = 'oven-sh/setup-bun@0c5077e51419868618aeaa5fe8019c62421857d6';
const CHECKOUT = 'actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1';
const WORKFLOWS = ['ci.yml', 'force-gate.yml'] as const;

type Workflow = {
  jobs: Record<
    string,
    {
      'timeout-minutes'?: number;
      steps: Array<{ name?: string; uses?: string; with?: Record<string, string> }>;
    }
  >;
};

async function read(name: string) {
  const raw = await Bun.file(join(ROOT, '.github/workflows', name)).text();
  return { raw, workflow: Bun.YAML.parse(raw) as Workflow };
}

for (const name of WORKFLOWS) {
  test(`${name} installs Bun only through the SHA-pinned canary channel`, async () => {
    const { raw, workflow } = await read(name);
    const installers = Object.values(workflow.jobs)
      .flatMap((job) => job.steps ?? [])
      .filter((step) => (step.uses ?? '').includes('setup-bun'));
    // One installer per parallel job; every one goes through the same pin.
    expect(installers.length).toBeGreaterThan(0);
    for (const installer of installers) {
      expect(installer.uses).toBe(ACTION);
      expect(installer.with).toEqual({ 'bun-version': 'canary' });
    }
    expect(raw).toContain(`uses: ${ACTION} # v2`);

    // The channel is explicit: no strict semver, version-file, mutable tag,
    // retired first-party installer, or leftover pin literals.
    expect(raw).not.toContain('bun-version-file');
    expect(raw).not.toMatch(/bun-version:\s*['"]?\d/);
    expect(raw).not.toContain('oven-sh/setup-bun@v');
    expect(raw).not.toContain('oven-sh/setup-bun@main');
    expect(raw).not.toContain('install-pinned-bun.sh');
    expect(raw).not.toContain('PINNED_BUN_');
    expect(raw).not.toContain('806649343');
    expect(raw).not.toContain('618c2546e');
  });

  test(`${name} keeps checkout pinning and timeouts after the runtime switch`, async () => {
    const { workflow } = await read(name);
    for (const job of Object.values(workflow.jobs)) {
      expect(job['timeout-minutes']).toBeGreaterThan(0);
      expect(job.steps[0]?.uses).toBe(CHECKOUT);
    }
  });
}
