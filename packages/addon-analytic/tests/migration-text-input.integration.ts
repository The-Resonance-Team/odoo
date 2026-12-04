import { afterAll, beforeAll, expect, test } from 'bun:test';
import { migrateAnalyticAccountBatch, migrateAnalyticPlanBatch } from '@odoo/addon-analytic';
import { MigrationPreflightError, MigrationValidationError } from '@odoo/pkg-db/migration';
import type { MigrationAccountItem, MigrationItem, MigrationRequest } from '@odoo/pkg-db/migration';
import {
  createMigrationFixture,
  readMigrationCatalog,
  stopMigrationFixture,
} from '@odoo/pkg-db/migration-fixture';
import type { FixtureGrant, MigrationCatalog } from '@odoo/pkg-db/migration-fixture';
import { acct, acctReq } from './account-helpers';
import { fixtureRequest, planItem } from './helpers';

let grant: FixtureGrant;
let catalog: MigrationCatalog;
const invalid = 'synthetic\0private-marker';

beforeAll(async () => {
  grant = await createMigrationFixture();
  catalog = readMigrationCatalog(grant);
  await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: {
        scope: 'nul-root',
        batchKey: 'nul-root',
        items: [planItem('nul-root', 'Root')],
      },
    }),
  );
}, 60_000);

afterAll(async () => {
  await stopMigrationFixture(grant);
}, 60_000);

async function failureOf(operation: Promise<unknown>): Promise<unknown> {
  try {
    await operation;
    return undefined;
  } catch (error) {
    return error;
  }
}

const metadataCases: Array<[string, (request: MigrationRequest) => MigrationRequest]> = [
  ['installation', (r) => ({ ...r, source: { ...r.source, installation: invalid } })],
  ['version', (r) => ({ ...r, source: { ...r.source, version: invalid } })],
  ['addon profile', (r) => ({ ...r, source: { ...r.source, addonProfile: invalid } })],
  ['script version', (r) => ({ ...r, source: { ...r.source, scriptVersion: invalid } })],
  ['scope', (r) => ({ ...r, batch: { ...r.batch, scope: invalid } })],
  ['batch key', (r) => ({ ...r, batch: { ...r.batch, batchKey: invalid } })],
  ['target database', (r) => ({ ...r, target: { ...r.target, database: invalid } })],
  ['target label', (r) => ({ ...r, target: { ...r.target, runLabel: invalid } })],
];

test.each(metadataCases)('%s rejects a zero byte at preflight', async (_field, change) => {
  const request = fixtureRequest(grant, {
    batch: {
      scope: 'nul-scope',
      batchKey: 'nul-batch',
      items: [planItem('nul-plan', 'Plan')],
    },
  });
  const failure = await failureOf(migrateAnalyticPlanBatch(grant, change(request)));
  expect(failure).toBeInstanceOf(MigrationPreflightError);
  expect(String(failure)).not.toContain('private-marker');
  expect(await catalog.checkpointCount('nul-batch')).toBe(0);
});

const planCases: Array<[string, (item: MigrationItem) => MigrationItem]> = [
  ['model', (item) => ({ ...item, model: invalid })],
  ['record ID', (item) => ({ ...item, recordId: invalid })],
  ['name', (item) => ({ ...item, sourcePlanName: invalid })],
  ['parent reference', (item) => ({ ...item, parentRef: invalid })],
  ['unresolved value', (item) => ({ ...item, unresolvedSourceValue: invalid })],
];

test.each(planCases)('plan %s rejects a zero byte without a checkpoint', async (_field, change) => {
  const failure = await failureOf(
    migrateAnalyticPlanBatch(
      grant,
      fixtureRequest(grant, {
        batch: {
          scope: 'nul-plan-scope',
          batchKey: 'nul-plan-batch',
          items: [change(planItem('nul-plan', 'Plan'))],
        },
      }),
    ),
  );
  expect(failure).toBeInstanceOf(MigrationValidationError);
  expect(String(failure)).not.toContain('private-marker');
  expect(await catalog.checkpointCount('nul-plan-batch')).toBe(0);
  expect(await catalog.mappingFor('legacy-1', 'nul-plan')).toBeNull();
});

const accountCases: Array<[string, (item: MigrationAccountItem) => MigrationAccountItem]> = [
  ['model', (item) => ({ ...item, model: invalid })],
  ['record ID', (item) => ({ ...item, recordId: invalid })],
  ['name', (item) => ({ ...item, sourceAccountName: invalid })],
  ['plan reference', (item) => ({ ...item, planRef: invalid })],
  ['company reference', (item) => ({ ...item, companyRef: invalid })],
  ['hierarchy reference', (item) => ({ ...item, parentRef: invalid })],
  ['unresolved value', (item) => ({ ...item, unresolvedSourceValue: invalid })],
];

test.each(accountCases)(
  'account %s rejects a zero byte without a checkpoint',
  async (_field, change) => {
    const failure = await failureOf(
      migrateAnalyticAccountBatch(
        grant,
        acctReq(grant, 'legacy-1', {
          scope: 'nul-account-scope',
          batchKey: 'nul-account-batch',
          items: [change(acct('nul-account', 'Account', 'nul-root'))],
        }),
      ),
    );
    expect(failure).toBeInstanceOf(MigrationValidationError);
    expect(String(failure)).not.toContain('private-marker');
    expect(await catalog.checkpointCount('nul-account-batch')).toBe(0);
    expect(await catalog.accountMappingFor('legacy-1', 'nul-account')).toBeNull();
  },
);

test('an unpaired surrogate source identity is rejected without a checkpoint', async () => {
  const failure = await failureOf(
    migrateAnalyticPlanBatch(
      grant,
      fixtureRequest(grant, {
        batch: {
          scope: 'surrogate-scope',
          batchKey: 'surrogate-batch',
          items: [planItem('source-\uD800-private-marker', 'Plan')],
        },
      }),
    ),
  );
  expect(failure).toBeInstanceOf(MigrationValidationError);
  expect(String(failure)).not.toContain('private-marker');
  expect(await catalog.checkpointCount('surrogate-batch')).toBe(0);
});

test('an unpaired surrogate parent reference is rejected without a checkpoint', async () => {
  const failure = await failureOf(
    migrateAnalyticPlanBatch(
      grant,
      fixtureRequest(grant, {
        batch: {
          scope: 'surrogate-parent',
          batchKey: 'surrogate-parent',
          items: [
            {
              ...planItem('surrogate-child', 'Child'),
              parentRef: '\uD800-private-marker',
            },
          ],
        },
      }),
    ),
  );
  expect(failure).toBeInstanceOf(MigrationValidationError);
  expect(String(failure)).not.toContain('private-marker');
  expect(await catalog.checkpointCount('surrogate-parent')).toBe(0);
});

test('an unpaired surrogate company reference is rejected without a checkpoint', async () => {
  const failure = await failureOf(
    migrateAnalyticAccountBatch(
      grant,
      acctReq(grant, 'legacy-1', {
        scope: 'surrogate-company',
        batchKey: 'surrogate-company',
        items: [acct('surrogate-account', 'Account', 'nul-root', '\uD800-private-marker')],
      }),
    ),
  );
  expect(failure).toBeInstanceOf(MigrationValidationError);
  expect(String(failure)).not.toContain('private-marker');
  expect(await catalog.checkpointCount('surrogate-company')).toBe(0);
});

test('an unpaired surrogate installation is refused at preflight', async () => {
  const request = fixtureRequest(grant, {
    batch: {
      scope: 'surrogate-installation',
      batchKey: 'surrogate-installation',
      items: [planItem('surrogate-source', 'Plan')],
    },
  });
  const failure = await failureOf(
    migrateAnalyticPlanBatch(grant, {
      ...request,
      source: { ...request.source, installation: '\uD800-private-marker' },
    }),
  );
  expect(failure).toBeInstanceOf(MigrationPreflightError);
  expect(String(failure)).not.toContain('private-marker');
  expect(await catalog.checkpointCount('surrogate-installation')).toBe(0);
});

test('a well-formed Unicode plan name round-trips unchanged', async () => {
  const result = await migrateAnalyticPlanBatch(
    grant,
    fixtureRequest(grant, {
      batch: {
        scope: 'unicode-plan',
        batchKey: 'unicode-plan',
        items: [planItem('unicode-plan', 'Đà Nẵng 🚀')],
      },
    }),
  );
  const planId = result.mappings[0]?.planId;
  if (planId === undefined) throw new Error('plan mapping missing');
  expect((await catalog.planFor(planId))?.name).toEqual({
    en_US: 'Đà Nẵng 🚀',
  });
});
