import { expect, test } from 'bun:test';
import type { Client } from 'pg';
import { applyMigrations, withHistory } from './modern-test-helpers';
import { EXPECTED_MIGRATIONS, assertMigrationInventory } from './migration-history';
import { migrationsBeforeSlice } from './migration-slice-membership';

// Slice S19 migrations (tiers 10 to 14) replay on top of the pinned history, and keep existing rows unchanged.
const cutoff = '20261128440000_modern_stock';
const s19Pattern =
  /^t1\d_(crm_iap_|mass_mailing_crm_sms__|website_(?!blog|event|forum|slides|sale_slides))/; // website_blog to website_sale_slides belong to S20
const addonMigrations = EXPECTED_MIGRATIONS.filter(
  (name) =>
    /^t0\d_/.test(name) &&
    !name.endsWith('__odoo_column_names') &&
    !name.endsWith('__z_secret_ciphertext'), // Q2 checks replay in secret-ciphertext.integration.ts
);
const s19Migrations = EXPECTED_MIGRATIONS.filter((name) => s19Pattern.test(name));
// Only completed slices before S19 are predecessors of this replay.
const earlier = migrationsBeforeSlice('S19');

async function snapshot(client: Client) {
  return (
    await client.query(
      `SELECT 'Company' AS t, id, name AS v FROM "Company"
       UNION ALL SELECT 'Partner', id, name FROM "Partner"
       UNION ALL SELECT 'StockLocation', id, name FROM "StockLocation"
       UNION ALL SELECT 'StockWarehouse', id, name FROM "StockWarehouse"
       UNION ALL SELECT 'ProductTemplate', id, name::text FROM "ProductTemplate" ORDER BY 1, 2`,
    )
  ).rows;
}

test('slice S19 migrations are pinned, ordered by tier and start after tier 9', () => {
  assertMigrationInventory();
  const positions = s19Migrations.map((name) =>
    EXPECTED_MIGRATIONS.indexOf(name as (typeof EXPECTED_MIGRATIONS)[number]),
  );
  expect(positions.every((position) => position >= 0)).toBe(true);
  expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  expect(s19Migrations).toHaveLength(16);
  expect(s19Migrations.every((name) => s19Pattern.test(name))).toBe(true);
  // Zero-padded tiers keep text order equal to tier order, so every tier 10 name sorts after every tier 9 name.
  expect(positions[0]).toBeGreaterThan(
    EXPECTED_MIGRATIONS.indexOf('t09_website_project__project_sidecars'),
  );
});

test('slice S19 migrations leave existing rows untouched and start empty', async () => {
  await withHistory('website_commerce_s19_upgrade', cutoff, async (client) => {
    await client.query(`
      INSERT INTO "Partner" (id, name) OVERRIDING SYSTEM VALUE VALUES (2, 'Company');
      INSERT INTO "Currency" (id, code, symbol) OVERRIDING SYSTEM VALUE VALUES (1, 'USD', '$');
      INSERT INTO "Company" (id, name, partner_id, currency_id) OVERRIDING SYSTEM VALUE VALUES (1, 'Company', 2, 1);
      INSERT INTO "UnitOfMeasure" (id, name, relative_factor) OVERRIDING SYSTEM VALUE VALUES (1, '{"en_US":"Units"}', 1);
      INSERT INTO "ProductTemplate" (id, name, type, service_tracking, uom_id, base_unit_count) OVERRIDING SYSTEM VALUE
        VALUES (1, '{"en_US":"Product"}', 'consu', 'no', 1, 1);
    `);
    await applyMigrations(client, addonMigrations);
    await applyMigrations(client, earlier);
    const before = await snapshot(client);
    await applyMigrations(client, s19Migrations);
    expect(await snapshot(client)).toEqual(before);
    const counts = await Promise.all(
      [
        'crm_reveal_rule',
        'crm_iap_lead_role',
        'product_public_category',
        'product_ribbon',
        'res_partner_tag',
      ].map(async (table) => {
        const result = await client.query<{ n: number }>(
          `SELECT count(*)::int AS n FROM "${table}"`,
        );
        return result.rows[0]?.n;
      }),
    );
    expect(counts).toEqual([0, 0, 0, 0, 0]);
  });
});
