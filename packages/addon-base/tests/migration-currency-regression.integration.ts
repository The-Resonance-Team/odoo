import { afterAll, beforeAll, expect, test } from 'bun:test';
import { migrateResCurrencyBatch } from '@odoo/addon-base';
import { MigrationConflictError } from '@odoo/pkg-db/migration';
import {
  createMigrationFixture,
  readMigrationCatalog,
  stopMigrationFixture,
} from '@odoo/pkg-db/migration-fixture';
import type { FixtureGrant, MigrationCatalog } from '@odoo/pkg-db/migration-fixture';
import { cur, curReq } from './currency-helpers';

let grant: FixtureGrant;
let catalog: MigrationCatalog;

beforeAll(async () => {
  grant = await createMigrationFixture();
  catalog = readMigrationCatalog(grant);
}, 30_000);

test('concurrent installations quarantine a shared code instead of losing evidence', async () => {
  await Promise.all(
    Array.from({ length: 5 }, async (_, index) => {
      const code = `RACE-${index}`;
      const scopeA = `race-a-${index}`;
      const scopeB = `race-b-${index}`;
      const [left, right] = await Promise.all([
        migrateResCurrencyBatch(
          grant,
          curReq(grant, scopeA, {
            scope: scopeA,
            batchKey: scopeA,
            items: [cur('A', code, 'symbol-a')],
          }),
        ),
        migrateResCurrencyBatch(
          grant,
          curReq(grant, scopeB, {
            scope: scopeB,
            batchKey: scopeB,
            items: [cur('B', code, 'symbol-b')],
          }),
        ),
      ]);
      expect([left, right].filter((result) => result.checkpoint !== null)).toHaveLength(1);
      const blockedScope = left.checkpoint === null ? scopeA : scopeB;
      const blockedSymbol = left.checkpoint === null ? 'symbol-a' : 'symbol-b';
      expect(
        (await catalog.evidenceDetailsFor(blockedScope)).map((row) => row.sourceValue),
      ).toEqual(expect.arrayContaining([code, blockedSymbol]));
    }),
  );
}, 30_000);

afterAll(async () => {
  if (grant) await stopMigrationFixture(grant);
}, 30_000);

test.each(['code', 'symbol'] as const)(
  'a changed mapped currency %s cannot complete a new batch',
  async (field) => {
    const installation = `changed-${field}`;
    const code = `ORIGINAL-${field}`;
    const submitted = cur(
      'ID',
      field === 'code' ? 'NEW-CODE' : code,
      field === 'symbol' ? 'NEW-SYMBOL' : 'original symbol',
    );
    const original = await migrateResCurrencyBatch(
      grant,
      curReq(grant, installation, {
        scope: 'old-scope',
        batchKey: `old-${field}`,
        items: [cur('ID', code, 'original symbol')],
      }),
    );
    const result = await migrateResCurrencyBatch(
      grant,
      curReq(grant, installation, {
        scope: 'new-scope',
        batchKey: `new-${field}`,
        items: [submitted],
      }),
    );
    expect(result.checkpoint).toBeNull();
    expect(await catalog.checkpointCount(`old-${field}`)).toBe(0);
    expect(await catalog.checkpointCount(`new-${field}`)).toBe(0);
    if (!original.mappings[0]) throw new Error('original mapping missing');
    expect(await catalog.currencyMappingFor(installation, 'ID')).toEqual({
      currencyId: original.mappings[0].currencyId,
    });
    expect(await catalog.currencyFor(original.mappings[0].currencyId)).toEqual({
      code,
      symbol: 'original symbol',
    });
    const evidence = (await catalog.evidenceDetailsFor('new-scope')).filter(
      (row) => row.sourceInstallation === installation,
    );
    expect(evidence).toContainEqual({
      sourceInstallation: installation,
      sourceModel: 'res.currency',
      sourceRecordId: 'ID',
      sourceKind: field === 'code' ? 'currency-code' : 'currency-symbol',
      sourceValue: field === 'code' ? 'NEW-CODE' : 'NEW-SYMBOL',
    });
    expect(await catalog.blockedScopesFor(installation, 'res.currency', 'ID')).toEqual([
      'new-scope',
      'old-scope',
    ]);
  },
);

test('a changed mapped currency preserves the conflict and invalidates only its checkpoints', async () => {
  const original = await migrateResCurrencyBatch(
    grant,
    curReq(grant, 'changed-install', {
      scope: 'changed-original',
      batchKey: 'changed-original',
      items: [cur('A', 'OLD', 'old')],
    }),
  );
  const independent = await migrateResCurrencyBatch(
    grant,
    curReq(grant, 'changed-install', {
      scope: 'changed-original',
      batchKey: 'changed-independent',
      items: [cur('B', 'SAFE', 'safe')],
    }),
  );
  const id = original.mappings[0]?.currencyId;
  if (id === undefined) throw new Error('currency mapping missing');
  const result = await migrateResCurrencyBatch(
    grant,
    curReq(grant, 'changed-install', {
      scope: 'changed-new',
      batchKey: 'changed-new',
      items: [cur('A', 'NEW', 'new')],
    }),
  );
  expect(result.checkpoint).toBeNull();
  expect(result.blockedScopes).toEqual(['changed-new']);
  expect(await catalog.currencyFor(id)).toEqual({ code: 'OLD', symbol: 'old' });
  expect(await catalog.checkpointCount('changed-original')).toBe(0);
  expect(await catalog.checkpointCount('changed-independent')).toBe(1);
  expect(await catalog.currencyMappingFor('changed-install', 'B')).toEqual({
    currencyId: independent.mappings[0]?.currencyId,
  });
  expect(await catalog.blockedScopesFor('changed-install', 'res.currency', 'A')).toEqual([
    'changed-new',
    'changed-original',
  ]);
  const evidence = await catalog.evidenceDetailsFor('changed-new');
  expect(evidence).toContainEqual({
    sourceInstallation: 'changed-install',
    sourceModel: 'res.currency',
    sourceRecordId: 'A',
    sourceKind: 'currency-code',
    sourceValue: 'NEW',
  });
  expect(evidence).toContainEqual({
    sourceInstallation: 'changed-install',
    sourceModel: 'res.currency',
    sourceRecordId: 'A',
    sourceKind: 'currency-symbol',
    sourceValue: 'new',
  });
});

test('a code collision preserves the new source symbol without invalidating the owner', async () => {
  const owner = await migrateResCurrencyBatch(
    grant,
    curReq(grant, 'code-owner', {
      scope: 'code-owner',
      batchKey: 'code-owner',
      items: [cur('O', 'TAKEN', '$')],
    }),
  );
  const blocked = await migrateResCurrencyBatch(
    grant,
    curReq(grant, 'code-other', {
      scope: 'code-other',
      batchKey: 'code-other',
      items: [cur('O', 'TAKEN', 'other symbol')],
    }),
  );
  expect(blocked.checkpoint).toBeNull();
  expect(await catalog.currencyMappingFor('code-other', 'O')).toBeNull();
  expect(await catalog.checkpointCount('code-owner')).toBe(1);
  expect((await catalog.evidenceDetailsFor('code-other')).map((row) => row.sourceValue)).toContain(
    'other symbol',
  );
  if (!owner.mappings[0]) throw new Error('owner mapping missing');
  expect(await catalog.currencyFor(owner.mappings[0].currencyId)).toEqual({
    code: 'TAKEN',
    symbol: '$',
  });
});

test('equal code and symbol conflict values retain separate typed evidence', async () => {
  const owner = await migrateResCurrencyBatch(
    grant,
    curReq(grant, 'same-owner', {
      scope: 'same-owner',
      batchKey: 'same-owner',
      items: [cur('O', 'IDENTICAL', '$')],
    }),
  );
  const request = curReq(grant, 'same-other', {
    scope: 'same-other',
    batchKey: 'same-other',
    items: [cur('N', 'IDENTICAL', 'IDENTICAL')],
  });
  expect((await migrateResCurrencyBatch(grant, request)).checkpoint).toBeNull();
  expect((await migrateResCurrencyBatch(grant, request)).checkpoint).toBeNull();
  const evidence = await catalog.evidenceDetailsFor('same-other');
  expect(evidence).toHaveLength(3);
  expect(evidence).toContainEqual({
    sourceInstallation: 'same-other',
    sourceModel: 'res.currency',
    sourceRecordId: 'N',
    sourceKind: 'currency-code',
    sourceValue: 'IDENTICAL',
  });
  expect(evidence).toContainEqual({
    sourceInstallation: 'same-other',
    sourceModel: 'res.currency',
    sourceRecordId: 'N',
    sourceKind: 'currency-symbol',
    sourceValue: 'IDENTICAL',
  });
  expect(evidence).toContainEqual({
    sourceInstallation: 'same-other',
    sourceModel: 'res.currency',
    sourceRecordId: 'N',
    sourceKind: 'currency-conflict',
    sourceValue: '["IDENTICAL","IDENTICAL"]',
  });
  expect(await catalog.checkpointCount('same-owner')).toBe(1);
  expect(await catalog.currencyMappingFor('same-owner', 'O')).toEqual({
    currencyId: owner.mappings[0]?.currencyId,
  });
});

test('a predicted generated id cannot verify an identity created in the same batch', async () => {
  const fresh = await createMigrationFixture();
  try {
    const read = readMigrationCatalog(fresh);
    const seed = await migrateResCurrencyBatch(
      fresh,
      curReq(fresh, 'coincidence', {
        scope: 'seed',
        batchKey: 'seed',
        items: [cur('S', 'SEED', 's')],
      }),
    );
    if (!seed.mappings[0]) throw new Error('seed mapping missing');
    const expected = seed.mappings[0].currencyId + 1n;
    const item = cur('N', 'ROLLBACK', 'n');
    await expect(
      migrateResCurrencyBatch(
        fresh,
        curReq(fresh, 'coincidence', {
          scope: 'coincidence',
          batchKey: 'coincidence',
          items: [item, { ...item, expectedCurrencyId: expected }],
        }),
      ),
    ).rejects.toBeInstanceOf(MigrationConflictError);
    expect(await read.currencyMappingFor('coincidence', 'N')).toBeNull();
    expect(await read.currencyFor(expected)).toBeNull();
    expect(await read.checkpointCount('coincidence')).toBe(0);
    const reuse = await migrateResCurrencyBatch(
      fresh,
      curReq(fresh, 'other', {
        scope: 'other',
        batchKey: 'other',
        items: [cur('N2', 'ROLLBACK', 'n')],
      }),
    );
    expect(reuse.checkpoint).not.toBeNull();
    // PostgreSQL sequences are not rolled back; this proves the first item
    // consumed the predicted ID before the second item was refused.
    expect(reuse.mappings[0]?.currencyId).toBe(expected + 1n);
  } finally {
    await stopMigrationFixture(fresh);
  }
}, 60_000);
