import { afterAll, beforeAll, expect, test } from 'bun:test';
import { migrateAnalyticAccountBatch, migrateAnalyticPlanBatch } from '@odoo/addon-analytic';
import {
  commitAnalyticAccountBatch,
  commitAnalyticPlanBatch,
  MigrationValidationError,
  type MigrationAccountItem,
  type MigrationAccountRequest,
  type MigrationItem,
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

beforeAll(async () => {
  grant = await createMigrationFixture();
  catalog = readMigrationCatalog(grant);
  await migrateAnalyticPlanBatch(
    grant,
    planReq(grant, 'diagnostics', 'baseline-plan-scope', 'baseline-plan', [
      planItem('BPLAN', 'Baseline plan'),
    ]),
  );
  await migrateAnalyticAccountBatch(
    grant,
    acctReq(grant, 'diagnostics', {
      scope: 'baseline-account',
      batchKey: 'baseline-account',
      items: [acct('BACC', 'Baseline account', 'BPLAN')],
    }),
  );
}, 60_000);

afterAll(async () => {
  await stopMigrationFixture(grant);
}, 60_000);

// Synthetic probe strings only; not secrets, and never written to docs or logs.
const ACCOUNT_FIELD = 'acctProbeFieldMarker';
const PLAN_FIELD = 'planProbeFieldMarker';
const MODEL = 'modelProbeMarker';

async function rejectsSanitized(run: () => Promise<unknown>, marker: string): Promise<void> {
  const failure = await run().then(
    () => null,
    (error: unknown) => error,
  );
  expect(failure).toBeInstanceOf(MigrationValidationError);
  expect(String((failure as Error).message)).not.toContain(marker);
}

function accountBatch(batchKey: string, item: MigrationAccountItem): MigrationAccountRequest {
  return acctReq(grant, 'diagnostics', {
    scope: batchKey,
    batchKey,
    items: [item],
  });
}

function planBatch(batchKey: string, item: MigrationItem): MigrationRequest {
  return planReq(grant, 'diagnostics', batchKey, batchKey, [item]);
}

async function rejectsStatic(run: () => Promise<unknown>, message: string): Promise<void> {
  const failure = await run().then(
    () => null,
    (error: unknown) => error,
  );
  expect(failure).toBeInstanceOf(MigrationValidationError);
  expect(String((failure as Error).message)).toBe(message);
}

function withOwnKey<T extends object>(item: T, key: PropertyKey, enumerable = true): T {
  return Object.defineProperty({ ...item }, key, {
    value: 'probe-value',
    enumerable,
    configurable: true,
    writable: true,
  });
}

test('account wrapper rejects an unknown field without echoing it', async () => {
  const item = {
    ...acct('U1', 'Name', 'BPLAN'),
    [ACCOUNT_FIELD]: 'probe',
  } as MigrationAccountItem;
  await rejectsSanitized(
    () => migrateAnalyticAccountBatch(grant, accountBatch('acct-field-addon', item)),
    ACCOUNT_FIELD,
  );
  expect(await catalog.checkpointCount('acct-field-addon')).toBe(0);
  expect(await catalog.accountMappingCount('U1')).toBe(0);
});

test('direct account operation rejects an unknown field without echoing it', async () => {
  const item = {
    ...acct('U2', 'Name', 'BPLAN'),
    [ACCOUNT_FIELD]: 'probe',
  } as MigrationAccountItem;
  await rejectsSanitized(
    () => commitAnalyticAccountBatch(grant, accountBatch('acct-field-direct', item)),
    ACCOUNT_FIELD,
  );
  expect(await catalog.checkpointCount('acct-field-direct')).toBe(0);
  expect(await catalog.accountMappingCount('U2')).toBe(0);
});

test('account wrapper rejects an unsupported model without echoing it', async () => {
  const item = {
    ...acct('U3', 'Name', 'BPLAN'),
    model: MODEL,
  } as MigrationAccountItem;
  await rejectsSanitized(
    () => migrateAnalyticAccountBatch(grant, accountBatch('acct-model-addon', item)),
    MODEL,
  );
  expect(await catalog.checkpointCount('acct-model-addon')).toBe(0);
  expect(await catalog.accountMappingCount('U3')).toBe(0);
});

test('direct account operation rejects an unsupported model without echoing it', async () => {
  const item = {
    ...acct('U4', 'Name', 'BPLAN'),
    model: MODEL,
  } as MigrationAccountItem;
  await rejectsSanitized(
    () => commitAnalyticAccountBatch(grant, accountBatch('acct-model-direct', item)),
    MODEL,
  );
  expect(await catalog.checkpointCount('acct-model-direct')).toBe(0);
  expect(await catalog.accountMappingCount('U4')).toBe(0);
});

test('plan wrapper rejects an unknown field without echoing it', async () => {
  const item = {
    ...planItem('P1', 'Name'),
    [PLAN_FIELD]: 'probe',
  } as MigrationItem;
  await rejectsSanitized(
    () => migrateAnalyticPlanBatch(grant, planBatch('plan-field-addon', item)),
    PLAN_FIELD,
  );
  expect(await catalog.checkpointCount('plan-field-addon')).toBe(0);
  expect(await catalog.mappingFor('diagnostics', 'P1')).toBeNull();
});

test('direct plan operation rejects an unknown field without echoing it', async () => {
  const item = {
    ...planItem('P2', 'Name'),
    [PLAN_FIELD]: 'probe',
  } as MigrationItem;
  await rejectsSanitized(
    () => commitAnalyticPlanBatch(grant, planBatch('plan-field-direct', item)),
    PLAN_FIELD,
  );
  expect(await catalog.checkpointCount('plan-field-direct')).toBe(0);
  expect(await catalog.mappingFor('diagnostics', 'P2')).toBeNull();
});

test('plan wrapper rejects an unsupported model without echoing it', async () => {
  const item = { ...planItem('P3', 'Name'), model: MODEL } as MigrationItem;
  await rejectsSanitized(
    () => migrateAnalyticPlanBatch(grant, planBatch('plan-model-addon', item)),
    MODEL,
  );
  expect(await catalog.checkpointCount('plan-model-addon')).toBe(0);
  expect(await catalog.mappingFor('diagnostics', 'P3')).toBeNull();
});

test('direct plan operation rejects an unsupported model without echoing it', async () => {
  const item = { ...planItem('P4', 'Name'), model: MODEL } as MigrationItem;
  await rejectsSanitized(
    () => commitAnalyticPlanBatch(grant, planBatch('plan-model-direct', item)),
    MODEL,
  );
  expect(await catalog.checkpointCount('plan-model-direct')).toBe(0);
  expect(await catalog.mappingFor('diagnostics', 'P4')).toBeNull();
});

test('plan wrapper rejects an own constructor key with a static error', async () => {
  const item = withOwnKey(planItem('K1', 'Name'), 'constructor');
  await rejectsStatic(
    () => migrateAnalyticPlanBatch(grant, planBatch('plan-ctor-addon', item)),
    'unsupported plan input field',
  );
  expect(await catalog.checkpointCount('plan-ctor-addon')).toBe(0);
  expect(await catalog.mappingFor('diagnostics', 'K1')).toBeNull();
});

test('direct plan operation rejects an own __proto__ key with a static error', async () => {
  const item = withOwnKey(planItem('K2', 'Name'), '__proto__');
  await rejectsStatic(
    () => commitAnalyticPlanBatch(grant, planBatch('plan-proto-direct', item)),
    'unsupported plan input field',
  );
  expect(await catalog.checkpointCount('plan-proto-direct')).toBe(0);
  expect(await catalog.mappingFor('diagnostics', 'K2')).toBeNull();
});

test('account wrapper rejects an own constructor key with a static error', async () => {
  const item = withOwnKey(acct('K3', 'Name', 'BPLAN'), 'constructor');
  await rejectsStatic(
    () => migrateAnalyticAccountBatch(grant, accountBatch('acct-ctor-addon', item)),
    'unsupported account input field',
  );
  expect(await catalog.checkpointCount('acct-ctor-addon')).toBe(0);
  expect(await catalog.accountMappingCount('K3')).toBe(0);
});

test('direct account operation rejects an own __proto__ key with a static error', async () => {
  const item = withOwnKey(acct('K4', 'Name', 'BPLAN'), '__proto__');
  await rejectsStatic(
    () => commitAnalyticAccountBatch(grant, accountBatch('acct-proto-direct', item)),
    'unsupported account input field',
  );
  expect(await catalog.checkpointCount('acct-proto-direct')).toBe(0);
  expect(await catalog.accountMappingCount('K4')).toBe(0);
});

test('direct account operation rejects non-enumerable and symbol own keys', async () => {
  const hidden = withOwnKey(acct('K5', 'Name', 'BPLAN'), 'hiddenProbe', false);
  await rejectsStatic(
    () => commitAnalyticAccountBatch(grant, accountBatch('acct-hidden-direct', hidden)),
    'unsupported account input field',
  );
  const symbolKey = Symbol('probeKey');
  const exotic = withOwnKey(acct('K6', 'Name', 'BPLAN'), symbolKey);
  await rejectsStatic(
    () => commitAnalyticAccountBatch(grant, accountBatch('acct-symbol-direct', exotic)),
    'unsupported account input field',
  );
  expect(await catalog.checkpointCount('acct-hidden-direct')).toBe(0);
  expect(await catalog.checkpointCount('acct-symbol-direct')).toBe(0);
  expect(await catalog.accountMappingCount('K5')).toBe(0);
  expect(await catalog.accountMappingCount('K6')).toBe(0);
});

test('independent completed checkpoints survive every rejected request', async () => {
  expect(await catalog.checkpointCount('baseline-plan')).toBe(1);
  expect(await catalog.checkpointCount('baseline-account')).toBe(1);
  expect(await catalog.mappingFor('diagnostics', 'BPLAN')).not.toBeNull();
  expect(await catalog.accountMappingCount('BACC')).toBe(1);
});
