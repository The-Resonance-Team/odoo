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
}, 30_000);

afterAll(async () => {
  if (grant) await stopMigrationFixture(grant);
}, 30_000);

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

test('a mismatched prior expected id fails closed', async () => {
  const item = cur('C2', 'EXPECTED-EUR', '€');
  const original = await migrateResCurrencyBatch(
    grant,
    curReq(grant, 'currency-expected', {
      scope: 'expected-seed',
      batchKey: 'expected-seed',
      items: [item],
    }),
  );
  if (!original.mappings[0]) throw new Error('currency mapping missing');
  const id = original.mappings[0].currencyId;
  await expect(
    migrateResCurrencyBatch(
      grant,
      curReq(grant, 'currency-expected', {
        scope: 'expected-mismatch',
        batchKey: 'expected-mismatch',
        items: [{ ...item, expectedCurrencyId: id + 1n }],
      }),
    ),
  ).rejects.toBeInstanceOf(MigrationConflictError);
  expect(await catalog.checkpointCount('expected-mismatch')).toBe(0);
  expect(await catalog.currencyMappingFor('currency-expected', 'C2')).toEqual({ currencyId: id });
  expect(await catalog.checkpointCount('expected-seed')).toBe(1);
});

test('large batches preserve exact collision and wide-text evidence', async () => {
  const claims = [
    { id: 'C0', code: 'HIT-FIRST', symbol: 'first' },
    { id: 'C1', code: 'HIT-MIDDLE', symbol: 'middle' },
    { id: 'C2', code: 'HIT-LAST', symbol: 'last' },
  ];
  const owner = await migrateResCurrencyBatch(
    grant,
    curReq(grant, 'bulk-owner', {
      scope: 'bulk-owner',
      batchKey: 'bulk-owner',
      items: claims.map(({ id, code }) => cur(id, code, 'owner')),
    }),
  );
  const items = Array.from({ length: 1_001 }, (_, index) => cur('F' + index, 'FILL-' + index, 'f'));
  claims.forEach(({ id, code, symbol }, index) => {
    items[index * 500] = cur(id, code, symbol);
  });
  const duplicate = cur('C2', 'HIT-LAST', 'last');
  const wide = 'LONG-💱'.repeat(2_000);
  items.push(duplicate, cur('NEAR', 'HIT-LAST ', 'n'), cur('WIDE', wide, ' '));
  const result = await migrateResCurrencyBatch(
    grant,
    curReq(grant, 'bulk-source', {
      scope: 'bulk-claims',
      batchKey: 'bulk-claims',
      items,
    }),
  );
  expect(result.checkpoint).toBeNull();
  expect(await catalog.checkpointCount('bulk-owner')).toBe(1);
  expect(await catalog.checkpointCount('bulk-claims')).toBe(0);
  const evidence = await catalog.evidenceDetailsFor('bulk-claims');
  for (const { id, code, symbol } of claims) {
    expect(evidence).toContainEqual({
      sourceInstallation: 'bulk-source',
      sourceModel: 'res.currency',
      sourceRecordId: id,
      sourceKind: 'currency-code',
      sourceValue: code,
    });
    const pair = evidence.filter(
      (row) => row.sourceRecordId === id && row.sourceKind === 'currency-conflict',
    );
    expect(pair).toHaveLength(1);
    if (!pair[0]) throw new Error('paired currency evidence missing');
    expect(JSON.parse(pair[0].sourceValue)).toEqual([code, symbol]);
  }
  const blocked = await Promise.all(
    claims.map(({ id }) => catalog.blockedScopesFor('bulk-source', 'res.currency', id)),
  );
  expect(blocked).toEqual([['bulk-claims'], ['bulk-claims'], ['bulk-claims']]);
  expect(await catalog.blockedScopesFor('bulk-source', 'res.currency', 'NEAR')).toEqual([]);
  const widePair = evidence.find(
    (row) => row.sourceRecordId === 'WIDE' && row.sourceKind === 'currency-conflict',
  );
  if (!widePair) throw new Error('wide paired evidence missing');
  expect(JSON.parse(widePair.sourceValue)).toEqual([wide, ' ']);
  expect(evidence).toContainEqual({
    sourceInstallation: 'bulk-source',
    sourceModel: 'res.currency',
    sourceRecordId: 'WIDE',
    sourceKind: 'currency-code',
    sourceValue: wide,
  });
  expect(owner.mappings).toHaveLength(3);
  if (!owner.mappings[2]) throw new Error('owner mapping missing');
  expect(await catalog.currencyFor(owner.mappings[2].currencyId)).toEqual({
    code: 'HIT-LAST',
    symbol: 'owner',
  });
}, 30_000);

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
