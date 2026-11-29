import { afterAll, beforeAll, expect, test } from 'bun:test';
import { migrateResCurrencyBatch } from '@odoo/addon-base';
import { MigrationConflictError, type MigrationCurrencyBatch } from '@odoo/pkg-db/migration';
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
});

afterAll(async () => {
  if (grant) await stopMigrationFixture(grant);
});

test('a real currency carries the exact supplied code and symbol with a generated BigInt mapping', async () => {
  const result = await migrateResCurrencyBatch(
    grant,
    curReq(grant, 'currency-basic', {
      scope: 'currency-scope',
      batchKey: 'currency-basic',
      items: [cur('C1', 'usd', '$')],
    }),
  );
  const mapping = await catalog.currencyMappingFor('currency-basic', 'C1');
  expect(mapping?.currencyId).toBe(result.mappings[0]?.currencyId);
  expect(result.mappings[0]?.created).toBe(true);
  if (!mapping) throw new Error('currency mapping was not written');
  expect(await catalog.currencyFor(mapping.currencyId)).toEqual({
    code: 'usd',
    symbol: '$',
  });
  expect(await catalog.currencyRelationContract()).toEqual({
    mappingTarget: 'Currency',
    mappingOnDelete: 'RESTRICT',
  });
  expect(result.checkpoint).toEqual({ scope: 'currency-scope', batchKey: 'currency-basic' });
});

test('an idempotent replay reuses the currency identity and expected prior ids verify', async () => {
  const batch: MigrationCurrencyBatch = {
    scope: 'currency-replay',
    batchKey: 'currency-replay',
    items: [cur('C2', 'EUR', '€')],
  };
  const first = await migrateResCurrencyBatch(grant, curReq(grant, 'currency-basic', batch));
  const id = first.mappings[0]?.currencyId;
  if (id === undefined) throw new Error('currency id missing');
  const replay = await migrateResCurrencyBatch(grant, curReq(grant, 'currency-basic', batch));
  expect(replay.mappings[0]?.currencyId).toBe(id);
  expect(replay.mappings[0]?.created).toBe(false);
  expect(await catalog.currencyMappingFor('currency-basic', 'C2')).toEqual({
    currencyId: id,
  });
  expect(await catalog.checkpointCount('currency-replay')).toBe(1);

  const verified = await migrateResCurrencyBatch(
    grant,
    curReq(grant, 'currency-basic', {
      scope: 'currency-verify',
      batchKey: 'currency-verify',
      items: [{ ...cur('C2', 'EUR', '€'), expectedCurrencyId: id }],
    }),
  );
  expect(verified.mappings[0]?.currencyId).toBe(id);
  expect(verified.mappings[0]?.created).toBe(false);
});

test('a mismatched prior expected id and a same-batch numeric coincidence fail closed', async () => {
  const existing = await catalog.currencyMappingFor('currency-basic', 'C2');
  if (!existing) throw new Error('currency mapping missing');
  await expect(
    migrateResCurrencyBatch(
      grant,
      curReq(grant, 'currency-basic', {
        scope: 'expected-mismatch',
        batchKey: 'expected-mismatch',
        items: [{ ...cur('C2', 'EUR', '€'), expectedCurrencyId: existing.currencyId + 1n }],
      }),
    ),
  ).rejects.toBeInstanceOf(MigrationConflictError);
  await expect(
    migrateResCurrencyBatch(
      grant,
      curReq(grant, 'currency-basic', {
        scope: 'expected-coincidence',
        batchKey: 'expected-coincidence',
        items: [
          cur('NEW-COIN', 'COIN', 'c'),
          { ...cur('DUP-COIN', 'COIN2', 'd'), expectedCurrencyId: 9_999_999_999n },
        ],
      }),
    ),
  ).rejects.toBeInstanceOf(MigrationConflictError);
  expect(await catalog.currencyMappingFor('currency-basic', 'NEW-COIN')).toBeNull();
  expect(await catalog.currencyMappingFor('currency-basic', 'DUP-COIN')).toBeNull();
  expect(await catalog.checkpointCount('expected-coincidence')).toBe(0);
});

test('equal source record ids in two installations get distinct currency identities', async () => {
  const a = await migrateResCurrencyBatch(
    grant,
    curReq(grant, 'currency-install-a', {
      scope: 'currency-a',
      batchKey: 'currency-a',
      items: [cur('SAME', 'AAA', 'A')],
    }),
  );
  const b = await migrateResCurrencyBatch(
    grant,
    curReq(grant, 'currency-install-b', {
      scope: 'currency-b',
      batchKey: 'currency-b',
      items: [cur('SAME', 'BBB', 'B')],
    }),
  );
  expect(a.mappings[0]?.currencyId).not.toBe(b.mappings[0]?.currencyId);
  expect(await catalog.currencyMappingFor('currency-install-a', 'SAME')).toEqual({
    currencyId: a.mappings[0]?.currencyId,
  });
  expect(await catalog.currencyMappingFor('currency-install-b', 'SAME')).toEqual({
    currencyId: b.mappings[0]?.currencyId,
  });
});

test('a mid-batch conflict rolls the first currency, mapping, and checkpoint back', async () => {
  await expect(
    migrateResCurrencyBatch(
      grant,
      curReq(grant, 'currency-basic', {
        scope: 'currency-rollback',
        batchKey: 'currency-rollback',
        items: [
          cur('RB1', 'RB1', 'r'),
          { ...cur('RB2', 'RB2', 'r'), expectedCurrencyId: 999_999n },
        ],
      }),
    ),
  ).rejects.toBeInstanceOf(MigrationConflictError);
  expect(await catalog.currencyMappingFor('currency-basic', 'RB1')).toBeNull();
  expect(await catalog.checkpointCount('currency-rollback')).toBe(0);
});

test('a currency code collision with an unrelated row fails closed', async () => {
  const result = await migrateResCurrencyBatch(
    grant,
    curReq(grant, 'collision', {
      scope: 'collision-scope',
      batchKey: 'collision-own',
      items: [cur('COL1', 'COLLIDE', 'x')],
    }),
  );
  const id = result.mappings[0]?.currencyId;
  if (id === undefined) throw new Error('currency id missing');
  const collision = await migrateResCurrencyBatch(
    grant,
    curReq(grant, 'collision-other', {
      scope: 'collision-scope-2',
      batchKey: 'collision-other',
      items: [cur('COL2', 'COLLIDE', 'x')],
    }),
  );
  expect(collision.checkpoint).toBeNull();
  expect(collision.blockedScopes).toEqual(['collision-scope-2']);
  expect(await catalog.currencyMappingFor('collision', 'COL1')).toEqual({
    currencyId: id,
  });
  expect(await catalog.currencyMappingFor('collision-other', 'COL2')).toBeNull();
  expect((await catalog.currencyFor(id))?.code).toBe('COLLIDE');
});
