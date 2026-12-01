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
];
const migration = '20261128300000_mail_activity_checkpoint_repair';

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
        SELECT 'SavedFilter' AS table_name, to_jsonb(record)::text AS value FROM "SavedFilter" AS record
        UNION ALL SELECT 'ActionReport', to_jsonb(record)::text FROM "ActionReport" AS record
        UNION ALL SELECT 'DefaultValue', to_jsonb(record)::text FROM "DefaultValue" AS record
        UNION ALL SELECT 'MailMessage', to_jsonb(record)::text FROM "MailMessage" AS record
        UNION ALL SELECT 'MailMail', to_jsonb(record)::text FROM "MailMail" AS record
        UNION ALL SELECT 'MailNotification', to_jsonb(record)::text FROM "MailNotification" AS record
        UNION ALL SELECT 'MailRole', to_jsonb(record)::text FROM "MailRole" AS record
        UNION ALL SELECT 'MailActivityType', to_jsonb(record)::text FROM "MailActivityType" AS record
        UNION ALL SELECT 'MailActivity', to_jsonb(record)::text FROM "MailActivity" AS record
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
    INSERT INTO "Partner" (id, name) VALUES (1, 'User'), (2, 'Company'), (3, 'Recipient');
    INSERT INTO "Currency" (id, code, symbol) VALUES (1, 'USD', '$');
    INSERT INTO "Company" (id, name, partner_id, currency_id) VALUES (1, 'Company', 2, 1);
    INSERT INTO "User" (id, login, partner_id, default_company_id)
    VALUES (1, 'worker@example.test', 1, 1);
    INSERT INTO "Role" (id, name) VALUES (1, '{"en_US":"Overlap"}'), (777, '{"en_US":"Group only"}');
    INSERT INTO "MailRole" (id, name) VALUES (1, 'Overlap'), (888, 'Mail only');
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
    INSERT INTO "DefaultValue" (id, field_id, user_id, company_id, condition, json_value)
    VALUES (1, 1, NULL, NULL, NULL, '{ "keep": true }');
    INSERT INTO "MailActivityType" (id, name, delay_unit, delay_from, active, default_role_id) VALUES
      (1, '{"en_US":"True type"}', 'days', 'current_date', true, 1),
      (2, '{"en_US":"False type"}', 'weeks', 'current_date', false, NULL),
      (3, '{"en_US":"Null type"}', 'months', 'current_date', NULL, NULL);
    INSERT INTO "MailMessage" (id, subject, message_type, mail_activity_type_id) VALUES
      (1, 'Linked', 'comment', 1), (2, 'Plain', 'comment', NULL);
    INSERT INTO "MailMail" (id, mail_message_id, state) VALUES (1, 1, 'outgoing');
    INSERT INTO "MailNotification" (id, mail_message_id, res_partner_id, notification_type)
    VALUES (1, 1, 3, 'inbox');
    INSERT INTO "MailActivity" (id, activity_type_id, user_id, role_id, active, date_deadline) VALUES
      (1, 1, 1, 1, true, '2026-12-01'),
      (2, 2, 1, NULL, false, '2026-12-02'),
      (3, 3, 1, NULL, NULL, '2026-12-03');
  `);
}

test('checkpoint repair preserves populated history, index and NULL-default semantics', async () => {
  await withSchema('mail_activity_repair_upgrade', async (client) => {
    await seedBase(client);
    const before = await snapshot(client);
    await client.query(await migrationSql(migration));
    expect(await snapshot(client)).toEqual(before);
    const indexRows = (
      await client.query(`
        SELECT indexdef FROM pg_indexes
        WHERE schemaname = current_schema() AND tablename = 'MailMessage'
          AND indexname = 'mail_message__mail_activity_type_id_index'
      `)
    ).rows;
    expect(indexRows).toHaveLength(1);
    expect(indexRows[0]?.indexdef).toContain('USING btree (mail_activity_type_id)');
    expect(indexRows[0]?.indexdef).toContain('WHERE (mail_activity_type_id IS NOT NULL)');
    expect(
      (
        await client.query(`
        SELECT table_name, column_default FROM information_schema.columns
        WHERE table_schema = current_schema() AND column_name = 'active'
          AND table_name IN ('MailRole','MailActivityType','MailActivity')
        ORDER BY table_name
      `)
      ).rows,
    ).toEqual([
      { table_name: 'MailActivity', column_default: null },
      { table_name: 'MailActivityType', column_default: null },
      { table_name: 'MailRole', column_default: null },
    ]);
    expect(
      (
        await client.query(`
        SELECT src.relname AS source_table, cl.relname AS target_table
        FROM pg_constraint c
        JOIN pg_class cl ON cl.oid = c.confrelid
        JOIN pg_class src ON src.oid = c.conrelid
        WHERE c.connamespace = current_schema()::regnamespace
          AND c.conname IN ('MailActivity_role_id_fkey','MailActivityType_default_role_id_fkey')
        ORDER BY src.relname, cl.relname
      `)
      ).rows,
    ).toEqual([
      { source_table: 'MailActivity', target_table: 'MailRole' },
      { source_table: 'MailActivityType', target_table: 'MailRole' },
    ]);

    await client.query('BEGIN');
    await rejectSql(
      client,
      'INSERT INTO "MailActivity" (id, role_id, user_id, date_deadline) VALUES (10, 777, 1, \'2026-12-01\')',
      '23503',
    );
    await client.query(`
      INSERT INTO "MailActivity" (id, role_id, user_id, date_deadline) VALUES (11, 888, 1, '2026-12-01');
      INSERT INTO "MailActivityType" (id, name, delay_unit, delay_from, default_role_id)
      VALUES (10, '{"en_US":"Mail only"}', 'days', 'current_date', 888);
      INSERT INTO "MailRole" (id, name) VALUES (20, 'Omitted');
      INSERT INTO "MailRole" (id, name, active) VALUES (21, 'Explicit null', NULL), (22, 'True', true), (23, 'False', false);
      INSERT INTO "MailActivityType" (id, name, delay_unit, delay_from)
      VALUES (20, '{"en_US":"Omitted type"}', 'days', 'current_date');
      INSERT INTO "MailActivity" (id, user_id, date_deadline) VALUES (20, 1, '2026-12-01');
    `);
    expect(
      (await client.query('SELECT active FROM "MailRole" WHERE id BETWEEN 20 AND 23 ORDER BY id'))
        .rows,
    ).toEqual([{ active: null }, { active: null }, { active: true }, { active: false }]);
    expect(
      (await client.query('SELECT active FROM "MailActivityType" WHERE id = 20')).rows,
    ).toEqual([{ active: null }]);
    expect((await client.query('SELECT active FROM "MailActivity" WHERE id = 20')).rows).toEqual([
      { active: null },
    ]);

    await client.query('DELETE FROM "Role" WHERE id = 1');
    expect(
      (
        await client.query(`
        SELECT r.name FROM "MailRole" r JOIN "MailActivity" a ON a.role_id = r.id WHERE a.id = 1
      `)
      ).rows,
    ).toEqual([{ name: 'Overlap' }]);
    expect((await client.query('SELECT role_id FROM "MailActivity" WHERE id = 1')).rows).toEqual([
      { role_id: '1' },
    ]);
    await client.query('DELETE FROM "MailRole" WHERE id = 1');
    expect((await client.query('SELECT role_id FROM "MailActivity" WHERE id = 1')).rows).toEqual([
      { role_id: null },
    ]);
    expect(
      (await client.query('SELECT default_role_id FROM "MailActivityType" WHERE id = 1')).rows,
    ).toEqual([{ default_role_id: null }]);
    await client.query('ROLLBACK');
  });
});

test('checkpoint repair rolls back cleanly after a genuine failure', async () => {
  await withSchema('mail_activity_repair_reject', async (client) => {
    await seedBase(client);
    await client.query(
      'CREATE INDEX "mail_message__mail_activity_type_id_index" ON "MailMessage"("subject")',
    );
    const before = await snapshot(client);
    await expect(client.query(await migrationSql(migration))).rejects.toMatchObject({
      code: '42P07',
    });
    await client.query('ROLLBACK');
    expect(await snapshot(client)).toEqual(before);
    expect(
      (
        await client.query(`
        SELECT column_default FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'MailRole' AND column_name = 'active'
      `)
      ).rows,
    ).toEqual([{ column_default: 'true' }]);
    expect(
      (
        await client.query(`
        SELECT indexdef FROM pg_indexes
        WHERE schemaname = current_schema() AND indexname = 'mail_message__mail_activity_type_id_index'
          AND tablename = 'MailMessage'
      `)
      ).rows[0]?.indexdef,
    ).toContain('(subject)');
  });
});
