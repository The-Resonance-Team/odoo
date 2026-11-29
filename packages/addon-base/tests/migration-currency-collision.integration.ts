import { afterAll, beforeAll, expect, test } from 'bun:test';
import { migrateResCurrencyBatch } from '@odoo/addon-base';
import { MigrationValidationError } from '@odoo/pkg-db/migration';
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

afterAll(async () => {
  if (grant) await stopMigrationFixture(grant);
}, 30_000);

test.each(['code', 'symbol'] as const)(
  'a blank changed %s is preserved as typed evidence',
  async (field) => {
    const installation = `blank-${field}`;
    const code = `ORIGINAL-${field}`;
    const first = await migrateResCurrencyBatch(
      grant,
      curReq(grant, installation, {
        scope: `${installation}-old`,
        batchKey: `${installation}-old`,
        items: [cur('A', code, 'original')],
      }),
    );
    const changed = cur('A', field === 'code' ? '  ' : code, field === 'symbol' ? '' : 'original');
    const result = await migrateResCurrencyBatch(
      grant,
      curReq(grant, installation, {
        scope: `${installation}-new`,
        batchKey: `${installation}-new`,
        items: [changed],
      }),
    );
    expect(result.checkpoint).toBeNull();
    expect(result.blockedScopes).toEqual([`${installation}-new`]);
    expect(await catalog.checkpointCount(`${installation}-old`)).toBe(0);
    expect(await catalog.checkpointCount(`${installation}-new`)).toBe(0);
    if (!first.mappings[0]) throw new Error('currency mapping missing');
    expect(await catalog.currencyMappingFor(installation, 'A')).toEqual({
      currencyId: first.mappings[0].currencyId,
    });
    expect(await catalog.currencyFor(first.mappings[0].currencyId)).toEqual({
      code,
      symbol: 'original',
    });
    const evidence = await catalog.evidenceDetailsFor(`${installation}-new`);
    expect(evidence).toContainEqual({
      sourceInstallation: installation,
      sourceModel: 'res.currency',
      sourceRecordId: 'A',
      sourceKind: field === 'code' ? 'currency-code' : 'currency-symbol',
      sourceValue: field === 'code' ? '  ' : '',
    });
    const pair = evidence.find((row) => row.sourceKind === 'currency-conflict');
    if (!pair) throw new Error('paired currency evidence missing');
    expect([pair.sourceInstallation, pair.sourceModel, pair.sourceRecordId]).toEqual([
      installation,
      'res.currency',
      'A',
    ]);
    expect(JSON.parse(pair.sourceValue)).toEqual([changed.sourceCode, changed.sourceSymbol]);
  },
);

test.each([
  { label: 'empty-code', code: '', symbol: '$' },
  { label: 'space-code', code: '  ', symbol: '$' },
  { label: 'empty-symbol', code: 'BLANK-SYMBOL', symbol: '' },
  { label: 'space-symbol', code: 'SPACE-SYMBOL', symbol: ' \t' },
  { label: 'both', code: '\t', symbol: '' },
  { label: 'special', code: 'Q"\\\n💱', symbol: '' },
])('a new currency with blank input is quarantined %#', async ({ label, code, symbol }) => {
  const scope = `blank-create-${label}`;
  const seed = await migrateResCurrencyBatch(
    grant,
    curReq(grant, `blank-seed-${label}`, {
      scope: `blank-seed-${label}`,
      batchKey: `blank-seed-${label}`,
      items: [cur('SEED', `BLANK-SEED-${label}`, 's')],
    }),
  );
  if (!seed.mappings[0]) throw new Error('seed currency missing');
  const nextId = seed.mappings[0].currencyId + 1n;
  const request = curReq(grant, scope, {
    scope,
    batchKey: scope,
    items: [cur('A', code, symbol), cur('A', code, symbol)],
  });
  const result = await migrateResCurrencyBatch(grant, request);
  expect(result.checkpoint).toBeNull();
  expect(result.blockedScopes).toEqual([scope]);
  expect(result.mappings).toEqual([]);
  expect(await catalog.currencyMappingFor(scope, 'A')).toBeNull();
  expect(await catalog.currencyFor(nextId)).toBeNull();
  expect(await catalog.checkpointCount(scope)).toBe(0);
  const evidence = await catalog.evidenceDetailsFor(scope);
  expect(evidence).toHaveLength(3);
  expect(evidence).toContainEqual({
    sourceInstallation: scope,
    sourceModel: 'res.currency',
    sourceRecordId: 'A',
    sourceKind: 'currency-code',
    sourceValue: code,
  });
  expect(evidence).toContainEqual({
    sourceInstallation: scope,
    sourceModel: 'res.currency',
    sourceRecordId: 'A',
    sourceKind: 'currency-symbol',
    sourceValue: symbol,
  });
  const pair = evidence.find((row) => row.sourceKind === 'currency-conflict');
  if (!pair) throw new Error('paired currency evidence missing');
  expect([pair.sourceInstallation, pair.sourceModel, pair.sourceRecordId]).toEqual([
    scope,
    'res.currency',
    'A',
  ]);
  expect(JSON.parse(pair.sourceValue)).toEqual([code, symbol]);
  expect((await migrateResCurrencyBatch(grant, request)).checkpoint).toBeNull();
  expect(await catalog.currencyFor(nextId)).toBeNull();
  const replay = await catalog.evidenceDetailsFor(scope);
  expect(replay).toHaveLength(3);
  expect(replay).toEqual(expect.arrayContaining(evidence));
  expect(await catalog.blockedScopesFor(scope, 'res.currency', 'A')).toEqual([scope]);
});

test('an unrepresentable currency symbol is refused before a write', async () => {
  const invalid = 'private-fragment\0value';
  const error = await migrateResCurrencyBatch(
    grant,
    curReq(grant, 'invalid-symbol', {
      scope: 'invalid-symbol',
      batchKey: 'invalid-symbol',
      items: [cur('A', 'INVALID-SYMBOL', invalid)],
    }),
  ).then(
    () => null,
    (failure: unknown) => failure,
  );
  expect(error).toBeInstanceOf(MigrationValidationError);
  expect(String(error)).not.toContain('private-fragment');
  expect(await catalog.currencyMappingFor('invalid-symbol', 'A')).toBeNull();
  expect(await catalog.checkpointCount('invalid-symbol')).toBe(0);
});

test('changed content on a completed batch retains evidence instead of losing it to the hash check', async () => {
  const original = cur('A', 'REPLAY', 'original');
  const batch = { scope: 'replay', batchKey: 'replay', items: [original] };
  const first = await migrateResCurrencyBatch(grant, curReq(grant, 'replay-install', batch));
  const changed = await migrateResCurrencyBatch(
    grant,
    curReq(grant, 'replay-install', { ...batch, items: [cur('A', 'REPLAY', 'changed')] }),
  );
  expect(changed.checkpoint).toBeNull();
  expect(await catalog.checkpointCount('replay')).toBe(0);
  expect(await catalog.currencyMappingFor('replay-install', 'A')).toEqual({
    currencyId: first.mappings[0]?.currencyId,
  });
  if (!first.mappings[0]) throw new Error('currency mapping missing');
  expect(await catalog.currencyFor(first.mappings[0].currencyId)).toEqual({
    code: 'REPLAY',
    symbol: 'original',
  });
  expect(await catalog.evidenceDetailsFor('replay')).toContainEqual({
    sourceInstallation: 'replay-install',
    sourceModel: 'res.currency',
    sourceRecordId: 'A',
    sourceKind: 'currency-symbol',
    sourceValue: 'changed',
  });
});

test('a colliding new identity does not quarantine an unchanged existing owner', async () => {
  const owner = cur('OWNER', 'LOCKED', 'owner symbol');
  const first = await migrateResCurrencyBatch(
    grant,
    curReq(grant, 'batch-owner', {
      scope: 'owner-scope',
      batchKey: 'owner-checkpoint',
      items: [owner],
    }),
  );
  const result = await migrateResCurrencyBatch(
    grant,
    curReq(grant, 'batch-owner', {
      scope: 'collision-batch',
      batchKey: 'collision-batch',
      items: [owner, cur('NEW', 'LOCKED', 'new symbol')],
    }),
  );
  expect(result.checkpoint).toBeNull();
  expect(await catalog.checkpointCount('owner-checkpoint')).toBe(1);
  expect(await catalog.blockedScopesFor('batch-owner', 'res.currency', 'OWNER')).toEqual([]);
  expect(await catalog.blockedScopesFor('batch-owner', 'res.currency', 'NEW')).toEqual([
    'collision-batch',
  ]);
  expect(await catalog.currencyMappingFor('batch-owner', 'OWNER')).toEqual({
    currencyId: first.mappings[0]?.currencyId,
  });
  expect(await catalog.currencyMappingFor('batch-owner', 'NEW')).toBeNull();
  const evidence = await catalog.evidenceDetailsFor('collision-batch');
  expect(evidence.map((row) => row.sourceRecordId)).toEqual(['NEW', 'NEW', 'NEW']);
  expect(evidence.map((row) => row.sourceValue)).toEqual(
    expect.arrayContaining(['LOCKED', 'new symbol']),
  );
});

test('two new identities proposing one code retain both typed code and symbol values', async () => {
  const result = await migrateResCurrencyBatch(
    grant,
    curReq(grant, 'batch-new', {
      scope: 'new-conflicts',
      batchKey: 'new-conflicts',
      items: [cur('A', 'SHARED', 'first'), cur('B', 'SHARED', 'second')],
    }),
  );
  expect(result.checkpoint).toBeNull();
  expect(await catalog.currencyMappingFor('batch-new', 'A')).toBeNull();
  expect(await catalog.currencyMappingFor('batch-new', 'B')).toBeNull();
  const evidence = await catalog.evidenceDetailsFor('new-conflicts');
  expect(evidence).toHaveLength(6);
  for (const [recordId, symbol] of [
    ['A', 'first'],
    ['B', 'second'],
  ]) {
    expect(evidence).toContainEqual({
      sourceInstallation: 'batch-new',
      sourceModel: 'res.currency',
      sourceRecordId: recordId,
      sourceKind: 'currency-code',
      sourceValue: 'SHARED',
    });
    expect(evidence).toContainEqual({
      sourceInstallation: 'batch-new',
      sourceModel: 'res.currency',
      sourceRecordId: recordId,
      sourceKind: 'currency-symbol',
      sourceValue: symbol,
    });
    const pair = evidence.find(
      (row) => row.sourceRecordId === recordId && row.sourceKind === 'currency-conflict',
    );
    if (!pair) throw new Error('paired currency evidence missing');
    expect(JSON.parse(pair.sourceValue)).toEqual(['SHARED', symbol]);
  }
});
