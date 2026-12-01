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

test.each(['same', 'cross'] as const)(
  'quarantined identity replays retain new pairs in the %s scope',
  async (kind) => {
    const installation = 'replay-' + kind;
    const originalScope = 'replay-origin-' + kind;
    const replayScope = kind === 'same' ? originalScope : 'replay-cross-' + kind;
    const claimedCode = 'REPLAY-CLAIM-' + kind;
    const newCode = 'REPLAY-NEW-' + kind;
    await migrateResCurrencyBatch(
      grant,
      curReq(grant, 'replay-owner-' + kind, {
        scope: 'replay-owner-' + kind,
        batchKey: 'replay-owner-' + kind,
        items: [cur('OWNER', claimedCode, 'owner')],
      }),
    );
    const independent = await migrateResCurrencyBatch(
      grant,
      curReq(grant, installation, {
        scope: 'replay-independent-' + kind,
        batchKey: 'replay-independent-' + kind,
        items: [cur('KEEP', 'REPLAY-KEEP-' + kind, 'keep')],
      }),
    );
    const first = await migrateResCurrencyBatch(
      grant,
      curReq(grant, installation, {
        scope: originalScope,
        batchKey: originalScope,
        items: [cur('A', claimedCode, '$')],
      }),
    );
    expect(first.checkpoint).toBeNull();
    const request = curReq(grant, installation, {
      scope: replayScope,
      batchKey: 'replay-next-' + kind,
      items: [
        cur('A', newCode, 'CA$'),
        cur('A', newCode, 'CA$'),
        cur('FRESH', 'REPLAY-FRESH-' + kind, 'fresh'),
      ],
    });
    expect((await migrateResCurrencyBatch(grant, request)).checkpoint).toBeNull();
    const evidence = await catalog.evidenceDetailsFor(replayScope);
    const submitted = [
      ['currency-code', newCode],
      ['currency-symbol', 'CA$'],
      ['currency-conflict', JSON.stringify([newCode, 'CA$'])],
    ];
    expect(
      submitted.every(
        ([sourceKind, sourceValue]) =>
          evidence.filter(
            (row) =>
              row.sourceInstallation === installation &&
              row.sourceModel === 'res.currency' &&
              row.sourceRecordId === 'A' &&
              row.sourceKind === sourceKind &&
              row.sourceValue === sourceValue,
          ).length === 1,
      ),
    ).toBe(true);
    expect(evidence.some((row) => row.sourceRecordId === 'FRESH')).toBe(false);
    expect(await catalog.blockedScopesFor(installation, 'res.currency', 'FRESH')).toEqual([]);
    expect(await catalog.currencyMappingFor(installation, 'FRESH')).toBeNull();
    expect(await catalog.checkpointCount('replay-next-' + kind)).toBe(0);
    expect((await migrateResCurrencyBatch(grant, request)).checkpoint).toBeNull();
    expect((await catalog.evidenceDetailsFor(replayScope)).length).toBe(evidence.length);

    const identicalScope = 'replay-identical-' + kind;
    expect(
      (
        await migrateResCurrencyBatch(
          grant,
          curReq(grant, installation, {
            scope: identicalScope,
            batchKey: identicalScope,
            items: [cur('A', newCode, 'CA$')],
          }),
        )
      ).checkpoint,
    ).toBeNull();
    const identical = await catalog.evidenceDetailsFor(identicalScope);
    expect(identical.length).toBe(3);
    expect(
      submitted.every(([sourceKind, sourceValue]) =>
        identical.some(
          (row) =>
            row.sourceInstallation === installation &&
            row.sourceModel === 'res.currency' &&
            row.sourceRecordId === 'A' &&
            row.sourceKind === sourceKind &&
            row.sourceValue === sourceValue,
        ),
      ),
    ).toBe(true);
    expect(await catalog.blockedScopesFor(installation, 'res.currency', 'A')).toEqual(
      [...new Set([originalScope, replayScope, identicalScope])].sort(),
    );
    const scopeOnly = await migrateResCurrencyBatch(
      grant,
      curReq(grant, installation, {
        scope: originalScope,
        batchKey: 'scope-only-' + kind,
        items: [cur('SOLO', 'REPLAY-SOLO-' + kind, 'solo')],
      }),
    );
    expect(scopeOnly.checkpoint).toBeNull();
    expect(
      (await catalog.evidenceDetailsFor(originalScope)).some(
        (row) => row.sourceRecordId === 'SOLO',
      ),
    ).toBe(false);
    expect(await catalog.blockedScopesFor(installation, 'res.currency', 'SOLO')).toEqual([]);
    expect(await catalog.currencyMappingFor(installation, 'SOLO')).toBeNull();
    expect(await catalog.checkpointCount('replay-independent-' + kind)).toBe(1);
    expect(await catalog.checkpointCount('replay-owner-' + kind)).toBe(1);
    expect(await catalog.currencyMappingFor(installation, 'KEEP')).toEqual({
      currencyId: independent.mappings[0]?.currencyId,
    });
  },
  30_000,
);

test('wide escaped replays retain each quarantined identity without implicating other items', async () => {
  const installation = 'replay-escaped';
  const seed = await migrateResCurrencyBatch(
    grant,
    curReq(grant, installation, {
      scope: 'escaped-seed',
      batchKey: 'escaped-seed',
      items: [
        { ...cur('A', 'ESC-SEED-A', 'a'), unresolvedSourceValue: 'seed-a' },
        { ...cur('B', 'ESC-SEED-B', 'b'), unresolvedSourceValue: 'seed-b' },
      ],
    }),
  );
  expect(seed.checkpoint).toBeNull();
  const pairs = [
    { id: 'A', code: '\u0001'.repeat(12_000) + 'A', symbol: '"\\\n' },
    { id: 'B', code: '\u0001'.repeat(12_000) + 'B', symbol: ' ' },
  ];
  expect(Buffer.byteLength(JSON.stringify([pairs[0]?.code, pairs[0]?.symbol]))).toBeGreaterThan(
    60_000,
  );
  const request = curReq(grant, installation, {
    scope: 'escaped-replay',
    batchKey: 'escaped-replay',
    items: [
      ...pairs.map(({ id, code, symbol }) => cur(id, code, symbol)),
      cur('FRESH', 'ESC-FRESH', 'f'),
    ],
  });
  expect((await migrateResCurrencyBatch(grant, request).catch(() => null))?.checkpoint).toBeNull();
  const evidence = await catalog.evidenceDetailsFor('escaped-replay');
  expect(evidence.length).toBe(6);
  await Promise.all(
    pairs.map(async ({ id, code, symbol }) => {
      expect(
        [
          ['currency-code', code],
          ['currency-symbol', symbol],
          ['currency-conflict', JSON.stringify([code, symbol])],
        ].every(
          ([sourceKind, sourceValue]) =>
            evidence.filter(
              (row) =>
                row.sourceInstallation === installation &&
                row.sourceModel === 'res.currency' &&
                row.sourceRecordId === id &&
                row.sourceKind === sourceKind &&
                row.sourceValue === sourceValue,
            ).length === 1,
        ),
      ).toBe(true);
      expect(await catalog.blockedScopesFor(installation, 'res.currency', id)).toEqual([
        'escaped-replay',
        'escaped-seed',
      ]);
    }),
  );
  expect(evidence.some((row) => row.sourceRecordId === 'FRESH')).toBe(false);
  expect(await catalog.blockedScopesFor(installation, 'res.currency', 'FRESH')).toEqual([]);
  expect(await catalog.currencyMappingFor(installation, 'FRESH')).toBeNull();
  expect(await catalog.checkpointCount('escaped-replay')).toBe(0);
  expect((await migrateResCurrencyBatch(grant, request).catch(() => null))?.checkpoint).toBeNull();
  expect((await catalog.evidenceDetailsFor('escaped-replay')).length).toBe(6);
}, 30_000);

test('a wide nonblank new code is retained as evidence without creating a currency', async () => {
  const control = await migrateResCurrencyBatch(
    grant,
    curReq(grant, 'wide-control', {
      scope: 'wide-control',
      batchKey: 'wide-control',
      items: [cur('CONTROL', 'WIDE-CONTROL', '$')],
    }),
  );
  if (!control.mappings[0]) throw new Error('control currency missing');
  const nextId = control.mappings[0].currencyId + 1n;
  expect(control.checkpoint).toEqual({ scope: 'wide-control', batchKey: 'wide-control' });
  expect(await catalog.currencyFor(control.mappings[0].currencyId)).toEqual({
    code: 'WIDE-CONTROL',
    symbol: '$',
  });
  const code = wideCode('noncompressible-code');
  const request = curReq(grant, 'wide-source', {
    scope: 'wide-scope',
    batchKey: 'wide-batch',
    items: [cur('WIDE', code, '$')],
  });
  const result = await migrateResCurrencyBatch(grant, request).catch(() => null);
  const evidence = await catalog.evidenceDetailsFor('wide-scope');
  expect(evidence.length).toBe(3);
  expect(
    evidence.every(
      (row) =>
        row.sourceInstallation === 'wide-source' &&
        row.sourceModel === 'res.currency' &&
        row.sourceRecordId === 'WIDE',
    ) &&
      evidence.some((row) => row.sourceKind === 'currency-code' && row.sourceValue === code) &&
      evidence.some((row) => row.sourceKind === 'currency-symbol' && row.sourceValue === '$') &&
      evidence.some(
        (row) =>
          row.sourceKind === 'currency-conflict' && row.sourceValue === JSON.stringify([code, '$']),
      ),
  ).toBe(true);
  if (!result) throw new Error('wide currency failed instead of being quarantined');
  expect(result.checkpoint).toBeNull();
  expect(result.blockedScopes).toEqual(['wide-scope']);
  expect(result.mappings).toEqual([]);
  expect(await catalog.currencyMappingFor('wide-source', 'WIDE')).toBeNull();
  expect(await catalog.currencyFor(nextId)).toBeNull();
  expect(await catalog.checkpointCount('wide-batch')).toBe(0);
  expect(await catalog.blockedScopesFor('wide-source', 'res.currency', 'WIDE')).toEqual([
    'wide-scope',
  ]);
  expect((await migrateResCurrencyBatch(grant, request).catch(() => null))?.checkpoint).toBeNull();
  const replay = await catalog.evidenceDetailsFor('wide-scope');
  expect(replay.length).toBe(3);
  expect(
    replay.every((row) =>
      evidence.some(
        (original) =>
          original.sourceInstallation === row.sourceInstallation &&
          original.sourceModel === row.sourceModel &&
          original.sourceRecordId === row.sourceRecordId &&
          original.sourceKind === row.sourceKind &&
          original.sourceValue === row.sourceValue,
      ),
    ),
  ).toBe(true);
  expect(await catalog.checkpointCount('wide-control')).toBe(1);
}, 30_000);
