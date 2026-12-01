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
];
const migration = '20261128310000_base_sales_team';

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
        SELECT 'User' AS table_name, (to_jsonb(record) - 'sale_team_id')::text AS value FROM "User" AS record
        UNION ALL SELECT 'SavedFilter', to_jsonb(record)::text FROM "SavedFilter" AS record
        UNION ALL SELECT 'ActionReport', to_jsonb(record)::text FROM "ActionReport" AS record
        UNION ALL SELECT 'EmbeddedAction', to_jsonb(record)::text FROM "EmbeddedAction" AS record
        UNION ALL SELECT 'DefaultValue', to_jsonb(record)::text FROM "DefaultValue" AS record
        UNION ALL SELECT 'MailMessage', to_jsonb(record)::text FROM "MailMessage" AS record
        UNION ALL SELECT 'MailMail', to_jsonb(record)::text FROM "MailMail" AS record
        UNION ALL SELECT 'MailNotification', to_jsonb(record)::text FROM "MailNotification" AS record
      ) AS result ORDER BY table_name, value
    `)
  ).rows;
}

async function rejectSql(client: Client, sql: string, code: string, values: unknown[] = []) {
  await client.query('SAVEPOINT rejected_write');
  await expect(client.query(sql, values)).rejects.toMatchObject({ code });
  await client.query('ROLLBACK TO SAVEPOINT rejected_write');
  await client.query('RELEASE SAVEPOINT rejected_write');
}

async function seedBase(client: Client) {
  await client.query(`
    INSERT INTO "Partner" (id, name) VALUES (1, 'User one'), (2, 'Company'), (3, 'User two');
    INSERT INTO "Currency" (id, code, symbol) VALUES (1, 'USD', '$');
    INSERT INTO "Company" (id, name, partner_id, currency_id) VALUES (1, 'Company', 2, 1);
    INSERT INTO "User" (id, login, partner_id, default_company_id, active) VALUES
      (1, 'one@example.test', 1, 1, true), (2, 'two@example.test', 3, 1, false);
    INSERT INTO "Role" (id, name) VALUES (1, '{"en_US":"Reader"}');
    INSERT INTO "ModelMetadata" (id, name, technical_name, "order")
    VALUES (1, '{"en_US":"Product"}', 'product.template', 'id');
    INSERT INTO "ModelFieldMetadata" (id, model_id, name, technical_model_name, field_description, field_type, state)
    VALUES (1, 1, 'name', 'product.template', '{"en_US":"Name"}', 'char', 'base');
    INSERT INTO "Action" (id, name, type, binding_type) VALUES
      (1, '{"en_US":"Parent"}', 'ir.actions.act_window', 'action'),
      (2, '{"en_US":"Report"}', 'ir.actions.report', 'report');
    INSERT INTO "ActionWindow" (action_id, context, model_name, view_mode)
    VALUES (1, '{}', 'product.template', 'form');
    INSERT INTO "ActionReport" (action_id, model_name, report_type, report_name, unresolved_paperformat_id)
    VALUES (2, 'product.template', 'qweb-pdf', 'report.product', 9007199254740993);
    INSERT INTO "SavedFilter" (id, name, model_name, sort) VALUES (1, 'Existing', 'product.template', '[]');
    INSERT INTO "EmbeddedAction" (id, name, parent_action_id, parent_record_id, parent_model_name, action_id, user_id)
    VALUES (1, '{"en_US":"Embedded"}', 1, 9007199254740993, 'product.template', 1, 1);
    INSERT INTO "DefaultValue" (id, field_id, user_id, company_id, condition, json_value)
    VALUES (1, 1, NULL, NULL, NULL, '{ "keep": true }');
    INSERT INTO "MailMessage" (id, subject, message_type) VALUES (1, 'Prior', 'comment');
    INSERT INTO "MailMail" (id, mail_message_id, state) VALUES (1, 1, 'outgoing');
    INSERT INTO "MailNotification" (id, mail_message_id, res_partner_id, notification_type)
    VALUES (1, 1, 1, 'inbox');
  `);
}

test('sales team migration preserves populated history and source physical semantics', async () => {
  await withSchema('sales_team_upgrade', async (client) => {
    await seedBase(client);
    const before = await snapshot(client);
    await client.query(await migrationSql(migration));
    expect(await snapshot(client)).toEqual(before);
    expect(
      (
        await client.query(`
        SELECT column_name, is_nullable, column_default FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'User' AND column_name = 'sale_team_id'
      `)
      ).rows,
    ).toEqual([{ column_name: 'sale_team_id', is_nullable: 'YES', column_default: null }]);
    expect((await client.query('SELECT sale_team_id FROM "User" ORDER BY id')).rows).toEqual([
      { sale_team_id: null },
      { sale_team_id: null },
    ]);
    expect(
      (
        await client.query(`
        SELECT table_name, column_name, column_default FROM information_schema.columns
        WHERE table_schema = current_schema() AND column_name IN ('active','sequence','color')
          AND table_name IN ('SalesTeam','CrmTeamMember','CrmTag')
        ORDER BY table_name, column_name
      `)
      ).rows,
    ).toEqual([
      { table_name: 'CrmTag', column_name: 'color', column_default: null },
      {
        table_name: 'CrmTeamMember',
        column_name: 'active',
        column_default: null,
      },
      { table_name: 'SalesTeam', column_name: 'active', column_default: null },
      { table_name: 'SalesTeam', column_name: 'color', column_default: null },
      {
        table_name: 'SalesTeam',
        column_name: 'sequence',
        column_default: null,
      },
    ]);
    expect(
      (
        await client.query(`
        SELECT src.relname AS source_table, cl.relname AS target_table
        FROM pg_constraint c
        JOIN pg_class cl ON cl.oid = c.confrelid
        JOIN pg_class src ON src.oid = c.conrelid
        WHERE c.connamespace = current_schema()::regnamespace
          AND c.conname = 'User_sale_team_id_fkey'
      `)
      ).rows,
    ).toEqual([{ source_table: 'User', target_table: 'SalesTeam' }]);
    expect(
      (
        await client.query(`
        SELECT count(*)::bigint AS count FROM pg_constraint
        WHERE connamespace = current_schema()::regnamespace
          AND conrelid = '"CrmTeamMember"'::regclass
          AND contype IN ('u','p') AND pg_get_constraintdef(oid) LIKE '%user_id%'
      `)
      ).rows,
    ).toEqual([{ count: '0' }]);

    await client.query('BEGIN');
    await client.query(`
      INSERT INTO "SalesTeam" (id, name, sequence, active, color) VALUES
        (1, '{"en_US":"Hardware","vi_VN":"Phần cứng"}', NULL, NULL, NULL);
      INSERT INTO "CrmTeamMember" (id, crm_team_id, user_id, active) VALUES
        (1, 1, 1, true), (2, 1, 1, false);
      INSERT INTO "CrmTag" (id, name) VALUES (1, '{"en_US":"Priority"}');
      INSERT INTO "TeamFavoriteUser" (team_id, user_id) VALUES (1, 1);
      UPDATE "User" SET sale_team_id = 1 WHERE id = 1;
    `);
    expect((await client.query('SELECT name FROM "SalesTeam" WHERE id = 1')).rows[0]?.name).toEqual(
      {
        en_US: 'Hardware',
        vi_VN: 'Phần cứng',
      },
    );
    expect(
      (
        await client.query(
          'SELECT id, active FROM "CrmTeamMember" WHERE crm_team_id = 1 ORDER BY id',
        )
      ).rows,
    ).toEqual([
      { id: '1', active: true },
      { id: '2', active: false },
    ]);
    await rejectSql(client, 'INSERT INTO "CrmTag" (id, name) VALUES (2, $1)', '23505', [
      '{"en_US":"Priority"}',
    ]);
    await rejectSql(
      client,
      'INSERT INTO "CrmTeamMember" (id, crm_team_id, user_id) VALUES (3, 999, 1)',
      '23503',
    );
    await client.query('DELETE FROM "SalesTeam" WHERE id = 1');
    expect(
      (await client.query('SELECT id FROM "CrmTeamMember" WHERE crm_team_id = 1')).rows,
    ).toEqual([]);
    expect(
      (await client.query('SELECT team_id FROM "TeamFavoriteUser" WHERE team_id = 1')).rows,
    ).toEqual([]);
    expect((await client.query('SELECT sale_team_id FROM "User" WHERE id = 1')).rows).toEqual([
      { sale_team_id: null },
    ]);
    expect(
      (
        await client.query(
          'SELECT unresolved_paperformat_id::text AS id FROM "ActionReport" WHERE action_id = 2',
        )
      ).rows,
    ).toEqual([{ id: '9007199254740993' }]);
    await client.query('ROLLBACK');
  });
});

test('sales team migration rolls back cleanly after a genuine failure', async () => {
  await withSchema('sales_team_reject', async (client) => {
    await seedBase(client);
    await client.query('CREATE TABLE "SalesTeam" (id integer)');
    const before = await snapshot(client);
    await expect(client.query(await migrationSql(migration))).rejects.toMatchObject({
      code: '42P07',
    });
    await client.query('ROLLBACK');
    expect(await snapshot(client)).toEqual(before);
    expect(
      (
        await client.query(`
        SELECT column_name FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'User' AND column_name = 'sale_team_id'
      `)
      ).rows,
    ).toEqual([]);
  });
});
