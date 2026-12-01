import { afterAll, beforeAll, expect, test } from 'bun:test';
import { migrateResPartnerBatch } from '@odoo/addon-base';
import type { MigrationPartnerItem } from '@odoo/pkg-db/migration';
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

test('unsupported scalars and all seven references retain exact typed values', async () => {
  const cases: Array<[string, Partial<MigrationPartnerItem>, string, unknown]> = [
    ['name-null', { sourceName: null }, 'sourceName', null],
    ['name-blank', { sourceName: ' \t' }, 'sourceName', ' \t'],
    ['type-null', { sourceType: null }, 'sourceType', null],
    ['type-other', { sourceType: 'delivery' }, 'sourceType', 'delivery'],
    ['company', { companyRef: 'company-🐟' }, 'companyRef', 'company-🐟'],
    ['parent', { parentRef: '' }, 'parentRef', ''],
    ['commercial-null', { commercialRef: null }, 'commercialRef', null],
    ['commercial-other', { commercialRef: 'other' }, 'commercialRef', 'other'],
    ['country', { countryRef: 'country' }, 'countryRef', 'country'],
    ['state', { stateRef: 'state' }, 'stateRef', 'state'],
    ['industry', { industryRef: 'industry' }, 'industryRef', 'industry'],
    ['salesperson', { salespersonRef: 'salesperson' }, 'salespersonRef', 'salesperson'],
  ];
  await cases.reduce(async (previous, [label, overrides, field, value]) => {
    await previous;
    const item = partner('identity', overrides);
    const scope = 'unsupported-' + label;
    const result = await migrateResPartnerBatch(
      grant,
      partnerRequest(grant, scope, {
        scope,
        batchKey: scope,
        items: [item],
      }),
    );
    expect(result.checkpoint).toBeNull();
    expect(await catalog.partnerMappingFor(scope, 'identity')).toBeNull();
    const evidence = await catalog.evidenceDetailsFor(scope);
    const kind = field.startsWith('source') ? 'partner-scalar' : 'partner-reference';
    expect(
      evidence.some(
        (row) => row.sourceKind === kind && row.sourceValue === JSON.stringify([field, value]),
      ),
    ).toBe(true);
    expect(
      evidence.some(
        (row) => row.sourceKind === 'partner-item' && row.sourceValue === JSON.stringify(item),
      ),
    ).toBe(true);
    expect(await catalog.checkpointCount(scope)).toBe(0);
  }, Promise.resolve());
}, 30_000);

test('deferred encodings and paired item variants retain order, duplicates and exact raw text', async () => {
  const first = partner('PAIR', {
    deferred: [
      { field: 'note', encoding: 'json-text', raw: ' {"value":"\\u0061\\n"} ' },
      { field: 'blob', encoding: 'base64-bytes', raw: 'AAH/' },
      { field: 'blob', encoding: 'base64-bytes', raw: 'AAH/' },
    ],
  });
  const second = partner('PAIR', {
    deferred: [
      { field: 'note', encoding: 'json-text', raw: '"other\\n🐟"' },
      { field: 'blob', encoding: 'base64-bytes', raw: 'AQ' },
    ],
  });
  const scope = 'partner-pairs';
  const result = await migrateResPartnerBatch(
    grant,
    partnerRequest(grant, scope, {
      scope,
      batchKey: scope,
      items: [first, second],
    }),
  );
  expect(result.checkpoint).toBeNull();
  expect(await catalog.partnerMappingFor(scope, 'PAIR')).toBeNull();
  const evidence = await catalog.evidenceDetailsFor(scope);
  const snapshots = evidence
    .filter((row) => row.sourceKind === 'partner-item')
    .map((row) => row.sourceValue);
  expect(snapshots.sort()).toEqual([JSON.stringify(first), JSON.stringify(second)].sort());
  for (const item of [first, second]) {
    for (const { field, encoding, raw } of item.deferred) {
      expect(
        evidence.some(
          (row) =>
            row.sourceKind === 'partner-deferred' &&
            row.sourceValue === JSON.stringify([field, encoding, raw]),
        ),
      ).toBe(true);
    }
  }
  expect(
    JSON.parse(snapshots.find((value) => value === JSON.stringify(first)) ?? '{}').deferred,
  ).toEqual(first.deferred);
});

test.each(['same', 'cross'] as const)(
  'quarantined identity retains new whole-item evidence on %s-scope replay without attaching unrelated identities',
  async (mode) => {
    const installation = 'quarantine-' + mode;
    const original = 'quarantine-origin-' + mode;
    const replay = mode === 'same' ? original : 'quarantine-cross-' + mode;
    const first = partner('A', { sourceName: ' ' });
    const next = partner('A', { sourceName: ' \nchanged', sourceActive: null });
    await migrateResPartnerBatch(
      grant,
      partnerRequest(grant, installation, {
        scope: original,
        batchKey: original,
        items: [first],
      }),
    );
    const result = await migrateResPartnerBatch(
      grant,
      partnerRequest(grant, installation, {
        scope: replay,
        batchKey: 'replay-' + mode,
        items: [next, partner('INDEPENDENT')],
      }),
    );
    expect(result.checkpoint).toBeNull();
    const rows = await catalog.evidenceDetailsFor(replay);
    expect(
      rows.some(
        (row) =>
          row.sourceRecordId === 'A' &&
          row.sourceKind === 'partner-item' &&
          row.sourceValue === JSON.stringify(next),
      ),
    ).toBe(true);
    expect(rows.some((row) => row.sourceRecordId === 'INDEPENDENT')).toBe(false);
    expect(await catalog.blockedScopesFor(installation, 'res.partner', 'INDEPENDENT')).toEqual([]);
    expect(await catalog.partnerMappingFor(installation, 'INDEPENDENT')).toBeNull();
  },
);

test('late evidence invalidates only checkpoints that claim the changed partner', async () => {
  const installation = 'partner-late';
  const scope = 'partner-late-shared';
  const a = await migrateResPartnerBatch(
    grant,
    partnerRequest(grant, installation, {
      scope,
      batchKey: 'late-a',
      items: [partner('A')],
    }),
  );
  const b = await migrateResPartnerBatch(
    grant,
    partnerRequest(grant, installation, {
      scope,
      batchKey: 'late-b',
      items: [partner('B')],
    }),
  );
  const idA = a.mappings[0]?.partnerId;
  const idB = b.mappings[0]?.partnerId;
  if (idA === undefined || idB === undefined) throw new Error('missing seed mapping');
  const changed = partner('A', { sourceName: 'changed', sourceActive: null });
  const late = await migrateResPartnerBatch(
    grant,
    partnerRequest(grant, installation, {
      scope: 'late-new',
      batchKey: 'late-new',
      items: [changed],
    }),
  );
  expect(late.checkpoint).toBeNull();
  expect(await catalog.checkpointCount('late-a')).toBe(0);
  expect(await catalog.checkpointCount('late-b')).toBe(1);
  expect(await catalog.partnerMappingFor(installation, 'A')).toEqual({ partnerId: idA });
  expect(await catalog.partnerMappingFor(installation, 'B')).toEqual({ partnerId: idB });
  expect((await catalog.partnerFor(idA))?.name).toBe('Synthetic contact');
  expect((await catalog.partnerFor(idA))?.active).toBe(true);
  expect(
    (await catalog.evidenceDetailsFor('late-new')).some(
      (row) => row.sourceKind === 'partner-item' && row.sourceValue === JSON.stringify(changed),
    ),
  ).toBe(true);
  expect(await catalog.blockedScopesFor(installation, 'res.partner', 'B')).toEqual([]);
});

test('a conflicting item preserves its supplied expected BigInt with the whole source snapshot', async () => {
  const source = 'partner-evidence-expected';
  const seed = await migrateResPartnerBatch(
    grant,
    partnerRequest(grant, source, {
      scope: 'expected-seed',
      batchKey: 'expected-seed',
      items: [partner('A')],
    }),
  );
  const id = seed.mappings[0]?.partnerId;
  if (id === undefined) throw new Error('missing seed');
  const item = partner('A', { sourceName: 'different', expectedPartnerId: id + 1n });
  const result = await migrateResPartnerBatch(
    grant,
    partnerRequest(grant, source, {
      scope: 'expected-evidence',
      batchKey: 'expected-evidence',
      items: [item],
    }),
  );
  expect(result.checkpoint).toBeNull();
  const rows = await catalog.evidenceDetailsFor('expected-evidence');
  const snapshot = rows.find((row) => row.sourceKind === 'partner-item');
  if (!snapshot) throw new Error('missing item evidence');
  expect(JSON.parse(snapshot.sourceValue)).toEqual({
    ...partner('A', { sourceName: 'different' }),
    expectedPartnerId: { type: 'bigint', value: (id + 1n).toString() },
  });
  expect(await catalog.checkpointCount('expected-seed')).toBe(0);
});

test('wide escaped deferred text is preserved without normalization', async () => {
  const raw = JSON.stringify('越南🐟\n"\\'.repeat(2_000));
  const item = partner('WIDE', { deferred: [{ field: 'wide', encoding: 'json-text', raw }] });
  const result = await migrateResPartnerBatch(
    grant,
    partnerRequest(grant, 'wide-evidence', {
      scope: 'wide-evidence',
      batchKey: 'wide-evidence',
      items: [item],
    }),
  );
  expect(result.checkpoint).toBeNull();
  const rows = await catalog.evidenceDetailsFor('wide-evidence');
  expect(
    rows.some(
      (row) =>
        row.sourceKind === 'partner-deferred' &&
        row.sourceValue === JSON.stringify(['wide', 'json-text', raw]),
    ),
  ).toBe(true);
  expect(
    rows.some(
      (row) => row.sourceKind === 'partner-item' && row.sourceValue === JSON.stringify(item),
    ),
  ).toBe(true);
});

test('conflicting proposals retain every expected-id association for the same source values', async () => {
  const first = partner('A', { expectedPartnerId: 101n });
  const second = partner('A', { expectedPartnerId: 202n });
  const third = partner('A', { sourceName: 'other proposal' });
  const scope = 'paired-expected';
  const result = await migrateResPartnerBatch(
    grant,
    partnerRequest(grant, scope, {
      scope,
      batchKey: scope,
      items: [first, second, third],
    }),
  );
  expect(result.checkpoint).toBeNull();
  const rows = await catalog.evidenceDetailsFor(scope);
  const snapshots = rows
    .filter((row) => row.sourceKind === 'partner-item')
    .map((row) => JSON.parse(row.sourceValue));
  expect(snapshots).toHaveLength(3);
  expect(snapshots.some((item) => item.expectedPartnerId?.value === '101')).toBe(true);
  expect(snapshots.some((item) => item.expectedPartnerId?.value === '202')).toBe(true);
  expect(snapshots.some((item) => item.sourceName === 'other proposal')).toBe(true);
});
