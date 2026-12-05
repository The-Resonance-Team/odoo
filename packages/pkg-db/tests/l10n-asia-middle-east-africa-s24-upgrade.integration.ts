import { expect, test } from 'bun:test';
import type { Client } from 'pg';
import { withHistory } from './modern-test-helpers';
import { EXPECTED_MIGRATIONS, assertMigrationInventory, migrationSql } from './migration-history';

// Slice S24 migrations (tiers 10 to 13) replay on top of the pinned history, every tier 0 to 9 migration and the earlier tier 10+ migrations (S14 to S23), and keep existing rows unchanged.
const cutoff = '20261128440000_modern_stock';
const s24Pattern =
  /^t1\d_(l10n_(anz_ubl_pint|eg|eg_edi_eta|eg_edi_pos|gcc_pos|hk|id_efaktur_coretax|id_pos|in|in_\w+|jo_edi|jo_edi_pos|jp_ubl_pint|ke_edi_tremol|kh|kr_sale|lk|mm|my|my_edi|my_edi_pos|my_ubl_pint|ph|ph_invoice|ph_sale|pk|pk_edi|pk_edi_pos|sa|sa_edi|sa_pos|sg|sg_ubl_pint|th|tw_edi_ecpay|tw_edi_ecpay_\w+|ae_ubl_pint))__/;
const addonMigrations = EXPECTED_MIGRATIONS.filter(
  (name) =>
    /^t0\d_/.test(name) &&
    !name.endsWith('__odoo_column_names') &&
    !name.endsWith('__z_secret_ciphertext'), // Q2 checks replay in secret-ciphertext.integration.ts
);
const s24Migrations = EXPECTED_MIGRATIONS.filter(
  (name) => s24Pattern.test(name) && !name.endsWith('__z_secret_ciphertext'),
);
// Migrations of tier 10 and above that other slices pinned before this one (S14 to S23). They are tables this slice's sidecars point at.
// t15 account_tax* also touches S24 tables, so apply it after S24 migrations in this replay.
const earlier = EXPECTED_MIGRATIONS.filter(
  (name) =>
    /^t1\d_/.test(name) &&
    !s24Pattern.test(name) &&
    !name.endsWith('__z_secret_ciphertext') && // Q2 checks replay in secret-ciphertext.integration.ts
    !name.startsWith('t15_website_event_booth_sale_exhibitor__account_tax') &&
    name !== 't15_website_event_booth_sale_exhibitor__tax_schema_drift_alignment',
);
const laterTax = EXPECTED_MIGRATIONS.filter((name) =>
  name.startsWith('t15_website_event_booth_sale_exhibitor__account_tax'),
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
       UNION ALL SELECT 'StockWarehouse', id, name FROM "StockWarehouse" ORDER BY 1, 2`,
    )
  ).rows;
}

test('slice S24 migrations are pinned, ordered by tier and start after tier 9', () => {
  assertMigrationInventory();
  const all = EXPECTED_MIGRATIONS.filter((name) => s24Pattern.test(name));
  expect(all).toHaveLength(49);
  const positions = all.map((name) =>
    EXPECTED_MIGRATIONS.indexOf(name as (typeof EXPECTED_MIGRATIONS)[number]),
  );
  expect(positions.every((position) => position >= 0)).toBe(true);
  expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  expect(positions[0]).toBeGreaterThan(
    EXPECTED_MIGRATIONS.indexOf('t09_website_project__project_sidecars'),
  );
  expect(s24Migrations).toHaveLength(40);
  expect(all.filter((name) => name.endsWith('__z_secret_ciphertext'))).toHaveLength(9);
});

test('slice S24 migrations leave existing rows untouched and start empty', async () => {
  await withHistory('l10n_asia_middle_east_africa_s24_upgrade', cutoff, async (client) => {
    await client.query(`
      INSERT INTO "Partner" (id, name) OVERRIDING SYSTEM VALUE VALUES (2, 'Company');
      INSERT INTO "Currency" (id, code, symbol) OVERRIDING SYSTEM VALUE VALUES (1, 'USD', '$');
      INSERT INTO "Company" (id, name, partner_id, currency_id) OVERRIDING SYSTEM VALUE VALUES (1, 'Company', 2, 1);
    `);
    await applyAll(client, addonMigrations);
    await applyAll(client, earlier);
    const before = await snapshot(client);
    await applyAll(client, s24Migrations);
    expect(await snapshot(client)).toEqual(before);
    await applyAll(client, laterTax);
    const counts = await Promise.all(
      [
        'l10n_in_pan_entity',
        'l10n_sa_edi_document',
        '"PartnerL10nSaEdi"',
        '"CompanyL10nInEdi"',
      ].map(async (table) => {
        const result = await client.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${table}`);
        return result.rows[0]?.n;
      }),
    );
    expect(counts).toEqual([0, 0, 0, 0]);
  });
});
