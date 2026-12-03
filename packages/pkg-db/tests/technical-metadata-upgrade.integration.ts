import { expect, test } from 'bun:test';
import { Client } from 'pg';
import { testDatabaseUrl } from './test-database';

async function migrationSql(...names: string[]) {
  const statements = await Promise.all(
    names.map((name) => {
      const path = new URL(`../prisma/migrations/${name}/migration.sql`, import.meta.url);
      return Bun.file(path).text();
    }),
  );
  return statements.join('\n');
}

test('technical metadata migration is additive and preserves existing user identities', async () => {
  const client = new Client({
    connectionString: testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL),
  });
  const schema = `technical_${crypto.randomUUID().replaceAll('-', '')}`;
  let created = false;
  await client.connect();
  try {
    await client.query(`CREATE SCHEMA "${schema}"`);
    created = true;
    await client.query(`SET search_path TO "${schema}", public`);
    await client.query(
      await migrationSql(
        '20261128063000_init',
        '20261128070000_foundation',
        '20261128120000_partner_classification',
      ),
    );
    await client.query(await Bun.file(new URL('./upgrade-seed.sql', import.meta.url)).text());
    await client.query(
      await migrationSql(
        '20261128130000_snake_case',
        '20261128140000_base_locale_banking',
        '20261128150000_base_role_metadata',
        '20261128160000_units_of_measure',
      ),
    );
    const before = await client.query('SELECT id, login, partner_id FROM "User" ORDER BY id');
    await client.query(
      await Bun.file(
        new URL(
          '../prisma/migrations/20261128180000_base_technical_metadata/migration.sql',
          import.meta.url,
        ),
      ).text(),
    );
    expect(await client.query('SELECT id, login, partner_id FROM "User" ORDER BY id')).toEqual(
      before,
    );
    const checks = await client.query<{ convalidated: boolean }>(`
      SELECT convalidated FROM pg_constraint
      WHERE connamespace = current_schema()::regnamespace
        AND conname IN ('ModelFieldMetadata_size_check', 'ModelFieldMetadata_manual_name_check', 'ExternalIdentifier_no_spaces_check')
    `);
    expect(checks.rows).toHaveLength(3);
    expect(checks.rows.every((check) => check.convalidated)).toBe(true);
    const country = await client.query<{ convalidated: boolean }>(`
      SELECT convalidated FROM pg_constraint
      WHERE conrelid = '"Country"'::regclass AND conname = 'Country_code_check'
    `);
    expect(country.rows).toEqual([{ convalidated: false }]);
  } finally {
    if (created) await client.query(`DROP SCHEMA "${schema}" CASCADE`);
    await client.end();
  }
});
