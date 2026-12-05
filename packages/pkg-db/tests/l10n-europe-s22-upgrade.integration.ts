import { expect, test } from 'bun:test';
import type { Client } from 'pg';
import { withHistory } from './modern-test-helpers';
import { EXPECTED_MIGRATIONS, assertMigrationInventory, migrationSql } from './migration-history';

// Slice S22 migrations (tiers 10 to 13) replay on top of the pinned history, every tier 0 to 9 migration and the earlier tier 10+ migrations (S14 to S21), and keep existing rows unchanged.
const cutoff = '20261128440000_modern_stock';
const s22Pattern =
  /^t1\d_(l10n_(be|bg_ledger|ch|cz|de|dk|dk_fik|ee|es|es_\w+|fi|fr_\w+|gr_edi\w*|hr_edi|hu_edi|it_edi\w*|it_stock_ddt|lt|nl|no|pl|pl_edi\w*|pt|ro|ro_edi\w*|rs_edi|se|si))__/;
const addonMigrations = EXPECTED_MIGRATIONS.filter(
  (name) =>
    /^t0\d_/.test(name) &&
    !name.endsWith('__odoo_column_names') &&
    !name.endsWith('__z_secret_ciphertext'), // Q2 checks replay in secret-ciphertext.integration.ts
);

const s22Migrations = EXPECTED_MIGRATIONS.filter(
  (name) => s22Pattern.test(name) && !name.endsWith('__z_secret_ciphertext'),
);
// Migrations of tier 10 and above that other slices pinned before this one (S14 to S21). They are tables this slice's sidecars point at.
const earlier = EXPECTED_MIGRATIONS.filter(
  (name) =>
    /^t1\d_/.test(name) &&
    !s22Pattern.test(name) &&
    !name.endsWith('__z_secret_ciphertext') && // Q2 checks replay in secret-ciphertext.integration.ts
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
       UNION ALL SELECT 'StockWarehouse', id, name FROM "StockWarehouse" ORDER BY 1, 2`,
    )
  ).rows;
}

test('slice S22 migrations are pinned, ordered by tier and start after tier 9', () => {
  assertMigrationInventory();
  const all = EXPECTED_MIGRATIONS.filter((name) => s22Pattern.test(name));
  expect(all).toHaveLength(53);
  const positions = all.map((name) =>
    EXPECTED_MIGRATIONS.indexOf(name as (typeof EXPECTED_MIGRATIONS)[number]),
  );
  expect(positions.every((position) => position >= 0)).toBe(true);
  expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  expect(positions[0]).toBeGreaterThan(
    EXPECTED_MIGRATIONS.indexOf('t09_website_project__project_sidecars'),
  );
  expect(s22Migrations).toHaveLength(46);
  expect(all.filter((name) => name.endsWith('__z_secret_ciphertext'))).toHaveLength(7);
});

test('slice S22 migrations leave existing rows untouched and start empty', async () => {
  await withHistory('l10n_europe_s22_upgrade', cutoff, async (client) => {
    await client.query(`
      INSERT INTO "Partner" (id, name) OVERRIDING SYSTEM VALUE VALUES (2, 'Company');
      INSERT INTO "Currency" (id, code, symbol) OVERRIDING SYSTEM VALUE VALUES (1, 'USD', '$');
      INSERT INTO "Company" (id, name, partner_id, currency_id) OVERRIDING SYSTEM VALUE VALUES (1, 'Company', 2, 1);
    `);
    await applyAll(client, addonMigrations);
    await applyAll(client, earlier);
    const before = await snapshot(client);
    await applyAll(client, s22Migrations);
    expect(await snapshot(client)).toEqual(before);
    await applyAll(client, laterTax);
    const counts = await Promise.all(
      [
        'l10n_es_edi_sii_document',
        'l10n_it_edi_doi_declaration_of_intent',
        '"CompanyL10nHuEdi"',
        '"AccountMoveL10nItEdi"',
      ].map(async (table) => {
        const result = await client.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${table}`);
        return result.rows[0]?.n;
      }),
    );
    expect(counts).toEqual([0, 0, 0, 0]);
  });
});
