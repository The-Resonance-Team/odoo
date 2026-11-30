import { afterAll, beforeAll, expect, test } from 'bun:test';
import { testDatabaseUrl } from './test-database';

let prisma: typeof import('@odoo/pkg-db/client').prisma;

beforeAll(async () => {
  process.env.DATABASE_URL = testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL);
  ({ prisma } = await import('@odoo/pkg-db/client'));
});

afterAll(async () => {
  await prisma?.$disconnect();
});
test('movement catalog has named uniqueness, source FK rules and numeric columns', async () => {
  const uniques = await prisma.$queryRaw<Array<{ conname: string; definition: string }>>`
    SELECT conname, pg_get_constraintdef(oid) AS definition
    FROM pg_constraint WHERE connamespace = current_schema()::regnamespace AND contype = 'u'
      AND conrelid IN ('"StockPicking"'::regclass,'"StockMove"'::regclass,'"StockMoveLine"'::regclass)
  `;
  expect(uniques).toEqual([
    {
      conname: 'stock_picking_name_uniq',
      definition: 'UNIQUE (name, company_id)',
    },
  ]);
  const fks = await prisma.$queryRaw<
    Array<{
      table_name: string;
      column_name: string;
      target: string;
      rule: string;
    }>
  >`
    SELECT cl.relname AS table_name, a.attname AS column_name, dst.relname AS target, c.confdeltype::text AS rule
    FROM pg_constraint c
    JOIN pg_class cl ON cl.oid = c.conrelid
    JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
    JOIN pg_class dst ON dst.oid = c.confrelid
    WHERE c.connamespace = current_schema()::regnamespace AND c.contype = 'f'
      AND cl.relname = 'StockMove'
      AND a.attname IN ('product_id','location_id','location_dest_id','company_id','picking_id')
    ORDER BY a.attname
  `;
  expect(fks).toEqual([
    {
      table_name: 'StockMove',
      column_name: 'company_id',
      target: 'Company',
      rule: 'r',
    },
    {
      table_name: 'StockMove',
      column_name: 'location_dest_id',
      target: 'StockLocation',
      rule: 'r',
    },
    {
      table_name: 'StockMove',
      column_name: 'location_id',
      target: 'StockLocation',
      rule: 'r',
    },
    {
      table_name: 'StockMove',
      column_name: 'picking_id',
      target: 'StockPicking',
      rule: 'n',
    },
    {
      table_name: 'StockMove',
      column_name: 'product_id',
      target: 'ProductVariant',
      rule: 'c',
    },
  ]);
  const numeric = await prisma.$queryRaw<
    Array<{ table_name: string; column_name: string; data_type: string }>
  >`
    SELECT table_name, column_name, data_type FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND ((table_name = 'StockMove' AND column_name IN ('product_qty','product_uom_qty','quantity'))
        OR (table_name = 'StockMoveLine' AND column_name = 'quantity_product_uom'))
    ORDER BY table_name, column_name
  `;
  expect(numeric).toEqual([
    {
      table_name: 'StockMove',
      column_name: 'product_qty',
      data_type: 'numeric',
    },
    {
      table_name: 'StockMove',
      column_name: 'product_uom_qty',
      data_type: 'numeric',
    },
    { table_name: 'StockMove', column_name: 'quantity', data_type: 'numeric' },
    {
      table_name: 'StockMoveLine',
      column_name: 'quantity_product_uom',
      data_type: 'numeric',
    },
  ]);
  const indexes = await prisma.$queryRaw<Array<{ indexname: string }>>`
    SELECT indexname FROM pg_indexes
    WHERE schemaname = current_schema()
      AND indexname IN ('stock_move_product_location_index','stock_picking_name_uniq','stock_move_move_rel_move_dest_id_move_orig_id_idx','stock_move_line_consume_rel_produce_line_id_consume_line_id_idx')
    ORDER BY indexname
  `;
  expect(indexes).toHaveLength(4);
});
