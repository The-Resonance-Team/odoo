import { expect, test } from 'bun:test';
import type { Client } from 'pg';
import { withHistory } from './modern-test-helpers';
import { EXPECTED_MIGRATIONS, assertMigrationInventory, migrationSql } from './migration-history';

const cutoff = '20261128440000_modern_stock';
const s1Migrations = EXPECTED_MIGRATIONS.filter(
  (name) => /^t\d+_/.test(name) && !name.endsWith('__odoo_column_names'),
);

async function applyAll(client: Client) {
  await s1Migrations.reduce(async (prior, name) => {
    await prior;
    await client.query(await migrationSql(name));
  }, Promise.resolve());
}

async function seed(client: Client) {
  await client.query(`
    INSERT INTO "Partner" (id, name) OVERRIDING SYSTEM VALUE VALUES (1, 'User'), (2, 'Company');
    INSERT INTO "Currency" (id, code, symbol) OVERRIDING SYSTEM VALUE VALUES (1, 'USD', '$');
    INSERT INTO "Company" (id, name, partner_id, currency_id) OVERRIDING SYSTEM VALUE VALUES (1, 'Company', 2, 1);
    INSERT INTO "User" (id, login, partner_id, default_company_id) OVERRIDING SYSTEM VALUE VALUES (7, 'u@example.test', 1, 1);
    INSERT INTO "Country" (id, code, name, postal_requirement) OVERRIDING SYSTEM VALUE VALUES (3, 'VN', '{"en_US":"Vietnam"}', 'optional');
  `);
}

async function snapshot(client: Client) {
  return (
    await client.query(
      `SELECT 'Company' AS t, (to_jsonb(c) - 'sequence' - 'parent_path' - 'email' - 'phone' - 'report_header'
         - 'report_footer' - 'company_details' - 'uses_default_logo' - 'primary_color' - 'secondary_color'
         - 'font' - 'table_design' - 'paperformat_id' - 'external_report_layout_id')::text AS v FROM "Company" c
       UNION ALL SELECT 'Country', (to_jsonb(c) - 'address_view_id')::text FROM "Country" c
       UNION ALL SELECT 'User', (to_jsonb(u) - 'action_id')::text FROM "User" u
       UNION ALL SELECT 'Partner', to_jsonb(p)::text FROM "Partner" p ORDER BY 1, 2`,
    )
  ).rows;
}

test('slice S1 migrations keep existing rows and add the new columns as NULL', async () => {
  assertMigrationInventory();
  await withHistory('kernel_platform_upgrade', cutoff, async (client) => {
    await seed(client);
    const before = await snapshot(client);
    await applyAll(client);
    expect(await snapshot(client)).toEqual(before);
    const added = (
      await client.query(
        `SELECT sequence, parent_path, email, font, table_design, report_footer, paperformat_id
         FROM "Company" WHERE id = 1`,
      )
    ).rows[0];
    expect(Object.values(added).every((value) => value === null)).toBe(true);
    expect(
      (await client.query(`SELECT address_view_id FROM "Country" WHERE id = 3`)).rows[0],
    ).toEqual({ address_view_id: null });
    expect((await client.query(`SELECT action_id FROM "User" WHERE id = 7`)).rows[0]).toEqual({
      action_id: null,
    });
    const next = await client.query<{ id: string }>(
      `INSERT INTO "Addon" (name) VALUES ('base') RETURNING id::text`,
    );
    expect(next.rows[0]?.id).toBe('1');
  });
}, 30_000);

test('slice S1 migrations replay in pinned tier order and create every table', async () => {
  await withHistory('kernel_platform_order', cutoff, async (client) => {
    await seed(client);
    await applyAll(client);
    const tables = (
      await client.query<{ n: string }>(
        `SELECT count(*)::text AS n FROM information_schema.tables
         WHERE table_schema = current_schema() AND table_type = 'BASE TABLE'`,
      )
    ).rows[0]?.n;
    expect(Number(tables)).toBeGreaterThanOrEqual(57);
  });
}, 30_000);
