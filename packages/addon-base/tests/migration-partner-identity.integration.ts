import { afterAll, beforeAll, expect, test } from 'bun:test';
import { migrateResPartnerBatch } from '@odoo/addon-base';
import { MigrationConflictError } from '@odoo/pkg-db/migration';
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

test('the generated mapping restricts deletion and replay preserves independent same-name identities', async () => {
  const batch = { scope: 'same-name', batchKey: 'same-name', items: [partner('A'), partner('B')] };
  const first = await migrateResPartnerBatch(grant, partnerRequest(grant, 'names', batch));
  const [a, b] = first.mappings;
  if (!a || !b) throw new Error('missing mapping');
  expect(a.partnerId).not.toBe(b.partnerId);
  expect(await catalog.partnerMappingFor('names', 'A')).toEqual({ partnerId: a.partnerId });
  expect(await catalog.partnerMappingFor('names', 'B')).toEqual({ partnerId: b.partnerId });
  expect((await catalog.partnerFor(a.partnerId))?.commercialPartnerId).toBe(a.partnerId);
  expect((await catalog.partnerFor(b.partnerId))?.commercialPartnerId).toBe(b.partnerId);
  expect(await catalog.partnerRelationContract()).toEqual({
    mappingTarget: 'Partner',
    mappingOnDelete: 'RESTRICT',
    commercialTarget: 'Partner',
    commercialOnDelete: 'SET NULL',
  });
  const replay = await migrateResPartnerBatch(grant, partnerRequest(grant, 'names', batch));
  expect(replay.mappings.map((row) => [row.partnerId, row.created])).toEqual([
    [a.partnerId, false],
    [b.partnerId, false],
  ]);
  const verified = await migrateResPartnerBatch(
    grant,
    partnerRequest(grant, 'names', {
      scope: 'verified',
      batchKey: 'verified',
      items: [{ ...partner('A'), expectedPartnerId: a.partnerId }],
    }),
  );
  expect(verified.mappings[0]).toMatchObject({ partnerId: a.partnerId, created: false });
  expect(await catalog.checkpointCount('same-name')).toBe(1);
  await expect(
    migrateResPartnerBatch(
      grant,
      partnerRequest(grant, 'names', {
        scope: 'wrong-id',
        batchKey: 'wrong-id',
        items: [{ ...partner('A'), expectedPartnerId: b.partnerId }],
      }),
    ),
  ).rejects.toBeInstanceOf(MigrationConflictError);
  expect(await catalog.checkpointCount('wrong-id')).toBe(0);
  expect(await catalog.partnerMappingFor('names', 'A')).toEqual({ partnerId: a.partnerId });
});

test('a same-batch numeric coincidence cannot verify a mapping and rolls back the self-FK', async () => {
  const seed = await migrateResPartnerBatch(
    grant,
    partnerRequest(grant, 'coincidence', {
      scope: 'seed',
      batchKey: 'coincidence-seed',
      items: [partner('seed')],
    }),
  );
  const previousId = seed.mappings[0]?.partnerId;
  if (previousId === undefined) throw new Error('missing seed mapping');
  const before = await catalog.partnerCount();
  await expect(
    migrateResPartnerBatch(
      grant,
      partnerRequest(grant, 'coincidence', {
        scope: 'coincidence',
        batchKey: 'coincidence',
        items: [partner('new'), { ...partner('new'), expectedPartnerId: previousId + 1n }],
      }),
    ),
  ).rejects.toBeInstanceOf(MigrationConflictError);
  expect(await catalog.partnerCount()).toBe(before);
  expect(await catalog.partnerMappingFor('coincidence', 'new')).toBeNull();
  expect(await catalog.partnerFor(previousId + 1n)).toBeNull();
  expect(await catalog.checkpointCount('coincidence')).toBe(0);
  expect(
    await catalog.checkpointDependenciesFor('coincidence', 'coincidence', 'coincidence'),
  ).toEqual([]);
  const next = await migrateResPartnerBatch(
    grant,
    partnerRequest(grant, 'coincidence', {
      scope: 'after',
      batchKey: 'after-coincidence',
      items: [partner('after')],
    }),
  );
  expect(next.mappings[0]?.partnerId).toBe(previousId + 2n);
});

test('concurrent requests serialize on source installation and converge on one partner', async () => {
  const item = partner('race');
  const requests = ['race-a', 'race-b'].map((scope) =>
    partnerRequest(grant, 'races', {
      scope,
      batchKey: scope,
      items: [item],
    }),
  );
  const before = await catalog.partnerCount();
  const [a, b] = await Promise.all(
    requests.map((request) => migrateResPartnerBatch(grant, request)),
  );
  expect(a.mappings[0]?.partnerId).toBe(b.mappings[0]?.partnerId);
  expect([a.mappings[0]?.created, b.mappings[0]?.created].sort()).toEqual([false, true]);
  expect(await catalog.partnerCount()).toBe(before + 1);
  expect(await catalog.checkpointCount('race-a')).toBe(1);
  expect(await catalog.checkpointCount('race-b')).toBe(1);
});

test('wide UTF-8 names and long exact source keys do not use the currency code limit', async () => {
  const id = '\u0001'.repeat(12_000) + '🐟';
  const name = '越南 🐟\n"\\'.repeat(1_000);
  const result = await migrateResPartnerBatch(
    grant,
    partnerRequest(grant, 'wide', {
      scope: 'wide',
      batchKey: 'wide',
      items: [partner(id, { sourceName: name })],
    }),
  );
  const target = result.mappings[0]?.partnerId;
  if (target === undefined) throw new Error('missing wide mapping');
  expect((await catalog.partnerFor(target))?.name).toBe(name);
  expect((await catalog.partnerFor(target))?.commercialPartnerId).toBe(target);
  expect(await catalog.partnerMappingFor('wide', id)).toEqual({ partnerId: target });
  expect(await catalog.partnerMappingFor('wide', id + 'x')).toBeNull();
});

test('bounded lookups retain long source keys amid more than 500 identities', async () => {
  const source = 'partner-lookup';
  const idA = '\u0001'.repeat(12_000) + 'A';
  const idB = '\u0001'.repeat(12_000) + 'B';
  const first = await migrateResPartnerBatch(
    grant,
    partnerRequest(grant, source, {
      scope: 'lookup-seed',
      batchKey: 'partner-lookup-seed',
      items: [partner(idA), partner(idB)],
    }),
  );
  const many = Array.from({ length: 1001 }, (_, index) => partner('filler-' + index));
  many[0] = partner(idA);
  many[500] = partner(idB);
  many.push(partner('blocked', { companyRef: 'company' }));
  const result = await migrateResPartnerBatch(
    grant,
    partnerRequest(grant, source, {
      scope: 'lookup-blocked',
      batchKey: 'partner-lookup-blocked',
      items: many,
    }),
  );
  expect(result.checkpoint).toBeNull();
  expect(await catalog.partnerMappingFor(source, idA)).toEqual({
    partnerId: first.mappings[0]?.partnerId,
  });
  expect(await catalog.partnerMappingFor(source, idB)).toEqual({
    partnerId: first.mappings[1]?.partnerId,
  });
  expect(await catalog.partnerMappingFor(source, 'filler-1')).toBeNull();
  const evidence = await catalog.evidenceDetailsFor('lookup-blocked');
  expect(evidence.every((row) => row.sourceRecordId === 'blocked')).toBe(true);
  expect(await catalog.checkpointCount('partner-lookup-seed')).toBe(1);
  expect(await catalog.checkpointCount('partner-lookup-blocked')).toBe(0);
}, 30_000);
