import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from 'pg';
import {
  FIXTURE_SESSION_OPTIONS,
  createEmptyMigrationFixture,
  fixtureCleanupFailure,
  getOwnedDetails,
  getOwnedEndpoint,
  stopMigrationFixture,
} from './fixture';
import type { FixtureGrant } from './fixture';
import { MigrationOwnershipError, MigrationPreflightError } from './errors';
import { fixtureUrl } from './fixture-deploy';
import { dockerEnv, runPrisma } from './fixture-docker';
import { EXPECTED_MIGRATIONS, assertStagedLegacyHistory, historyThrough } from './inventory';
import { verifyOwnedEndpoint } from './ownership';

const MIGRATIONS = new URL('../prisma/migrations/', import.meta.url);
const PACKAGE_ROOT = fileURLToPath(new URL('..', import.meta.url));
const BEFORE = '20261129020000_analytic_plan_parent';
const AFTER = [
  '20261129030000_typed_migration_evidence',
  '20261129040000_wide_migration_keys',
  '20261129050000_res_currency_identity',
  '20261129060000_res_partner_identity',
  't0_base__kernel_registry_support',
  't1_base_sparse_field__field_serialization',
  't1_populate__populate_jobs',
  't1_printer__printers',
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
  't3_microsoft_account__user_tokens',
  't4_mail__discuss_templates_aliases',
  't5_analytic__analytic_accounting',
  't5_auth_signup__partner_signup_sidecar',
  't5_calendar__calendar_events',
  't5_data_recycle__recycle_rules',
  't5_google_gmail__fetchmail_tokens',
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
  't8_im_livechat__livechat',
  't8_payment_custom__custom_sidecars',
  't8_spreadsheet_dashboard__dashboards',
  't8_stock__inventory',
  't9_account_check_printing__check_sidecars',
  't9_account_debit_note__debit_sidecars',
  't9_account_edi__edi',
  't9_account_edi_proxy_client__edi_proxy',
  't9_account_edi_ubl_cii__ubl_sidecars',
  't9_account_payment__payment_links',
  't9_account_test__assert_test',
  't9_crm_livechat__crm_livechat_sidecars',
  't9_iap_crm__iap_sidecars',
  't9_loyalty__loyalty',
  't9_mrp__manufacturing',
  't9_point_of_sale__point_of_sale',
  't9_product_email_template__template_sidecar',
  't9_product_expiry__expiry_sidecars',
  't9_purchase__purchasing',
  't9_snailmail_account__invoice_sending',
  't9_stock_account__valuation_sidecars',
  't9_stock_maintenance__maintenance_sidecars',
  't9_stock_sms__sms_sidecars',
] as const;

async function withCleanup(
  work: () => Promise<void>,
  cleanup: () => void | Promise<void>,
  message: string,
): Promise<void> {
  try {
    await work();
  } catch (error) {
    try {
      await cleanup();
    } catch (cleanupError) {
      throw new AggregateError([error, cleanupError], message, {
        cause: cleanupError,
      });
    }
    throw error;
  }
  await cleanup();
}

async function deploy(grant: FixtureGrant, staged?: string): Promise<void> {
  const details = getOwnedDetails(grant);
  await verifyOwnedEndpoint(details);
  const endpoint = getOwnedEndpoint(grant);
  const result = runPrisma(
    details.containerId,
    [
      'migrate',
      'deploy',
      ...(staged ? ['--config', join(PACKAGE_ROOT, 'prisma.legacy.config.ts')] : []),
    ],
    {
      ...dockerEnv(),
      DATABASE_URL: fixtureUrl(endpoint.database, endpoint.password),
      SHADOW_DATABASE_URL: 'postgresql://stub:stub@127.0.0.1:1/stub_shadow',
      ...(staged ? { LEGACY_MIGRATIONS_DIR: staged } : {}),
    },
    PACKAGE_ROOT,
  );
  if (result.status !== 0) {
    throw new MigrationPreflightError('could not deploy migrations to the owned legacy fixture');
  }
}

async function deployHistory(grant: FixtureGrant, history: readonly string[]): Promise<void> {
  const details = getOwnedDetails(grant);
  await verifyOwnedEndpoint(details);
  const temp = mkdtempSync(join(details.socket.shared, 'legacy-'));
  await withCleanup(
    async () => {
      const staged = join(temp, 'migrations');
      mkdirSync(staged);
      history.forEach((name) => {
        const directory = join(staged, name);
        mkdirSync(directory);
        copyFileSync(
          fileURLToPath(new URL(`${name}/migration.sql`, MIGRATIONS)),
          join(directory, 'migration.sql'),
        );
      });
      copyFileSync(
        fileURLToPath(new URL('migration_lock.toml', MIGRATIONS)),
        join(staged, 'migration_lock.toml'),
      );
      assertStagedLegacyHistory(staged);
      await deploy(grant, join('/fixture', basename(temp), 'migrations'));
    },
    () => rmSync(temp, { recursive: true, force: true }),
    `legacy migration staging and cleanup failed; directory ${temp}`,
  );
}

/** Create only the fixed pre-evidence history and upgrade it on an owned fixture. */
export async function createLegacyEvidenceFixture(): Promise<FixtureGrant> {
  const history = historyThrough(BEFORE);
  if (
    EXPECTED_MIGRATIONS.length !== history.length + AFTER.length ||
    AFTER.some((name, index) => EXPECTED_MIGRATIONS[history.length + index] !== name)
  ) {
    throw new Error('legacy fixture migration history changed');
  }
  const grant = await createEmptyMigrationFixture();
  try {
    await deployHistory(grant, history);
    const details = getOwnedDetails(grant);
    await verifyOwnedEndpoint(details);
    const endpoint = getOwnedEndpoint(grant);
    const client = new Client({
      host: endpoint.host,
      port: endpoint.port,
      database: endpoint.database,
      user: 'postgres',
      password: endpoint.password,
      options: FIXTURE_SESSION_OPTIONS,
      ssl: false,
      sslnegotiation: 'postgres',
      client_encoding: 'UTF8',
    });
    await withCleanup(
      async () => {
        await client.connect();
        const owned = await details.client.$queryRaw<
          Array<{ db: string; addr: string | null; port: number | null }>
        >`SELECT current_database() AS db, inet_server_addr()::text AS addr, inet_server_port() AS port`;
        const actual = await client.query<{
          db: string;
          addr: string | null;
          port: number | null;
          schema: string;
          read_only: string;
        }>(
          `SELECT current_database() AS db, inet_server_addr()::text AS addr, inet_server_port() AS port,
                current_schema() AS schema, current_setting('transaction_read_only') AS read_only`,
        );
        if (
          owned.length !== 1 ||
          actual.rows.length !== 1 ||
          owned[0]?.db !== actual.rows[0]?.db ||
          owned[0]?.addr !== actual.rows[0]?.addr ||
          owned[0]?.port !== actual.rows[0]?.port ||
          actual.rows[0]?.schema !== 'public' ||
          actual.rows[0]?.read_only !== 'off'
        ) {
          throw new MigrationOwnershipError('legacy fixture endpoint changed');
        }
        await verifyOwnedEndpoint(details);
        await client.query(
          `INSERT INTO "MigrationUnresolvedReference"
         (source_installation, source_model, source_record_id, source_value, scope)
         VALUES ($1, $2, $3, $4, $5)`,
          [
            'legacy-upgrade',
            'account.analytic.plan',
            'legacy-plan',
            'legacy-value',
            'legacy-upgrade-scope',
          ],
        );
        await verifyOwnedEndpoint(details);
        const checkpoint = await client.query<{ id: string }>(
          `INSERT INTO "MigrationCheckpoint"
         (source_installation, scope, batch_key, source_version, addon_profile,
          script_version, content_hash, mapped_count)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
          [
            'legacy-upgrade',
            'legacy-upgrade-scope',
            'legacy-upgrade-batch',
            '20.0',
            'base',
            'tracer-1',
            'synthetic',
            1,
          ],
        );
        const checkpointId = checkpoint.rows[0]?.id;
        if (!checkpointId) throw new Error('legacy fixture checkpoint was not created');
        await verifyOwnedEndpoint(details);
        await client.query(
          `INSERT INTO "MigrationCheckpointIdentity"
         (checkpoint_id, source_installation, source_model, source_record_id)
         VALUES ($1, $2, $3, $4)`,
          [checkpointId, 'legacy-upgrade', 'account.analytic.plan', 'legacy-plan'],
        );
        await deploy(grant);
      },
      () => client.end(),
      'legacy fixture setup and client disconnect failed',
    );
    return grant;
  } catch (error) {
    const { containerId, runLabel, socket } = getOwnedDetails(grant);
    try {
      await stopMigrationFixture(grant);
    } catch (cleanupError) {
      throw fixtureCleanupFailure(error, cleanupError, containerId, runLabel, socket.root);
    }
    throw error;
  }
}
