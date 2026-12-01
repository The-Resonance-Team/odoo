import { expect, test } from 'bun:test';
import { Client } from 'pg';
import { testDatabaseUrl } from './test-database';

const history = [
  '20261128063000_init',
  '20261128070000_foundation',
  '20261128120000_partner_classification',
  '20261128130000_snake_case',
  '20261128140000_base_locale_banking',
  '20261128150000_base_role_metadata',
  '20261128160000_units_of_measure',
  '20261128170000_product_catalog',
  '20261128180000_base_technical_metadata',
  '20261128190000_attachments_product_documents',
  '20261128200000_base_access_rules',
  '20261128210000_source_mapping_fixes',
  '20261128220000_base_sequences_product_extensions',
  '20261128230000_base_actions',
  '20261128240000_base_cron',
  '20261128250000_action_cron_mapping_fixes',
  '20261128260000_base_ui_report_filter_export',
  '20261128270000_base_embedded_actions_defaults',
  '20261128280000_base_mail_foundation',
  '20261128290000_base_mail_notification_activity',
  '20261128300000_mail_activity_checkpoint_repair',
  '20261128310000_base_sales_team',
];
const migration = '20261128320000_sales_team_tag_unique_constraint';

async function migrationSql(name: string) {
  return Bun.file(new URL(`../prisma/migrations/${name}/migration.sql`, import.meta.url)).text();
}

async function applyHistory(client: Client, index = 0): Promise<void> {
  if (index === history.length) return;
  await client.query(await migrationSql(history[index] ?? ''));
  await applyHistory(client, index + 1);
}

async function withSchema(prefix: string, run: (client: Client) => Promise<void>) {
  const client = new Client({
    connectionString: testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL),
  });
  const schema = `${prefix}_${crypto.randomUUID().replaceAll('-', '')}`;
  let created = false;
  await client.connect();
  try {
    await client.query(`CREATE SCHEMA "${schema}"`);
    created = true;
    await client.query(`SET search_path TO "${schema}", public`);
    await applyHistory(client);
    await run(client);
  } finally {
    await client.query('ROLLBACK').catch(() => undefined);
    if (created) await client.query(`DROP SCHEMA "${schema}" CASCADE`);
    await client.end();
  }
}

async function snapshot(client: Client) {
  return (
    await client.query(`
      SELECT * FROM (
        SELECT 'CrmTag' AS table_name, to_jsonb(record)::text AS value FROM "CrmTag" AS record
        UNION ALL SELECT 'User', to_jsonb(record)::text FROM "User" AS record
        UNION ALL SELECT 'SalesTeam', to_jsonb(record)::text FROM "SalesTeam" AS record
        UNION ALL SELECT 'CrmTeamMember', to_jsonb(record)::text FROM "CrmTeamMember" AS record
        UNION ALL SELECT 'ActionReport', to_jsonb(record)::text FROM "ActionReport" AS record
      ) AS result ORDER BY table_name, value
    `)
  ).rows;
}

async function seedBase(client: Client) {
  await client.query(`
    INSERT INTO "Partner" (id, name) VALUES (1, 'User'), (2, 'Company');
    INSERT INTO "Currency" (id, code, symbol) VALUES (1, 'USD', '$');
    INSERT INTO "Company" (id, name, partner_id, currency_id) VALUES (1, 'Company', 2, 1);
    INSERT INTO "User" (id, login, partner_id, default_company_id) VALUES (1, 'u@example.test', 1, 1);
    INSERT INTO "Action" (id, name, type, binding_type) VALUES (1, '{"en_US":"Report"}', 'ir.actions.report', 'report');
    INSERT INTO "ActionReport" (action_id, model_name, report_type, report_name, unresolved_paperformat_id)
    VALUES (1, 'product.template', 'qweb-pdf', 'report.product', 9007199254740993);
    INSERT INTO "CrmTag" (id, name) VALUES (1, '{"en_US":"Existing"}'), (2, '{"en_US":"Other"}');
    INSERT INTO "SalesTeam" (id, name) VALUES (1, '{"en_US":"Team"}');
    INSERT INTO "CrmTeamMember" (id, crm_team_id, user_id) VALUES (1, 1, 1);
  `);
}

test('tag constraint migration preserves rows and adds the source named UNIQUE constraint', async () => {
  await withSchema('tag_constraint_upgrade', async (client) => {
    await seedBase(client);
    const before = await snapshot(client);
    await client.query(await migrationSql(migration));
    expect(await snapshot(client)).toEqual(before);
    expect(
      (
        await client.query(`
        SELECT conname, contype, pg_get_constraintdef(oid) AS definition
        FROM pg_constraint
        WHERE connamespace = current_schema()::regnamespace
          AND conrelid = '"CrmTag"'::regclass AND conname = 'crm_tag_name_uniq'
      `)
      ).rows,
    ).toEqual([
      {
        conname: 'crm_tag_name_uniq',
        contype: 'u',
        definition: 'UNIQUE (name)',
      },
    ]);
    await client.query(`
      INSERT INTO "CrmTag" (id, name) VALUES (3, '{"en_US":"Existing"}')
      ON CONFLICT ON CONSTRAINT "crm_tag_name_uniq" DO NOTHING;
    `);
    expect((await client.query('SELECT id FROM "CrmTag" ORDER BY id')).rows).toEqual([
      { id: '1' },
      { id: '2' },
    ]);
    expect(
      (
        await client.query(
          'SELECT unresolved_paperformat_id::text AS id FROM "ActionReport" WHERE action_id = 1',
        )
      ).rows,
    ).toEqual([{ id: '9007199254740993' }]);
  });
});

test('tag constraint migration rolls back after a genuine failure', async () => {
  await withSchema('tag_constraint_reject', async (client) => {
    await seedBase(client);
    await client.query('DROP INDEX "crm_tag_name_uniq"');
    const before = await snapshot(client);
    await expect(client.query(await migrationSql(migration))).rejects.toThrow(/does not exist/);
    await client.query('ROLLBACK');
    expect(await snapshot(client)).toEqual(before);
    expect(
      (
        await client.query(`
        SELECT count(*)::bigint AS count FROM pg_constraint
        WHERE connamespace = current_schema()::regnamespace
          AND conrelid = '"CrmTag"'::regclass AND conname = 'crm_tag_name_uniq'
      `)
      ).rows,
    ).toEqual([{ count: '0' }]);
  });
});
