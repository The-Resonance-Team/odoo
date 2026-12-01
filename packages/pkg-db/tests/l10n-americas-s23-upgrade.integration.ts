import { expect, test } from 'bun:test';
import type { Client } from 'pg';
import { applyMigrations, withHistory } from './modern-test-helpers';
import { EXPECTED_MIGRATIONS, assertMigrationInventory } from './migration-history';
import { migrationsBeforeSlice } from './migration-slice-membership';

// Slice S23 migrations (tiers 10 to 13) replay on top of the pinned history, and keep existing rows unchanged.
const cutoff = '20261128440000_modern_stock';
const s23Pattern =
  /^t1\d_(l10n_(co|latam_invoice_document|ar|ar_\w+|br|cl|do|ec|ec_sale|pa|pe|uy))__/;
const addonMigrations = EXPECTED_MIGRATIONS.filter(
  (name) =>
    /^t0\d_/.test(name) &&
    !name.endsWith('__odoo_column_names') &&
    !name.endsWith('__z_secret_ciphertext'), // Q2 checks replay in secret-ciphertext.integration.ts
);
const s23Migrations = EXPECTED_MIGRATIONS.filter(
  (name) => s23Pattern.test(name) && !name.endsWith('__z_secret_ciphertext'),
);
// Only completed slices before S23 are predecessors of this replay.
const earlier = migrationsBeforeSlice('S23');

async function snapshot(client: Client) {
  return (
    await client.query(
      `SELECT 'Company' AS t, id, name AS v FROM "Company"
       UNION ALL SELECT 'Partner', id, name FROM "Partner"
       UNION ALL SELECT 'StockWarehouse', id, name FROM "StockWarehouse" ORDER BY 1, 2`,
    )
  ).rows;
}

test('slice S23 migrations are pinned, ordered by tier and start after tier 9', () => {
  assertMigrationInventory();
  const all = EXPECTED_MIGRATIONS.filter((name) => s23Pattern.test(name));
  expect(all).toHaveLength(14);
  const positions = all.map((name) =>
    EXPECTED_MIGRATIONS.indexOf(name as (typeof EXPECTED_MIGRATIONS)[number]),
  );
  expect(positions.every((position) => position >= 0)).toBe(true);
  expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  expect(positions[0]).toBeGreaterThan(
    EXPECTED_MIGRATIONS.indexOf('t09_website_project__project_sidecars'),
  );
  expect(s23Migrations).toHaveLength(14);
  expect(all.filter((name) => name.endsWith('__z_secret_ciphertext'))).toHaveLength(0);
});

test('slice S23 migrations leave existing rows untouched and start empty', async () => {
  await withHistory('l10n_americas_s23_upgrade', cutoff, async (client) => {
    await client.query(`
      INSERT INTO "Partner" (id, name) OVERRIDING SYSTEM VALUE VALUES (2, 'Company');
      INSERT INTO "Currency" (id, code, symbol) OVERRIDING SYSTEM VALUE VALUES (1, 'USD', '$');
      INSERT INTO "Company" (id, name, partner_id, currency_id) OVERRIDING SYSTEM VALUE VALUES (1, 'Company', 2, 1);
    `);
    await applyMigrations(client, addonMigrations);
    await applyMigrations(client, earlier);
    const before = await snapshot(client);
    await applyMigrations(client, s23Migrations);
    expect(await snapshot(client)).toEqual(before);
    const counts = await Promise.all(
      [
        'l10n_latam_document_type',
        'l10n_ar_afip_responsibility_type',
        '"AccountMoveL10nLatamInvoiceDocument"',
        '"PartnerL10nAr"',
      ].map(async (table) => {
        const result = await client.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${table}`);
        return result.rows[0]?.n;
      }),
    );
    expect(counts).toEqual([0, 0, 0, 0]);
  });
});
