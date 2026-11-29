import { afterAll, beforeAll, expect, test } from 'bun:test';
import { migrateResCurrencyBatch } from '@odoo/addon-base';
import {
  MigrationBatchChangedError,
  MigrationVerificationRequiredError,
  type MigrationCurrencyBatch,
  type MigrationCurrencyItem,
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
});

afterAll(async () => {
  if (grant) await stopMigrationFixture(grant);
});

test('duplicate source identity with different code or symbol preserves evidence and blocks', async () => {
  const result = await migrateResCurrencyBatch(
    grant,
    curReq(grant, 'currency-basic', {
      scope: 'currency-dup',
      batchKey: 'currency-dup',
      items: [
        cur('DUPS', 'FIRST', '1'),
        cur('DUPS', 'SECOND', '1'),
        { ...cur('DUPSYM', 'THIRD', '2'), unresolvedSourceValue: 'exact-value' },
        { ...cur('DUPSYM', 'THIRD', '3') },
      ],
    }),
  );
  expect(result.checkpoint).toBeNull();
  expect(result.blockedScopes).toEqual(['currency-dup']);
  expect(await catalog.currencyMappingFor('currency-basic', 'DUPS')).toBeNull();
  expect(await catalog.currencyMappingFor('currency-basic', 'DUPSYM')).toBeNull();
  const evidence = (await catalog.evidenceFor('currency-dup')).map((row) => row.sourceValue);
  expect(evidence).toContain('FIRST');
  expect(evidence).toContain('SECOND');
  expect(evidence).toContain('2');
  expect(evidence).toContain('3');
  expect(evidence).toContain('exact-value');
});

test('changed content and versions require verification', async () => {
  const batch: MigrationCurrencyBatch = {
    scope: 'currency-version',
    batchKey: 'currency-version',
    items: [cur('V1', 'VER', 'v')],
  };
  await migrateResCurrencyBatch(grant, curReq(grant, 'currency-basic', batch));
  await expect(
    migrateResCurrencyBatch(
      grant,
      curReq(grant, 'currency-basic', {
        ...batch,
        items: [cur('V1', 'VER', 'v'), cur('V3', 'VER2', 'v')],
      }),
    ),
  ).rejects.toBeInstanceOf(MigrationBatchChangedError);
  expect(await catalog.currencyMappingFor('currency-basic', 'V3')).toBeNull();
  expect(await catalog.checkpointCount('currency-version')).toBe(1);
  await expect(
    migrateResCurrencyBatch(
      grant,
      curReq(grant, 'currency-basic', batch, { scriptVersion: 'currency-tracer-2' }),
    ),
  ).rejects.toBeInstanceOf(MigrationVerificationRequiredError);
  await expect(
    migrateResCurrencyBatch(
      grant,
      curReq(
        grant,
        'currency-basic',
        {
          scope: 'currency-new',
          batchKey: 'currency-new',
          items: [cur('V2', 'NEW', 'n')],
        },
        { version: '20.99' },
      ),
    ),
  ).rejects.toBeInstanceOf(MigrationVerificationRequiredError);
  expect(await catalog.currencyMappingFor('currency-basic', 'V2')).toBeNull();
});

test('a late currency identity invalidates only the checkpoints that claimed it', async () => {
  const source = {
    installation: 'currency-history',
    version: '20.0',
    addonProfile: 'base',
    scriptVersion: 'currency-tracer-1',
  };
  const q = await migrateResCurrencyBatch(
    grant,
    curReq(
      grant,
      'currency-history',
      {
        scope: 'currency-history-a',
        batchKey: 'currency-history-q',
        items: [cur('HQ', 'HQ', 'q')],
      },
      source,
    ),
  );
  const r = await migrateResCurrencyBatch(
    grant,
    curReq(
      grant,
      'currency-history',
      {
        scope: 'currency-history-a',
        batchKey: 'currency-history-r',
        items: [cur('HR', 'HR', 'r')],
      },
      source,
    ),
  );
  expect(q.checkpoint).not.toBeNull();
  expect(r.checkpoint).not.toBeNull();
  const late = await migrateResCurrencyBatch(
    grant,
    curReq(
      grant,
      'currency-history',
      {
        scope: 'currency-history-b',
        batchKey: 'currency-history-late',
        items: [{ ...cur('HQ', 'HQ', 'q'), unresolvedSourceValue: 'late-value' }],
      },
      source,
    ),
  );
  expect(late.checkpoint).toBeNull();
  expect(await catalog.checkpointCount('currency-history-q')).toBe(0);
  expect(await catalog.checkpointCount('currency-history-r')).toBe(1);
  expect(await catalog.blockedScopesFor('currency-history', 'res.currency', 'HQ')).toEqual([
    'currency-history-a',
    'currency-history-b',
  ]);
  const blocked = await migrateResCurrencyBatch(
    grant,
    curReq(
      grant,
      'currency-history',
      {
        scope: 'currency-history-a',
        batchKey: 'currency-history-after',
        items: [cur('HAFTER', 'HAFTER', 'h')],
      },
      source,
    ),
  );
  expect(blocked.checkpoint).toBeNull();
  expect(await catalog.currencyMappingFor('currency-history', 'HAFTER')).toBeNull();
  expect((await catalog.evidenceFor('currency-history-b')).map((row) => row.sourceValue)).toContain(
    'late-value',
  );
});

test('unresolved and conflicting values are exact and block before any write', async () => {
  const item: MigrationCurrencyItem = {
    ...cur('UNRES', 'UNRES', 'u'),
    unresolvedSourceValue: '  ',
  };
  const result = await migrateResCurrencyBatch(
    grant,
    curReq(grant, 'currency-basic', {
      scope: 'unresolved-scope',
      batchKey: 'unresolved-batch',
      items: [item],
    }),
  );
  expect(result.checkpoint).toBeNull();
  expect(result.blockedScopes).toEqual(['unresolved-scope']);
  expect(await catalog.currencyMappingFor('currency-basic', 'UNRES')).toBeNull();
  expect(await catalog.evidenceFor('unresolved-scope')).toEqual([{ sourceValue: '  ' }]);
});
