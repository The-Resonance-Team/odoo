import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { inRolledBackTransaction, sqlState } from './modern-test-helpers';

// Slice S16 (delivery-repair): the deferred tier 11 and 12 addons of the family. New tables carry the exact Odoo table name through @@map (Q5);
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
const s16 = Object.values(nameMap.models).filter(
  (entry) => entry.sourceMap === 'schema-delivery-repair-map.md',
);
const physical = (entry: Entry) => entry.table ?? entry.prismaModel;
const ownTables = s16.filter((entry) => !entry.sidecarOf);
const sidecars = s16.filter((entry) => entry.sidecarOf);

test('slice S16 counts match the storage map', () => {
  expect(ownTables).toHaveLength(14);
  expect(ownTables.filter((entry) => entry.columns.includes('id'))).toHaveLength(6);
  expect(sidecars).toHaveLength(22);
  expect(sidecars.reduce((sum, entry) => sum + entry.columns.length - 1, 0)).toBe(40);
  expect(ownTables.every((entry) => entry.table !== undefined)).toBe(true);
});

test('slice S16 tables exist under their physical names with the mapped columns', async () => {
  await inRolledBackTransaction(async (client) => {
    const columns = (
      await client.query<{ table_name: string; column_name: string; data_type: string }>(
        `SELECT table_name, column_name, data_type FROM information_schema.columns
         WHERE table_schema = current_schema() AND table_name = ANY($1)`,
        [s16.map(physical)],
      )
    ).rows;
    const byTable = new Map<string, string[]>();
    columns.forEach((row) =>
      byTable.set(row.table_name, [...(byTable.get(row.table_name) ?? []), row.column_name]),
    );
    s16.forEach((entry) =>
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

test('no S16 table points at a tax or fiscal position table (Q6)', async () => {
  await inRolledBackTransaction(async (client) => {
    const names = s16.map(physical);
    const links = await client.query(
      `SELECT c.conrelid::regclass::text AS source, c.confrelid::regclass::text AS target
       FROM pg_constraint c
       WHERE c.contype = 'f' AND c.connamespace = current_schema()::regnamespace
         AND c.conrelid::regclass::text = ANY($1)
         AND c.confrelid::regclass::text ~* '(tax|fiscal)'`,
      [names.flatMap((name) => [name, `"${name}"`])],
    );
    expect(links.rows).toEqual([]);
    const columns = await client.query(
      `SELECT table_name, column_name FROM information_schema.columns
       WHERE table_schema = current_schema() AND table_name = ANY($1) AND column_name ~ '(fiscal|tax_id)'`,
      [names],
    );
    expect(columns.rows).toEqual([]);
  });
});

const insert = (table: string, values: Record<string, string>) =>
  `INSERT INTO ${table} (${Object.keys(values).join(', ')}) VALUES (${Object.values(values).join(', ')})`;
const name = `'{"en_US":"x"}'`;
const carrier = (extra: Record<string, string> = {}) =>
  insert('delivery_carrier', {
    delivery_type: "'fixed'",
    invoice_policy: "'estimated'",
    name,
    product_id: '1',
    ...extra,
  });

test('delivery carrier CHECKs follow the Odoo constraints and the selections', async () => {
  await inRolledBackTransaction(async (client) => {
    await client.query(`SET LOCAL session_replication_role = replica`); // FK targets are not seeded
    const state = (sql: string) => sqlState(client, sql);
    expect(await state(carrier())).toBeNull();
    expect(await state(carrier({ margin: '-1' }))).toBeNull();
    expect(await state(carrier({ margin: '-1.5' }))).toBe('23514');
    expect(await state(carrier({ shipping_insurance: '100' }))).toBeNull();
    expect(await state(carrier({ shipping_insurance: '101' }))).toBe('23514');
    expect(await state(carrier({ shipping_insurance: '-1' }))).toBe('23514');
    expect(await state(carrier({ integration_level: "'bogus'" }))).toBe('23514');
    expect(await state(carrier({ integration_level: "'rate'" }))).toBeNull();
    expect(await state(carrier({ name: `'[1]'` }))).toBe('23514'); // translated name must be an object
    // delivery_type is open: carrier addons and third parties extend it with selection_add.
    expect(await state(carrier({ delivery_type: "'ups'" }))).toBeNull();
    const rule = (extra: string) =>
      `INSERT INTO delivery_price_rule (sequence, carrier_id, variable, operator, variable_factor, list_base_price, list_price, max_value)
       VALUES (10, 1, 'quantity', ${extra}, 'weight', 0, 0, 1)`;
    expect(await state(rule("'<='"))).toBeNull();
    expect(await state(rule("'!='"))).toBe('23514');
  });
});

test('unique names and the repair order state selection', async () => {
  await inRolledBackTransaction(async (client) => {
    await client.query(`SET LOCAL session_replication_role = replica`);
    const state = (sql: string) => sqlState(client, sql);
    const prefix = `INSERT INTO delivery_zip_prefix (name) VALUES ('75')`;
    expect(await state(prefix)).toBeNull();
    expect(await state(prefix)).toBe('23505');
    const tag = `INSERT INTO repair_tags (name) VALUES ('urgent')`;
    expect(await state(tag)).toBeNull();
    expect(await state(tag)).toBe('23505');
    const repair = (extra: Record<string, string> = {}) =>
      insert('repair_order', {
        name: "'R1'",
        company_id: '1',
        picking_type_id: '1',
        location_id: '1',
        location_dest_id: '1',
        product_location_src_id: '1',
        product_location_dest_id: '1',
        parts_location_id: '1',
        recycle_location_id: '1',
        schedule_date: 'now()',
        ...extra,
      });
    expect(await state(repair({ state: "'draft'", priority: "'1'" }))).toBeNull();
    expect(await state(repair({ state: "'bogus'" }))).toBe('23514');
    expect(await state(repair({ priority: "'2'" }))).toBe('23514');
    expect(
      await state(insert('"StockMoveRepair"', { stock_move_id: '1', repair_line_type: "'bogus'" })),
    ).toBe('23514');
    expect(
      await state(insert('"StockMoveRepair"', { stock_move_id: '1', repair_line_type: "'add'" })),
    ).toBeNull();
  });
});

test('carrier children follow their carrier', async () => {
  await inRolledBackTransaction(async (client) => {
    await client.query(`SET LOCAL session_replication_role = replica`);
    await client.query(carrier({ id: '1' }).replace('VALUES', 'OVERRIDING SYSTEM VALUE VALUES'));
    await client.query(
      `INSERT INTO delivery_price_rule (sequence, carrier_id, variable, operator, variable_factor, list_base_price, list_price, max_value)
       VALUES (10, 1, 'quantity', '<=', 'weight', 0, 0, 1)`,
    );
    await client.query(
      `INSERT INTO delivery_carrier_country_rel (carrier_id, country_id) VALUES (1, 1)`,
    );
    await client.query(`SET LOCAL session_replication_role = origin`);
    await client.query(`DELETE FROM delivery_carrier WHERE id = 1`);
    const counts = await Promise.all(
      ['delivery_price_rule', 'delivery_carrier_country_rel'].map(async (table) => {
        const result = await client.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${table}`);
        return result.rows[0]?.n;
      }),
    );
    expect(counts).toEqual([0, 0]);
  });
});

test('gelato credentials accept only ciphertext (ADR 0009)', async () => {
  await inRolledBackTransaction(async (client) => {
    await client.query(`SET LOCAL session_replication_role = replica`);
    const envelope = `enc:v1:k1:${'A'.repeat(38)}`;
    const company = (column: string, value: string) =>
      `INSERT INTO "CompanySaleGelato" (company_id, ${column}) VALUES (1, '${value}')`;
    const state = (sql: string) => sqlState(client, sql);
    expect(await state(company('gelato_api_key', 'plaintext'))).toBe('23514');
    expect(await state(company('gelato_webhook_secret', 'plaintext'))).toBe('23514');
    expect(await state(company('gelato_api_key', envelope))).toBeNull();
    await client.query(`DELETE FROM "CompanySaleGelato"`);
    expect(await state(company('gelato_webhook_secret', envelope))).toBeNull();
  });
});
