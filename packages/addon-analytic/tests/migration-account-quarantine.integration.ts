import { afterAll, beforeAll, expect, test } from 'bun:test';
import { migrateAnalyticAccountBatch, migrateAnalyticPlanBatch } from '@odoo/addon-analytic';
import {
  MigrationValidationError,
  type MigrationAccountItem as AccountItem,
} from '@odoo/pkg-db/migration';
import {
  createMigrationFixture,
  readMigrationCatalog,
  stopMigrationFixture,
  type FixtureGrant,
  type MigrationCatalog,
} from '@odoo/pkg-db/migration-fixture';
import { acct, acctReq, planReq, seedPlan } from './account-helpers';
import { planItem } from './helpers';

let grant: FixtureGrant;
let catalog: MigrationCatalog;

beforeAll(async () => {
  grant = await createMigrationFixture();
  catalog = readMigrationCatalog(grant);
}, 60_000);

afterAll(async () => {
  await stopMigrationFixture(grant);
}, 60_000);

test('an already quarantined plan blocks a dependent account batch', async () => {
  const first = await migrateAnalyticPlanBatch(
    grant,
    planReq(grant, 'quarantined-plan', 'plan-q', 'plan-q-seed', [
      {
        ...planItem('P5', 'Quarantined plan'),
        unresolvedSourceValue: 'plan-evidence',
      },
    ]),
  );
  expect(first.checkpoint).toBeNull();
  const result = await migrateAnalyticAccountBatch(
    grant,
    acctReq(grant, 'quarantined-plan', {
      scope: 'account-after-q',
      batchKey: 'account-after-q',
      items: [acct('A5', 'Blocked', 'P5')],
    }),
  );
  expect(result.checkpoint).toBeNull();
  expect(await catalog.accountMappingCount('A5')).toBe(0);
  expect(await catalog.mappingFor('quarantined-plan', 'P5')).toBeNull();
});

test('an account-first missing plan blocks only the account and later valid plan import progresses', async () => {
  const install = 'plan-after-account';
  const first = await migrateAnalyticAccountBatch(
    grant,
    acctReq(grant, install, {
      scope: 'acc-before-plan',
      batchKey: 'acc-before-plan',
      items: [acct('A30', 'Needs P30', 'P30')],
    }),
  );
  expect(first.checkpoint).toBeNull();
  expect(await catalog.accountMappingCount('A30')).toBe(0);
  expect((await catalog.evidenceFor('acc-before-plan')).map((row) => row.sourceValue)).toContain(
    'P30',
  );
  expect(await catalog.blockedScopesFor(install, 'account.analytic.plan', 'P30')).not.toContain(
    'acc-before-plan',
  );
  expect(await catalog.blockedScopesFor(install, 'account.analytic.account', 'A30')).toContain(
    'acc-before-plan',
  );
  const plan = await migrateAnalyticPlanBatch(
    grant,
    planReq(grant, install, 'plan-later', 'plan-later', [planItem('P30', 'Valid plan')]),
  );
  expect(plan.checkpoint).toEqual({
    scope: 'plan-later',
    batchKey: 'plan-later',
  });
  expect(await catalog.mappingFor(install, 'P30')).not.toBeNull();
  expect(await catalog.checkpointCount('plan-later')).toBe(1);
});

test('unsupported account evidence input fails closed without a completion checkpoint', async () => {
  const install = 'forged-plan-evidence';
  await seedPlan(grant, catalog, install, 'P40', 'p40-scope');
  await seedPlan(grant, catalog, install, 'P41', 'p41-scope');
  const forged = {
    ...acct('A40', 'Legit', 'P40'),
    unresolvedPlanRef: 'P41',
  } as AccountItem;
  await expect(
    migrateAnalyticAccountBatch(
      grant,
      acctReq(grant, install, {
        scope: 'forged-scope',
        batchKey: 'forged-account',
        items: [forged],
      }),
    ),
  ).rejects.toBeInstanceOf(MigrationValidationError);
  expect(await catalog.accountMappingCount('A40')).toBe(0);
  expect(await catalog.checkpointCount('forged-account')).toBe(0);
  expect(await catalog.checkpointCount('plan-P41')).toBe(1);
  expect(await catalog.mappingFor(install, 'P41')).not.toBeNull();
  expect(await catalog.blockedScopesFor(install, 'account.analytic.plan', 'P41')).toEqual([]);
});

test('genuine plan quarantine after an account checkpoint voids only its dependents', async () => {
  const install = 'race-plan-after';
  await seedPlan(grant, catalog, install, 'P50', 'p50-plan');
  await seedPlan(grant, catalog, install, 'P51', 'p51-plan');
  await migrateAnalyticAccountBatch(
    grant,
    acctReq(grant, install, {
      scope: 'a50',
      batchKey: 'a50',
      items: [acct('A50', 'Dependent', 'P50')],
    }),
  );
  await migrateAnalyticAccountBatch(
    grant,
    acctReq(grant, install, {
      scope: 'a51',
      batchKey: 'a51',
      items: [acct('A51', 'Independent', 'P51')],
    }),
  );
  expect(await catalog.checkpointCount('a50')).toBe(1);
  const quarantined = await migrateAnalyticPlanBatch(
    grant,
    planReq(grant, install, 'p50-q', 'p50-q', [
      {
        ...planItem('P50', 'Quarantined'),
        unresolvedSourceValue: 'genuine-p50-evidence',
      },
    ]),
  );
  expect(quarantined.checkpoint).toBeNull();
  expect(await catalog.checkpointCount('a50')).toBe(0);
  expect(await catalog.checkpointDependenciesFor(install, 'a50', 'a50')).toEqual([]);
  expect(await catalog.checkpointCount('a51')).toBe(1);
  expect(await catalog.checkpointCount('plan-P51')).toBe(1);
  expect((await catalog.evidenceFor('p50-q')).map((row) => row.sourceValue)).toContain(
    'genuine-p50-evidence',
  );
  expect(await catalog.blockedScopesFor(install, 'account.analytic.plan', 'P50')).toContain('a50');
  const later = await migrateAnalyticAccountBatch(
    grant,
    acctReq(grant, install, {
      scope: 'a50',
      batchKey: 'a50-later',
      items: [acct('A52', 'Later', 'P50')],
    }),
  );
  expect(later.checkpoint).toBeNull();
});

test('an already mapped plan quarantined before the account call blocks its dependent', async () => {
  const install = 'race-plan-before';
  await seedPlan(grant, catalog, install, 'P52', 'p52-plan');
  await seedPlan(grant, catalog, install, 'P53', 'p53-plan');
  const quarantined = await migrateAnalyticPlanBatch(
    grant,
    planReq(grant, install, 'p52-q', 'p52-q', [
      {
        ...planItem('P52', 'Quarantined'),
        unresolvedSourceValue: 'genuine-p52-evidence',
      },
    ]),
  );
  expect(quarantined.checkpoint).toBeNull();
  expect(await catalog.mappingFor(install, 'P52')).not.toBeNull();
  expect(await catalog.checkpointCount('plan-P52')).toBe(0);
  const dependent = await migrateAnalyticAccountBatch(
    grant,
    acctReq(grant, install, {
      scope: 'a52',
      batchKey: 'a52',
      items: [acct('A53', 'Dependent', 'P52')],
    }),
  );
  expect(dependent.checkpoint).toBeNull();
  expect(await catalog.accountMappingCount('A53')).toBe(0);
  const planScopes = await catalog.blockedScopesFor(install, 'account.analytic.plan', 'P52');
  expect(planScopes).toContain('a52');
  // The invalidated plan checkpoint also recorded its own evidence scope.
  expect(planScopes).toContain('p52-plan');
  // The plan is mapped, so the block comes from genuine plan evidence rather
  // than an account-side claim; the account scope is blocked through P52.
  expect(await catalog.blockedScopesFor(install, 'account.analytic.account', 'A53')).toEqual([]);
  expect((await catalog.evidenceFor('a52')).map((row) => row.sourceValue)).toEqual([]);
  const independent = await migrateAnalyticAccountBatch(
    grant,
    acctReq(grant, install, {
      scope: 'a53',
      batchKey: 'a53',
      items: [acct('A54', 'Independent', 'P53')],
    }),
  );
  expect(independent.checkpoint).toEqual({ scope: 'a53', batchKey: 'a53' });
  expect(await catalog.checkpointCount('plan-P53')).toBe(1);
});

test('quarantining an account does not quarantine its independent plan', async () => {
  await seedPlan(grant, catalog, 'account-q', 'P8', 'account-q-plan');
  const result = await migrateAnalyticAccountBatch(
    grant,
    acctReq(grant, 'account-q', {
      scope: 'account-q',
      batchKey: 'account-q-batch',
      items: [
        {
          ...acct('A9', 'Bad account', 'P8'),
          unresolvedSourceValue: 'account-evidence',
        },
      ],
    }),
  );
  expect(result.checkpoint).toBeNull();
  expect(await catalog.checkpointCount('plan-P8')).toBe(1);
  expect(await catalog.accountMappingCount('A9')).toBe(0);
  expect(await catalog.blockedScopesFor('account-q', 'account.analytic.plan', 'P8')).not.toContain(
    'account-q',
  );
});

test('a blocked scope stays blocked while another scope makes isolated progress', async () => {
  await migrateAnalyticPlanBatch(
    grant,
    planReq(grant, 'cross-scope', 'blocked-one', 'blocked-one-seed', [
      {
        ...planItem('P9', 'Blocked plan'),
        unresolvedSourceValue: 'blocked-value',
      },
    ]),
  );
  await migrateAnalyticAccountBatch(
    grant,
    acctReq(grant, 'cross-scope', {
      scope: 'blocked-one',
      batchKey: 'blocked-account',
      items: [acct('A10', 'Blocked', 'P9')],
    }),
  );
  await seedPlan(grant, catalog, 'cross-scope', 'P11', 'free-plan-scope');
  const ok = await migrateAnalyticAccountBatch(
    grant,
    acctReq(grant, 'cross-scope', {
      scope: 'free-scope',
      batchKey: 'free-account',
      items: [acct('A11', 'Free', 'P11')],
    }),
  );
  expect(ok.checkpoint).toEqual({
    scope: 'free-scope',
    batchKey: 'free-account',
  });
  expect(await catalog.checkpointCount('blocked-account')).toBe(0);
  expect(await catalog.accountMappingCount('A11')).toBe(1);
});
