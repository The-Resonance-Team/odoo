import { afterAll, beforeAll, expect, test } from 'bun:test';
import { migrateResPartnerBatch } from '@odoo/addon-base';
import {
  MigrationOwnershipError,
  MigrationValidationError,
  type MigrationPartnerItem,
  type MigrationPartnerRequest,
} from '@odoo/pkg-db/migration';
import {
  createMigrationFixture,
  readMigrationCatalog,
  stopMigrationFixture,
  type FixtureGrant,
  type MigrationCatalog,
} from '@odoo/pkg-db/migration-fixture';
import { partner, partnerRequest } from './partner-helpers';

let grant: FixtureGrant;
let catalog: MigrationCatalog;
beforeAll(async () => {
  grant = await createMigrationFixture();
  catalog = readMigrationCatalog(grant);
}, 30_000);
afterAll(async () => {
  if (grant) await stopMigrationFixture(grant);
}, 30_000);

async function refused(item: unknown): Promise<void> {
  const request = partnerRequest(grant, 'safety', {
    scope: 'safety',
    batchKey: 'safety',
    items: [partner('safe')],
  });
  const malformed = {
    ...request,
    batch: { ...request.batch, items: [item] },
  } as unknown as MigrationPartnerRequest;
  const error = await migrateResPartnerBatch(grant, malformed).then(
    () => null,
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(MigrationValidationError);
  expect(String((error as Error).message)).not.toContain('sensitive-secret');
}

test('omitted fields are refused rather than inferred as explicit null', async () => {
  const before = await catalog.partnerCount();
  const required: Array<keyof MigrationPartnerItem> = [
    'sourceName',
    'sourceType',
    'sourceIsCompany',
    'sourceActive',
    'companyRef',
    'parentRef',
    'commercialRef',
    'countryRef',
    'stateRef',
    'industryRef',
    'salespersonRef',
    'deferred',
  ];
  await Promise.all(
    required.map(async (field) => {
      const item: Record<string, unknown> = { ...partner('sensitive-secret') };
      delete item[field];
      await refused(item);
    }),
  );
  expect(await catalog.partnerCount()).toBe(before);
  expect(await catalog.checkpointCount('safety')).toBe(0);
  expect(await catalog.partnerMappingFor('safety', 'sensitive-secret')).toBeNull();
});

test('proxies and accessor-backed partner and deferred data are refused without executing traps', async () => {
  let calls = 0;
  const trap = () => {
    calls += 1;
    throw new Error('sensitive-secret');
  };
  const proxy = new Proxy(partner('sensitive-secret'), {
    get: trap,
    ownKeys: trap,
    getOwnPropertyDescriptor: trap,
  });
  await refused(proxy);
  const accessor = partner('sensitive-secret');
  Object.defineProperty(accessor, 'sourceName', { get: trap, enumerable: true });
  await refused(accessor);
  const deferred = { field: 'note', encoding: 'json-text', raw: '"safe"' };
  Object.defineProperty(deferred, 'raw', { get: trap, enumerable: true });
  await refused({ ...partner('sensitive-secret'), deferred: [deferred] });
  const nestedProxy = new Proxy([], { get: trap, ownKeys: trap, getOwnPropertyDescriptor: trap });
  await refused({ ...partner('sensitive-secret'), deferred: nestedProxy });
  expect(calls).toBe(0);
  expect(await catalog.checkpointCount('safety')).toBe(0);
});

test('malformed encodings and unrepresentable text are refused with static diagnostics', async () => {
  const cases: unknown[] = [
    partner('sensitive-secret', { sourceName: 'sensitive-secret\u0000' }),
    partner('sensitive-secret', { parentRef: '\ud800' }),
    partner('sensitive-secret', {
      deferred: [{ field: 'secret', encoding: 'json-text', raw: 'sensitive-secret' }],
    }),
    partner('sensitive-secret', {
      deferred: [{ field: 'secret', encoding: 'base64-bytes', raw: 'sensitive-secret' }],
    }),
    {
      ...partner('sensitive-secret'),
      deferred: [{ field: 'note', encoding: 'bad', raw: 'sensitive-secret' }],
    },
    { ...partner('sensitive-secret'), unknown: 'sensitive-secret' },
    { ...partner('sensitive-secret'), sourceActive: undefined },
  ];
  const before = await catalog.partnerCount();
  await Promise.all(cases.map(refused));
  expect(await catalog.partnerCount()).toBe(before);
  expect(await catalog.unresolvedCount('safety')).toBe(0);
  expect(await catalog.checkpointCount('safety')).toBe(0);
});

test('forged and revoked grants cannot write', async () => {
  const forged = { database: grant.database, runLabel: grant.runLabel };
  const request = partnerRequest(grant, 'forged', {
    scope: 'forged',
    batchKey: 'forged',
    items: [partner('A')],
  });
  await expect(migrateResPartnerBatch(forged, request)).rejects.toBeInstanceOf(
    MigrationOwnershipError,
  );
  const disposable = await createMigrationFixture();
  const revoked = partnerRequest(disposable, 'revoked', {
    scope: 'revoked',
    batchKey: 'revoked',
    items: [partner('A')],
  });
  await stopMigrationFixture(disposable);
  await expect(migrateResPartnerBatch(disposable, revoked)).rejects.toBeInstanceOf(
    MigrationOwnershipError,
  );
  expect(await catalog.partnerMappingFor('forged', 'A')).toBeNull();
  expect(await catalog.checkpointCount('forged')).toBe(0);
}, 30_000);

test('a frozen snapshot prevents mutation while preflight is in progress', async () => {
  const item = { ...partner('snapshot') };
  const request = partnerRequest(grant, 'snapshot', {
    scope: 'snapshot',
    batchKey: 'snapshot',
    items: [item],
  });
  const pending = migrateResPartnerBatch(grant, request);
  item.sourceName = 'changed after call';
  item.commercialRef = 'not-self';
  const result = await pending;
  const id = result.mappings[0]?.partnerId;
  if (id === undefined) throw new Error('missing snapshot mapping');
  const row = await catalog.partnerFor(id);
  expect(row?.name).toBe('Synthetic contact');
  expect(row?.commercialPartnerId).toBe(id);
});

test('deferred evidence is snapshotted before the caller can mutate it', async () => {
  const deferred = { field: 'note', encoding: 'json-text' as const, raw: '"original"' };
  const item = partner('deferred-snapshot', { deferred: [deferred] });
  const pending = migrateResPartnerBatch(
    grant,
    partnerRequest(grant, 'deferred-snapshot', {
      scope: 'deferred-snapshot',
      batchKey: 'deferred-snapshot',
      items: [item],
    }),
  );
  deferred.raw = '"changed"';
  expect((await pending).checkpoint).toBeNull();
  const rows = await catalog.evidenceDetailsFor('deferred-snapshot');
  expect(
    rows.some(
      (row) =>
        row.sourceKind === 'partner-deferred' &&
        row.sourceValue === JSON.stringify(['note', 'json-text', '"original"']),
    ),
  ).toBe(true);
  expect(
    rows.some(
      (row) => row.sourceKind === 'partner-deferred' && row.sourceValue.includes('changed'),
    ),
  ).toBe(false);
});

test('unsupported models are retained under their actual source identity', async () => {
  const item = partner('A', { model: 'custom.partner' });
  const result = await migrateResPartnerBatch(
    grant,
    partnerRequest(grant, 'model', {
      scope: 'model',
      batchKey: 'model',
      items: [item],
    }),
  );
  expect(result.checkpoint).toBeNull();
  expect(
    (await catalog.evidenceDetailsFor('model')).some(
      (row) =>
        row.sourceModel === 'custom.partner' &&
        row.sourceKind === 'partner-item' &&
        row.sourceValue === JSON.stringify(item),
    ),
  ).toBe(true);
  expect(await catalog.blockedScopesFor('model', 'custom.partner', 'A')).toEqual(['model']);
});
