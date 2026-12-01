import { expect, test } from 'bun:test';
import { Client } from 'pg';
import { testDatabaseUrl } from './test-database';

const tables = [
  'Company',
  'Partner',
  'PartnerCategory',
  'PartnerCategoryMember',
  'PartnerIndustry',
  'User',
  'UserCompany',
  'Role',
  'UserRole',
  'RoleInheritance',
  'Country',
  'CountryRegion',
  'Currency',
  'CurrencyRate',
];

const migrations = [
  '20261128063000_init',
  '20261128070000_foundation',
  '20261128120000_partner_classification',
  '20261128130000_snake_case',
];

function snake(name: string): string {
  return name.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

async function columns(client: Client) {
  const result = await client.query<{
    table_oid: number;
    position: number;
    name: string;
    type_oid: number;
    required: boolean;
    default_value: string | null;
  }>(`
    SELECT c.oid::int AS table_oid, a.attnum AS position, a.attname AS name,
      a.atttypid::int AS type_oid, a.attnotnull AS required,
      pg_get_expr(d.adbin, d.adrelid) AS default_value
    FROM pg_attribute a
    JOIN pg_class c ON c.oid = a.attrelid
    LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
    WHERE c.relnamespace = current_schema()::regnamespace AND c.relkind = 'r'
      AND a.attnum > 0 AND NOT a.attisdropped
    ORDER BY c.oid, a.attnum
  `);
  return result.rows;
}

async function constraints(client: Client) {
  const result = await client.query<{ oid: number }>(`
    SELECT oid::int, conrelid::int, contype, convalidated, condeferrable,
      condeferred, confdeltype, confupdtype, conkey, confkey
    FROM pg_constraint
    WHERE connamespace = current_schema()::regnamespace
    ORDER BY oid
  `);
  return result.rows;
}

async function indexes(client: Client) {
  const result = await client.query(`
    SELECT i.indexrelid::int, i.indrelid::int, i.indisunique, i.indisprimary,
      i.indisvalid, i.indnullsnotdistinct, i.indkey::text
    FROM pg_index i
    JOIN pg_class c ON c.oid = i.indrelid
    WHERE c.relnamespace = current_schema()::regnamespace
    ORDER BY i.indexrelid
  `);
  return result.rows;
}

async function rows(client: Client) {
  const sql = tables
    .map(
      (table) =>
        `SELECT '${table}' AS table_name, to_jsonb(record) AS value FROM "${table}" AS record`,
    )
    .join(' UNION ALL ');
  const query = await client.query<{
    table_name: string;
    value: Record<string, unknown>;
  }>(sql);
  return Object.fromEntries(
    tables.map((table) => {
      const values = query.rows
        .filter((row) => row.table_name === table)
        .map(({ value }) =>
          Object.fromEntries(
            Object.entries(value)
              .map(([key, item]) => [snake(key), item])
              .sort(([left], [right]) => String(left).localeCompare(String(right))),
          ),
        )
        .sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right)));
      return [table, values] as const;
    }),
  );
}

async function rejectSql(client: Client, sql: string, code: string) {
  await client.query('SAVEPOINT rejected_write');
  await expect(client.query(sql)).rejects.toMatchObject({ code });
  await client.query('ROLLBACK TO SAVEPOINT rejected_write');
}

test('snake_case upgrade retains populated columns, objects, relations and constraints', async () => {
  const client = new Client({
    connectionString: testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL),
  });
  const schema = `upgrade_${crypto.randomUUID().replaceAll('-', '')}`;
  let created = false;
  await client.connect();
  try {
    await client.query(`CREATE SCHEMA "${schema}"`);
    created = true;
    await client.query(`SET search_path TO "${schema}", public`);
    const history = await Promise.all(
      migrations.slice(0, -1).map((migration) => {
        const path = new URL(`../prisma/migrations/${migration}/migration.sql`, import.meta.url);
        return Bun.file(path).text();
      }),
    );
    await client.query(history.join('\n'));
    await client.query(await Bun.file(new URL('./upgrade-seed.sql', import.meta.url)).text());

    const beforeColumns = await columns(client);
    const beforeConstraints = await constraints(client);
    const beforeIndexes = await indexes(client);
    const beforeRows = await rows(client);
    expect(tables.every((table) => beforeRows[table]?.length)).toBe(true);
    expect(beforeColumns.some((column) => /[A-Z]/.test(column.name))).toBe(true);

    const path = new URL(
      `../prisma/migrations/${migrations.at(-1)}/migration.sql`,
      import.meta.url,
    );
    await client.query(await Bun.file(path).text());

    expect(await columns(client)).toEqual(
      beforeColumns.map((column) => ({ ...column, name: snake(column.name) })),
    );
    const ids = new Set(beforeConstraints.map((constraint) => constraint.oid));
    expect((await constraints(client)).filter((constraint) => ids.has(constraint.oid))).toEqual(
      beforeConstraints,
    );
    expect(await indexes(client)).toEqual(beforeIndexes);
    expect(await rows(client)).toEqual(beforeRows);

    const legacy = await client.query<{ code: string }>(
      'SELECT code FROM "Country" WHERE id = 102',
    );
    expect(legacy.rows).toEqual([{ code: 'x' }]);
    const check = await client.query<{ convalidated: boolean }>(`
      SELECT convalidated FROM pg_constraint
      WHERE conrelid = '"Country"'::regclass AND conname = 'Country_code_check'
    `);
    expect(check.rows).toEqual([{ convalidated: false }]);

    await client.query('BEGIN');
    await rejectSql(
      client,
      `INSERT INTO "Country" (code, name, postal_requirement) VALUES ('a1', '{}', 'required')`,
      '23514',
    );
    await rejectSql(
      client,
      `INSERT INTO "Country" (code, name, postal_requirement) VALUES ('A', '{}', 'required')`,
      '23514',
    );
    await rejectSql(
      client,
      `UPDATE "Country" SET postal_requirement = 'required' WHERE id = 102`,
      '23514',
    );
    await client.query(
      `INSERT INTO "Country" (code, name, postal_requirement) VALUES ('A1', '{}', 'required')`,
    );
    await rejectSql(
      client,
      `INSERT INTO "CurrencyRate" (currency_id, effective_date, rate) VALUES (101, '2026-01-01', 1)`,
      '23505',
    );
    await rejectSql(
      client,
      `INSERT INTO "CurrencyRate" (currency_id, company_id, effective_date, rate)
       VALUES (101, 101, '2026-01-01', 1)`,
      '23505',
    );
    await rejectSql(
      client,
      `INSERT INTO "CurrencyRate" (currency_id, effective_date, rate) VALUES (101, '2026-01-02', 0)`,
      '23514',
    );
    await rejectSql(
      client,
      `INSERT INTO "Currency" (code, symbol, rounding) VALUES ('BAD', '$', 0)`,
      '23514',
    );
    await rejectSql(client, `INSERT INTO "Partner" (type) VALUES ('contact')`, '23514');
    await rejectSql(
      client,
      `INSERT INTO "UserCompany" (user_id, company_id) VALUES (999, 101)`,
      '23503',
    );
    const generated = await client.query<{ id: string }>(
      `INSERT INTO "Currency" (code, symbol) VALUES ('GEN', '$') RETURNING id`,
    );
    expect(BigInt(generated.rows[0]?.id ?? '0')).toBeGreaterThan(0n);
    await rejectSql(
      client,
      `ALTER TABLE "Country" VALIDATE CONSTRAINT "Country_code_check"`,
      '23514',
    );
    await client.query(`UPDATE "Country" SET code = 'XX' WHERE id = 102`);
    await client.query(`ALTER TABLE "Country" VALIDATE CONSTRAINT "Country_code_check"`);
    await client.query('ROLLBACK');
  } finally {
    if (created) {
      await client.query('ROLLBACK');
      await client.query(`DROP SCHEMA "${schema}" CASCADE`);
    }
    await client.end();
  }
});
