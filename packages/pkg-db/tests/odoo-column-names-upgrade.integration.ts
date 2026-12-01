import { expect, test } from 'bun:test';
import { withHistory } from './modern-test-helpers';
import { EXPECTED_MIGRATIONS, assertMigrationInventory, migrationSql } from './migration-history';

// Slice S11: columns the old naming guard forced to a different spelling get their Odoo names back.
const cutoff = '20261128440000_modern_stock';
const addonMigrations = EXPECTED_MIGRATIONS.filter((name) => /^t\d{2}_/.test(name));
const renameMigrations = addonMigrations.filter((name) => name.endsWith('__odoo_column_names'));
const priorMigrations = addonMigrations.filter(
  (name) =>
    !renameMigrations.includes(name) &&
    !name.endsWith('__trigram_indexes') &&
    !name.endsWith('__z_secret_ciphertext'),
);
const renamed = [
  ['PartnerAddressDetail', 'street_number_2', 'street_number2'],
  ['BarcodeNomenclatureGs1', 'gs1_separator_fnc_1', 'gs1_separator_fnc1'],
  ['FleetVehicleModel', 'default_co_2', 'default_co2'],
  ['HrVersion', 'private_street_2', 'private_street2'],
  ['AccountReport', 'filter_hide0_lines', 'filter_hide_0_lines'],
  ['CardCampaign', 'content_sub_section_1', 'content_sub_section1'],
  ['CardCampaign', 'content_sub_section_2', 'content_sub_section2'],
] as const;

test('column rename migrations are pinned and each sorts after the migration that creates its table', () => {
  assertMigrationInventory();
  expect(renameMigrations).toHaveLength(6);
  for (const name of renameMigrations) {
    const created = priorMigrations.filter((prior) => prior.startsWith(name.split('__')[0] ?? ''));
    expect(created.length).toBeGreaterThan(0);
    expect(created.every((prior) => prior < name)).toBe(true);
  }
});

test('renames give the Odoo spelling and keep CHECK constraints bound to the renamed column', async () => {
  await withHistory('odoo_column_names_upgrade', cutoff, async (client) => {
    const applyAll = (names: readonly string[]) =>
      names.reduce(async (prior, name) => {
        await prior;
        await client.query(await migrationSql(name));
      }, Promise.resolve());
    const columns = async () =>
      new Set(
        (
          await client.query<{ k: string }>(
            `SELECT table_name || '.' || column_name AS k FROM information_schema.columns
             WHERE table_schema = current_schema()`,
          )
        ).rows.map((row) => row.k),
      );
    await applyAll(priorMigrations);
    const before = await columns();
    for (const [table, from, to] of renamed) {
      expect(before.has(`${table}.${from}`)).toBe(true);
      expect(before.has(`${table}.${to}`)).toBe(false);
    }
    await applyAll(renameMigrations);
    const after = await columns();
    for (const [table, from, to] of renamed) {
      expect(after.has(`${table}.${from}`)).toBe(false);
      expect(after.has(`${table}.${to}`)).toBe(true);
    }
    const checks = (
      await client.query<{ conname: string; def: string }>(
        `SELECT conname, pg_get_constraintdef(oid) AS def FROM pg_constraint
         WHERE conrelid IN ('"AccountReport"'::regclass, '"CardCampaign"'::regclass)
           AND conname ~ '(filter_hide|content_sub_section)'`,
      )
    ).rows;
    expect(checks.map((row) => row.conname).sort()).toEqual([
      'AccountReport_filter_hide_0_lines_check',
      'CardCampaign_content_sub_section1_object_check',
      'CardCampaign_content_sub_section2_object_check',
    ]);
    expect(checks.every((row) => !/_[12]\b|hide0/.test(row.def))).toBe(true);
  });
}, 30_000);
