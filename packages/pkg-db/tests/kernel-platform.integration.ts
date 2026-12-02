import { expect, test } from 'bun:test';
import { seedBase, statesOf } from './kernel-platform-helpers';
import { inRolledBackTransaction } from './modern-test-helpers';

// Slice S1 (kernel and platform): tables owned by `base` and the platform addons.
const idTables = [
  'Addon',
  'AddonDependency',
  'AddonExclusion',
  'ModelConstraint',
  'ModelRelation',
  'PropertiesBaseDefinition',
  'Asset',
  'ReportLayout',
  'MailServer',
  'LogEntry',
  'Profile',
  'ProfileQuery',
  'UserApiKey',
  'UserDeletion',
  'UserLog',
  'UserSettings',
  'UserDeviceLog',
  'Website',
  'UserSettingsEmbeddedAction',
  'Onboarding',
  'OnboardingStep',
  'OnboardingProgress',
  'OnboardingProgressStep',
  'BusMessage',
  'Tour',
  'TourStep',
  'City',
  'CertificateKey',
  'Certificate',
  'CompanyLdap',
  'PasskeyKey',
  'TotpDevice',
  'IapService',
  'IapServicePack',
  'IapAccount',
  'GeoProvider',
  'ImportMapping',
  'Printer',
  'PopulateBlueprint',
  'PopulateSession',
  'PopulateJob',
  'PopulateModelData',
];
const linkTables = [
  'AddonCountry',
  'OnboardingStepLink',
  'OnboardingProgressStepLink',
  'TourConsumedUser',
  'IapAccountCompany',
  'IapAccountWarningUser',
  'PrinterReport',
];
const sidecars = [
  'UserTourSetting',
  'PartnerAddressDetail',
  'CountryAddressSetting',
  'UserTotpState',
  'PartnerGeolocation',
  'AttachmentOriginal',
  'ModelFieldSerialization',
  'UserMicrosoftToken',
];

test('slice S1 tables exist, ids are identity and no timestamp is naive', async () => {
  await inRolledBackTransaction(async (client) => {
    const all = [...idTables, ...linkTables, ...sidecars];
    const found = (
      await client.query<{ table_name: string }>(
        `SELECT table_name FROM information_schema.tables
         WHERE table_schema = current_schema() AND table_name = ANY($1)`,
        [all],
      )
    ).rows.map((row) => row.table_name);
    expect(found.sort()).toEqual([...all].sort());
    const identity = (
      await client.query<{ table_name: string; attidentity: string; has_default: boolean }>(
        `SELECT c.relname AS table_name, a.attidentity, a.atthasdef AS has_default
         FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid
         WHERE c.relnamespace = current_schema()::regnamespace AND a.attname = 'id'
           AND c.relname = ANY($1) ORDER BY c.relname`,
        [idTables],
      )
    ).rows;
    expect(identity.map((row) => row.table_name)).toEqual([...idTables].sort());
    expect(identity.filter((row) => row.attidentity !== 'a' || row.has_default)).toEqual([]);
    const naive = (
      await client.query(
        `SELECT table_name, column_name FROM information_schema.columns
         WHERE table_schema = current_schema() AND table_name = ANY($1)
           AND data_type = 'timestamp without time zone'`,
        [all],
      )
    ).rows;
    expect(naive).toEqual([]);
  });
});

test('slice S1 adds the base columns to Company, Country and User', async () => {
  await inRolledBackTransaction(async (client) => {
    const columns = async (table: string) =>
      (
        await client.query<{ column_name: string }>(
          `SELECT column_name FROM information_schema.columns
           WHERE table_schema = current_schema() AND table_name = $1`,
          [table],
        )
      ).rows.map((row) => row.column_name);
    expect(await columns('Company')).toEqual(
      expect.arrayContaining([
        'sequence',
        'parent_path',
        'email',
        'phone',
        'report_header',
        'report_footer',
        'company_details',
        'uses_default_logo',
        'primary_color',
        'secondary_color',
        'font',
        'table_design',
        'paperformat_id',
        'external_report_layout_id',
      ]),
    );
    expect(await columns('Country')).toContain('address_view_id');
    expect(await columns('User')).toContain('action_id');
  });
});

test('closed selections and translated columns are constrained', async () => {
  await inRolledBackTransaction(async (client) => {
    await seedBase(client);
    const rejected = [
      `INSERT INTO "Addon" (name, state) VALUES ('a1', 'broken')`,
      `INSERT INTO "Addon" (name, license) VALUES ('a2', 'MIT')`,
      `INSERT INTO "Addon" (name, summary) VALUES ('a3', '"text"'::jsonb)`,
      `INSERT INTO "Asset" (sequence, name, bundle, path, directive) VALUES (1, 'n', 'b', 'p', 'nope')`,
      `INSERT INTO "LogEntry" (name, type, path, func, line, message) VALUES ('n', 'other', 'p', 'f', '1', 'm')`,
      `INSERT INTO "MailServer" (name, smtp_authentication, smtp_encryption) VALUES ('m', 'login', 'tls')`,
      `INSERT INTO "MailServer" (name, smtp_authentication, smtp_encryption) VALUES ('m', 'certificate', 'none')`,
      `INSERT INTO "UserDeletion" (state) VALUES ('later')`,
      `UPDATE "Company" SET font = 'Comic' WHERE id = 1`,
      `UPDATE "Company" SET table_design = 'plain' WHERE id = 1`,
      `UPDATE "Company" SET report_footer = '[]'::jsonb WHERE id = 1`,
      `INSERT INTO "UserApiKey" (name, user_id, "index", key) VALUES ('k', 7, 'short', 'h')`,
      `INSERT INTO "Onboarding" (route_name, name) VALUES ('r', '"x"'::jsonb)`,
      `INSERT INTO "OnboardingStep" (button_text) VALUES ('"Go"'::jsonb)`,
      `INSERT INTO "Tour" (name, rainbow_man_message) VALUES ('t', '[]'::jsonb)`,
      `INSERT INTO "IapService" (technical_name, name, description, unit_name, integer_balance)
       VALUES ('s', '"n"'::jsonb, '{}', '{}', true)`,
      `INSERT INTO "Printer" (name, type) VALUES ('p', 'pdf')`,
      `INSERT INTO "PopulateBlueprint" (name) VALUES ('b')`,
      `INSERT INTO "Certificate" (company_id, content_format) VALUES (1, 'jks')`,
    ];
    expect((await statesOf(client, rejected)).map(([, state]) => state)).toEqual(
      rejected.map(() => '23514'),
    );
    const accepted = [
      `INSERT INTO "Addon" (name, state, license) VALUES ('ok', 'to upgrade', 'LGPL-3')`,
      `INSERT INTO "MailServer" (name, smtp_authentication, smtp_encryption) VALUES ('m', 'cli', 'none')`,
      `INSERT INTO "UserApiKey" (name, user_id, "index", key) VALUES ('k', 7, 'abcdefgh', 'h')`,
      `INSERT INTO "Certificate" (company_id, scope) VALUES (1, 'future_scope')`,
    ];
    expect((await statesOf(client, accepted)).map(([, state]) => state)).toEqual(
      accepted.map(() => null),
    );
  });
});
