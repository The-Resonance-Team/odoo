import { expect, test } from 'bun:test';
import { inRolledBackTransaction, sqlState } from './modern-test-helpers';

const identityTables = [
  'SalesTeam',
  'CrmTeamMember',
  'CrmTag',
  'UtmCampaign',
  'UtmStage',
  'UtmMedium',
  'UtmSource',
  'UtmTag',
];

test('sales team and UTM id columns are GENERATED ALWAYS AS IDENTITY', async () => {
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
    expect(
      await sqlState(client, `INSERT INTO "UtmSource" (id, name) VALUES (990001, 'plain')`),
    ).toBe('428C9');
    expect(
      await sqlState(
        client,
        `INSERT INTO "UtmSource" (id, name) OVERRIDING SYSTEM VALUE VALUES (990001, 'forced')`,
      ),
    ).toBeNull();
  });
});

test('sales team and UTM timestamps are timestamptz and round-trip UTC', async () => {
  await inRolledBackTransaction(async (client) => {
    const naive = (
      await client.query(
        `SELECT table_name, column_name FROM information_schema.columns
         WHERE table_schema = current_schema()
           AND table_name = ANY($1) AND data_type = 'timestamp without time zone'`,
        [identityTables],
      )
    ).rows;
    expect(naive).toEqual([]);
    await client.query(`SET LOCAL TIME ZONE 'America/New_York'`);
    await client.query(
      `INSERT INTO "UtmSource" (name, created_at) VALUES ('s', '2026-03-01T12:00:00Z')`,
    );
    const row = (
      await client.query<{ utc: string }>(
        `SELECT to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS') AS utc
         FROM "UtmSource"`,
      )
    ).rows[0];
    expect(row?.utc).toBe('2026-03-01T12:00:00');
  });
});

test('translated sales team and UTM columns must be language dictionaries', async () => {
  await inRolledBackTransaction(async (client) => {
    expect(await sqlState(client, `INSERT INTO "UtmStage" (name) VALUES ('"New"'::jsonb)`)).toBe(
      '23514',
    );
    expect(await sqlState(client, `INSERT INTO "UtmTag" (name) VALUES ('[]'::jsonb)`)).toBe(
      '23514',
    );
    expect(await sqlState(client, `INSERT INTO "CrmTag" (name) VALUES ('1'::jsonb)`)).toBe('23514');
    expect(await sqlState(client, `INSERT INTO "SalesTeam" (name) VALUES ('"Team"'::jsonb)`)).toBe(
      '23514',
    );
    expect(
      await sqlState(client, `INSERT INTO "UtmStage" (name) VALUES ('{"en_US":"New"}')`),
    ).toBeNull();
    expect(
      await sqlState(client, `INSERT INTO "SalesTeam" (name) VALUES ('{"en_US":"T"}')`),
    ).toBeNull();
  });
});

test('sales team and UTM foreign keys are indexed', async () => {
  await inRolledBackTransaction(async (client) => {
    const names = (
      await client.query<{ indexname: string }>(
        `SELECT indexname FROM pg_indexes WHERE schemaname = current_schema()`,
      )
    ).rows.map((row) => row.indexname);
    for (const kept of [
      'SalesTeam_user_id_idx',
      'UtmCampaign_user_id_idx',
      'UtmCampaign_stage_id_idx',
      'crm_team__company_id_index',
      'utm_campaign_unique_name',
    ]) {
      expect(names).toContain(kept);
    }
  });
});
