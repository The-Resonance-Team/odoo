import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { seedBase } from './kernel-platform-helpers';
import { inRolledBackTransaction, sqlState } from './modern-test-helpers';

// Slice S15 (sales): the deferred tier 10 to 14 addons of the family. New tables carry the exact Odoo table name through @@map (Q5);
// sidecars keep the Prisma model name (ADR 0006).
type Entry = {
  prismaModel: string;
  table?: string;
  sourceMap: string;
  sidecarOf?: string;
  columns: string[];
};
const nameMap = JSON.parse(
  readFileSync(new URL('../docs/odoo-name-map.json', import.meta.url), 'utf8'),
) as { models: Record<string, Entry> };
const s15 = Object.values(nameMap.models).filter(
  (entry) => entry.sourceMap === 'schema-sales-map.md',
);
const physical = (entry: Entry) => entry.table ?? entry.prismaModel;
const ownTables = s15.filter((entry) => !entry.sidecarOf);
const sidecars = s15.filter((entry) => entry.sidecarOf);

test('slice S15 counts match the storage map', () => {
  expect(ownTables).toHaveLength(27);
  expect(ownTables.filter((entry) => entry.columns.includes('id'))).toHaveLength(10);
  expect(sidecars).toHaveLength(50);
  expect(sidecars.reduce((sum, entry) => sum + entry.columns.length - 1, 0)).toBe(96);
  expect(ownTables.every((entry) => entry.table !== undefined)).toBe(true);
});

test('slice S15 tables exist under their physical names with the mapped columns', async () => {
  await inRolledBackTransaction(async (client) => {
    const columns = (
      await client.query<{ table_name: string; column_name: string; data_type: string }>(
        `SELECT table_name, column_name, data_type FROM information_schema.columns
         WHERE table_schema = current_schema() AND table_name = ANY($1)`,
        [s15.map(physical)],
      )
    ).rows;
    const byTable = new Map<string, string[]>();
    columns.forEach((row) =>
      byTable.set(row.table_name, [...(byTable.get(row.table_name) ?? []), row.column_name]),
    );
    s15.forEach((entry) =>
      expect([...(byTable.get(physical(entry)) ?? [])].sort()).toEqual([...entry.columns].sort()),
    );
    expect(columns.filter((row) => row.data_type === 'timestamp without time zone')).toEqual([]);
    const pascal = await client.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = current_schema() AND table_name = ANY($1)`,
      [ownTables.map((entry) => entry.prismaModel).filter((name) => name !== name.toLowerCase())],
    );
    expect(pascal.rows).toEqual([]);
  });
});

test('no S15 table points at a tax table; fiscal position link follows tax schema (Q6)', async () => {
  await inRolledBackTransaction(async (client) => {
    const names = s15.map(physical);
    const links = await client.query(
      `SELECT c.conrelid::regclass::text AS source, c.confrelid::regclass::text AS target
       FROM pg_constraint c
       WHERE c.contype = 'f' AND c.connamespace = current_schema()::regnamespace
         AND c.conrelid::regclass::text = ANY($1)
         AND c.confrelid::regclass::text ~* 'tax'`,
      [names.flatMap((name) => [name, `"${name}"`])],
    );
    expect(links.rows).toEqual([]);
    const taxTables = await client.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = current_schema() AND table_name = ANY($1)`,
      [
        [
          'account_tax_sale_order_line_rel',
          'account_tax_sale_order_template_line_rel',
          'AccountTaxSaleOrderLineRel',
          'AccountTaxSaleOrderTemplateLineRel',
        ],
      ],
    );
    expect(taxTables.rows.map((row: { table_name: string }) => row.table_name).sort()).toEqual([
      'account_tax_sale_order_line_rel',
      'account_tax_sale_order_template_line_rel',
    ]);
    const fiscal = await client.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema = current_schema() AND table_name = 'sale_order' AND column_name ~ '(fiscal|tax_id)'`,
    );
    expect(fiscal.rows).toEqual([{ column_name: 'fiscal_position_id' }]);
  });
});

const order = (state: string, extra: Record<string, string> = {}) => {
  const values: Record<string, string> = {
    name: "'S1'",
    company_id: '1',
    partner_id: '1',
    partner_invoice_id: '1',
    partner_shipping_id: '1',
    date_order: 'now()',
    document_tax_mode: "'tax_excluded'",
    state: `'${state}'`,
    ...extra,
  };
  return `INSERT INTO sale_order (${Object.keys(values).join(', ')}) VALUES (${Object.values(values).join(', ')})`;
};

test('closed selection and Odoo CHECKs reject bad sale order values', async () => {
  await inRolledBackTransaction(async (client) => {
    await seedBase(client);
    const state = (sql: string) => sqlState(client, sql);
    expect(await state(order('bogus'))).toBe('23514');
    expect(await state(order('draft', { invoice_status: "'bogus'" }))).toBe('23514');
    expect(await state(order('draft', { delivery_status: "'bogus'" }))).toBe('23514');
    expect(await state(order('draft', { document_tax_mode: "'bogus'" }))).toBe('23514');
    expect(await state(order('draft', { delivery_status: "'full'" }))).toBeNull();
    expect(await state(order('sale'))).toBeNull();
    // `_date_order_conditional_required`: date_order is NOT NULL in the capture, so the NOT NULL fires before the CHECK.
    expect(await state(order('sale', { date_order: 'NULL' }))).toBe('23502');
  });
});

test('sale order line CHECKs follow the Odoo constraints', async () => {
  await inRolledBackTransaction(async (client) => {
    await seedBase(client);
    await client.query(`SET LOCAL session_replication_role = replica`); // FK targets are not seeded
    const state = (sql: string) => sqlState(client, sql);
    const line = (columns: string, values: string) =>
      `INSERT INTO sale_order_line (order_id, price_unit, product_uom_qty, customer_lead, ${columns})
       VALUES (1, 0, 0, 0, ${values})`;
    expect(await state(line('is_downpayment', 'false'))).toBe('23514'); // accountable line without a UoM
    expect(await state(line('is_downpayment', 'true'))).toBeNull();
    expect(await state(line('product_uom_id', '1'))).toBeNull();
    expect(await state(line('display_type, product_id', `'line_note', 5`))).toBe('23514');
    expect(await state(line('display_type', `'line_note'`))).toBeNull();
    expect(await state(line('display_type', `'bogus'`))).toBe('23514');
    expect(await state(line('display_type, section_qty', `'line_note', 3`))).toBe('23514');
    expect(await state(line('display_type, section_qty', `'line_section', 3`))).toBeNull();
    expect(await state(line('product_uom_id, state', `1, 'bogus'`))).toBe('23514');
    expect(await state(line('product_uom_id, invoice_status', `1, 'to invoice'`))).toBeNull();
    expect(await state(line('product_uom_id, invoice_status', `1, 'bogus'`))).toBe('23514');
  });
});

test('template lines, unique rows and the selection of the PDF form field', async () => {
  await inRolledBackTransaction(async (client) => {
    await seedBase(client);
    await client.query(`SET LOCAL session_replication_role = replica`);
    const state = (sql: string) => sqlState(client, sql);
    const tline = (columns: string, values: string) =>
      `INSERT INTO sale_order_template_line (sale_order_template_id, product_uom_qty, ${columns}) VALUES (1, 0, ${values})`;
    expect(await state(tline('name', `'{"en_US":"x"}'`))).toBe('23514'); // accountable line without a UoM
    expect(await state(tline('display_type, name', `'line_note', '{"en_US":"x"}'`))).toBeNull();
    expect(await state(tline('display_type, name', `'line_note', '[1]'`))).toBe('23514'); // translated name must be an object
    const reference = `INSERT INTO customer_product_reference (customer_product_reference, partner_id, product_id) VALUES ('R', 1, 1)`;
    expect(await state(reference)).toBeNull();
    expect(await state(reference)).toBe('23505');
    const field = (type: string) =>
      `INSERT INTO sale_pdf_form_field (name, document_type) VALUES ('f', '${type}')`;
    expect(await state(field('quotation_document'))).toBeNull();
    expect(await state(field('quotation_document'))).toBe('23505');
    expect(await state(field('bogus'))).toBe('23514');
    const coupon = `INSERT INTO sale_order_coupon_points (order_id, coupon_id, points) VALUES (1, 1, 1)`;
    expect(await state(coupon)).toBeNull();
    expect(await state(coupon)).toBe('23505');
  });
});

test('lines follow their order and sidecars follow their company', async () => {
  await inRolledBackTransaction(async (client) => {
    await seedBase(client);
    await client.query(
      order('draft', { id: '1' }).replace('VALUES', 'OVERRIDING SYSTEM VALUE VALUES'),
    );
    await client.query(
      `INSERT INTO sale_order_line (order_id, price_unit, product_uom_qty, customer_lead, is_downpayment)
       VALUES (1, 1, 1, 0, true)`,
    );
    expect(
      await sqlState(
        client,
        `INSERT INTO sale_order_line (order_id, price_unit, product_uom_qty, customer_lead, is_downpayment)
         VALUES (99, 1, 1, 0, true)`,
      ),
    ).toBe('23503');
    await client.query(`DELETE FROM sale_order WHERE id = 1`);
    expect((await client.query(`SELECT count(*)::int AS n FROM sale_order_line`)).rows[0]).toEqual({
      n: 0,
    });
    await client.query(
      `INSERT INTO "CompanySale" (company_id, sale_invoice_policy) VALUES (1, 'order')`,
    );
    expect(
      await sqlState(
        client,
        `INSERT INTO "CompanySale" (company_id, sale_invoice_policy) VALUES (99, 'order')`,
      ),
    ).toBe('23503');
    await client.query(`DELETE FROM "User" WHERE id = 7; DELETE FROM "Company" WHERE id = 1`);
    expect((await client.query(`SELECT count(*)::int AS n FROM "CompanySale"`)).rows[0]).toEqual({
      n: 0,
    });
  });
});
