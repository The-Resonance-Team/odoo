import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { seedBase } from './kernel-platform-helpers';
import { inRolledBackTransaction, sqlState } from './modern-test-helpers';

// Slice S9 (payment and delivery integrations): no new table, only sidecars named in the S9 storage map.
type Entry = { prismaModel: string; sourceMap: string; sidecarOf?: string; columns: string[] };
const nameMap = JSON.parse(
  readFileSync(new URL('../docs/odoo-name-map.json', import.meta.url), 'utf8'),
) as { models: Record<string, Entry> };
const s9 = Object.values(nameMap.models).filter(
  (entry) => entry.sourceMap === 'schema-payment-delivery-integrations-map.md',
);

// The tier 10 columns of `pos_adyen`, `pos_mollie` and `pos_stripe` live in S18 sidecars, so the base `PosConfig` and `PosPaymentMethod` models must not have them.
const deferred = [
  ['PosConfig', 'adyen_ask_customer_for_tip'],
  ['PosPaymentMethod', 'adyen_terminal_identifier'],
  ['PosPaymentMethod', 'mollie_terminal_id'],
  ['PosPaymentMethod', 'stripe_serial_number'],
];

test('slice S9 sidecar counts match the storage map', () => {
  expect(s9.length).toBe(32);
  expect(s9.every((entry) => entry.sidecarOf)).toBe(true);
  expect(s9.reduce((sum, entry) => sum + entry.columns.length - 1, 0)).toBe(97);
});

test('slice S9 sidecars exist with the mapped columns and no naive timestamp', async () => {
  await inRolledBackTransaction(async (client) => {
    const columns = (
      await client.query<{ table_name: string; column_name: string; data_type: string }>(
        `SELECT table_name, column_name, data_type FROM information_schema.columns
         WHERE table_schema = current_schema() AND table_name = ANY($1)`,
        [s9.map((entry) => entry.prismaModel)],
      )
    ).rows;
    const byTable = new Map<string, string[]>();
    columns.forEach((row) =>
      byTable.set(row.table_name, [...(byTable.get(row.table_name) ?? []), row.column_name]),
    );
    s9.forEach((entry) =>
      expect([...(byTable.get(entry.prismaModel) ?? [])].sort()).toEqual([...entry.columns].sort()),
    );
    expect(columns.filter((row) => row.data_type === 'timestamp without time zone')).toEqual([]);
  });
});

test('deferred tier 10 columns are not created', async () => {
  await inRolledBackTransaction(async (client) => {
    const found = await client.query(
      `SELECT table_name, column_name FROM information_schema.columns
       WHERE table_schema = current_schema()
         AND (table_name, column_name) IN (${deferred.map((_, i) => `($${2 * i + 1}, $${2 * i + 2})`).join(', ')})`,
      deferred.flat(),
    );
    expect(found.rows).toEqual([]);
  });
});

test('closed selection CHECKs reject unknown values', async () => {
  await inRolledBackTransaction(async (client) => {
    await seedBase(client);
    await client.query(`
      INSERT INTO "PaymentProvider" (id, code, company_id, name) OVERRIDING SYSTEM VALUE
        VALUES (1, 'asiapay', 1, '{"en_US":"AsiaPay"}');
    `);
    const state = (sql: string) => sqlState(client, sql);
    expect(
      await state(
        `INSERT INTO "PaymentProviderPaymentAsiapay" (payment_provider_id, asiapay_brand) VALUES (1, 'nope')`,
      ),
    ).toBe('23514');
    expect(
      await state(
        `INSERT INTO "PaymentProviderPaymentAsiapay" (payment_provider_id, asiapay_brand, asiapay_secure_hash_function) VALUES (1, 'paydollar', 'sha256')`,
      ),
    ).toBeNull();
  });
});

test('sidecars follow their owner', async () => {
  await inRolledBackTransaction(async (client) => {
    await seedBase(client);
    await client.query(`
      INSERT INTO "PaymentProvider" (id, code, company_id, name) OVERRIDING SYSTEM VALUE
        VALUES (1, 'stripe', 1, '{"en_US":"Stripe"}');
      INSERT INTO "PaymentProviderPaymentStripe" (payment_provider_id, stripe_publishable_key) VALUES (1, 'pk_test');
    `);
    expect(
      await sqlState(
        client,
        `INSERT INTO "PaymentProviderPaymentStripe" (payment_provider_id) VALUES (2)`,
      ),
    ).toBe('23503');
    await client.query(`DELETE FROM "PaymentProvider" WHERE id = 1`);
    expect(
      (await client.query(`SELECT count(*)::int AS n FROM "PaymentProviderPaymentStripe"`)).rows[0],
    ).toEqual({ n: 0 });
  });
});
