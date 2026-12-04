import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { seedBase } from './kernel-platform-helpers';
import { inRolledBackTransaction, sqlState } from './modern-test-helpers';

// Slice S14 (purchase, MRP, stock accounting): the deferred tier 10 to 14 addons of the family. New tables carry the exact
// Odoo table name through @@map (Q5); sidecars keep the Prisma model name (ADR 0006).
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
const s14 = Object.values(nameMap.models).filter(
  (entry) => entry.sourceMap === 'schema-purchase-mrp-stock-accounting-map.md',
);
const physical = (entry: Entry) => entry.table ?? entry.prismaModel;
const ownTables = s14.filter((entry) => !entry.sidecarOf);
const sidecars = s14.filter((entry) => entry.sidecarOf);

test('slice S14 counts match the storage map', () => {
  expect(ownTables).toHaveLength(22);
  expect(ownTables.filter((entry) => entry.columns.includes('id'))).toHaveLength(8);
  expect(sidecars).toHaveLength(39);
  expect(sidecars.reduce((sum, entry) => sum + entry.columns.length - 1, 0)).toBe(69);
  expect(ownTables.every((entry) => entry.table !== undefined)).toBe(true);
});

test('slice S14 tables exist under their physical names with the mapped columns', async () => {
  await inRolledBackTransaction(async (client) => {
    const columns = (
      await client.query<{ table_name: string; column_name: string; data_type: string }>(
        `SELECT table_name, column_name, data_type FROM information_schema.columns
         WHERE table_schema = current_schema() AND table_name = ANY($1)`,
        [s14.map(physical)],
      )
    ).rows;
    const byTable = new Map<string, string[]>();
    columns.forEach((row) =>
      byTable.set(row.table_name, [...(byTable.get(row.table_name) ?? []), row.column_name]),
    );
    s14.forEach((entry) =>
      expect([...(byTable.get(physical(entry)) ?? [])].sort()).toEqual([...entry.columns].sort()),
    );
    expect(columns.filter((row) => row.data_type === 'timestamp without time zone')).toEqual([]);
    // The Prisma identifier is not a table name for @@map tables.
    const pascal = await client.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = current_schema() AND table_name = ANY($1)`,
      [ownTables.map((entry) => entry.prismaModel).filter((name) => name !== name.toLowerCase())],
    );
    expect(pascal.rows).toEqual([]);
  });
});

test('no S14 table points at a tax or fiscal position table (Q6)', async () => {
  await inRolledBackTransaction(async (client) => {
    const names = s14.map(physical);
    const links = await client.query(
      `SELECT c.conrelid::regclass::text AS source, c.confrelid::regclass::text AS target
       FROM pg_constraint c
       WHERE c.contype = 'f' AND c.connamespace = current_schema()::regnamespace
         AND c.conrelid::regclass::text = ANY($1)
         AND c.confrelid::regclass::text ~* '(tax|fiscal)'`,
      [names.flatMap((name) => [name, `"${name}"`])],
    );
    expect(links.rows).toEqual([]);
    const taxTables = await client.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = current_schema() AND table_name ~* '(tax|fiscal)'
         AND table_name = ANY($1)`,
      [['account_tax_purchase_order_line_rel', 'AccountTaxPurchaseOrderLineRel']],
    );
    expect(taxTables.rows).toEqual([{ table_name: 'account_tax_purchase_order_line_rel' }]);
  });
});

test('closed selection CHECKs reject bad values', async () => {
  await inRolledBackTransaction(async (client) => {
    await seedBase(client);
    const state = (sql: string) => sqlState(client, sql);
    const requisition = (type: string, status: string) =>
      `INSERT INTO purchase_requisition (name, company_id, currency_id, requisition_type, state)
       VALUES ('R', 1, 1, '${type}', '${status}')`;
    expect(await state(requisition('bogus', 'draft'))).toBe('23514');
    expect(await state(requisition('blanket_order', 'bogus'))).toBe('23514');
    expect(await state(requisition('blanket_order', 'draft'))).toBeNull();
    await client.query(`SET LOCAL session_replication_role = replica`); // FK targets are not seeded
    const cost = (status: string) =>
      `INSERT INTO stock_landed_cost (account_journal_id, company_id, date, target_model, state)
       VALUES (1, 1, '2026-01-01', 'picking', '${status}')`;
    expect(await state(cost('bogus'))).toBe('23514');
    expect(await state(cost('draft'))).toBeNull();
    const line = (method: string) =>
      `INSERT INTO stock_landed_cost_lines (cost_id, product_id, price_unit, split_method)
       VALUES (1, 1, 1, '${method}')`;
    expect(await state(line('bogus'))).toBe('23514');
    expect(await state(line('by_weight'))).toBeNull();
  });
});

test('lines and link rows follow their owner, sidecars follow their company', async () => {
  await inRolledBackTransaction(async (client) => {
    await seedBase(client);
    await client.query(
      `INSERT INTO purchase_requisition (id, name, company_id, currency_id, requisition_type, state)
       OVERRIDING SYSTEM VALUE VALUES (1, 'R', 1, 1, 'blanket_order', 'draft')`,
    );
    await client.query(
      `INSERT INTO purchase_requisition_line (requisition_id, name) VALUES (1, 'line')`,
    );
    expect(
      await sqlState(client, `INSERT INTO purchase_requisition_line (requisition_id) VALUES (99)`),
    ).toBe('23503');
    await client.query(`DELETE FROM purchase_requisition WHERE id = 1`);
    expect(
      (await client.query(`SELECT count(*)::int AS n FROM purchase_requisition_line`)).rows[0],
    ).toEqual({ n: 0 });
    await client.query(`INSERT INTO "CompanyAccountPaymentInterco" (company_id) VALUES (1)`);
    expect(
      await sqlState(client, `INSERT INTO "CompanyAccountPaymentInterco" (company_id) VALUES (99)`),
    ).toBe('23503');
    await client.query(`DELETE FROM "User" WHERE id = 7; DELETE FROM "Company" WHERE id = 1`);
    expect(
      (await client.query(`SELECT count(*)::int AS n FROM "CompanyAccountPaymentInterco"`)).rows[0],
    ).toEqual({ n: 0 });
  });
});
