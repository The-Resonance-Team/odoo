import { expect, test } from 'bun:test';
import type { Client } from 'pg';
import { withHistory } from './modern-test-helpers';
import { EXPECTED_MIGRATIONS, assertMigrationInventory, migrationSql } from './migration-history';

// Slice S5 migrations replay on top of the pinned history and the earlier slices, and keep existing rows unchanged.
const cutoff = '20261128440000_modern_stock';
const addonMigrations = EXPECTED_MIGRATIONS.filter(
  (name) =>
    /^t0\d_/.test(name) &&
    !name.endsWith('__odoo_column_names') &&
    !name.endsWith('__trigram_indexes') && // Q4 indexes replay in pg-trgm.integration.ts
    !name.endsWith('__z_secret_ciphertext'), // Q2 checks replay in secret-ciphertext.integration.ts
);
const s5Migrations = [
  't05_maintenance__maintenance',
  't08_stock__inventory',
  't09_mrp__manufacturing',
  't09_product_expiry__expiry_sidecars',
  't09_purchase__purchasing',
  't09_stock_account__valuation_sidecars',
  't09_stock_maintenance__maintenance_sidecars',
  't09_stock_sms__sms_sidecars',
  't09_purchase__purchasing_company_accrual_accounts',
];

// Later slices depend on S5 tables, so they replay after it and are left out of this test.
const s6Migrations = [
  't08_crm__crm',
  't08_im_livechat__livechat',
  't08_payment_custom__custom_sidecars',
  't09_crm_livechat__crm_livechat_sidecars',
  't09_iap_crm__iap_sidecars',
  't09_loyalty__loyalty',
  't09_point_of_sale__point_of_sale',
];

// Slice S7 depends on S5 tables too.
const s7Migrations = [
  't05_fleet__fleet',
  't05_gamification__gamification',
  't05_lunch__lunch',
  't06_fleet_maintenance__fleet_sidecars',
  't08_hr__hr',
  't08_project__project',
  't09_account_fleet__fleet_sidecars',
  't09_hr_address_extended__address_sidecars',
  't09_hr_expense__expense',
  't09_hr_fleet__fleet_sidecars',
  't09_hr_gamification__gamification_sidecars',
  't09_hr_maintenance__maintenance_sidecars',
  't09_hr_recruitment__recruitment',
  't09_hr_skills__skills',
  't09_hr_timesheet__timesheet_sidecars',
  't09_hr_work_entry__work_entry',
  't09_project_sms__sms_sidecars',
  't09_project_stock__stock_sidecars',
  't09_stock_fleet__fleet_sidecars',
];

// Slice S8 depends on S3 to S7 tables too.
const s8Migrations = [
  't01_social_media__social_sidecars',
  't05_link_tracker__link_tracker',
  't08_event__event',
  't08_mass_mailing__mass_mailing',
  't08_survey__survey',
  't08_website__website',
  't09_event_booth__booth',
  't09_event_crm__crm',
  't09_event_product__product',
  't09_mail_tracking_mass_mailing__tracking_sidecars',
  't09_marketing_card__marketing_card',
  't09_mass_mailing_crm__crm_sidecars',
  't09_mass_mailing_sms__sms_sidecars',
  't09_survey_crm__crm_sidecars',
  't09_website_address_autocomplete__autocomplete_sidecars',
  't09_website_crm__crm_sidecars',
  't09_website_livechat__livechat_sidecars',
  't09_website_partner__partner_sidecars',
  't09_website_project__project_sidecars',
];

// Slice S9 depends on S4 payment tables.
const s9Migrations = [
  't08_payment_adyen__sidecars',
  't08_payment_aps__sidecars',
  't08_payment_asiapay__sidecars',
  't08_payment_authorize__sidecars',
  't08_payment_buckaroo__sidecars',
  't08_payment_demo__sidecars',
  't08_payment_dpo__sidecars',
  't08_payment_ecpay__sidecars',
  't08_payment_flutterwave__sidecars',
  't08_payment_iyzico__sidecars',
  't08_payment_mercado_pago__sidecars',
  't08_payment_mollie__sidecars',
  't08_payment_nuvei__sidecars',
  't08_payment_paymob__sidecars',
  't08_payment_paypal__sidecars',
  't08_payment_payu__sidecars',
  't08_payment_qfpay__sidecars',
  't08_payment_razorpay__sidecars',
  't08_payment_redsys__sidecars',
  't08_payment_stripe__sidecars',
  't08_payment_toss_payments__sidecars',
  't08_payment_worldline__sidecars',
  't08_payment_xendit__sidecars',
  't09_account_qr_code_emv__sidecars',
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

test('slice S5 migrations are pinned and ordered by tier', () => {
  assertMigrationInventory();
  const positions = s5Migrations.map((name) =>
    EXPECTED_MIGRATIONS.indexOf(name as (typeof EXPECTED_MIGRATIONS)[number]),
  );
  expect(positions.every((position) => position >= 0)).toBe(true);
  expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  // Text order is tier order, so no tier above 9 is used (open decision, see s5/decisions.md).
  expect(s5Migrations.every((name) => /^t\d{2}_/.test(name))).toBe(true);
});

test('slice S5 migrations leave existing rows untouched and start empty', async () => {
  await withHistory('inventory_mrp_s5_upgrade', cutoff, async (client) => {
    await client.query(`
      INSERT INTO "Partner" (id, name) OVERRIDING SYSTEM VALUE VALUES (2, 'Company');
      INSERT INTO "Currency" (id, code, symbol) OVERRIDING SYSTEM VALUE VALUES (1, 'USD', '$');
      INSERT INTO "Company" (id, name, partner_id, currency_id) OVERRIDING SYSTEM VALUE VALUES (1, 'Company', 2, 1);
      INSERT INTO "UnitOfMeasure" (id, name, relative_factor) OVERRIDING SYSTEM VALUE VALUES (1, '{"en_US":"Units"}', 1);
      INSERT INTO "ProductTemplate" (id, name, type, service_tracking, uom_id, base_unit_count) OVERRIDING SYSTEM VALUE
        VALUES (1, '{"en_US":"Product"}', 'consu', 'no', 1, 1);
    `);
    await applyAll(
      client,
      addonMigrations.filter(
        (name) =>
          !s5Migrations.includes(name) &&
          !s6Migrations.includes(name) &&
          !s7Migrations.includes(name) &&
          !s8Migrations.includes(name) &&
          !s9Migrations.includes(name),
      ),
    );
    const before = await snapshot(client);
    await applyAll(client, s5Migrations);
    expect(await snapshot(client)).toEqual(before);
    const counts = await Promise.all(
      [
        'MrpBom',
        'MrpProduction',
        'PurchaseOrder',
        'StockRule',
        'MaintenanceRequest',
        'CompanyStock',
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
