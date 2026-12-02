import { afterAll, beforeAll, expect, test } from 'bun:test';
import { migrateResPartnerBatch } from '@odoo/addon-base';
import {
  MigrationBatchChangedError,
  MigrationConflictError,
  MigrationVerificationRequiredError,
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

test('a later expected-id failure rolls back the generated row, mapping and checkpoint', async () => {
  const before = await catalog.partnerCount();
  await expect(
    migrateResPartnerBatch(
      grant,
      partnerRequest(grant, 'partner-rollback', {
        scope: 'rollback',
        batchKey: 'rollback',
        items: [partner('FIRST'), { ...partner('LATER'), expectedPartnerId: 5n }],
      }),
    ),
  ).rejects.toBeInstanceOf(MigrationConflictError);
  expect(await catalog.partnerCount()).toBe(before);
  expect(await catalog.partnerMappingFor('partner-rollback', 'FIRST')).toBeNull();
  expect(await catalog.partnerMappingFor('partner-rollback', 'LATER')).toBeNull();
  expect(await catalog.checkpointCount('rollback')).toBe(0);
  expect(
    await catalog.checkpointDependenciesFor('partner-rollback', 'rollback', 'rollback'),
  ).toEqual([]);
});

test('changed batch content and source or script versions require verification', async () => {
  const batch = { scope: 'versions', batchKey: 'versions', items: [partner('V')] };
  const request = partnerRequest(grant, 'versions', batch);
  const first = await migrateResPartnerBatch(grant, request);
  const id = first.mappings[0]?.partnerId;
  if (id === undefined) throw new Error('missing version mapping');
  await expect(
    migrateResPartnerBatch(grant, {
      ...request,
      batch: { ...batch, items: [{ ...partner('V'), expectedPartnerId: id }] },
    }),
  ).rejects.toBeInstanceOf(MigrationBatchChangedError);
  await expect(
    migrateResPartnerBatch(grant, {
      ...request,
      source: { ...request.source, version: 'different' },
      batch: { ...batch, scope: 'new-scope', batchKey: 'new-source-version' },
    }),
  ).rejects.toBeInstanceOf(MigrationVerificationRequiredError);
  await expect(
    migrateResPartnerBatch(grant, {
      ...request,
      source: { ...request.source, scriptVersion: 'different' },
      batch: { ...batch, batchKey: 'new-script-version' },
    }),
  ).rejects.toBeInstanceOf(MigrationVerificationRequiredError);
  expect(await catalog.partnerMappingFor('versions', 'V')).toEqual({ partnerId: id });
  expect(await catalog.checkpointCount('versions')).toBe(1);
  expect(await catalog.checkpointCount('new-source-version')).toBe(0);
  expect(await catalog.checkpointCount('new-script-version')).toBe(0);
});
