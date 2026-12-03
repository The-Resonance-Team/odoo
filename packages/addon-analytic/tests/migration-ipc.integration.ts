import { afterAll, beforeAll, expect, test } from 'bun:test';
import {
  createMigrationFixture,
  readMigrationCatalog,
  stopMigrationFixture,
  type FixtureGrant,
  type MigrationCatalog,
} from '@odoo/pkg-db/migration-fixture';
import { planItem } from './helpers';
import { runChildWorker, type IpcStep } from './ipc-harness';

let grant: FixtureGrant;
let catalog: MigrationCatalog;
let authorityStopped = false;

const source = {
  installation: 'ipc-source',
  version: '20.0',
  addonProfile: 'base',
  scriptVersion: 't1',
};
const batch1 = {
  scope: 'ipc-scope',
  batchKey: 'ipc-1',
  items: [planItem('I1', 'Alpha'), planItem('I2', 'Beta')],
};
const batch2 = {
  scope: 'ipc-scope',
  batchKey: 'ipc-2',
  items: [planItem('I3', 'Gamma')],
};

beforeAll(async () => {
  grant = await createMigrationFixture();
  catalog = readMigrationCatalog(grant);
}, 60_000);

afterAll(async () => {
  if (!authorityStopped) await stopMigrationFixture(grant);
}, 60_000);

test('an interrupted child replays the parent-committed batch without duplicates', async () => {
  const first: IpcStep[] = [{ label: 'first', source, batch: batch1 }];
  const interrupted = await runChildWorker(grant, first, 'first');
  expect(interrupted.map((step) => step.ok)).toEqual([false]);
  expect(interrupted[0]?.error).toContain('child exited without a successful reply');
  expect(await catalog.planCount()).toBe(2);
  expect(await catalog.checkpointCount('ipc-1')).toBe(1);
  const firstMapping = await catalog.mappingFor('ipc-source', 'I1');
  const secondMapping = await catalog.mappingFor('ipc-source', 'I2');
  expect(firstMapping).not.toBeNull();
  expect(secondMapping).not.toBeNull();

  // New child, same parent-owned grant. The expected plan id travels as a
  // decimal string over the narrow wire protocol and is restored by the parent.
  const replay: IpcStep[] = [
    {
      label: 'replay',
      source,
      batch: {
        ...batch1,
        items: [batch1.items[1], batch1.items[0]],
      },
    },
    {
      label: 'verify-plan-id',
      source,
      batch: {
        scope: 'ipc-scope',
        batchKey: 'ipc-verify',
        items: [
          {
            ...batch1.items[0],
            expectedPlanId: firstMapping?.planId.toString(),
          },
        ],
      },
    },
    { label: 'continue', source, batch: batch2 },
  ];
  const results = await runChildWorker(grant, replay);
  if (results.some((step) => !step.ok)) throw new Error(JSON.stringify(results));
  expect(results.map((step) => step.ok)).toEqual([true, true, true]);
  expect(await catalog.mappingFor('ipc-source', 'I1')).toEqual(firstMapping);
  expect(await catalog.mappingFor('ipc-source', 'I2')).toEqual(secondMapping);
  expect(await catalog.planCount()).toBe(3);
  expect(await catalog.mappingCount()).toBe(3);
  expect(await catalog.checkpointCount()).toBe(3);
});

test('a child without the parent authority cannot write to the live fixture', async () => {
  const before = await catalog.mappingCount('I4');
  const checkpointsBefore = await catalog.checkpointCount();
  const step: IpcStep[] = [
    {
      label: 'no-authority',
      source,
      batch: {
        scope: 'ipc-scope',
        batchKey: 'ipc-3',
        items: [planItem('I4', 'Delta')],
      },
    },
  ];
  const result = await runChildWorker(null, step);
  expect(result.map((item) => item.ok)).toEqual([false]);
  expect(result[0]?.error).toContain('fixture authority is gone');
  expect(await catalog.mappingCount('I4')).toBe(before);
  expect(await catalog.checkpointCount()).toBe(checkpointsBefore);
});

test('a lost fixture authority refuses further child work', async () => {
  await stopMigrationFixture(grant);
  authorityStopped = true;
  const step: IpcStep[] = [
    {
      label: 'after-authority-loss',
      source,
      batch: {
        scope: 'ipc-scope',
        batchKey: 'ipc-4',
        items: [planItem('I5', 'Epsilon')],
      },
    },
  ];
  const result = await runChildWorker(grant, step);
  expect(result.map((item) => item.ok)).toEqual([false]);
  expect(result[0]?.error).toContain('unknown fixture grant');
}, 60_000);
