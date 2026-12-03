import { expect, test } from 'bun:test';
import type { Client } from 'pg';
import { withHistory } from './modern-test-helpers';
import { assertMigrationInventory, migrationSql } from './migration-history';

const cutoff = '20261128420000_modern_mail';
const migration = '20261128430000_modern_sales_utm';

async function seed(client: Client) {
  await client.query(`
    INSERT INTO "Partner" (id, name) OVERRIDING SYSTEM VALUE VALUES (1, 'User'), (2, 'Company');
    INSERT INTO "Currency" (id, code, symbol) OVERRIDING SYSTEM VALUE VALUES (1, 'USD', '$');
    INSERT INTO "Company" (id, name, partner_id, currency_id) OVERRIDING SYSTEM VALUE VALUES (1, 'Company', 2, 1);
    INSERT INTO "User" (id, login, partner_id, default_company_id) OVERRIDING SYSTEM VALUE VALUES (7, 'u@example.test', 1, 1);
    INSERT INTO "SalesTeam" (id, name, company_id, user_id, created_at)
    VALUES (3, '{"en_US":"Team"}', 1, 7, '2026-03-01 23:30:00');
    INSERT INTO "CrmTeamMember" (id, crm_team_id, user_id, created_at) VALUES (4, 3, 7, '2026-03-01 12:00:00');
    INSERT INTO "CrmTag" (id, name, created_at) VALUES (5, '{"en_US":"Hot"}', '2026-03-01 12:00:00');
    INSERT INTO "UtmStage" (id, name, created_at) VALUES (6, '{"en_US":"New"}', '2026-03-01 12:00:00');
    INSERT INTO "UtmCampaign" (id, name, title, user_id, stage_id, created_at)
    VALUES (8, 'spring', '{"en_US":"Spring"}', 7, 6, '2026-03-02 06:00:00');
    INSERT INTO "UtmTag" (id, name) VALUES (9, '{"en_US":"Promo"}');
    INSERT INTO "UtmTagRel" (campaign_id, tag_id) VALUES (8, 9);
    INSERT INTO "UtmMedium" (id, name) VALUES (10, 'email');
    INSERT INTO "UtmSource" (id, name) VALUES (11, 'newsletter');
  `);
}

const tables = [
  'SalesTeam',
  'CrmTeamMember',
  'CrmTag',
  'UtmStage',
  'UtmCampaign',
  'UtmTag',
  'UtmTagRel',
  'UtmMedium',
  'UtmSource',
];

async function snapshot(client: Client) {
  const parts = tables.map(
    (name) =>
      `SELECT '${name}' AS table_name,
         (to_jsonb(record) - 'created_at' - 'updated_at')::text AS value
         FROM "${name}" AS record`,
  );
  return (await client.query(`${parts.join(' UNION ALL ')} ORDER BY 1, 2`)).rows;
}

test('sales/UTM migration preserves rows, reads naive timestamps as UTC and advances id counters', async () => {
  assertMigrationInventory();
  await withHistory('sales_utm_upgrade', cutoff, async (client) => {
    await seed(client);
    const before = await snapshot(client);
    await client.query(await migrationSql(migration));
    expect(await snapshot(client)).toEqual(before);

    await client.query(`SET TIME ZONE 'Pacific/Auckland'`);
    const utc = (table: string, id: number) =>
      client
        .query<{ value: string }>(
          `SELECT to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS') AS value
           FROM "${table}" WHERE id = ${id}`,
        )
        .then((result) => result.rows[0]?.value);
    expect(await utc('SalesTeam', 3)).toBe('2026-03-01T23:30:00');
    expect(await utc('UtmCampaign', 8)).toBe('2026-03-02T06:00:00');

    const team = await client.query<{ id: string }>(
      `INSERT INTO "SalesTeam" (name) VALUES ('{"en_US":"Next"}') RETURNING id::text`,
    );
    expect(BigInt(team.rows[0]!.id)).toBeGreaterThan(3n);
    const source = await client.query<{ id: string }>(
      `INSERT INTO "UtmSource" (name) VALUES ('web') RETURNING id::text`,
    );
    expect(BigInt(source.rows[0]!.id)).toBeGreaterThan(11n);
  });
}, 30_000);

test('sales/UTM migration fails loudly and changes nothing for a non-dictionary translated name', async () => {
  await withHistory('sales_utm_reject', cutoff, async (client) => {
    await seed(client);
    await client.query(`UPDATE "UtmStage" SET name = '"New"'::jsonb WHERE id = 6`);
    const before = await snapshot(client);
    await expect(client.query(await migrationSql(migration))).rejects.toThrow(
      /"UtmStage".name holds a translated value that is not a JSON object/,
    );
    await client.query('ROLLBACK');
    expect(await snapshot(client)).toEqual(before);
    expect(
      (
        await client.query(
          `SELECT data_type FROM information_schema.columns
           WHERE table_schema = current_schema() AND table_name = 'SalesTeam' AND column_name = 'created_at'`,
        )
      ).rows,
    ).toEqual([{ data_type: 'timestamp without time zone' }]);
  });
}, 30_000);
