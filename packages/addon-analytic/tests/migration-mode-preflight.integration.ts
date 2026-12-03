import { afterAll, beforeAll, expect, test } from 'bun:test';
import { migrateAnalyticAccountBatch, migrateAnalyticPlanBatch } from '@odoo/addon-analytic';
import {
  MigrationPreflightError,
  commitAnalyticAccountBatch,
  commitAnalyticPlanBatch,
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

const forged = {
  database: 'odoo_migration_fixture',
  runLabel: 'run-forged-label-0000',
} as FixtureGrant;
const TRAP_MARKER = 'modeTrapMarker';
let traps = 0;

beforeAll(async () => {
  grant = await createMigrationFixture();
  catalog = readMigrationCatalog(grant);
  await migrateAnalyticPlanBatch(
    grant,
    planReq(grant, 'mode', 'mode-plan-scope', 'mode-plan', [planItem('BASE', 'Baseline plan')]),
  );
  await migrateAnalyticAccountBatch(
    grant,
    acctReq(grant, 'mode', {
      scope: 'mode-account',
      batchKey: 'mode-account',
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

function trapGrant(): FixtureGrant {
  return new Proxy(forged, {
    get: trap,
    getPrototypeOf: trap,
    ownKeys: trap,
    getOwnPropertyDescriptor: trap,
  });
}

function withMode<T extends MigrationRequest | MigrationAccountRequest>(
  request: T,
  mode: string,
): T {
  return {
    ...request,
    target: {
      mode: mode as T['target']['mode'],
      database: request.target.database,
      runLabel: request.target.runLabel,
    },
  };
}

async function refusesPreflight(run: () => Promise<unknown>, mode: string): Promise<void> {
  const failure = await run().then(
    () => null,
    (error: unknown) => error,
  );
  expect(failure).toBeInstanceOf(MigrationPreflightError);
  const message = String((failure as Error).message);
  expect(message).not.toContain(mode);
  expect(message).not.toContain(TRAP_MARKER);
}

test('an invalid plan mode is refused by the addon wrapper before grant lookup', async () => {
  traps = 0;
  const request = withMode(
    planReq(forged, 'mode', 'bad-plan-addon', 'bad-plan-addon', [planItem('B1', 'Blocked')]),
    'remote-live',
  );
  await refusesPreflight(() => migrateAnalyticPlanBatch(trapGrant(), request), 'remote-live');
  expect(traps).toBe(0);
  expect(await catalog.checkpointCount('bad-plan-addon')).toBe(0);
  expect(await catalog.mappingFor('mode', 'B1')).toBeNull();
});

test('an invalid plan mode is refused by the direct pkg-db operation', async () => {
  traps = 0;
  const request = withMode(
    planReq(forged, 'mode', 'bad-plan-direct', 'bad-plan-direct', [planItem('B2', 'Blocked')]),
    'remote-live',
  );
  await refusesPreflight(() => commitAnalyticPlanBatch(trapGrant(), request), 'remote-live');
  expect(traps).toBe(0);
  expect(await catalog.checkpointCount('bad-plan-direct')).toBe(0);
  expect(await catalog.mappingFor('mode', 'B2')).toBeNull();
});

test('an invalid account mode is refused by the addon wrapper before grant lookup', async () => {
  traps = 0;
  const request = withMode(
    acctReq(forged, 'mode', {
      scope: 'bad-account-addon',
      batchKey: 'bad-account-addon',
      items: [acct('B3', 'Blocked', 'BASE')],
    }),
    'production',
  );
  await refusesPreflight(() => migrateAnalyticAccountBatch(trapGrant(), request), 'production');
  expect(traps).toBe(0);
  expect(await catalog.checkpointCount('bad-account-addon')).toBe(0);
  expect(await catalog.accountMappingCount('B3')).toBe(0);
});

test('an invalid account mode is refused by the direct pkg-db operation', async () => {
  traps = 0;
  const request = withMode(
    acctReq(forged, 'mode', {
      scope: 'bad-account-direct',
      batchKey: 'bad-account-direct',
      items: [acct('B4', 'Blocked', 'BASE')],
    }),
    'production',
  );
  await refusesPreflight(() => commitAnalyticAccountBatch(trapGrant(), request), 'production');
  expect(traps).toBe(0);
  expect(await catalog.checkpointCount('bad-account-direct')).toBe(0);
  expect(await catalog.accountMappingCount('B4')).toBe(0);
});

test('real-cutover stays an explicit preflight refusal at both seams', async () => {
  const plan = withMode(
    planReq(forged, 'mode', 'cutover-plan', 'cutover-plan', [planItem('C1', 'Blocked')]),
    'real-cutover',
  );
  await refusesPreflight(() => migrateAnalyticPlanBatch(trapGrant(), plan), 'real-cutover');
  const account = withMode(
    acctReq(forged, 'mode', {
      scope: 'cutover-account',
      batchKey: 'cutover-account',
      items: [acct('C2', 'Blocked', 'BASE')],
    }),
    'real-cutover',
  );
  await refusesPreflight(() => commitAnalyticAccountBatch(trapGrant(), account), 'real-cutover');
  expect(await catalog.checkpointCount('cutover-plan')).toBe(0);
  expect(await catalog.checkpointCount('cutover-account')).toBe(0);
});

test('unrelated completed batches survive every invalid-mode refusal', async () => {
  expect(await catalog.checkpointCount('mode-plan')).toBe(1);
  expect(await catalog.checkpointCount('mode-account')).toBe(1);
  expect(await catalog.mappingFor('mode', 'BASE')).not.toBeNull();
  expect(await catalog.accountMappingCount('BASEA')).toBe(1);
});
