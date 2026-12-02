import { expect, test } from 'bun:test';
import { CATALOG_QUERY_SET, compareSchemas, parseTargets } from '../../src/comparison';
import { makeColumn, pair, snap } from './synthetic';

type Column = {
  schema: string;
  table: string;
  name: string;
  dataType: string;
  notNull: boolean;
};

function column(table: string, name: string, dataType: string, notNull = false): Column {
  return { schema: 'public', table, name, dataType, notNull };
}

function snapshot(
  prefix: string,
  tables: ReadonlyArray<readonly [string, string]>,
  columns: ReadonlyArray<Column>,
  version: string,
) {
  return {
    serverVersion: version,
    database: `${prefix}_fixture`,
    querySet: CATALOG_QUERY_SET,
    tables: tables.map(([name, kind]) => ({ schema: 'public', name, kind })),
    columns,
    constraints: [],
  };
}

const targets = parseTargets({
  reference: 'postgresql://ref_user:ref-secret@127.0.0.1:55491/ref_fixture',
  rewrite: 'postgresql://rw_user:rw-secret@127.0.0.1:55492/rw_fixture',
});

const reference = snapshot(
  'ref',
  [
    ['res_partner', 'r'],
    ['res_users', 'r'],
    ['uom_uom', 'r'],
    ['product_product', 'r'],
    ['res_mystery', 'r'],
  ],
  [
    column('res_partner', 'id', 'integer', true),
    column('res_partner', 'name', 'character varying', true),
    column('res_users', 'id', 'integer', true),
    column('res_users', 'company_id', 'integer'),
    column('uom_uom', 'id', 'integer', true),
    column('uom_uom', 'name', 'jsonb', true),
    column('product_product', 'id', 'integer', true),
    column('product_product', 'product_tmpl_id', 'integer', true),
  ],
  '17.12',
);

const rewrite = snapshot(
  'rw',
  [
    ['Partner', 'r'],
    ['User', 'r'],
    ['UnitOfMeasure', 'r'],
    ['ProductVariant', 'r'],
    ['StrangeTable', 'r'],
  ],
  [
    column('Partner', 'id', 'bigint', true),
    column('Partner', 'name', 'text', true),
    column('User', 'id', 'bigint', true),
    column('User', 'default_company_id', 'bigint'),
    column('UnitOfMeasure', 'id', 'integer', true),
    column('UnitOfMeasure', 'name', 'jsonb', true),
    column('ProductVariant', 'id', 'integer', true),
    column('ProductVariant', 'templateId', 'bigint', true),
  ],
  '19.0',
);

const report = compareSchemas({ reference, rewrite, targets });
const concept = (key: string) =>
  report.concepts.find(
    (item) => item.source === `public.${key}` || item.target === `public.${key}`,
  );

test('source-backed mappings are classified separately from physical shape', () => {
  const partner = concept('res_partner');
  expect(partner?.status).toBe('mapped');
  expect(partner?.physical).toBe('differs');
  expect(partner?.differences).toContain('column id: integer -> bigint (evidenced generated ID)');
  expect(partner?.differences).not.toContain(
    'bigint-id: generated target ID, never a legacy ID copy',
  );
  expect(partner?.evidence).toContain('packages/pkg-db/docs/schema-foundation-map.md:14');
  expect(partner?.evidence).toContain('docs/DIFF.md:448');

  const user = concept('res_users');
  expect(user?.evidence).toContain('docs/DIFF.md:430');
});

test('unknown concepts stay unknown and carry no invented evidence', () => {
  expect(concept('res_mystery')?.status).toBe('unknown');
  expect(concept('res_mystery')?.concept).toBeNull();
  expect(concept('res_mystery')?.evidence).toEqual([]);
  expect(concept('StrangeTable')?.status).toBe('unknown');
  expect(concept('StrangeTable')?.physical).toBe('unmatched');
});

test('inheritance and partial profiles remain explicit caveats', () => {
  expect(concept('product_product')?.evidence).toContain(
    'packages/pkg-db/docs/schema-actions-map.md:3-8',
  );
  expect(report.caveats.map((caveat) => caveat.tag)).toContain('partial-addon-profile');
});

test('physical similarity is never reported as parity', () => {
  expect(concept('uom_uom')?.physical).toBe('unknown');
  expect(report.unexaminedProperties).toContain('indexes');
  expect(report.parity.status).toBe('not-established');
  expect(report.performance.status).toBe('not-evaluated');
  expect(report.performance.experiments).toEqual([]);
  expect(report.summary).toContain('parity is not established');
  expect(report.summary).toContain('BigInt');
  expect(report.summary).not.toContain('ref-secret');
});

test('provenance exposes redacted endpoints and server versions', () => {
  expect(report.servers.reference.version).toBe('17.12');
  expect(report.servers.rewrite.version).toBe('19.0');
  expect(report.servers.versionsEqual).toBe(false);
  const provenance = JSON.stringify(report.provenance);
  expect(provenance).toContain('ref_fixture');
  expect(provenance).not.toContain('ref-secret');
  expect(provenance).not.toContain('rw-secret');
});

test('quoted dots do not collapse distinct schema and relation names', () => {
  const sourceSnapshot = snap(
    [
      { schema: 'archive.sales', name: 'orders', kind: 'r' },
      { schema: 'archive', name: 'sales.orders', kind: 'r' },
    ],
    [],
    [],
  );
  const targetSnapshot = snap([], [], []);
  const result = compareSchemas({
    reference: sourceSnapshot,
    rewrite: targetSnapshot,
    targets: pair,
  });
  expect(result.concepts.filter((entry) => entry.source)).toHaveLength(2);
  expect(result.objects.unmappedReferenceRelations).toEqual([
    '"archive.sales".orders',
    'archive."sales.orders"',
  ]);
});

test('Odoo action parent maps from its physical ir_actions table', () => {
  const sourceSnapshot = snap(
    [{ schema: 'public', name: 'ir_actions', kind: 'r' }],
    [makeColumn('public', 'ir_actions', 'id')],
    [],
  );
  const targetSnapshot = snap(
    [{ schema: 'public', name: 'Action', kind: 'r' }],
    [makeColumn('public', 'Action', 'id', 'bigint')],
    [],
  );
  const result = compareSchemas({
    reference: sourceSnapshot,
    rewrite: targetSnapshot,
    targets: pair,
  });
  const action = result.concepts.find((entry) => entry.source === 'public.ir_actions');
  expect(action?.target).toBe('public.Action');
  expect(action?.status).toBe('mapped');
  expect(action?.physical).toBe('differs');
});
