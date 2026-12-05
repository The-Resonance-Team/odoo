import { expect, test } from 'bun:test';
import type { Client } from 'pg';
import { withHistory } from './modern-test-helpers';
import { EXPECTED_MIGRATIONS, assertMigrationInventory, migrationSql } from './migration-history';

// Slice S15 migrations (tiers 10 to 14) replay on top of the pinned history, every tier 0 to 9 migration and the earlier tier 10+ migrations (S14), and keep existing rows unchanged.
const cutoff = '20261128440000_modern_stock';
const addonMigrations = EXPECTED_MIGRATIONS.filter(
  (name) =>
    /^t0\d_/.test(name) &&
    !name.endsWith('__odoo_column_names') &&
    !name.endsWith('__z_secret_ciphertext'), // Q2 checks replay in secret-ciphertext.integration.ts
);

const s15Migrations = [
  't10_sale__sales_orders',
  't10_sale__trigram_indexes',
  't11_mass_mailing_sale__mailing_sidecars',
  't11_partnership__partner_grades',
  't11_sale_crm__lead_sidecars',
  't11_sale_edi_ubl__customer_references',
  't11_sale_loyalty__order_loyalty',
  't11_sale_management__order_templates',
  't11_sale_product_matrix__matrix_sidecars',
  't11_sale_purchase__purchase_sidecars',
  't11_sale_stock__stock_sidecars',
  't12_mass_mailing_sale_sms__sms_sidecars',
  't12_sale_expense__expense_sidecars',
  't12_sale_margin__margin_sidecars',
  't12_sale_mrp__mrp_sidecars',
  't12_sale_pdf_quote_builder__quote_builder',
  't12_sale_service__service_sidecars',
  't13_sale_expense_margin__expense_margin_sidecars',
  't13_sale_project__project_sidecars',
  't14_crm_sale_project__crm_project_sidecars',
];
// Migrations of tier 10 and above that other slices pinned before this one (S14). They are tables this slice's sidecars point at.
const laterSlices =
  /^t1\d_(delivery|repair|sale_gelato|stock_delivery|hr_attendance|hr_holidays|hr_holidays_attendance|hr_presence|hr_recruitment_skills|hr_recruitment_survey|hr_skills_event|hr_skills_survey|project_timesheet_holidays|sale_timesheet)__/; // S16 and S17 sidecars point at S15 tables, so they replay after this slice
const earlier = EXPECTED_MIGRATIONS.filter(
  (name) =>
    /^t1\d_/.test(name) &&
    !s15Migrations.includes(name) &&
    !laterSlices.test(name) &&
    !name.startsWith('t15_website_event_booth_sale_exhibitor__account_tax') &&
    name !== 't15_website_event_booth_sale_exhibitor__tax_schema_drift_alignment',
);

const laterTax = EXPECTED_MIGRATIONS.filter(
  (name) =>
    name.startsWith('t15_website_event_booth_sale_exhibitor__account_tax') ||
    name === 't15_website_event_booth_sale_exhibitor__tax_schema_drift_alignment',
);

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

test('slice S15 migrations are pinned, ordered by tier and start after tier 9', () => {
  assertMigrationInventory();
  const positions = s15Migrations.map((name) =>
    EXPECTED_MIGRATIONS.indexOf(name as (typeof EXPECTED_MIGRATIONS)[number]),
  );
  expect(positions.every((position) => position >= 0)).toBe(true);
  expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  expect(s15Migrations).toHaveLength(20);
  expect(s15Migrations.every((name) => /^t1[0-4]_/.test(name))).toBe(true);
  // Zero-padded tiers keep text order equal to tier order, so every tier 10 name sorts after every tier 9 name.
  expect(positions[0]).toBeGreaterThan(
    EXPECTED_MIGRATIONS.indexOf('t09_website_project__project_sidecars'),
  );
});

test('slice S15 migrations leave existing rows untouched and start empty', async () => {
  await withHistory('sales_s15_upgrade', cutoff, async (client) => {
    await client.query(`
      INSERT INTO "Partner" (id, name) OVERRIDING SYSTEM VALUE VALUES (2, 'Company');
      INSERT INTO "Currency" (id, code, symbol) OVERRIDING SYSTEM VALUE VALUES (1, 'USD', '$');
      INSERT INTO "Company" (id, name, partner_id, currency_id) OVERRIDING SYSTEM VALUE VALUES (1, 'Company', 2, 1);
      INSERT INTO "UnitOfMeasure" (id, name, relative_factor) OVERRIDING SYSTEM VALUE VALUES (1, '{"en_US":"Units"}', 1);
      INSERT INTO "ProductTemplate" (id, name, type, service_tracking, uom_id, base_unit_count) OVERRIDING SYSTEM VALUE
        VALUES (1, '{"en_US":"Product"}', 'consu', 'no', 1, 1);
    `);
    await applyAll(client, addonMigrations);
    await applyAll(client, earlier);
    const before = await snapshot(client);
    await applyAll(client, s15Migrations);
    expect(await snapshot(client)).toEqual(before);
    await applyAll(client, laterTax);
    const counts = await Promise.all(
      [
        'sale_order',
        'sale_order_line',
        'sale_order_template',
        'quotation_document',
        'res_partner_grade',
        'CompanySale',
      ].map(async (table) => {
        const result = await client.query<{ n: number }>(
          `SELECT count(*)::int AS n FROM "${table}"`,
        );
        return result.rows[0]?.n;
      }),
    );
    expect(counts).toEqual([0, 0, 0, 0, 0, 0]);
  });
});
