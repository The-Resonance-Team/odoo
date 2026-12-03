import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const EXPECTED_MIGRATIONS = Object.freeze([
  '20261128063000_init',
  '20261128070000_foundation',
  '20261128120000_partner_classification',
  '20261128130000_snake_case',
  '20261128140000_base_locale_banking',
  '20261128150000_base_role_metadata',
  '20261128160000_units_of_measure',
  '20261128170000_product_catalog',
  '20261128180000_base_technical_metadata',
  '20261128190000_attachments_product_documents',
  '20261128200000_base_access_rules',
  '20261128210000_source_mapping_fixes',
  '20261128220000_base_sequences_product_extensions',
  '20261128230000_base_actions',
  '20261128240000_base_cron',
  '20261128250000_action_cron_mapping_fixes',
  '20261128260000_base_ui_report_filter_export',
  '20261128270000_base_embedded_actions_defaults',
  '20261128280000_base_mail_foundation',
  '20261128290000_base_mail_notification_activity',
  '20261128300000_mail_activity_checkpoint_repair',
  '20261128310000_base_sales_team',
  '20261128320000_sales_team_tag_unique_constraint',
  '20261128330000_base_utm',
  '20261128340000_utm_semantic_join_columns',
  '20261128350000_base_stock',
  '20261128360000_base_stock_warehouse',
  '20261128370000_base_stock_package_quant',
  '20261128380000_base_stock_movement',
  '20261128390000_modern_base_core',
  '20261128400000_modern_technical_product',
  '20261128410000_modern_ui_actions',
  '20261128420000_modern_mail',
  '20261128430000_modern_sales_utm',
  '20261128440000_modern_stock',
  '20261129000000_source_identity_checkpoint',
  '20261129010000_analytic_account_identity',
  '20261129020000_analytic_plan_parent',
  '20261129030000_typed_migration_evidence',
  '20261129040000_wide_migration_keys',
  '20261129050000_res_currency_identity',
  '20261129060000_res_partner_identity',
  't00_base__kernel_registry_support',
  't00_base__pg_trgm',
  't01_base_sparse_field__field_serialization',
  't01_l10n_fr__sidecars',
  't01_populate__populate_jobs',
  't01_printer__printers',
  't01_social_media__social_sidecars',
  't01_web__user_settings_embedded_actions',
  't02_auth_totp__totp_devices',
  't02_barcodes__barcode_rules',
  't02_base_address_extended__cities_address_parts',
  't02_base_address_extended__odoo_column_names',
  't02_base_import__import_mapping',
  't02_bus__bus_message',
  't02_onboarding__onboarding',
  't02_resource__resource_calendars',
  't02_web_tour__tours',
  't03_auth_ldap__company_ldap',
  't03_auth_passkey__passkey_keys',
  't03_barcodes_gs1_nomenclature__gs1_rules_sidecar',
  't03_barcodes_gs1_nomenclature__odoo_column_names',
  't03_base_geolocalize__geolocalization',
  't03_certificate__certificates',
  't03_html_editor__attachment_original',
  't03_iap__iap_accounts',
  't03_l10n_us__county',
  't03_microsoft_account__user_tokens',
  't04_mail__discuss_templates_aliases',
  't04_mail__trigram_indexes',
  't05_analytic__analytic_accounting',
  't05_analytic__trigram_indexes',
  't05_auth_signup__partner_signup_sidecar',
  't05_calendar__calendar_events',
  't05_data_recycle__recycle_rules',
  't05_fleet__fleet',
  't05_fleet__odoo_column_names',
  't05_gamification__gamification',
  't05_google_gmail__fetchmail_tokens',
  't05_link_tracker__link_tracker',
  't05_lunch__lunch',
  't05_mail_bot__user_bot_sidecar',
  't05_mail_tracking__message_source_sidecar',
  't05_maintenance__maintenance',
  't05_microsoft_outlook__fetchmail_tokens',
  't05_phone_validation__phone_blacklist',
  't05_privacy_lookup__privacy_log',
  't05_product__variant_links',
  't05_rating__ratings',
  't06_auth_oauth__oauth_providers',
  't06_auth_timeout__group_timeouts',
  't06_fleet_maintenance__fleet_sidecars',
  't06_google_calendar__sync_sidecars',
  't06_microsoft_calendar__sync_sidecars',
  't06_partner_autocomplete__company_enrich_sidecar',
  't06_portal__portal_entries',
  't06_sms__sms_templates_tracking',
  't06_snailmail__letters',
  't07_calendar_sms__alarm_sidecar',
  't07_digest__digests_tips',
  't07_mail_group__mail_groups',
  't07_mail_tracking_sms__message_source_sidecar',
  't07_payment__payment_core',
  't07_portal_rating__rating_sidecar',
  't07_sms_twilio__twilio_numbers',
  't08_account__accounting',
  't08_account__odoo_column_names',
  't08_account__trigram_indexes',
  't08_base_automation__automation_rules',
  't08_crm__crm',
  't08_crm__trigram_indexes',
  't08_event__event',
  't08_event__trigram_indexes',
  't08_hr__hr',
  't08_hr__odoo_column_names',
  't08_hr__trigram_indexes',
  't08_im_livechat__livechat',
  't08_mass_mailing__mass_mailing',
  't08_payment_adyen__sidecars',
  't08_payment_aps__sidecars',
  't08_payment_asiapay__sidecars',
  't08_payment_authorize__sidecars',
  't08_payment_buckaroo__sidecars',
  't08_payment_custom__custom_sidecars',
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
  't08_project__project',
  't08_project__trigram_indexes',
  't08_spreadsheet_dashboard__dashboards',
  't08_stock__inventory',
  't08_survey__survey',
  't08_website__website',
  't09_account_check_printing__check_sidecars',
  't09_account_debit_note__debit_sidecars',
  't09_account_edi__edi',
  't09_account_edi_proxy_client__edi_proxy',
  't09_account_edi_ubl_cii__ubl_sidecars',
  't09_account_fleet__fleet_sidecars',
  't09_account_payment__payment_links',
  't09_account_qr_code_emv__sidecars',
  't09_account_test__assert_test',
  't09_crm_livechat__crm_livechat_sidecars',
  't09_event_booth__booth',
  't09_event_crm__crm',
  't09_event_product__product',
  't09_hr_address_extended__address_sidecars',
  't09_hr_expense__expense',
  't09_hr_fleet__fleet_sidecars',
  't09_hr_gamification__gamification_sidecars',
  't09_hr_maintenance__maintenance_sidecars',
  't09_hr_recruitment__recruitment',
  't09_hr_recruitment__trigram_indexes',
  't09_hr_skills__skills',
  't09_hr_timesheet__timesheet_sidecars',
  't09_hr_work_entry__work_entry',
  't09_iap_crm__iap_sidecars',
  't09_l10n_account_withholding_tax__sidecars',
  't09_l10n_au__sidecars',
  't09_l10n_ca__sidecars',
  't09_l10n_cn__balance_deduction',
  't09_l10n_din5008__sidecars',
  't09_l10n_eu_account_vies__sidecars',
  't09_l10n_gcc_invoice__sidecars',
  't09_l10n_id__qris',
  't09_l10n_ke__item_code',
  't09_l10n_kr__sidecars',
  't09_l10n_latam_check__check',
  't09_l10n_mx__sidecars',
  't09_l10n_rs__sidecars',
  't09_l10n_sk__sidecars',
  't09_l10n_tr__tax_office',
  't09_l10n_us_account__sidecars',
  't09_loyalty__loyalty',
  't09_mail_tracking_mass_mailing__tracking_sidecars',
  't09_marketing_card__marketing_card',
  't09_marketing_card__odoo_column_names',
  't09_mass_mailing_crm__crm_sidecars',
  't09_mass_mailing_sms__sms_sidecars',
  't09_mrp__manufacturing',
  't09_point_of_sale__point_of_sale',
  't09_product_email_template__template_sidecar',
  't09_product_expiry__expiry_sidecars',
  't09_project_sms__sms_sidecars',
  't09_project_stock__stock_sidecars',
  't09_purchase__purchasing',
  't09_purchase__trigram_indexes',
  't09_snailmail_account__invoice_sending',
  't09_stock_account__valuation_sidecars',
  't09_stock_fleet__fleet_sidecars',
  't09_stock_maintenance__maintenance_sidecars',
  't09_stock_sms__sms_sidecars',
  't09_survey_crm__crm_sidecars',
  't09_website_address_autocomplete__autocomplete_sidecars',
  't09_website_crm__crm_sidecars',
  't09_website_livechat__livechat_sidecars',
  't09_website_partner__partner_sidecars',
  't09_website_project__project_sidecars',
] as const);

const DEFAULT_MIGRATIONS_DIR = new URL('../prisma/migrations/', import.meta.url);
const LEGACY_COUNT = 38;
const LEGACY_CHECKSUM = 'b672520c99eba0ca80f1d3fcc1ba7140d71106eba8722431b6ad2b0ee2b868c9';
const HISTORY_COUNT = 214;
const HISTORY_CHECKSUM = 'd49448a1951b3755242926b8b8171e2dd590ceabfd8f7c132906cbfc622ac4ff';

function verifyHistory(root: string, count: number, expected: string): void {
  const digest = createHash('sha256');
  for (const name of EXPECTED_MIGRATIONS.slice(0, count)) {
    const sql = readFileSync(`${root}/${name}/migration.sql`);
    const fileHash = createHash('sha256').update(sql).digest('hex');
    digest.update(`${name}:${fileHash}\n`);
  }
  if (EXPECTED_MIGRATIONS.length < count || digest.digest('hex') !== expected) {
    throw new Error('Migration history contents differ from pinned history');
  }
}

/** Verify copied legacy SQL before Prisma reads it from staging. */
export function assertStagedLegacyHistory(root: string): void {
  verifyHistory(root, LEGACY_COUNT, LEGACY_CHECKSUM);
}

// Fails closed on missing or unexpected migration directories and on missing
// migration.sql files. Every pinned replay calls this first, including a
// focused test selection; no helper may silently skip or add a migration.
export function assertMigrationInventoryAt(dir: string | URL = DEFAULT_MIGRATIONS_DIR): void {
  const root = typeof dir === 'string' ? dir : fileURLToPath(dir);
  const actual = readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  const expected = [...EXPECTED_MIGRATIONS].sort();
  if (actual.length !== expected.length || actual.some((name, index) => name !== expected[index])) {
    throw new Error('Migration inventory differs from pinned history');
  }
  for (const name of EXPECTED_MIGRATIONS) {
    if (!existsSync(`${root}/${name}/migration.sql`)) {
      throw new Error(`Missing migration.sql for pinned migration: ${name}`);
    }
  }
  verifyHistory(root, HISTORY_COUNT, HISTORY_CHECKSUM);
}

export function assertMigrationInventory(): void {
  assertMigrationInventoryAt(DEFAULT_MIGRATIONS_DIR);
}

export function historyThrough(name: string, dir?: string | URL): readonly string[] {
  assertMigrationInventoryAt(dir);
  const index = EXPECTED_MIGRATIONS.indexOf(name as (typeof EXPECTED_MIGRATIONS)[number]);
  if (index < 0) throw new Error(`Unknown pinned migration cutoff: ${name}`);
  return EXPECTED_MIGRATIONS.slice(0, index + 1);
}

export async function migrationSql(name: string, dir?: string | URL): Promise<string> {
  assertMigrationInventoryAt(dir);
  if (!EXPECTED_MIGRATIONS.includes(name as (typeof EXPECTED_MIGRATIONS)[number])) {
    throw new Error(`Unexpected migration requested: ${name}`);
  }
  const root = dir
    ? typeof dir === 'string'
      ? dir
      : fileURLToPath(dir)
    : fileURLToPath(DEFAULT_MIGRATIONS_DIR);
  return Bun.file(`${root}/${name}/migration.sql`).text();
}
