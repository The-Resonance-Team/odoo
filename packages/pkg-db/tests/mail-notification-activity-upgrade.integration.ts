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
];
const migration = '20261128290000_base_mail_notification_activity';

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
        UNION ALL SELECT 'EmbeddedAction', to_jsonb(record)::text FROM "EmbeddedAction" AS record
        UNION ALL SELECT 'DefaultValue', to_jsonb(record)::text FROM "DefaultValue" AS record
        UNION ALL SELECT 'MailMessage', (to_jsonb(record) - 'mail_activity_type_id')::text FROM "MailMessage" AS record
        UNION ALL SELECT 'MailMail', to_jsonb(record)::text FROM "MailMail" AS record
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
    INSERT INTO "Role" (id, name) VALUES (1, '{"en_US":"Support"}');
    INSERT INTO "ModelMetadata" (id, name, technical_name, "order")
    VALUES (1, '{"en_US":"Product"}', 'product.template', 'id');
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
    INSERT INTO "ModelFieldMetadata" (id, model_id, name, technical_model_name, field_description, field_type, state)
    VALUES (1, 1, 'name', 'product.template', '{"en_US":"Name"}', 'char', 'base');
    INSERT INTO "DefaultValue" (id, field_id, user_id, company_id, condition, json_value)
    VALUES (1, 1, NULL, NULL, NULL, '{ "keep": true }');
    INSERT INTO "MailMessage" (id, subject, message_type) VALUES (1, 'Prior', 'comment');
    INSERT INTO "MailMail" (id, mail_message_id, state) VALUES (1, 1, 'outgoing');
    SELECT setval(pg_get_serial_sequence('"MailMail"', 'id'), 1);
  `);
}

test('notification/activity migration preserves history and adds separate role identity', async () => {
  await withSchema('mail_notification_activity_upgrade', async (client) => {
    await seedBase(client);
    const before = await snapshot(client);
    await client.query(await migrationSql(migration));
    expect(await snapshot(client)).toEqual(before);
    expect(
      (await client.query('SELECT mail_activity_type_id FROM "MailMessage" WHERE id = 1')).rows,
    ).toEqual([{ mail_activity_type_id: null }]);

    await client.query('BEGIN');
    await client.query(`
      -- Same numeric ID in res.groups and res.role must not cross-link.
      INSERT INTO "MailRole" (id, name) VALUES (1, 'Support');
      INSERT INTO "MailActivityType" (id, name, delay_unit, delay_from, default_role_id)
      VALUES (1, '{"en_US":"Call"}', 'days', 'previous_activity', 1);
      INSERT INTO "MailActivity" (id, res_model_id, res_model, res_id, activity_type_id, user_id, role_id, date_deadline)
      VALUES (1, 1, 'product.template', 9007199254740993, 1, 1, 1, '2026-12-01');
      INSERT INTO "MailNotification" (id, mail_message_id, mail_mail_id, res_partner_id, notification_type, notification_status)
      VALUES (1, 1, 1, 3, 'inbox', 'ready');
      INSERT INTO "MailNotification" (id, mail_message_id, notification_type, mail_email_address)
      VALUES (2, 1, 'email', 'no-partner@example.test');
      SELECT setval(pg_get_serial_sequence('"MailRole"', 'id'), 1);
      SELECT setval(pg_get_serial_sequence('"MailActivityType"', 'id'), 1);
      SELECT setval(pg_get_serial_sequence('"MailActivity"', 'id'), 1);
      SELECT setval(pg_get_serial_sequence('"MailNotification"', 'id'), 2);
    `);
    expect(
      (
        await client.query(`
        SELECT r.name AS role_name, g.name AS group_name
        FROM "MailActivity" a
        JOIN "MailRole" r ON r.id = a.role_id
        JOIN "Role" g ON g.id = a.role_id
      `)
      ).rows,
    ).toEqual([{ role_name: 'Support', group_name: { en_US: 'Support' } }]);
    expect(
      (await client.query('SELECT res_id::text AS id FROM "MailActivity" WHERE id = 1')).rows,
    ).toEqual([{ id: '9007199254740993' }]);
    expect(
      (
        await client.query(
          'SELECT unresolved_paperformat_id::text AS id FROM "ActionReport" WHERE action_id = 2',
        )
      ).rows,
    ).toEqual([{ id: '9007199254740993' }]);

    await rejectSql(
      client,
      'INSERT INTO "MailNotification" (mail_message_id, notification_type) VALUES (1, $1)',
      '23514',
      ['inbox'],
    );
    await rejectSql(
      client,
      'INSERT INTO "MailNotification" (mail_message_id, res_partner_id, notification_type) VALUES (1, 3, $1)',
      '23505',
      ['inbox'],
    );
    await rejectSql(
      client,
      "INSERT INTO \"MailActivity\" (res_model, res_id, user_id, date_deadline) VALUES ('product.template', 0, 1, '2026-12-01')",
      '23514',
    );
    await rejectSql(
      client,
      'INSERT INTO "MailActivity" (res_id, date_deadline) VALUES (0, \'2026-12-01\')',
      '23514',
    );
    await rejectSql(
      client,
      'INSERT INTO "MailActivity" (activity_type_id, user_id, date_deadline) VALUES (999, 1, $1)',
      '23503',
      ['2026-12-01'],
    );
    await rejectSql(client, 'INSERT INTO "MailMail" (mail_message_id) VALUES (999)', '23503');
    await client.query('ROLLBACK');
  });
});

test('notification/activity migration rolls back every new object after a genuine failure', async () => {
  await withSchema('mail_notification_activity_reject', async (client) => {
    await seedBase(client);
    await client.query('CREATE TABLE "MailNotification" (id integer)');
    const before = await snapshot(client);
    await expect(client.query(await migrationSql(migration))).rejects.toMatchObject({
      code: '42P07',
    });
    await client.query('ROLLBACK');
    expect(await snapshot(client)).toEqual(before);
    expect(
      (
        await client.query(`
        SELECT table_name FROM information_schema.tables
        WHERE table_schema = current_schema()
          AND table_name IN ('MailRole','MailActivityType','MailActivity')
        ORDER BY table_name
      `)
      ).rows,
    ).toEqual([]);
    expect(
      (
        await client.query(`
        SELECT column_name FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'MailMessage'
          AND column_name = 'mail_activity_type_id'
      `)
      ).rows,
    ).toEqual([]);
  });
});
