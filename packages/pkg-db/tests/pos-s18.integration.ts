import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { inRolledBackTransaction, sqlState } from './modern-test-helpers';

// Slice S18 (pos): the deferred tier 10, 11 and 12 `pos_*` addons. New tables carry the exact Odoo table name through @@map (Q5);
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
const s18 = Object.values(nameMap.models).filter(
  (entry) => entry.sourceMap === 'schema-pos-map.md',
);
const physical = (entry: Entry) => entry.table ?? entry.prismaModel;
const ownTables = s18.filter((entry) => !entry.sidecarOf);
const sidecars = s18.filter((entry) => entry.sidecarOf);

test('slice S18 counts match the storage map', () => {
  expect(ownTables).toHaveLength(20);
  expect(ownTables.filter((entry) => entry.columns.includes('id'))).toHaveLength(7);
  expect(sidecars).toHaveLength(65);
  expect(sidecars.reduce((sum, entry) => sum + entry.columns.length - 1, 0)).toBe(177);
  expect(ownTables.every((entry) => entry.table !== undefined)).toBe(true);
});

test('slice S18 tables exist under their physical names with the mapped columns', async () => {
  await inRolledBackTransaction(async (client) => {
    const columns = (
      await client.query<{ table_name: string; column_name: string; data_type: string }>(
        `SELECT table_name, column_name, data_type FROM information_schema.columns
         WHERE table_schema = current_schema() AND table_name = ANY($1)`,
        [s18.map(physical)],
      )
    ).rows;
    const byTable = new Map<string, string[]>();
    columns.forEach((row) =>
      byTable.set(row.table_name, [...(byTable.get(row.table_name) ?? []), row.column_name]),
    );
    s18.forEach((entry) =>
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

test('no S18 table points at a tax or fiscal position table (Q6)', async () => {
  await inRolledBackTransaction(async (client) => {
    const names = s18.map(physical);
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

test('restaurant, self-order link and bancontact CHECKs follow the selections', async () => {
  await inRolledBackTransaction(async (client) => {
    await client.query(`SET LOCAL session_replication_role = replica`); // FK targets are not seeded
    const state = (sql: string) => sqlState(client, sql);
    const table = (extra: Record<string, string> = {}) =>
      insert('restaurant_table', { table_number: '1', ...extra });
    expect(await state(table())).toBeNull();
    expect(await state(table({ parent_side: "'left'" }))).toBeNull();
    expect(await state(table({ parent_side: "'middle'" }))).toBe('23514');
    const link = (extra: Record<string, string> = {}) =>
      insert('pos_self_order_custom_link', {
        name: `'{"en_US":"Menu"}'::jsonb`,
        style: "'primary'",
        url: "'https://example.com'",
        ...extra,
      });
    expect(await state(link())).toBeNull();
    expect(await state(link({ style: "'purple'" }))).toBe('23514');
    expect(await state(link({ name: `'[]'::jsonb` }))).toBe('23514');
    const bancontact = (usage: string) =>
      insert('"PosPaymentMethodPosBancontactPay"', {
        pos_payment_method_id: '1',
        bancontact_usage: usage,
      });
    expect(await state(bancontact("'sticker'"))).toBeNull();
    await client.query(`DELETE FROM "PosPaymentMethodPosBancontactPay"`);
    expect(await state(bancontact("'neon'"))).toBe('23514');
  });
});

test('course names are unique and credential columns refuse plaintext', async () => {
  await inRolledBackTransaction(async (client) => {
    await client.query(`SET LOCAL session_replication_role = replica`);
    const state = (sql: string) => sqlState(client, sql);
    const course = insert('pos_course', { name: "'Starter'" });
    expect(await state(course)).toBeNull();
    expect(await state(course)).toBe('23505');
    const method = (extra: Record<string, string>) =>
      insert('"PosPaymentMethodPosSumup"', { pos_payment_method_id: '1', ...extra });
    expect(await state(method({ sumup_api_key: "'plain'" }))).toBe('23514');
    expect(await state(method({ sumup_api_key: `'enc:v1:k1:${'A'.repeat(38)}'` }))).toBeNull();
    await client.query(`DELETE FROM "PosPaymentMethodPosSumup"`);
    expect(await state(method({ sumup_merchant_code: "'MC'" }))).toBeNull(); // not a secret
  });
});

test('deleting a floor removes its configuration links but keeps the tables', async () => {
  await inRolledBackTransaction(async (client) => {
    await client.query(`SET LOCAL session_replication_role = replica`);
    await client.query(
      `INSERT INTO restaurant_floor (id, name) OVERRIDING SYSTEM VALUE VALUES (1, 'Main')`,
    );
    await client.query(`INSERT INTO restaurant_table (floor_id, table_number) VALUES (1, 1)`);
    await client.query(
      `INSERT INTO pos_config_restaurant_floor_rel (pos_config_id, restaurant_floor_id) VALUES (1, 1)`,
    );
    await client.query(`SET LOCAL session_replication_role = origin`);
    await client.query(`DELETE FROM restaurant_floor WHERE id = 1`);
    const left = await client.query<{ links: number; tables: number; orphaned: number }>(
      `SELECT (SELECT count(*) FROM pos_config_restaurant_floor_rel)::int AS links,
              (SELECT count(*) FROM restaurant_table)::int AS tables,
              (SELECT count(*) FROM restaurant_table WHERE floor_id IS NOT NULL)::int AS orphaned`,
    );
    expect(left.rows[0]).toEqual({ links: 0, tables: 1, orphaned: 0 });
  });
});
