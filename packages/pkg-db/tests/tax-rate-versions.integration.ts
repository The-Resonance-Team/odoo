import { expect, test } from 'bun:test';
import { Client } from 'pg';
import { inRolledBackTransaction, sqlState, withHistory } from './modern-test-helpers';
import { migrationSql } from './migration-history';
import { testDatabaseUrl } from './test-database';

// ADR 0011 storage slice: rate versions per tax, inclusive
// start/end dates, NULL meaning unbounded. Enforcement is the PostgreSQL
// temporal UNIQUE (... WITHOUT OVERLAPS) constraint over the generated
// period; selection/error behaviour for documents is a later service slice
// and is not exercised here beyond the stored periods.
const RATE_VERSIONS = 't15_website_event_booth_sale_exhibitor__account_tax_rate_versions';
const BEFORE_RATE_VERSIONS = 't15_website_event_booth_sale_exhibitor__tax_schema_drift_alignment';

async function seedTaxes(client: Client): Promise<void> {
  await client.query(`
    INSERT INTO "Partner" (id, name) OVERRIDING SYSTEM VALUE VALUES (9101, 'User'), (9102, 'Company A'), (9103, 'Company B');
    INSERT INTO "Currency" (id, code, symbol) OVERRIDING SYSTEM VALUE VALUES (9101, 'USD', '$');
    INSERT INTO "Company" (id, name, partner_id, currency_id) OVERRIDING SYSTEM VALUE VALUES
      (9101, 'Company A', 9102, 9101), (9102, 'Company B', 9103, 9101);
    INSERT INTO "Country" (id, code, name, postal_requirement) OVERRIDING SYSTEM VALUE
      VALUES (9101, 'VN', '{"en_US":"Vietnam"}', 'optional');
    INSERT INTO account_tax_group (id, name, company_id) OVERRIDING SYSTEM VALUE VALUES
      (9101, '{"en_US":"VAT A"}', 9101), (9102, '{"en_US":"VAT B"}', 9102);
    INSERT INTO account_tax (id, name, type_tax_use, amount_type, company_id, sequence, amount, tax_group_id, country_id)
    OVERRIDING SYSTEM VALUE VALUES
      (9101, '{"en_US":"VAT 10"}', 'sale', 'percent', 9101, 1, 10, 9101, 9101),
      (9102, '{"en_US":"Fixed B"}', 'sale', 'fixed', 9102, 1, 25.5, 9102, 9101),
      (9103, '{"en_US":"Division A"}', 'sale', 'division', 9101, 2, 5, 9101, 9101),
      (9104, '{"en_US":"Group A"}', 'sale', 'group', 9101, 3, 0, 9101, 9101),
      (9105, '{"en_US":"Code A"}', 'sale', 'code', 9101, 4, 7.5, 9101, 9101),
      (9106, '{"en_US":"Precise A"}', 'sale', 'percent', 9101, 5, 987654321234567890.123456789, 9101, 9101);
  `);
}

function versionInsert(
  taxId: number,
  amount: string,
  from: string | null,
  to: string | null,
  amountType = 'percent',
): string {
  const date = (value: string | null) => (value === null ? 'NULL' : `'${value}'`);
  return `INSERT INTO account_tax_rate_version (tax_id, amount_type, amount, effective_from, effective_to)
    VALUES (${taxId}, '${amountType}', ${amount}, ${date(from)}, ${date(to)})`;
}

async function amountOn(client: Client, taxId: number, onDate: string): Promise<string | null> {
  const rows = (
    await client.query<{ amount: string }>(
      `SELECT amount::text AS amount FROM account_tax_rate_version
       WHERE tax_id = $1 AND (effective_from IS NULL OR effective_from <= $2::date)
         AND (effective_to IS NULL OR effective_to >= $2::date)`,
      [taxId, onDate],
    )
  ).rows;
  return rows[0]?.amount ?? null;
}

// Autocommit variant of sqlState (the withHistory client opens no transaction).
async function statementState(client: Client, sql: string): Promise<string | null> {
  try {
    await client.query(sql);
    return null;
  } catch (error) {
    return (error as { code?: string }).code ?? 'error';
  }
}

test('the rate-version migration backfills one all-time version per existing tax', async () => {
  await withHistory('tax_rate_versions_upgrade', BEFORE_RATE_VERSIONS, async (client) => {
    await seedTaxes(client);
    await client.query(await migrationSql(RATE_VERSIONS));

    const versions = (
      await client.query(
        `SELECT tax_id::text AS tax_id, amount_type, amount::text AS amount,
                effective_from::text AS effective_from, effective_to::text AS effective_to
         FROM account_tax_rate_version ORDER BY tax_id`,
      )
    ).rows;
    expect(
      versions.map((row) => [
        row.tax_id,
        row.amount_type,
        row.amount,
        row.effective_from,
        row.effective_to,
      ]),
    ).toEqual([
      ['9101', 'percent', '10', null, null],
      ['9102', 'fixed', '25.5', null, null],
      ['9103', 'division', '5', null, null],
      ['9104', 'group', '0', null, null],
      ['9105', 'code', '7.5', null, null],
      ['9106', 'percent', '987654321234567890.123456789', null, null],
    ]);
    // Original tax rows are preserved untouched.
    const taxes = (
      await client.query(
        `SELECT id::text AS id, amount_type, amount::text AS amount FROM account_tax ORDER BY id`,
      )
    ).rows;
    expect(taxes.map((row) => [row.id, row.amount_type, row.amount])).toEqual([
      ['9101', 'percent', '10'],
      ['9102', 'fixed', '25.5'],
      ['9103', 'division', '5'],
      ['9104', 'group', '0'],
      ['9105', 'code', '7.5'],
      ['9106', 'percent', '987654321234567890.123456789'],
    ]);

    // The accountant split from ADR 0011: an all-time 10% version gives way to
    // 10% before 2026-07-01, 8% for July-December 2026 and 10% afterwards.
    await client.query(`DELETE FROM account_tax_rate_version WHERE tax_id = 9101`);
    await client.query(versionInsert(9101, '10', null, '2026-06-30'));
    await client.query(versionInsert(9101, '8', '2026-07-01', '2026-12-31'));
    await client.query(versionInsert(9101, '10', '2027-01-01', null));
    const periods = (
      await client.query<{ period: string }>(
        `SELECT period::text AS period FROM account_tax_rate_version
         WHERE tax_id = 9101 ORDER BY effective_from NULLS FIRST, effective_to NULLS LAST`,
      )
    ).rows.map((row) => row.period);
    expect(periods).toEqual([
      '[-infinity,2026-07-01)',
      '[2026-07-01,2027-01-01)',
      '[2027-01-01,infinity]',
    ]);
    expect(await amountOn(client, 9101, '1900-01-01')).toBe('10');
    expect(await amountOn(client, 9101, '2026-06-30')).toBe('10');
    expect(await amountOn(client, 9101, '2026-07-01')).toBe('8');
    expect(await amountOn(client, 9101, '2026-12-31')).toBe('8');
    expect(await amountOn(client, 9101, '2027-01-01')).toBe('10');
    expect(await amountOn(client, 9101, '2999-12-31')).toBe('10');

    // Updates are policed too, not only inserts, and a rejected update
    // leaves the stored periods untouched.
    expect(
      await statementState(
        client,
        `UPDATE account_tax_rate_version SET effective_to = '2026-07-01'
         WHERE tax_id = 9101 AND effective_to = '2026-06-30'`,
      ),
    ).toBe('23P01');
    expect(
      await statementState(
        client,
        `UPDATE account_tax_rate_version SET effective_from = '2027-06-01'
         WHERE tax_id = 9101 AND effective_from = '2026-07-01'`,
      ),
    ).toBe('22000');
    expect(await amountOn(client, 9101, '2026-06-30')).toBe('10');
    expect(await amountOn(client, 9101, '2026-07-01')).toBe('8');

    // A bounded-only tax has no stored version outside its period; the
    // document service must turn that absence into an error, never a fallback.
    await client.query(`DELETE FROM account_tax_rate_version WHERE tax_id = 9103`);
    await client.query(versionInsert(9103, '5', '2026-01-01', '2026-12-31', 'division'));
    expect(await amountOn(client, 9103, '2027-01-01')).toBeNull();
    // Two concurrent writes for overlapping periods of one tax: exactly one
    // wins. The loser is proven to contend deterministically: an observer
    // session polls pg_stat_activity until the loser's backend is blocked
    // on the winner's transaction (Lock/transactionid) before committing.
    const schema = (await client.query<{ ns: string }>('SELECT current_schema() AS ns')).rows[0]
      ?.ns;
    const suffix = crypto.randomUUID();
    const loserName = `tax-rate-loser-${suffix}`;
    const other = new Client({
      connectionString: testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL),
      application_name: loserName,
    });
    const observer = new Client({
      connectionString: testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL),
      application_name: `tax-rate-observer-${suffix}`,
    });
    let otherConnected = false;
    let observerConnected = false;
    try {
      await other.connect();
      otherConnected = true;
      await observer.connect();
      observerConnected = true;
      await other.query(`SET search_path TO "${schema}", public`);
      await client.query('DELETE FROM account_tax_rate_version WHERE tax_id = 9103');
      await client.query('BEGIN');
      await client.query(versionInsert(9103, '5', '2026-03-01', '2026-09-30', 'division'));
      const losing = other
        .query(versionInsert(9103, '5', '2026-06-01', '2026-06-30', 'division'))
        .then(
          () => null,
          (error: { code?: string }) => error.code ?? 'error',
        );
      const waitForContention = async (attempt: number): Promise<boolean> => {
        const waiting = (
          await observer.query<{ wait_event_type: string | null; wait_event: string | null }>(
            'SELECT wait_event_type, wait_event FROM pg_stat_activity WHERE application_name = $1',
            [loserName],
          )
        ).rows;
        if (
          waiting.some(
            (row) => row.wait_event_type === 'Lock' && row.wait_event === 'transactionid',
          )
        ) {
          return true;
        }
        if (attempt >= 2000) return false;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return waitForContention(attempt + 1);
      };
      const contended = await waitForContention(0);
      expect(contended).toBe(true);
      await client.query('COMMIT');
      expect(await losing).toBe('23P01');
      await other.query('ROLLBACK').catch(() => undefined);
    } finally {
      await client.query('ROLLBACK').catch(() => undefined);
      if (otherConnected) await other.end().catch(() => undefined);
      if (observerConnected) await observer.end().catch(() => undefined);
    }
  });
}, 120_000);

test('the deployed schema rejects overlaps and invalid periods per tax', async () => {
  await inRolledBackTransaction(async (client) => {
    await seedTaxes(client);
    await client.query(versionInsert(9101, '10', null, '2026-06-30'));
    await client.query(versionInsert(9101, '8', '2026-07-01', '2026-12-31'));
    await client.query(versionInsert(9101, '10', '2027-01-01', null));
    expect(await amountOn(client, 9101, '2026-07-01')).toBe('8');

    // Inclusive bounds: a version starting on the last day of the previous
    // period overlaps it, and so does an all-time version.
    expect(await sqlState(client, versionInsert(9101, '8', '2026-06-30', '2026-06-30'))).toBe(
      '23P01',
    );
    expect(await sqlState(client, versionInsert(9101, '8', null, null))).toBe('23P01');
    expect(await sqlState(client, versionInsert(9101, '8', '2026-12-31', '2027-01-01'))).toBe(
      '23P01',
    );
    expect(
      await sqlState(
        client,
        `UPDATE account_tax_rate_version SET effective_to = '2026-07-01'
         WHERE tax_id = 9101 AND effective_to = '2026-06-30'`,
      ),
    ).toBe('23P01');
    // An inverted range is rejected by the generated daterange constructor;
    // an unknown calculation type is a check violation.
    expect(await sqlState(client, versionInsert(9101, '8', '2026-12-31', '2026-01-01'))).toBe(
      '22000',
    );
    expect(
      await sqlState(
        client,
        `INSERT INTO account_tax_rate_version (tax_id, amount_type, amount) VALUES (9101, 'bogus', 1)`,
      ),
    ).toBe('23514');
    // A version for a missing tax is a foreign-key violation.
    expect(await sqlState(client, versionInsert(9999, '1', null, null))).toBe('23503');

    // Isolation: the same period for another tax (another company) is allowed.
    expect(await sqlState(client, versionInsert(9102, '8', '2026-07-01', '2026-12-31'))).toBeNull();

    // Adjacent windows (June 30 / July 1) passed above; a gap is allowed too.
    expect(await sqlState(client, versionInsert(9103, '5', '2026-01-01', '2026-03-31'))).toBeNull();
    expect(await sqlState(client, versionInsert(9103, '6', '2026-06-01', '2026-12-31'))).toBeNull();
    // Two open-ended versions of one tax overlap on every day.
    expect(await sqlState(client, versionInsert(9104, '7', null, null))).toBeNull();
    expect(await sqlState(client, versionInsert(9104, '8', null, null))).toBe('23P01');
    // The ADR 0011 mechanism itself: a temporal UNIQUE constraint.
    const constraint = (
      await client.query<{ contype: string; def: string }>(
        `SELECT contype, pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conrelid = 'account_tax_rate_version'::regclass AND conname = 'account_tax_rate_version_tax_period_no_overlap'`,
      )
    ).rows[0];
    expect(constraint).toEqual({
      contype: 'u',
      def: 'UNIQUE (tax_id, period WITHOUT OVERLAPS)',
    });

    // Identity ids and timestamptz audit columns, as for the other tax tables.
    const columns = (
      await client.query<{ attidentity: string; data_type: string }>(
        `SELECT a.attidentity, c.data_type FROM pg_attribute a JOIN information_schema.columns c ON c.table_name = 'account_tax_rate_version' AND c.column_name = 'created_at' WHERE a.attrelid = 'account_tax_rate_version'::regclass AND a.attname = 'id'`,
      )
    ).rows[0];
    expect(columns).toEqual({ attidentity: 'a', data_type: 'timestamp with time zone' });

    // Deleting a tax removes its versions with it.
    await client.query('DELETE FROM account_tax WHERE id = 9101');
    const remaining = (
      await client.query<{ n: string }>(
        'SELECT count(*)::text AS n FROM account_tax_rate_version WHERE tax_id = 9101',
      )
    ).rows[0]?.n;
    expect(remaining).toBe('0');
  });
});
