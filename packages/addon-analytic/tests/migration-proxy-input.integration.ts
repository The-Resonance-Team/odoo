import { afterAll, beforeAll, expect, test } from 'bun:test';
import { migrateAnalyticAccountBatch, migrateAnalyticPlanBatch } from '@odoo/addon-analytic';
import {
  commitAnalyticAccountBatch,
  commitAnalyticPlanBatch,
  MigrationValidationError,
  type MigrationAccountItem,
  type MigrationAccountRequest,
  type MigrationRequest,
} from '@odoo/pkg-db/migration';
import {
  createMigrationFixture,
  readMigrationCatalog,
  stopMigrationFixture,
  type FixtureGrant,
  type MigrationCatalog,
} from '@odoo/pkg-db/migration-fixture';
import { acct, acctReq, planReq } from './account-helpers';
import { planItem } from './helpers';

let grant: FixtureGrant;
let catalog: MigrationCatalog;
let traps = 0;

const TRAP_MARKER = 'proxyTrapMarker';

beforeAll(async () => {
  grant = await createMigrationFixture();
  catalog = readMigrationCatalog(grant);
  await migrateAnalyticPlanBatch(
    grant,
    planReq(grant, 'proxy', 'proxy-plan-scope', 'proxy-plan', [planItem('BASE', 'Baseline plan')]),
  );
  await migrateAnalyticAccountBatch(
    grant,
    acctReq(grant, 'proxy', {
      scope: 'proxy-account',
      batchKey: 'proxy-account',
      items: [acct('BASEA', 'Baseline account', 'BASE')],
    }),
  );
}, 60_000);

afterAll(async () => {
  await stopMigrationFixture(grant);
}, 60_000);

function trap(): never {
  traps += 1;
  throw new Error(TRAP_MARKER);
}

function proxied<T extends object>(target: T): T {
  const handler: ProxyHandler<T> = {
    getPrototypeOf: trap,
    ownKeys: trap,
    getOwnPropertyDescriptor: trap,
    get: trap,
  };
  return new Proxy(target, handler);
}

async function rejectsStatically(run: () => Promise<unknown>): Promise<void> {
  const failure = await run().then(
    () => null,
    (error: unknown) => error,
  );
  expect(failure).toBeInstanceOf(MigrationValidationError);
  expect(String((failure as Error).message)).not.toContain(TRAP_MARKER);
}

function accountBatch(batchKey: string, item: MigrationAccountItem): MigrationAccountRequest {
  return acctReq(grant, 'proxy', { scope: batchKey, batchKey, items: [item] });
}

test('a proxied account item is refused by the addon seam without traps', async () => {
  traps = 0;
  await rejectsStatically(() =>
    migrateAnalyticAccountBatch(
      grant,
      accountBatch('proxy-item-addon', proxied(acct('P1', 'Name', 'BASE'))),
    ),
  );
  expect(traps).toBe(0);
  expect(await catalog.accountMappingCount('P1')).toBe(0);
  expect(await catalog.checkpointCount('proxy-item-addon')).toBe(0);
});

test('a proxied account item is refused by the pkg-db seam without traps', async () => {
  traps = 0;
  await rejectsStatically(() =>
    commitAnalyticAccountBatch(
      grant,
      accountBatch('proxy-item-direct', proxied(acct('P2', 'Name', 'BASE'))),
    ),
  );
  expect(traps).toBe(0);
  expect(await catalog.accountMappingCount('P2')).toBe(0);
  expect(await catalog.checkpointCount('proxy-item-direct')).toBe(0);
});

test('a proxied plan item is refused by both seams without traps', async () => {
  traps = 0;
  await rejectsStatically(() =>
    migrateAnalyticPlanBatch(
      grant,
      planReq(grant, 'proxy', 'proxy-plan-addon', 'proxy-plan-addon', [
        proxied(planItem('Q1', 'Name')),
      ]),
    ),
  );
  await rejectsStatically(() =>
    commitAnalyticPlanBatch(
      grant,
      planReq(grant, 'proxy', 'proxy-plan-direct', 'proxy-plan-direct', [
        proxied(planItem('Q2', 'Name')),
      ]),
    ),
  );
  expect(traps).toBe(0);
  expect(await catalog.checkpointCount('proxy-plan-addon')).toBe(0);
  expect(await catalog.checkpointCount('proxy-plan-direct')).toBe(0);
});

test('a proxied items array is refused by both seams without traps', async () => {
  traps = 0;
  const addon = accountBatch('proxy-array-addon', acct('R1', 'Name', 'BASE'));
  const direct = accountBatch('proxy-array-direct', acct('R2', 'Name', 'BASE'));
  await rejectsStatically(() =>
    migrateAnalyticAccountBatch(grant, {
      ...addon,
      batch: { ...addon.batch, items: proxied([...addon.batch.items]) },
    }),
  );
  await rejectsStatically(() =>
    commitAnalyticAccountBatch(grant, {
      ...direct,
      batch: { ...direct.batch, items: proxied([...direct.batch.items]) },
    }),
  );
  expect(traps).toBe(0);
  expect(await catalog.checkpointCount('proxy-array-addon')).toBe(0);
  expect(await catalog.checkpointCount('proxy-array-direct')).toBe(0);
});

test('proxied nested metadata is refused by the addon seam without traps', async () => {
  traps = 0;
  const request = accountBatch('proxy-source-addon', acct('S1', 'Name', 'BASE'));
  await rejectsStatically(() =>
    migrateAnalyticAccountBatch(grant, {
      ...request,
      source: proxied({ ...request.source }),
    }),
  );
  const targetRequest = accountBatch('proxy-target-addon', acct('S2', 'Name', 'BASE'));
  await rejectsStatically(() =>
    migrateAnalyticAccountBatch(grant, {
      ...targetRequest,
      target: proxied({ ...targetRequest.target }),
    }),
  );
  expect(traps).toBe(0);
  expect(await catalog.checkpointCount('proxy-source-addon')).toBe(0);
  expect(await catalog.checkpointCount('proxy-target-addon')).toBe(0);
});

test('an item without an own company is refused by both seams', async () => {
  const base = acct('N1', 'Name', 'BASE');
  const item = {
    model: base.model,
    recordId: base.recordId,
    sourceAccountName: base.sourceAccountName,
    planRef: base.planRef,
  } as MigrationAccountItem;
  await rejectsStatically(() =>
    migrateAnalyticAccountBatch(grant, accountBatch('no-company-addon', item)),
  );
  await rejectsStatically(() =>
    commitAnalyticAccountBatch(grant, accountBatch('no-company-direct', item)),
  );
  expect(await catalog.accountMappingCount('N1')).toBe(0);
  expect(await catalog.checkpointCount('no-company-addon')).toBe(0);
  expect(await catalog.checkpointCount('no-company-direct')).toBe(0);
});

test('post-invocation metadata mutation cannot change the accepted snapshot', async () => {
  const request: MigrationRequest = planReq(
    grant,
    'proxy',
    'mutate-meta-scope',
    'mutate-meta-key',
    [planItem('MM', 'Original plan')],
  );
  const pending = migrateAnalyticPlanBatch(grant, request);
  (request.source as { installation: string }).installation = 'mutated-install';
  (request.source as { version: string }).version = '99.0';
  (request.source as { addonProfile: string }).addonProfile = 'mutated-profile';
  (request.target as { database: string }).database = 'mutated-db';
  (request.target as { runLabel: string }).runLabel = 'mutated-label';
  (request.batch as { scope: string }).scope = 'mutated-scope';
  (request.batch as { batchKey: string }).batchKey = 'mutated-key';
  const result = await pending;
  expect(result.checkpoint).toEqual({
    scope: 'mutate-meta-scope',
    batchKey: 'mutate-meta-key',
  });
  expect(await catalog.mappingFor('proxy', 'MM')).not.toBeNull();
  expect(await catalog.checkpointCount('mutate-meta-key')).toBe(1);
  expect(await catalog.checkpointCount('mutated-key')).toBe(0);
  expect((await catalog.checkpointFor('mutate-meta-key'))?.scriptVersion).toBe('tracer-1');
});

test('unrelated completed batches survive every rejected proxy request', async () => {
  expect(await catalog.checkpointCount('proxy-plan')).toBe(1);
  expect(await catalog.checkpointCount('proxy-account')).toBe(1);
  expect(await catalog.mappingFor('proxy', 'BASE')).not.toBeNull();
  expect(await catalog.accountMappingCount('BASEA')).toBe(1);
});
