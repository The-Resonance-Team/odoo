import { afterAll, beforeAll, expect, test } from 'bun:test';
import { migrateAnalyticAccountBatch, migrateAnalyticPlanBatch } from '@odoo/addon-analytic';
import {
  commitAnalyticAccountBatch,
  MigrationValidationError,
  type MigrationAccountItem,
  type MigrationItem,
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

beforeAll(async () => {
  grant = await createMigrationFixture();
  catalog = readMigrationCatalog(grant);
  await migrateAnalyticPlanBatch(
    grant,
    planReq(grant, 'shape', 'shape-plan-scope', 'shape-plan', [planItem('BASE', 'Baseline plan')]),
  );
  await migrateAnalyticAccountBatch(
    grant,
    acctReq(grant, 'shape', {
      scope: 'shape-account',
      batchKey: 'shape-account',
      items: [acct('BASEA', 'Baseline account', 'BASE')],
    }),
  );
}, 60_000);

afterAll(async () => {
  await stopMigrationFixture(grant);
}, 60_000);

const INHERITED_NAME = 'inheritedNameProbe';
const INHERITED_PLAN = 'inheritedPlanProbe';
const INHERITED_EVIDENCE = 'inheritedEvidenceProbe';

function withPrototype<T extends object>(own: T, prototype: object): T {
  return Object.assign(Object.create(prototype), own);
}

async function rejectsQuietly(run: () => Promise<unknown>, forbidden: string[]): Promise<void> {
  const failure = await run().then(
    () => null,
    (error: unknown) => error,
  );
  expect(failure).toBeInstanceOf(MigrationValidationError);
  const message = String((failure as Error).message);
  forbidden.forEach((text) => expect(message).not.toContain(text));
}

function accountBatch(batchKey: string, item: MigrationAccountItem) {
  return acctReq(grant, 'shape', { scope: batchKey, batchKey, items: [item] });
}

test('a prototype-supplied company null cannot complete an account via the addon seam', async () => {
  const base = acct('C1', 'Name', 'BASE');
  const item = withPrototype(
    {
      model: base.model,
      recordId: base.recordId,
      sourceAccountName: base.sourceAccountName,
      planRef: base.planRef,
    },
    { companyRef: null },
  ) as MigrationAccountItem;
  await rejectsQuietly(
    () => migrateAnalyticAccountBatch(grant, accountBatch('proto-company-addon', item)),
    ['companyRef', 'prototype'],
  );
  expect(await catalog.accountMappingCount('C1')).toBe(0);
  expect(await catalog.checkpointCount('proto-company-addon')).toBe(0);
});

test('a prototype-supplied company null cannot complete an account via the pkg-db seam', async () => {
  const base = acct('C2', 'Name', 'BASE');
  const item = withPrototype(
    {
      model: base.model,
      recordId: base.recordId,
      sourceAccountName: base.sourceAccountName,
      planRef: base.planRef,
    },
    { companyRef: null },
  ) as MigrationAccountItem;
  await rejectsQuietly(
    () => commitAnalyticAccountBatch(grant, accountBatch('proto-company-direct', item)),
    ['companyRef', 'prototype'],
  );
  expect(await catalog.accountMappingCount('C2')).toBe(0);
  expect(await catalog.checkpointCount('proto-company-direct')).toBe(0);
});

test('an inherited plan name cannot complete a plan via the addon seam', async () => {
  const item = withPrototype(
    { model: 'account.analytic.plan', recordId: 'P1' },
    { sourcePlanName: INHERITED_NAME },
  ) as MigrationItem;
  await rejectsQuietly(
    () =>
      migrateAnalyticPlanBatch(
        grant,
        planReq(grant, 'shape', 'proto-name-addon', 'proto-name-addon', [item]),
      ),
    [INHERITED_NAME, 'prototype'],
  );
  expect(await catalog.checkpointCount('proto-name-addon')).toBe(0);
  expect(await catalog.mappingFor('shape', 'P1')).toBeNull();
});

test('an inherited plan reference cannot complete an account via the pkg-db seam', async () => {
  const base = acct('C3', 'Name', 'BASE');
  const item = withPrototype(
    {
      model: base.model,
      recordId: base.recordId,
      sourceAccountName: base.sourceAccountName,
      companyRef: null,
    },
    { planRef: INHERITED_PLAN },
  ) as MigrationAccountItem;
  await rejectsQuietly(
    () => commitAnalyticAccountBatch(grant, accountBatch('proto-plan-direct', item)),
    [INHERITED_PLAN, 'prototype'],
  );
  expect(await catalog.accountMappingCount('C3')).toBe(0);
  expect(await catalog.checkpointCount('proto-plan-direct')).toBe(0);
});

test('inherited evidence cannot be smuggled in through a custom prototype', async () => {
  const item = withPrototype(acct('C4', 'Name', 'BASE'), {
    unresolvedSourceValue: INHERITED_EVIDENCE,
  }) as MigrationAccountItem;
  await rejectsQuietly(
    () => migrateAnalyticAccountBatch(grant, accountBatch('proto-evidence-addon', item)),
    [INHERITED_EVIDENCE, 'prototype'],
  );
  expect(await catalog.checkpointCount('proto-evidence-addon')).toBe(0);
  expect((await catalog.evidenceFor('proto-evidence-addon')).map((row) => row.sourceValue)).toEqual(
    [],
  );
});

test('a null-prototype plain record with explicit company null still succeeds', async () => {
  const item = Object.assign(
    Object.create(null),
    acct('OK1', 'Null proto account', 'BASE', null),
  ) as MigrationAccountItem;
  const result = await migrateAnalyticAccountBatch(grant, accountBatch('null-proto-success', item));
  expect(result.checkpoint).toEqual({
    scope: 'null-proto-success',
    batchKey: 'null-proto-success',
  });
  expect(await catalog.accountMappingCount('OK1')).toBe(1);
  const mapping = await catalog.accountMappingFor('shape', 'OK1');
  expect(mapping).not.toBeNull();
  const account = await catalog.accountFor(mapping?.accountId ?? 0n);
  expect(account?.companyId).toBeNull();
});

test('an own accessor for a required field is refused without invoking it', async () => {
  let reads = 0;
  const item = acct('G1', 'Getter account', 'BASE', null);
  Object.defineProperty(item, 'planRef', {
    get() {
      reads += 1;
      return reads === 1 ? 'BASE' : 'OTHER';
    },
    enumerable: true,
    configurable: true,
  });
  await rejectsQuietly(
    () => migrateAnalyticAccountBatch(grant, accountBatch('getter-addon', item)),
    ['BASE', 'OTHER'],
  );
  await rejectsQuietly(
    () => commitAnalyticAccountBatch(grant, accountBatch('getter-direct', item)),
    ['BASE', 'OTHER'],
  );
  expect(reads).toBe(0);
  expect(await catalog.accountMappingCount('G1')).toBe(0);
  expect(await catalog.checkpointCount('getter-addon')).toBe(0);
  expect(await catalog.checkpointCount('getter-direct')).toBe(0);
});

test('post-invocation mutation cannot change the accepted addon snapshot', async () => {
  const request = acctReq(grant, 'shape', {
    scope: 'mutate-addon',
    batchKey: 'mutate-addon',
    items: [acct('M1', 'Original name', 'BASE')],
  });
  const pending = migrateAnalyticAccountBatch(grant, request);
  const item = request.batch.items[0];
  if (!item) throw new Error('missing item');
  (item as { sourceAccountName: string }).sourceAccountName = 'Mutated name';
  (item as { planRef: string }).planRef = 'OTHER';
  (request.source as { scriptVersion: string }).scriptVersion = 'mutated-version';
  const result = await pending;
  const mapping = await catalog.accountMappingFor('shape', 'M1');
  expect(mapping).not.toBeNull();
  expect((await catalog.accountFor(mapping?.accountId ?? 0n))?.name).toEqual({
    en_US: 'Original name',
  });
  expect(
    await catalog.checkpointDependenciesFor('shape', 'mutate-addon', 'mutate-addon'),
  ).toContainEqual({
    sourceModel: 'account.analytic.plan',
    sourceRecordId: 'BASE',
  });
  expect((await catalog.checkpointFor('mutate-addon'))?.scriptVersion).toBe('tracer-1');
  const planId = result.mappings[0]?.planId;
  if (planId === undefined) throw new Error('missing mapping');
  const baseMapping = await catalog.mappingFor('shape', 'BASE');
  if (!baseMapping) throw new Error('missing base mapping');
  expect(planId).toBe(baseMapping.planId);
});

test('post-invocation mutation cannot change the accepted pkg-db snapshot', async () => {
  const request = acctReq(grant, 'shape', {
    scope: 'mutate-direct',
    batchKey: 'mutate-direct',
    items: [acct('M2', 'Direct name', 'BASE')],
  });
  const pending = commitAnalyticAccountBatch(grant, request);
  const item = request.batch.items[0];
  if (!item) throw new Error('missing item');
  (item as { sourceAccountName: string }).sourceAccountName = 'Mutated direct name';
  (item as { planRef: string }).planRef = 'OTHER';
  (request.source as { scriptVersion: string }).scriptVersion = 'mutated-direct-version';
  await pending;
  const mapping = await catalog.accountMappingFor('shape', 'M2');
  expect(mapping).not.toBeNull();
  expect((await catalog.accountFor(mapping?.accountId ?? 0n))?.name).toEqual({
    en_US: 'Direct name',
  });
  expect(
    await catalog.checkpointDependenciesFor('shape', 'mutate-direct', 'mutate-direct'),
  ).toContainEqual({
    sourceModel: 'account.analytic.plan',
    sourceRecordId: 'BASE',
  });
  expect((await catalog.checkpointFor('mutate-direct'))?.scriptVersion).toBe('tracer-1');
});

test('unrelated completed batches survive every rejected item', async () => {
  expect(await catalog.checkpointCount('shape-plan')).toBe(1);
  expect(await catalog.checkpointCount('shape-account')).toBe(1);
  expect(await catalog.mappingFor('shape', 'BASE')).not.toBeNull();
  expect(await catalog.accountMappingCount('BASEA')).toBe(1);
});
