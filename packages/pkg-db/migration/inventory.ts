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
  't0_base__kernel_registry_support',
  't1_base_sparse_field__field_serialization',
  't1_l10n_fr__sidecars',
  't1_populate__populate_jobs',
  't1_printer__printers',
  't1_social_media__social_sidecars',
  't1_web__user_settings_embedded_actions',
  't2_auth_totp__totp_devices',
  't2_barcodes__barcode_rules',
  't2_base_address_extended__cities_address_parts',
  't2_base_import__import_mapping',
  't2_bus__bus_message',
  't2_onboarding__onboarding',
  't2_resource__resource_calendars',
  't2_web_tour__tours',
  't3_auth_ldap__company_ldap',
  't3_auth_passkey__passkey_keys',
  't3_barcodes_gs1_nomenclature__gs1_rules_sidecar',
  't3_base_geolocalize__geolocalization',
  't3_certificate__certificates',
  't3_html_editor__attachment_original',
  't3_iap__iap_accounts',
  't3_l10n_us__county',
  't3_microsoft_account__user_tokens',
  't4_mail__discuss_templates_aliases',
  't5_analytic__analytic_accounting',
  't5_auth_signup__partner_signup_sidecar',
  't5_calendar__calendar_events',
  't5_data_recycle__recycle_rules',
  't5_fleet__fleet',
  't5_gamification__gamification',
  't5_google_gmail__fetchmail_tokens',
  't5_link_tracker__link_tracker',
  't5_lunch__lunch',
  't5_mail_bot__user_bot_sidecar',
  't5_mail_tracking__message_source_sidecar',
  't5_maintenance__maintenance',
  't5_microsoft_outlook__fetchmail_tokens',
  't5_phone_validation__phone_blacklist',
  't5_privacy_lookup__privacy_log',
  't5_product__variant_links',
  't5_rating__ratings',
  't6_auth_oauth__oauth_providers',
  't6_auth_timeout__group_timeouts',
  't6_fleet_maintenance__fleet_sidecars',
  't6_google_calendar__sync_sidecars',
  't6_microsoft_calendar__sync_sidecars',
  't6_partner_autocomplete__company_enrich_sidecar',
  't6_portal__portal_entries',
  't6_sms__sms_templates_tracking',
  't6_snailmail__letters',
  't7_calendar_sms__alarm_sidecar',
  't7_digest__digests_tips',
  't7_mail_group__mail_groups',
  't7_mail_tracking_sms__message_source_sidecar',
  't7_payment__payment_core',
  't7_portal_rating__rating_sidecar',
  't7_sms_twilio__twilio_numbers',
  't8_account__accounting',
  't8_base_automation__automation_rules',
  't8_crm__crm',
  't8_event__event',
  't8_hr__hr',
  't8_im_livechat__livechat',
  't8_mass_mailing__mass_mailing',
  't8_payment_adyen__sidecars',
  't8_payment_aps__sidecars',
  't8_payment_asiapay__sidecars',
  't8_payment_authorize__sidecars',
  't8_payment_buckaroo__sidecars',
  't8_payment_custom__custom_sidecars',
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
  't8_project__project',
  't8_spreadsheet_dashboard__dashboards',
  't8_stock__inventory',
  't8_survey__survey',
  't8_website__website',
  't9_account_check_printing__check_sidecars',
  't9_account_debit_note__debit_sidecars',
  't9_account_edi__edi',
  't9_account_edi_proxy_client__edi_proxy',
  't9_account_edi_ubl_cii__ubl_sidecars',
  't9_account_fleet__fleet_sidecars',
  't9_account_payment__payment_links',
  't9_account_qr_code_emv__sidecars',
  't9_account_test__assert_test',
  't9_crm_livechat__crm_livechat_sidecars',
  't9_event_booth__booth',
  't9_event_crm__crm',
  't9_event_product__product',
  't9_hr_address_extended__address_sidecars',
  't9_hr_expense__expense',
  't9_hr_fleet__fleet_sidecars',
  't9_hr_gamification__gamification_sidecars',
  't9_hr_maintenance__maintenance_sidecars',
  't9_hr_recruitment__recruitment',
  't9_hr_skills__skills',
  't9_hr_timesheet__timesheet_sidecars',
  't9_hr_work_entry__work_entry',
  't9_iap_crm__iap_sidecars',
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
  't9_loyalty__loyalty',
  't9_mail_tracking_mass_mailing__tracking_sidecars',
  't9_marketing_card__marketing_card',
  't9_mass_mailing_crm__crm_sidecars',
  't9_mass_mailing_sms__sms_sidecars',
  't9_mrp__manufacturing',
  't9_point_of_sale__point_of_sale',
  't9_product_email_template__template_sidecar',
  't9_product_expiry__expiry_sidecars',
  't9_project_sms__sms_sidecars',
  't9_project_stock__stock_sidecars',
  't9_purchase__purchasing',
  't9_snailmail_account__invoice_sending',
  't9_stock_account__valuation_sidecars',
  't9_stock_fleet__fleet_sidecars',
  't9_stock_maintenance__maintenance_sidecars',
  't9_stock_sms__sms_sidecars',
  't9_survey_crm__crm_sidecars',
  't9_website_address_autocomplete__autocomplete_sidecars',
  't9_website_crm__crm_sidecars',
  't9_website_livechat__livechat_sidecars',
  't9_website_partner__partner_sidecars',
  't9_website_project__project_sidecars',
] as const);

const DEFAULT_MIGRATIONS_DIR = new URL('../prisma/migrations/', import.meta.url);
const LEGACY_COUNT = 38;
const LEGACY_CHECKSUM = 'b672520c99eba0ca80f1d3fcc1ba7140d71106eba8722431b6ad2b0ee2b868c9';
const HISTORY_COUNT = 198;
const HISTORY_CHECKSUM = 'cfd66b6807ceb5f4592f81af90c47eefb476c6bea7a0f6311eae0b44a45c2fd6';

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
