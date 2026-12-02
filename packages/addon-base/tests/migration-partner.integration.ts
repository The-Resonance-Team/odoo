import { afterAll, beforeAll, expect, test } from 'bun:test';
import { migrateResPartnerBatch } from '@odoo/addon-base';
import {
  createMigrationFixture,
  readMigrationCatalog,
  stopMigrationFixture,
  type FixtureGrant,
  type MigrationCatalog,
} from '@odoo/pkg-db/migration-fixture';

let grant: FixtureGrant;
let catalog: MigrationCatalog;

beforeAll(async () => {
  grant = await createMigrationFixture();
  catalog = readMigrationCatalog(grant);
}, 30_000);

afterAll(async () => {
  if (grant) await stopMigrationFixture(grant);
}, 30_000);

test('a root contact commits its generated self-reference, mapping and checkpoint together', async () => {
  const before = await catalog.partnerCount();
  const result = await migrateResPartnerBatch(grant, {
    source: {
      installation: 'partner-root',
      version: '20.0',
      addonProfile: 'base',
      scriptVersion: 'partner-tracer-1',
    },
    target: { mode: 'disposable-fixture', database: grant.database, runLabel: grant.runLabel },
    batch: {
      scope: 'root-scope',
      batchKey: 'root-batch',
      items: [
        {
          model: 'res.partner',
          recordId: 'P1',
          sourceName: 'Root Ẳngkor 🐟',
          sourceType: 'contact',
          sourceIsCompany: null,
          sourceActive: null,
          companyRef: null,
          parentRef: null,
          commercialRef: 'P1',
          countryRef: null,
          stateRef: null,
          industryRef: null,
          salespersonRef: null,
          deferred: [],
        },
      ],
    },
  });
  const mapping = await catalog.partnerMappingFor('partner-root', 'P1');
  expect(mapping?.partnerId).toBe(result.mappings[0]?.partnerId);
  expect(typeof mapping?.partnerId).toBe('bigint');
  expect(result.mappings[0]?.created).toBe(true);
  if (!mapping) throw new Error('partner mapping was not written');
  expect(await catalog.partnerFor(mapping.partnerId)).toEqual({
    name: 'Root Ẳngkor 🐟',
    type: 'contact',
    isCompany: null,
    active: null,
    companyId: null,
    parentId: null,
    commercialPartnerId: mapping.partnerId,
    countryId: null,
    regionId: null,
    industryId: null,
    salespersonId: null,
  });
  expect(await catalog.partnerCount()).toBe(before + 1);
  expect(result.checkpoint).toEqual({ scope: 'root-scope', batchKey: 'root-batch' });
  expect(
    await catalog.checkpointDependenciesFor('partner-root', 'root-scope', 'root-batch'),
  ).toEqual([{ sourceModel: 'res.partner', sourceRecordId: 'P1' }]);
});

test('explicit true isCompany and false active values are written without defaults', async () => {
  const item = {
    model: 'res.partner',
    recordId: 'BOOL',
    sourceName: 'Boolean contact',
    sourceType: 'contact',
    sourceIsCompany: true,
    sourceActive: false,
    companyRef: null,
    parentRef: null,
    commercialRef: 'BOOL',
    countryRef: null,
    stateRef: null,
    industryRef: null,
    salespersonRef: null,
    deferred: [],
  } as const;
  const result = await migrateResPartnerBatch(grant, {
    source: {
      installation: 'partner-bool',
      version: '20.0',
      addonProfile: 'base',
      scriptVersion: 'partner-tracer-1',
    },
    target: { mode: 'disposable-fixture', database: grant.database, runLabel: grant.runLabel },
    batch: { scope: 'partner-bool', batchKey: 'partner-bool', items: [item] },
  });
  const id = result.mappings[0]?.partnerId;
  if (id === undefined) throw new Error('missing boolean mapping');
  const row = await catalog.partnerFor(id);
  expect(row?.isCompany).toBe(true);
  expect(row?.active).toBe(false);
  expect(row?.commercialPartnerId).toBe(id);
});
