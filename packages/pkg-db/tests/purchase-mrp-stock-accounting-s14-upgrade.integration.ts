import { expect, test } from 'bun:test';
import type { Client } from 'pg';
import { withHistory } from './modern-test-helpers';
import { EXPECTED_MIGRATIONS, assertMigrationInventory, migrationSql } from './migration-history';

// Slice S14 migrations (tiers 10 to 14) replay on top of the pinned history and every tier 0 to 9 migration, and keep existing rows unchanged.
const cutoff = '20261128440000_modern_stock';
const addonMigrations = EXPECTED_MIGRATIONS.filter(
  (name) =>
    /^t0\d_/.test(name) &&
    !name.endsWith('__odoo_column_names') &&
    !name.endsWith('__z_secret_ciphertext'), // Q2 checks replay in secret-ciphertext.integration.ts
);
const s14Migrations = [
  't10_account_payment_interco__company_sidecar',
  't10_account_peppol__peppol',
  't10_account_peppol__z_secret_ciphertext',
  't10_mrp_account__wip_analytic',
  't10_mrp_subcontracting__subcontracting',
  't10_project_mrp__project_sidecars',
  't10_project_purchase__order_sidecar',
  't10_project_stock_account__picking_type_sidecar',
  't10_purchase_alternative__order_groups',
  't10_purchase_requisition__requisitions',
  't10_purchase_stock__purchase_receipts',
  't11_purchase_mrp__bom_line_sidecar',
  't11_purchase_requisition_stock__requisition_sidecars',
  't11_stock_landed_costs__landed_costs',
  't12_mrp_landed_costs__production_links',
  't12_mrp_subcontracting_purchase__production_sidecar',
  't14_mrp_subcontracting_dropshipping__dropshipping_sidecars',
];

async function applyAll(client: Client, names: readonly string[]) {
  await names.reduce(async (prior, name) => {
    await prior;
    await client.query(await migrationSql(name));
  }, Promise.resolve());
}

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

test('slice S14 migrations are pinned, ordered by tier and start after tier 9', () => {
  assertMigrationInventory();
  const positions = s14Migrations.map((name) =>
    EXPECTED_MIGRATIONS.indexOf(name as (typeof EXPECTED_MIGRATIONS)[number]),
  );
  expect(positions.every((position) => position >= 0)).toBe(true);
  expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  expect(s14Migrations).toHaveLength(17);
  expect(s14Migrations.every((name) => /^t1[0-4]_/.test(name))).toBe(true);
  // Zero-padded tiers keep text order equal to tier order, so every tier 10 name sorts after every tier 9 name.
  expect(positions[0]).toBeGreaterThan(
    EXPECTED_MIGRATIONS.indexOf('t09_website_project__project_sidecars'),
  );
});

test('slice S14 migrations leave existing rows untouched and start empty', async () => {
  await withHistory('purchase_mrp_s14_upgrade', cutoff, async (client) => {
    await client.query(`
      INSERT INTO "Partner" (id, name) OVERRIDING SYSTEM VALUE VALUES (2, 'Company');
      INSERT INTO "Currency" (id, code, symbol) OVERRIDING SYSTEM VALUE VALUES (1, 'USD', '$');
      INSERT INTO "Company" (id, name, partner_id, currency_id) OVERRIDING SYSTEM VALUE VALUES (1, 'Company', 2, 1);
      INSERT INTO "UnitOfMeasure" (id, name, relative_factor) OVERRIDING SYSTEM VALUE VALUES (1, '{"en_US":"Units"}', 1);
      INSERT INTO "ProductTemplate" (id, name, type, service_tracking, uom_id, base_unit_count) OVERRIDING SYSTEM VALUE
        VALUES (1, '{"en_US":"Product"}', 'consu', 'no', 1, 1);
    `);
    await applyAll(client, addonMigrations);
    const before = await snapshot(client);
    await applyAll(client, s14Migrations);
    expect(await snapshot(client)).toEqual(before);
    const counts = await Promise.all(
      [
        'purchase_requisition',
        'stock_landed_cost',
        'account_peppol_response',
        'purchase_order_group',
        'CompanyStockLandedCosts',
        'CompanyAccountPaymentInterco',
      ].map(async (table) => {
        const result = await client.query<{ n: number }>(
          `SELECT count(*)::int AS n FROM "${table}"`,
        );
        return result.rows[0]?.n;
      }),
    );
    expect(counts).toEqual([0, 0, 0, 0, 0, 0]);
  });
}, 30_000);
