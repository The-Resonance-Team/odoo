import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { inRolledBackTransaction, sqlState } from './modern-test-helpers';

// Slice S19 (website-commerce): the deferred tier 10 to 14 website and commerce addons. New tables carry the exact Odoo table name through @@map (Q5);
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
const s19 = Object.values(nameMap.models).filter(
  (entry) => entry.sourceMap === 'schema-website-commerce-map.md',
);
const physical = (entry: Entry) => entry.table ?? entry.prismaModel;
const ownTables = s19.filter((entry) => !entry.sidecarOf);
const sidecars = s19.filter((entry) => entry.sidecarOf);

test('slice S19 counts match the storage map', () => {
  expect(ownTables).toHaveLength(42);
  expect(ownTables.filter((entry) => entry.columns.includes('id'))).toHaveLength(20);
  expect(sidecars).toHaveLength(32);
  expect(sidecars.reduce((sum, entry) => sum + entry.columns.length - 1, 0)).toBe(120);
  expect(ownTables.every((entry) => entry.table !== undefined)).toBe(true);
});

test('slice S19 tables exist under their physical names with the mapped columns', async () => {
  await inRolledBackTransaction(async (client) => {
    const columns = (
      await client.query<{ table_name: string; column_name: string; data_type: string }>(
        `SELECT table_name, column_name, data_type FROM information_schema.columns
         WHERE table_schema = current_schema() AND table_name = ANY($1)`,
        [s19.map(physical)],
      )
    ).rows;
    const byTable = new Map<string, string[]>();
    columns.forEach((row) =>
      byTable.set(row.table_name, [...(byTable.get(row.table_name) ?? []), row.column_name]),
    );
    s19.forEach((entry) =>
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

test('no S19 table points at a tax or fiscal position table (Q6)', async () => {
  await inRolledBackTransaction(async (client) => {
    const names = s19.map(physical);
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

test('reveal rule, ribbon and reveal view CHECKs follow the selections and Odoo constraints', async () => {
  await inRolledBackTransaction(async (client) => {
    await client.query(`SET LOCAL session_replication_role = replica`); // FK targets are not seeded
    const state = (sql: string) => sqlState(client, sql);
    const rule = (extra: Record<string, string> = {}) =>
      insert('crm_reveal_rule', {
        name: "'Rule'",
        contact_filter_type: "'role'",
        lead_for: "'companies'",
        lead_type: "'lead'",
        ...extra,
      });
    expect(await state(rule())).toBeNull();
    expect(await state(rule({ extra_contacts: '5' }))).toBeNull();
    expect(await state(rule({ extra_contacts: '6' }))).toBe('23514');
    expect(await state(rule({ extra_contacts: '0' }))).toBe('23514');
    expect(await state(rule({ lead_type: "'deal'" }))).toBe('23514');
    const ribbon = (extra: Record<string, string> = {}) =>
      insert('product_ribbon', {
        assign: "'manual'",
        bg_color: "'#ff0000'",
        name: `'{"en_US":"Sale"}'::jsonb`,
        position: "'left'",
        style: "'tag'",
        text_color: "'#ffffff'",
        ...extra,
      });
    expect(await state(ribbon())).toBeNull();
    expect(await state(ribbon({ position: "'top'" }))).toBe('23514');
    expect(await state(ribbon({ name: `'[]'::jsonb` }))).toBe('23514');
    expect(await state(insert('crm_reveal_view', { reveal_state: "'to_process'" }))).toBeNull();
    expect(await state(insert('crm_reveal_view', { reveal_state: "'done'" }))).toBe('23514');
  });
});

test('unique keys of the lookup, wishlist, stock notification and reveal view tables hold', async () => {
  await inRolledBackTransaction(async (client) => {
    await client.query(`SET LOCAL session_replication_role = replica`);
    const state = (sql: string) => sqlState(client, sql);
    const role = insert('crm_iap_lead_role', {
      name: `'{"en_US":"Manager"}'::jsonb`,
      reveal_id: "'manager'",
    });
    expect(await state(role)).toBeNull();
    expect(await state(role)).toBe('23505');
    const wishlist = insert('product_wishlist', {
      active: 'true',
      product_id: '1',
      partner_id: '1',
      website_id: '1',
    });
    expect(await state(wishlist)).toBeNull();
    expect(await state(wishlist)).toBe('23505');
    const notification = insert('product_stock_notification_rel', {
      product_id: '1',
      website_id: '1',
      partner_id: '1',
    });
    expect(await state(notification)).toBeNull();
    expect(await state(notification)).toBe('23505');
    const view = insert('crm_reveal_view', { reveal_rule_id: '1', reveal_ip: "'10.0.0.1'" });
    expect(await state(view)).toBeNull();
    expect(await state(view)).toBe('23505');
  });
});

test('the website_sale sidecar refuses a negative minimum quantity and uses its trigram indexes', async () => {
  await inRolledBackTransaction(async (client) => {
    await client.query(`SET LOCAL session_replication_role = replica`);
    const state = (sql: string) => sqlState(client, sql);
    const sidecar = (id: string, quantity: string) =>
      insert('"ProductTemplateWebsiteSale"', {
        product_template_id: id,
        publish_date: 'now()',
        minimum_quantity: quantity,
      });
    expect(await state(sidecar('1', '0'))).toBeNull();
    expect(await state(sidecar('2', '-1'))).toBe('23514');
    await client.query('SET LOCAL enable_seqscan = off');
    const plan = await client.query(
      `EXPLAIN SELECT 1 FROM "ProductTemplateWebsiteSale" WHERE variants_default_code ILIKE '%ab%'`,
    );
    expect(plan.rows.map((row) => row['QUERY PLAN']).join('\n')).toContain(
      'product_template_variants_default_code_index',
    );
  });
});

test('deleting a public category removes its product links but keeps the products', async () => {
  await inRolledBackTransaction(async (client) => {
    await client.query(`SET LOCAL session_replication_role = replica`);
    await client.query(
      `INSERT INTO product_public_category (id, name) OVERRIDING SYSTEM VALUE VALUES (1, '{"en_US":"Shop"}')`,
    );
    await client.query(
      `INSERT INTO product_public_category_product_template_rel (product_public_category_id, product_template_id) VALUES (1, 1)`,
    );
    await client.query(`SET LOCAL session_replication_role = origin`);
    await client.query(`DELETE FROM product_public_category WHERE id = 1`);
    const left = await client.query<{ links: number }>(
      `SELECT count(*)::int AS links FROM product_public_category_product_template_rel`,
    );
    expect(left.rows[0]).toEqual({ links: 0 });
  });
});
