import { afterAll, beforeAll, expect, test } from 'bun:test';
import { migrateAnalyticAccountBatch, migrateAnalyticPlanBatch } from '@odoo/addon-analytic';
import {
  createMigrationFixture,
  readMigrationCatalog,
  stopMigrationFixture,
} from '@odoo/pkg-db/migration-fixture';
import type { FixtureGrant, MigrationCatalog } from '@odoo/pkg-db/migration-fixture';
import { acct, acctReq, planReq, src } from './account-helpers';
import { fixtureRequest, planItem } from './helpers';

let grant: FixtureGrant;
let catalog: MigrationCatalog;

beforeAll(async () => {
  grant = await createMigrationFixture();
  catalog = readMigrationCatalog(grant);
}, 60_000);

afterAll(async () => {
  await stopMigrationFixture(grant);
}, 60_000);

test('forty thousand parent proposals quarantine and invalidate the old checkpoint', async () => {
  const child = planItem('large-child', 'Child');
  await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: { scope: 'large-seed', batchKey: 'large-seed', items: [child] },
    }),
  );
  const items = Array.from({ length: 40_000 }, (_, index) => ({
    ...child,
    parentRef: `missing-parent-${index}`,
  }));
  const result = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: { scope: 'large-attempt', batchKey: 'large-attempt', items },
    }),
  );

  expect(result.checkpoint).toBeNull();
  expect(await catalog.unresolvedCount('large-attempt')).toBe(40_000);
  expect(await catalog.checkpointCount('large-seed')).toBe(0);
}, 45_000);

test('a large valid plan replay reuses one mapped identity', async () => {
  const source = src('large-plan-replay');
  const item = planItem('large-plan-replay', 'Plan');
  await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source,
      batch: {
        scope: 'plan-replay-seed',
        batchKey: 'plan-replay-seed',
        items: [item],
      },
    }),
  );
  const request = fixtureRequest(grant, {
    source,
    batch: {
      scope: 'plan-replay-many',
      batchKey: 'plan-replay-many',
      items: Array.from({ length: 30_000 }, () => item),
    },
  });
  const result = await migrateAnalyticPlanBatch(grant, request);
  const replay = await migrateAnalyticPlanBatch(grant, request);
  const planId = result.mappings[0]?.planId;

  expect(planId).toBeDefined();
  expect(result.mappings).toHaveLength(30_000);
  expect(replay.mappings.every((mapping) => mapping.planId === planId && !mapping.created)).toBe(
    true,
  );
  expect(await catalog.mappingCount(item.recordId)).toBe(1);
  expect(await catalog.checkpointCount('plan-replay-many')).toBe(1);
}, 45_000);

test('a large valid account replay reuses one mapped identity', async () => {
  const installation = 'large-account-replay';
  await migrateAnalyticPlanBatch(
    grant,
    planReq(grant, installation, 'account-replay-root', 'account-replay-root', [
      planItem('account-replay-root', 'Root'),
    ]),
  );
  const item = acct('large-account-replay', 'Account', 'account-replay-root');
  await migrateAnalyticAccountBatch(
    grant,
    acctReq(grant, installation, {
      scope: 'account-replay-seed',
      batchKey: 'account-replay-seed',
      items: [item],
    }),
  );
  const request = acctReq(grant, installation, {
    scope: 'account-replay-many',
    batchKey: 'account-replay-many',
    items: Array.from({ length: 30_000 }, () => item),
  });
  const result = await migrateAnalyticAccountBatch(grant, request);
  const replay = await migrateAnalyticAccountBatch(grant, request);
  const accountId = result.mappings[0]?.accountId;

  expect(accountId).toBeDefined();
  expect(result.mappings).toHaveLength(30_000);
  expect(
    replay.mappings.every((mapping) => mapping.accountId === accountId && !mapping.created),
  ).toBe(true);
  expect(await catalog.accountMappingCount(item.recordId)).toBe(1);
  expect(await catalog.checkpointCount('account-replay-many')).toBe(1);
}, 45_000);

test('forty thousand account plan references quarantine without losing evidence', async () => {
  const installation = 'large-account-refs';
  await migrateAnalyticPlanBatch(
    grant,
    planReq(grant, installation, 'account-refs-root', 'account-refs-root', [
      planItem('account-refs-root', 'Root'),
    ]),
  );
  const item = acct('large-account-refs', 'Account', 'account-refs-root');
  await migrateAnalyticAccountBatch(
    grant,
    acctReq(grant, installation, {
      scope: 'account-refs-seed',
      batchKey: 'account-refs-seed',
      items: [item],
    }),
  );
  const result = await migrateAnalyticAccountBatch(
    grant,
    acctReq(grant, installation, {
      scope: 'account-refs-attempt',
      batchKey: 'account-refs-attempt',
      items: Array.from({ length: 40_000 }, (_, index) => ({
        ...item,
        planRef: `missing-plan-${index}`,
      })),
    }),
  );

  expect(result.checkpoint).toBeNull();
  expect(await catalog.unresolvedCount('account-refs-attempt')).toBe(40_000);
  expect(await catalog.checkpointCount('account-refs-seed')).toBe(0);
}, 45_000);

test('a large valid plan batch creates distinct mappings and replays them', async () => {
  const source = src('large-plan-create');
  const items = Array.from({ length: 5_000 }, (_, index) =>
    planItem(`large-new-plan-${index}`, `Plan ${index}`),
  );
  const request = fixtureRequest(grant, {
    source,
    batch: { scope: 'large-plan-create', batchKey: 'large-plan-create', items },
  });
  const before = await catalog.planCount();
  const result = await migrateAnalyticPlanBatch(grant, request);
  const replay = await migrateAnalyticPlanBatch(grant, request);

  expect(result.mappings).toHaveLength(5_000);
  expect(result.mappings.every((mapping) => mapping.created)).toBe(true);
  expect(replay.mappings.every((mapping) => !mapping.created)).toBe(true);
  expect(await catalog.planCount()).toBe(before + 5_000);
  expect(await catalog.checkpointCount('large-plan-create')).toBe(1);
}, 45_000);

test('a large valid account batch creates distinct mappings and replays them', async () => {
  const installation = 'large-account-create';
  await migrateAnalyticPlanBatch(
    grant,
    planReq(grant, installation, 'large-create-root', 'large-create-root', [
      planItem('large-create-root', 'Root'),
    ]),
  );
  const items = Array.from({ length: 5_000 }, (_, index) =>
    acct(`large-new-account-${index}`, `Account ${index}`, 'large-create-root'),
  );
  const request = acctReq(grant, installation, {
    scope: 'large-account-create',
    batchKey: 'large-account-create',
    items,
  });
  const before = await catalog.accountCount();
  const result = await migrateAnalyticAccountBatch(grant, request);
  const replay = await migrateAnalyticAccountBatch(grant, request);

  expect(result.mappings).toHaveLength(5_000);
  expect(result.mappings.every((mapping) => mapping.created)).toBe(true);
  expect(replay.mappings.every((mapping) => !mapping.created)).toBe(true);
  expect(await catalog.accountCount()).toBe(before + 5_000);
  expect(await catalog.checkpointCount('large-account-create')).toBe(1);
}, 45_000);

test('forty thousand distinct blocked identities preserve evidence and invalidate history', async () => {
  const source = src('large-distinct-identities');
  const prior = planItem('large-distinct-seed', 'Existing');
  await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source,
      batch: {
        scope: 'distinct-seed',
        batchKey: 'distinct-seed',
        items: [prior],
      },
    }),
  );
  const items = [
    { ...prior, unresolvedSourceValue: 'late-evidence' },
    ...Array.from({ length: 39_999 }, (_, index) => ({
      ...planItem(`distinct-child-${index}`, `Child ${index}`),
      parentRef: 'missing-parent',
    })),
  ];
  const result = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      source,
      batch: { scope: 'distinct-attempt', batchKey: 'distinct-attempt', items },
    }),
  );

  expect(result.checkpoint).toBeNull();
  expect(await catalog.unresolvedCount('distinct-attempt')).toBe(40_000);
  expect(await catalog.checkpointCount('distinct-seed')).toBe(0);
  expect(
    await catalog.blockedScopesFor(
      'large-distinct-identities',
      'account.analytic.plan',
      'distinct-child-39998',
    ),
  ).toEqual(['distinct-attempt']);
}, 45_000);
