import { expect, test } from 'bun:test';
import type { Client } from 'pg';
import { withHistory } from './modern-test-helpers';
import { EXPECTED_MIGRATIONS, assertMigrationInventory, migrationSql } from './migration-history';

// Slice S9 migrations replay on top of the pinned history and the earlier slices, and keep existing rows unchanged.
const cutoff = '20261128440000_modern_stock';
const addonMigrations = EXPECTED_MIGRATIONS.filter(
  (name) =>
    /^t\d+_/.test(name) &&
    !name.endsWith('__odoo_column_names') &&
    !name.endsWith('__z_secret_ciphertext'), // Q2 checks replay in secret-ciphertext.integration.ts
);
const s9Migrations = [
  't08_payment_adyen__sidecars',
  't08_payment_aps__sidecars',
  't08_payment_asiapay__sidecars',
  't08_payment_authorize__sidecars',
  't08_payment_buckaroo__sidecars',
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
  't09_account_qr_code_emv__sidecars',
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

test('slice S9 migrations are pinned and ordered by tier', () => {
  assertMigrationInventory();
  const positions = s9Migrations.map((name) =>
    EXPECTED_MIGRATIONS.indexOf(name as (typeof EXPECTED_MIGRATIONS)[number]),
  );
  expect(positions.every((position) => position >= 0)).toBe(true);
  expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  // Text order is tier order, so no tier above 9 is used (open decision, see s9/decisions.md).
  expect(s9Migrations.every((name) => /^t\d{2}_/.test(name))).toBe(true);
});

test('slice S9 migrations leave existing rows untouched and start empty', async () => {
  await withHistory('payment_delivery_s9_upgrade', cutoff, async (client) => {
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
      addonMigrations.filter((name) => !s9Migrations.includes(name)),
    );
    const before = await snapshot(client);
    await applyAll(client, s9Migrations);
    expect(await snapshot(client)).toEqual(before);
    const counts = await Promise.all(
      [
        'PaymentProviderPaymentStripe',
        'PaymentProviderPaymentPaypal',
        'PartnerBankAccountAccountQrCodeEmv',
      ].map(async (table) => {
        const result = await client.query<{ n: number }>(
          `SELECT count(*)::int AS n FROM "${table}"`,
        );
        return result.rows[0]?.n;
      }),
    );
    expect(counts).toEqual([0, 0, 0]);
  });
}, 30_000);
