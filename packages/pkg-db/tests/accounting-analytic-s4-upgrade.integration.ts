import { expect, test } from 'bun:test';
import type { Client } from 'pg';
import { withHistory } from './modern-test-helpers';
import { EXPECTED_MIGRATIONS, assertMigrationInventory, migrationSql } from './migration-history';

// Slice S4 migrations replay on top of the pinned history and the earlier slices, and keep existing rows unchanged.
const cutoff = '20261128440000_modern_stock';
const addonMigrations = EXPECTED_MIGRATIONS.filter((name) => /^t\d+_/.test(name));
const s4Migrations = [
  't5_analytic__analytic_accounting',
  't8_account__accounting',
  't9_account_check_printing__check_sidecars',
  't9_account_debit_note__debit_sidecars',
  't9_account_edi__edi',
  't9_account_edi_proxy_client__edi_proxy',
  't9_account_edi_ubl_cii__ubl_sidecars',
  't9_account_payment__payment_links',
  't9_account_test__assert_test',
  't9_product_email_template__template_sidecar',
  't9_snailmail_account__invoice_sending',
];

// Later slices depend on S4 tables, so they replay after it and are left out of this test.
const s5Migrations = [
  't5_maintenance__maintenance',
  't8_stock__inventory',
  't9_mrp__manufacturing',
  't9_product_expiry__expiry_sidecars',
  't9_purchase__purchasing',
  't9_stock_account__valuation_sidecars',
  't9_stock_maintenance__maintenance_sidecars',
  't9_stock_sms__sms_sidecars',
];

// Slice S6 depends on S4 and S5 tables too.
const s6Migrations = [
  't8_crm__crm',
  't8_im_livechat__livechat',
  't8_payment_custom__custom_sidecars',
  't9_crm_livechat__crm_livechat_sidecars',
  't9_iap_crm__iap_sidecars',
  't9_loyalty__loyalty',
  't9_point_of_sale__point_of_sale',
];

// Slice S7 depends on S4 to S6 tables too.
const s7Migrations = [
  't5_fleet__fleet',
  't5_gamification__gamification',
  't5_lunch__lunch',
  't6_fleet_maintenance__fleet_sidecars',
  't8_hr__hr',
  't8_project__project',
  't9_account_fleet__fleet_sidecars',
  't9_hr_address_extended__address_sidecars',
  't9_hr_expense__expense',
  't9_hr_fleet__fleet_sidecars',
  't9_hr_gamification__gamification_sidecars',
  't9_hr_maintenance__maintenance_sidecars',
  't9_hr_recruitment__recruitment',
  't9_hr_skills__skills',
  't9_hr_timesheet__timesheet_sidecars',
  't9_hr_work_entry__work_entry',
  't9_project_sms__sms_sidecars',
  't9_project_stock__stock_sidecars',
  't9_stock_fleet__fleet_sidecars',
];

// Slice S8 depends on S3 to S7 tables too.
const s8Migrations = [
  't1_social_media__social_sidecars',
  't5_link_tracker__link_tracker',
  't8_event__event',
  't8_mass_mailing__mass_mailing',
  't8_survey__survey',
  't8_website__website',
  't9_event_booth__booth',
  't9_event_crm__crm',
  't9_event_product__product',
  't9_mail_tracking_mass_mailing__tracking_sidecars',
  't9_marketing_card__marketing_card',
  't9_mass_mailing_crm__crm_sidecars',
  't9_mass_mailing_sms__sms_sidecars',
  't9_survey_crm__crm_sidecars',
  't9_website_address_autocomplete__autocomplete_sidecars',
  't9_website_crm__crm_sidecars',
  't9_website_livechat__livechat_sidecars',
  't9_website_partner__partner_sidecars',
  't9_website_project__project_sidecars',
];

// Slice S9 depends on S4 payment tables.
const s9Migrations = [
  't8_payment_adyen__sidecars',
  't8_payment_aps__sidecars',
  't8_payment_asiapay__sidecars',
  't8_payment_authorize__sidecars',
  't8_payment_buckaroo__sidecars',
  't8_payment_demo__sidecars',
  't8_payment_dpo__sidecars',
  't8_payment_ecpay__sidecars',
  't8_payment_flutterwave__sidecars',
  't8_payment_iyzico__sidecars',
  't8_payment_mercado_pago__sidecars',
  't8_payment_mollie__sidecars',
  't8_payment_nuvei__sidecars',
  't8_payment_paymob__sidecars',
  't8_payment_paypal__sidecars',
  't8_payment_payu__sidecars',
  't8_payment_qfpay__sidecars',
  't8_payment_razorpay__sidecars',
  't8_payment_redsys__sidecars',
  't8_payment_stripe__sidecars',
  't8_payment_toss_payments__sidecars',
  't8_payment_worldline__sidecars',
  't8_payment_xendit__sidecars',
  't9_account_qr_code_emv__sidecars',
];

// Slice S10 depends on S4 accounting tables.
const s10Migrations = [
  't1_l10n_fr__sidecars',
  't3_l10n_us__county',
  't9_l10n_account_withholding_tax__sidecars',
  't9_l10n_au__sidecars',
  't9_l10n_ca__sidecars',
  't9_l10n_cn__balance_deduction',
  't9_l10n_din5008__sidecars',
  't9_l10n_eu_account_vies__sidecars',
  't9_l10n_gcc_invoice__sidecars',
  't9_l10n_id__qris',
  't9_l10n_ke__item_code',
  't9_l10n_kr__sidecars',
  't9_l10n_latam_check__check',
  't9_l10n_mx__sidecars',
  't9_l10n_rs__sidecars',
  't9_l10n_sk__sidecars',
  't9_l10n_tr__tax_office',
  't9_l10n_us_account__sidecars',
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
       UNION ALL SELECT 'Currency', id, code FROM "Currency"
       UNION ALL SELECT 'ProductTemplate', id, name::text FROM "ProductTemplate" ORDER BY 1, 2`,
    )
  ).rows;
}

test('slice S4 migrations are pinned and ordered by tier', () => {
  assertMigrationInventory();
  const positions = s4Migrations.map((name) =>
    EXPECTED_MIGRATIONS.indexOf(name as (typeof EXPECTED_MIGRATIONS)[number]),
  );
  expect(positions.every((position) => position >= 0)).toBe(true);
  expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  // Text order is tier order, so no tier above 9 is used (open decision, see s4/decisions.md).
  expect(s4Migrations.every((name) => /^t\d_/.test(name))).toBe(true);
});

test('slice S4 migrations leave existing rows untouched and start empty', async () => {
  await withHistory('accounting_analytic_s4_upgrade', cutoff, async (client) => {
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
          !s4Migrations.includes(name) &&
          !s5Migrations.includes(name) &&
          !s6Migrations.includes(name) &&
          !s7Migrations.includes(name) &&
          !s8Migrations.includes(name) &&
          !s9Migrations.includes(name) &&
          !s10Migrations.includes(name),
      ),
    );
    const before = await snapshot(client);
    await applyAll(client, s4Migrations);
    expect(await snapshot(client)).toEqual(before);
    const counts = await Promise.all(
      [
        'AccountJournal',
        'AccountMove',
        'AccountMoveLine',
        'AccountAnalyticPlan',
        'CompanyAccount',
        'AccountEdiFormat',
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
