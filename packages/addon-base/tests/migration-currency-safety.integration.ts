import { afterAll, beforeAll, expect, test } from 'bun:test';
import { migrateResCurrencyBatch } from '@odoo/addon-base';
import {
  commitResCurrencyBatch,
  MigrationOwnershipError,
  MigrationPreflightError,
  MigrationValidationError,
} from '@odoo/pkg-db/migration';
import {
  createMigrationFixture,
  readMigrationCatalog,
  stopMigrationFixture,
  type FixtureGrant,
  type MigrationCatalog,
} from '@odoo/pkg-db/migration-fixture';
import { cur, curReq } from './currency-helpers';

let grant: FixtureGrant;
let catalog: MigrationCatalog;

beforeAll(async () => {
  grant = await createMigrationFixture();
  catalog = readMigrationCatalog(grant);
}, 30_000);

afterAll(async () => {
  if (grant) await stopMigrationFixture(grant);
}, 30_000);

async function rejectsQuietly(run: () => Promise<unknown>, forbidden: string[]): Promise<void> {
  const failure = await run().then(
    () => null,
    (error: unknown) => error,
  );
  expect(failure).toBeInstanceOf(MigrationValidationError);
  const message = String((failure as Error).message);
  forbidden.forEach((text) => expect(message).not.toContain(text));
}

test('unsupported model, unknown keys, accessors, proxies, and missing fields refuse before writes', async () => {
  const item = cur('X1', 'AUD', '$');
  await rejectsQuietly(
    () =>
      migrateResCurrencyBatch(
        grant,
        curReq(grant, 'currency-shape', {
          scope: 'shape-model',
          batchKey: 'shape-model',
          items: [{ ...item, model: 'res.partner' }],
        }),
      ),
    ['res.partner'],
  );
  await rejectsQuietly(
    () =>
      commitResCurrencyBatch(
        grant,
        curReq(grant, 'currency-shape', {
          scope: 'shape-extra',
          batchKey: 'shape-extra',
          items: [{ ...item, extraField: 'value' } as typeof item],
        }),
      ),
    ['extraField', 'value'],
  );
  let reads = 0;
  const accessor = cur('X2', 'CAD', '$');
  Object.defineProperty(accessor, 'sourceCode', {
    get() {
      reads += 1;
      return reads === 1 ? 'CAD' : 'OTHER';
    },
    enumerable: true,
    configurable: true,
  });
  await rejectsQuietly(
    () =>
      migrateResCurrencyBatch(
        grant,
        curReq(grant, 'currency-shape', {
          scope: 'shape-getter',
          batchKey: 'shape-getter',
          items: [accessor],
        }),
      ),
    ['CAD', 'OTHER'],
  );
  expect(reads).toBe(0);
  const proxied = new Proxy(cur('X3', 'MXN', '$'), {});
  await rejectsQuietly(
    () =>
      migrateResCurrencyBatch(
        grant,
        curReq(grant, 'currency-shape', {
          scope: 'shape-proxy',
          batchKey: 'shape-proxy',
          items: [proxied],
        }),
      ),
    [],
  );
  await rejectsQuietly(
    () =>
      migrateResCurrencyBatch(
        grant,
        curReq(grant, 'currency-shape', {
          scope: 'shape-missing',
          batchKey: 'shape-missing',
          items: [{ model: 'res.currency', recordId: 'X4' } as typeof item],
        }),
      ),
    [],
  );
  expect(await catalog.currencyMappingFor('currency-shape', 'X1')).toBeNull();
  expect(await catalog.currencyMappingFor('currency-shape', 'X2')).toBeNull();
  expect(await catalog.checkpointCount()).toBe(0);
});

test('invalid text refuses before a write and does not echo the source value', async () => {
  await rejectsQuietly(
    () =>
      migrateResCurrencyBatch(
        grant,
        curReq(grant, 'currency-text', {
          scope: 'text-zero',
          batchKey: 'text-zero',
          items: [cur('T1', 'A\0B', '$')],
        }),
      ),
    ['A', 'B'],
  );
  await rejectsQuietly(
    () =>
      migrateResCurrencyBatch(
        grant,
        curReq(grant, 'currency-text', {
          scope: 'text-surrogate',
          batchKey: 'text-surrogate',
          items: [cur('T2', '\uD800', '$')],
        }),
      ),
    [],
  );
  expect(await catalog.currencyMappingFor('currency-text', 'T1')).toBeNull();
  expect(await catalog.currencyMappingFor('currency-text', 'T2')).toBeNull();
  expect(await catalog.checkpointCount()).toBe(0);
});

test('a duplicate source identity with conflicting values preserves both and blocks the scope', async () => {
  const result = await migrateResCurrencyBatch(
    grant,
    curReq(grant, 'currency-evidence', {
      scope: 'duplicate-identity',
      batchKey: 'duplicate-identity',
      items: [cur('D1', 'USD', '$'), cur('D1', 'EUR', '€')],
    }),
  );
  expect(result.checkpoint).toBeNull();
  expect(result.blockedScopes).toEqual(['duplicate-identity']);
  expect(await catalog.currencyMappingFor('currency-evidence', 'D1')).toBeNull();
  const values = (await catalog.evidenceDetailsFor('duplicate-identity')).map(
    (row) => row.sourceValue,
  );
  expect(values).toContain('USD');
  expect(values).toContain('EUR');
  expect(values).toContain('$');
  expect(values).toContain('€');
});

test('a code collision with an unrelated currency fails closed without reusing it', async () => {
  const owner = await migrateResCurrencyBatch(
    grant,
    curReq(grant, 'currency-owner', {
      scope: 'owner-scope',
      batchKey: 'owner-scope',
      items: [cur('O1', 'USD', '$')],
    }),
  );
  const result = await migrateResCurrencyBatch(
    grant,
    curReq(grant, 'currency-other', {
      scope: 'collision-scope',
      batchKey: 'collision-scope',
      items: [cur('K1', 'USD', '$')],
    }),
  );
  expect(result.checkpoint).toBeNull();
  expect(result.blockedScopes).toEqual(['collision-scope']);
  expect(await catalog.currencyMappingFor('currency-other', 'K1')).toBeNull();
  const values = (await catalog.evidenceDetailsFor('collision-scope')).map(
    (row) => row.sourceValue,
  );
  expect(values).toContain('USD');
  if (!owner.mappings[0]) throw new Error('currency mapping missing');
  expect(await catalog.checkpointCount('owner-scope')).toBe(1);
  expect(await catalog.currencyMappingFor('currency-owner', 'O1')).toEqual({
    currencyId: owner.mappings[0].currencyId,
  });
});

test('unresolved values, including empty ones, are preserved and block the affected scope', async () => {
  const result = await migrateResCurrencyBatch(
    grant,
    curReq(grant, 'currency-unresolved', {
      scope: 'unresolved-scope',
      batchKey: 'unresolved-scope',
      items: [
        { ...cur('U1', 'XAF', 'Fr'), unresolvedSourceValue: '' },
        { ...cur('U2', 'XOF', 'Fr'), unresolvedSourceValue: '   ' },
        { ...cur('U3', 'XPF', 'Fr'), unresolvedSourceValue: 'legacy-rounding-0' },
      ],
    }),
  );
  expect(result.checkpoint).toBeNull();
  expect(result.blockedScopes).toEqual(['unresolved-scope']);
  expect(await catalog.currencyMappingFor('currency-unresolved', 'U1')).toBeNull();
  expect(await catalog.currencyMappingFor('currency-unresolved', 'U2')).toBeNull();
  expect(await catalog.currencyMappingFor('currency-unresolved', 'U3')).toBeNull();
  const values = (await catalog.evidenceDetailsFor('unresolved-scope')).map(
    (row) => row.sourceValue,
  );
  expect(values).toContain('');
  expect(values).toContain('   ');
  expect(values).toContain('legacy-rounding-0');
});

test('exact source code and symbol are carried without normalization', async () => {
  const result = await migrateResCurrencyBatch(
    grant,
    curReq(grant, 'currency-exact', {
      scope: 'exact-scope',
      batchKey: 'exact-batch',
      items: [cur('EXACT', '  UsD  ', '  ¤  ')],
    }),
  );
  if (!result.mappings[0]) throw new Error('currency mapping was not written');
  expect(await catalog.currencyFor(result.mappings[0].currencyId)).toEqual({
    code: '  UsD  ',
    symbol: '  ¤  ',
  });
});

test('forged grants, stopped grants, and real-cutover mode refuse before writes', async () => {
  const batch = {
    scope: 'refusal-scope',
    batchKey: 'refusal-batch',
    items: [cur('REF', 'REF', 'r')],
  };
  const forged = { database: grant.database, runLabel: grant.runLabel } as FixtureGrant;
  await expect(
    migrateResCurrencyBatch(forged, curReq(grant, 'currency-refusal', batch)),
  ).rejects.toBeInstanceOf(MigrationOwnershipError);
  await expect(
    migrateResCurrencyBatch(grant, {
      ...curReq(grant, 'currency-refusal', batch),
      target: { mode: 'real-cutover', database: grant.database, runLabel: grant.runLabel },
    }),
  ).rejects.toBeInstanceOf(MigrationPreflightError);
  const own = await createMigrationFixture();
  await stopMigrationFixture(own);
  await expect(
    migrateResCurrencyBatch(own, curReq(grant, 'currency-refusal', batch)),
  ).rejects.toBeInstanceOf(MigrationOwnershipError);
  expect(await catalog.currencyMappingFor('currency-refusal', 'REF')).toBeNull();
  expect(await catalog.checkpointCount('refusal-batch')).toBe(0);
}, 60_000);
