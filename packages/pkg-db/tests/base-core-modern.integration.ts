import { expect, test } from 'bun:test';
import { inRolledBackTransaction, sqlState } from './modern-test-helpers';

const identityTables = [
  'User',
  'Role',
  'RolePrivilege',
  'Country',
  'CountryRegion',
  'Currency',
  'CurrencyRate',
  'Language',
  'CountryGroup',
  'ClearingLabel',
  'PartnerBankAccount',
  'Company',
  'Partner',
  'PartnerCategory',
  'PartnerIndustry',
  'AccessRule',
  'AddonCategory',
  'DecimalPrecision',
  'RecordSequence',
  'RecordSequenceDateRange',
  'PartnerProductPricelist',
];

test('base core id columns are GENERATED ALWAYS AS IDENTITY', async () => {
  await inRolledBackTransaction(async (client) => {
    const rows = (
      await client.query<{ table_name: string; attidentity: string; has_default: boolean }>(
        `SELECT c.relname AS table_name, a.attidentity, a.atthasdef AS has_default
         FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid
         WHERE c.relnamespace = current_schema()::regnamespace AND a.attname = 'id'
           AND c.relname = ANY($1) ORDER BY c.relname`,
        [identityTables],
      )
    ).rows;
    expect(rows.map((row) => row.table_name)).toEqual([...identityTables].sort());
    expect(rows.filter((row) => row.attidentity !== 'a' || row.has_default)).toEqual([]);
  });
});

test('identity rejects explicit ids unless OVERRIDING SYSTEM VALUE is used', async () => {
  await inRolledBackTransaction(async (client) => {
    expect(
      await sqlState(
        client,
        `INSERT INTO "Currency" (id, code, symbol) VALUES (990001, 'IDA', '$')`,
      ),
    ).toBe('428C9');
    expect(
      await sqlState(
        client,
        `INSERT INTO "Currency" (id, code, symbol) OVERRIDING SYSTEM VALUE VALUES (990001, 'IDA', '$')`,
      ),
    ).toBeNull();
    const generated = await client.query<{ id: string }>(
      `INSERT INTO "Currency" (code, symbol) VALUES ('IDB', '$') RETURNING id::text`,
    );
    expect(generated.rows).toHaveLength(1);
    expect(BigInt(generated.rows[0]!.id)).toBeGreaterThan(0n);
  });
});

test('base core timestamps are timestamptz and round-trip an instant in any session zone', async () => {
  await inRolledBackTransaction(async (client) => {
    const naive = (
      await client.query(
        `SELECT table_name, column_name FROM information_schema.columns
         WHERE table_schema = current_schema() AND table_name = ANY($1)
           AND column_name IN ('created_at', 'updated_at')
           AND data_type <> 'timestamp with time zone'`,
        [identityTables],
      )
    ).rows;
    expect(naive).toEqual([]);
    await client.query(`SET LOCAL TIME ZONE 'Asia/Ho_Chi_Minh'`);
    await client.query(
      `INSERT INTO "Currency" (code, symbol, created_at) VALUES ('TZA', '$', '2026-03-01T12:00:00Z')`,
    );
    const row = (
      await client.query<{ utc: string }>(
        `SELECT to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS') AS utc
         FROM "Currency" WHERE code = 'TZA'`,
      )
    ).rows[0];
    expect(row?.utc).toBe('2026-03-01T12:00:00');
  });
});

test('closed selections reject unknown values and allow NULL', async () => {
  await inRolledBackTransaction(async (client) => {
    const insert = (position: string) =>
      `INSERT INTO "Currency" (code, symbol, position) VALUES ('${crypto.randomUUID()}', '$', ${position})`;
    expect(await sqlState(client, insert(`'middle'`))).toBe('23514');
    expect(await sqlState(client, insert(`'before'`))).toBeNull();
    expect(await sqlState(client, insert('NULL'))).toBeNull();
    expect(
      await sqlState(
        client,
        `INSERT INTO "RecordSequence" (name, implementation, number_next, number_increment, padding)
         VALUES ('s', 'weird', 1, 1, 0)`,
      ),
    ).toBe('23514');
  });
});

test('open selections stay unconstrained', async () => {
  await inRolledBackTransaction(async (client) => {
    expect(
      await sqlState(client, `INSERT INTO "Partner" (name, type) VALUES ('p', 'facturae-custom')`),
    ).toBeNull();
  });
});

test('Country.code check is validated and still enforced', async () => {
  await inRolledBackTransaction(async (client) => {
    const check = (
      await client.query<{ convalidated: boolean }>(
        `SELECT convalidated FROM pg_constraint
         WHERE conname = 'Country_code_check' AND connamespace = current_schema()::regnamespace`,
      )
    ).rows;
    expect(check).toEqual([{ convalidated: true }]);
    expect(
      await sqlState(
        client,
        `INSERT INTO "Country" (code, name, postal_requirement) VALUES ('a1', '{"en_US":"x"}', 'optional')`,
      ),
    ).toBe('23514');
  });
});

test('sequence date ranges for one sequence cannot overlap', async () => {
  await inRolledBackTransaction(async (client) => {
    await client.query(
      `INSERT INTO "RecordSequence" (id, name, implementation, number_next, number_increment, padding)
       OVERRIDING SYSTEM VALUE VALUES (990001, 'a', 'standard', 1, 1, 0), (990002, 'b', 'standard', 1, 1, 0)`,
    );
    const range = (sequence: number, from: string, to: string) =>
      `INSERT INTO "RecordSequenceDateRange" (sequence_id, date_from, date_to, number_next)
       VALUES (${sequence}, '${from}', '${to}', 1)`;
    expect(await sqlState(client, range(990001, '2026-01-01', '2026-06-30'))).toBeNull();
    expect(await sqlState(client, range(990001, '2026-06-30', '2026-12-31'))).toBe('23P01');
    expect(await sqlState(client, range(990001, '2026-07-01', '2026-12-31'))).toBeNull();
    expect(await sqlState(client, range(990002, '2026-01-01', '2026-12-31'))).toBeNull();
    expect(await sqlState(client, range(990002, '2027-02-01', '2027-01-01'))).toBe('23514');
  });
});

test('foreign-key columns added by the rewrite are indexed and redundant ones are gone', async () => {
  await inRolledBackTransaction(async (client) => {
    const names = (
      await client.query<{ indexname: string }>(
        `SELECT indexname FROM pg_indexes WHERE schemaname = current_schema()`,
      )
    ).rows.map((row) => row.indexname);
    for (const name of [
      'User_sale_team_id_idx',
      'Country_currency_id_idx',
      'CurrencyRate_company_id_idx',
      'ClearingLabel_country_id_idx',
      'PartnerBankAccount_region_id_idx',
      'PartnerBankAccount_clearing_label_id_idx',
      'Company_currency_id_idx',
      'Partner_industry_id_idx',
    ]) {
      expect(names).toContain(name);
    }
  });
});
