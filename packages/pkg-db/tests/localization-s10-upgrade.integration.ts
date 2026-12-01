import { expect, test } from 'bun:test';
import type { Client } from 'pg';
import { withHistory } from './modern-test-helpers';
import { EXPECTED_MIGRATIONS, assertMigrationInventory, migrationSql } from './migration-history';

// Slice S10 migrations replay on top of the pinned history and the earlier slices, and keep existing rows unchanged.
const cutoff = '20261128440000_modern_stock';
const addonMigrations = EXPECTED_MIGRATIONS.filter(
  (name) =>
    /^t\d+_/.test(name) &&
    !name.endsWith('__odoo_column_names') &&
    !name.endsWith('__z_secret_ciphertext'), // Q2 checks replay in secret-ciphertext.integration.ts
);
const s10Migrations = [
  't01_l10n_fr__sidecars',
  't03_l10n_us__county',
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

test('slice S10 migrations are pinned and ordered by tier', () => {
  assertMigrationInventory();
  const positions = s10Migrations.map((name) =>
    EXPECTED_MIGRATIONS.indexOf(name as (typeof EXPECTED_MIGRATIONS)[number]),
  );
  expect(positions.every((position) => position >= 0)).toBe(true);
  expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  // Text order is tier order, so no tier above 9 is used (open decision, see s10/decisions.md).
  expect(s10Migrations.every((name) => /^t\d{2}_/.test(name))).toBe(true);
});

test('slice S10 migrations leave existing rows untouched and start empty', async () => {
  await withHistory('localization_s10_upgrade', cutoff, async (client) => {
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
      addonMigrations.filter((name) => !s10Migrations.includes(name)),
    );
    const before = await snapshot(client);
    await applyAll(client, s10Migrations);
    expect(await snapshot(client)).toEqual(before);
    const counts = await Promise.all(
      ['L10nLatamCheck', 'L10nCnBalanceDeduction', 'L10nKeItemCode', 'CompanyL10nFr'].map(
        async (table) => {
          const result = await client.query<{ n: number }>(
            `SELECT count(*)::int AS n FROM "${table}"`,
          );
          return result.rows[0]?.n;
        },
      ),
    );
    expect(counts).toEqual([0, 0, 0, 0]);
  });
}, 30_000);
