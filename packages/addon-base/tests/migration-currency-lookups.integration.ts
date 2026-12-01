import { afterAll, beforeAll, expect, test } from 'bun:test';
import { migrateResCurrencyBatch } from '@odoo/addon-base';
import {
  createMigrationFixture,
  readMigrationCatalog,
  stopMigrationFixture,
} from '@odoo/pkg-db/migration-fixture';
import type { FixtureGrant, MigrationCatalog } from '@odoo/pkg-db/migration-fixture';
import { cur, curReq, wideCode } from './currency-helpers';

let grant: FixtureGrant;
let catalog: MigrationCatalog;

beforeAll(async () => {
  grant = await createMigrationFixture();
  catalog = readMigrationCatalog(grant);
}, 30_000);

afterAll(async () => {
  if (grant) await stopMigrationFixture(grant);
}, 30_000);

test('wide source identities remain exact across bounded mapping lookups', async () => {
  const records = [
    cur('FIRST', 'LOOKUP-FIRST', 'f'),
    cur('\u0001'.repeat(12_000) + 'A', 'LOOKUP-WIDE-A', 'a'),
    cur('\u0001'.repeat(12_000) + 'B', 'LOOKUP-WIDE-B', 'b'),
    cur('LAST', 'LOOKUP-LAST', 'l'),
  ] as const;
  const source = 'lookup-source';
  const seed = await migrateResCurrencyBatch(
    grant,
    curReq(grant, source, { scope: 'lookup-seed', batchKey: 'lookup-seed', items: records }),
  ).catch(() => null);
  if (!seed) throw new Error('wide identity seed failed');
  expect(seed.mappings.length).toBe(4);
  const items = Array.from({ length: 1_001 }, (_, index) =>
    cur('FILL-' + index, 'LOOKUP-FILL-' + index, 'f'),
  );
  items[0] = records[0];
  items[500] = records[1];
  items[1_000] = records[3];
  items.push(records[2], { ...cur('BLOCK', 'LOOKUP-BLOCK', 'b'), unresolvedSourceValue: 'block' });
  const blocked = await migrateResCurrencyBatch(
    grant,
    curReq(grant, source, { scope: 'lookup-blocked', batchKey: 'lookup-blocked', items }),
  ).catch(() => null);
  if (!blocked) throw new Error('wide identity lookup failed');
  expect(blocked.checkpoint).toBeNull();
  expect(blocked.blockedScopes).toEqual(['lookup-blocked']);
  const evidence = await catalog.evidenceDetailsFor('lookup-blocked');
  expect(evidence.length).toBe(1);
  expect(evidence[0]?.sourceRecordId).toBe('BLOCK');
  expect(evidence[0]?.sourceValue).toBe('block');
  expect(await catalog.checkpointCount('lookup-seed')).toBe(1);
  expect(await catalog.checkpointCount('lookup-blocked')).toBe(0);
  await Promise.all(
    records.map(async (record, index) => {
      const scopes = await catalog
        .blockedScopesFor(source, 'res.currency', record.recordId)
        .catch(() => null);
      const mapping = await catalog.currencyMappingFor(source, record.recordId).catch(() => null);
      expect(scopes).toEqual([]);
      expect(mapping?.currencyId).toBe(seed.mappings[index]?.currencyId);
    }),
  );
  const replay = await migrateResCurrencyBatch(
    grant,
    curReq(grant, source, {
      scope: 'lookup-replay',
      batchKey: 'lookup-replay',
      items: records.map((record, index) => {
        const mapping = seed.mappings[index];
        if (!mapping) throw new Error('seed currency mapping missing');
        return { ...record, expectedCurrencyId: mapping.currencyId };
      }),
    }),
  ).catch(() => null);
  if (!replay) throw new Error('wide identity replay failed');
  expect(replay.mappings.map((mapping) => mapping.currencyId)).toEqual(
    seed.mappings.map((mapping) => mapping.currencyId),
  );
  expect(replay.mappings.every((mapping) => !mapping.created)).toBe(true);
  expect(replay.checkpoint).toEqual({ scope: 'lookup-replay', batchKey: 'lookup-replay' });
}, 30_000);

test('the fixture code limit uses UTF-8 bytes and preserves near-boundary values', async () => {
  const safe = wideCode('boundary-code').slice(0, 2_000);
  const control = await migrateResCurrencyBatch(
    grant,
    curReq(grant, 'limit-control', {
      scope: 'limit-control',
      batchKey: 'limit-control',
      items: [cur('CONTROL', safe, '$')],
    }),
  ).catch(() => null);
  if (!control?.mappings[0]) throw new Error('control currency missing');
  expect(Buffer.byteLength(safe, 'utf8')).toBe(2_000);
  expect((await catalog.currencyFor(control.mappings[0].currencyId))?.code === safe).toBe(true);
  expect(control.checkpoint).toEqual({ scope: 'limit-control', batchKey: 'limit-control' });

  await Promise.all(
    [
      ['ascii', safe + 'X'],
      ['utf8', '💱'.repeat(501)],
    ].map(async ([label, code]) => {
      const scope = 'limit-' + label;
      expect(Buffer.byteLength(code, 'utf8')).toBeGreaterThan(2_000);
      if (label === 'utf8') expect(code.length).toBeLessThan(2_000);
      const result = await migrateResCurrencyBatch(
        grant,
        curReq(grant, scope, {
          scope,
          batchKey: scope,
          items: [cur('WIDE', code, '$')],
        }),
      ).catch(() => null);
      if (!result) throw new Error('wide currency quarantine failed');
      expect(result.checkpoint).toBeNull();
      expect(result.blockedScopes).toEqual([scope]);
      expect(await catalog.currencyMappingFor(scope, 'WIDE')).toBeNull();
      const evidence = await catalog.evidenceDetailsFor(scope);
      expect(evidence.length).toBe(3);
      expect(
        evidence.some((row) => row.sourceKind === 'currency-code' && row.sourceValue === code),
      ).toBe(true);
      expect(
        evidence.some(
          (row) =>
            row.sourceKind === 'currency-conflict' &&
            row.sourceValue === JSON.stringify([code, '$']),
        ),
      ).toBe(true);
    }),
  );
}, 30_000);
