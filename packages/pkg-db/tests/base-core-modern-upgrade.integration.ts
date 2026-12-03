import { expect, test } from 'bun:test';
import type { Client } from 'pg';
import { withHistory } from './modern-test-helpers';
import { assertMigrationInventory, migrationSql } from './migration-history';

const cutoff = '20261128380000_base_stock_movement';
const migration = '20261128390000_modern_base_core';

async function seed(client: Client) {
  await client.query(`
    INSERT INTO "Partner" (id, name, created_at) VALUES (1, 'User', '2026-03-01 12:00:00'), (2, 'Company', NULL);
    INSERT INTO "Currency" (id, code, symbol, position, created_at, updated_at)
    VALUES (1, 'USD', '$', 'before', '2026-03-01 12:00:00', '2026-03-02 00:30:00'),
           (2, 'EUR', 'E', NULL, NULL, NULL);
    INSERT INTO "Country" (id, code, name, postal_requirement, name_position, currency_id)
    VALUES (1, 'VN', '{"en_US":"Vietnam"}', 'required', 'after', 1);
    INSERT INTO "Company" (id, name, partner_id, currency_id) VALUES (1, 'Company', 2, 1);
    INSERT INTO "User" (id, login, partner_id, default_company_id) VALUES (7, 'u@example.test', 1, 1);
    INSERT INTO "Language" (id, name, code, url_code, direction, date_format, time_format, week_start, grouping, decimal_point)
    VALUES (1, 'English', 'en_US', 'en', 'ltr', '%m/%d/%Y', '%I:%M:%S %p', '7', '[3,2,0]', '.');
    INSERT INTO "RecordSequence" (id, name, implementation, number_next, number_increment, padding)
    VALUES (5, 'Seq', 'no_gap', 1, 1, 3);
    INSERT INTO "RecordSequenceDateRange" (id, sequence_id, date_from, date_to, number_next)
    VALUES (1, 5, '2026-01-01', '2026-06-30', 4), (2, 5, '2026-07-01', '2026-12-31', 9);
  `);
}

const tables = [
  'Partner',
  'Currency',
  'Country',
  'Company',
  'User',
  'Language',
  'RecordSequence',
  'RecordSequenceDateRange',
];

async function snapshot(client: Client) {
  const parts = tables.map(
    (name) =>
      `SELECT '${name}' AS table_name,
         (to_jsonb(record) - 'created_at' - 'updated_at')::text AS value FROM "${name}" AS record`,
  );
  return (await client.query(`${parts.join(' UNION ALL ')} ORDER BY 1, 2`)).rows;
}

test('base core migration preserves rows, reads naive timestamps as UTC and keeps id counters ahead of data', async () => {
  assertMigrationInventory();
  await withHistory('base_core_upgrade', cutoff, async (client) => {
    await seed(client);
    const before = await snapshot(client);
    await client.query(await migrationSql(migration));
    expect(await snapshot(client)).toEqual(before);

    await client.query(`SET TIME ZONE 'Asia/Tokyo'`);
    expect(
      (
        await client.query(
          `SELECT code, to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS') AS created,
                  to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS') AS updated
           FROM "Currency" ORDER BY id`,
        )
      ).rows,
    ).toEqual([
      { code: 'USD', created: '2026-03-01T12:00:00', updated: '2026-03-02T00:30:00' },
      { code: 'EUR', created: null, updated: null },
    ]);

    const inserted = await client.query<{ id: string }>(
      `INSERT INTO "User" (login, partner_id, default_company_id) VALUES ('new@example.test', 1, 1) RETURNING id::text`,
    );
    expect(BigInt(inserted.rows[0]!.id)).toBeGreaterThan(7n);
    const range = await client.query<{ id: string }>(
      `INSERT INTO "RecordSequenceDateRange" (sequence_id, date_from, date_to, number_next)
       VALUES (5, '2027-01-01', '2027-12-31', 1) RETURNING id::text`,
    );
    expect(BigInt(range.rows[0]!.id)).toBeGreaterThan(2n);
  });
}, 30_000);

test.each([
  [
    'an invalid country code',
    `INSERT INTO "Country" (id, code, name, postal_requirement) VALUES (900, 'x', '{"en_US":"Bad"}', 'optional')`,
    /Country_code_check/,
  ],
  [
    'an unknown currency position',
    `INSERT INTO "Currency" (id, code, symbol, position) VALUES (900, 'BAD', '?', 'middle')`,
    /"Currency".position holds values outside/,
  ],
  [
    'overlapping sequence date ranges',
    `INSERT INTO "RecordSequenceDateRange" (id, sequence_id, date_from, date_to, number_next)
     VALUES (900, 5, '2026-06-01', '2026-07-31', 1)`,
    /overlapping ranges/,
  ],
  [
    'a reversed sequence date range',
    `INSERT INTO "RecordSequenceDateRange" (id, sequence_id, date_from, date_to, number_next)
     VALUES (901, 5, '2028-02-01', '2028-01-01', 1)`,
    /date_from > date_to/,
  ],
])('base core migration fails loudly and changes nothing for %s', async (_label, bad, message) => {
  await withHistory('base_core_reject', cutoff, async (client) => {
    await seed(client);
    // Country_code_check is NOT VALID before the migration but still rejects
    // new rows, so a legacy bad row can only exist if the check is gone.
    if (bad.includes('"Country"')) {
      await client.query('ALTER TABLE "Country" DROP CONSTRAINT "Country_code_check"');
    }
    await client.query(bad);
    const before = await snapshot(client);
    await expect(client.query(await migrationSql(migration))).rejects.toThrow(message);
    await client.query('ROLLBACK');
    expect(await snapshot(client)).toEqual(before);
    expect(
      (
        await client.query(
          `SELECT attidentity FROM pg_attribute
           WHERE attrelid = '"Currency"'::regclass AND attname = 'id'`,
        )
      ).rows,
    ).toEqual([{ attidentity: '' }]);
  });
});
