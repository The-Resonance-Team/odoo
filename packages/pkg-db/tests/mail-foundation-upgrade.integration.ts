import { expect, test } from 'bun:test';
import type { Client } from 'pg';
import { migrationSql } from './migration-history';
import { withHistory } from './modern-test-helpers';

const cutoff = '20261128270000_base_embedded_actions_defaults';
const migration = '20261128280000_base_mail_foundation';

async function snapshot(client: Client) {
  return (
    await client.query(`
      SELECT * FROM (
        SELECT 'SavedFilter' AS table_name, to_jsonb(record)::text AS value FROM "SavedFilter" AS record
        UNION ALL SELECT 'ActionReport', to_jsonb(record)::text FROM "ActionReport" AS record
        UNION ALL SELECT 'EmbeddedAction', to_jsonb(record)::text FROM "EmbeddedAction" AS record
        UNION ALL SELECT 'EmbeddedActionRole', to_jsonb(record)::text FROM "EmbeddedActionRole" AS record
        UNION ALL SELECT 'DefaultValue', to_jsonb(record)::text FROM "DefaultValue" AS record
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
    INSERT INTO "Partner" (id, name) VALUES (1, 'User'), (2, 'Company');
    INSERT INTO "Currency" (id, code, symbol) VALUES (1, 'USD', '$');
    INSERT INTO "Company" (id, name, partner_id, currency_id) VALUES (1, 'Company', 2, 1);
    INSERT INTO "User" (id, login, partner_id, default_company_id)
    VALUES (1, 'worker@example.test', 1, 1);
    INSERT INTO "Role" (id, name) VALUES (1, '{"en_US":"Reader"}');
    INSERT INTO "ModelMetadata" (id, name, technical_name, "order")
    VALUES (1, '{"en_US":"Product"}', 'product.template', 'id');
    INSERT INTO "ModelFieldMetadata" (id, model_id, name, technical_model_name, field_description, field_type, state)
    VALUES (1, 1, 'name', 'product.template', '{"en_US":"Name"}', 'char', 'base');
    INSERT INTO "Action" (id, name, type, binding_type) VALUES
      (1, '{"en_US":"Parent"}', 'ir.actions.act_window', 'action'),
      (2, '{"en_US":"Target"}', 'ir.actions.act_url', 'action'),
      (3, '{"en_US":"Report"}', 'ir.actions.report', 'report');
    INSERT INTO "ActionWindow" (action_id, context, model_name, view_mode)
    VALUES (1, '{}', 'product.template', 'form');
    INSERT INTO "ActionReport" (action_id, model_name, report_type, report_name, unresolved_paperformat_id)
    VALUES (3, 'product.template', 'qweb-pdf', 'report.product', 9007199254740993);
    INSERT INTO "SavedFilter" (id, name, model_name, sort) VALUES (1, 'Existing', 'product.template', '[]');
    INSERT INTO "Attachment" (id, name, attachment_type) VALUES (1, 'spec.txt', 'binary');
    INSERT INTO "EmbeddedAction" (id, name, parent_action_id, parent_record_id, parent_model_name, action_id, user_id)
    VALUES (1, '{"en_US":"Embedded"}', 1, 9007199254740993, 'product.template', 2, 1);
    INSERT INTO "EmbeddedActionRole" (embedded_action_id, role_id) VALUES (1, 1);
    INSERT INTO "DefaultValue" (id, field_id, user_id, company_id, condition, json_value) VALUES
      (1, 1, NULL, NULL, NULL, '{ "keep": true }'),
      (2, 1, 1, NULL, 'active=1', '"user"'),
      (3, 1, NULL, 1, NULL, '"company"');
  `);
}

test('mail migration preserves prior history and adds canonical mail storage', async () => {
  await withHistory('mail_foundation_upgrade', cutoff, async (client) => {
    await seedBase(client);
    const before = await snapshot(client);
    await client.query(await migrationSql(migration));
    expect(await snapshot(client)).toEqual(before);
    expect(
      (
        await client.query(`
          SELECT table_name FROM information_schema.tables
          WHERE table_schema = current_schema()
            AND (table_name LIKE 'Mail%' OR table_name = 'MessageAttachment')
          ORDER BY table_name
        `)
      ).rows.length,
    ).toBe(10);

    await client.query('BEGIN');
    await client.query(`
      INSERT INTO "MailMessageSubtype" (id, name, sequence, is_default)
      VALUES (1, '{"en_US":"Discussion"}', 1, true);
      INSERT INTO "MailMessage" (id, subject, message_type, subtype_id, model, res_id, author_id, message_id)
      VALUES (1, 'Big target', 'comment', 1, 'product.template', 9007199254740993, 1, '<big@example.test>');
      INSERT INTO "MailMessage" (id, message_type, model, res_id)
      VALUES (2, 'notification', 'mail.message', 0), (3, 'comment', 'product.template', NULL);
      INSERT INTO "MailFollower" (id, res_model, res_id, partner_id)
      VALUES (1, 'product.template', 9007199254740993, 1), (2, 'product.template', NULL, 1);
      INSERT INTO "MailMail" (id, mail_message_id, state)
      VALUES (1, 1, 'outgoing');
      INSERT INTO "MessageAttachment" (message_id, attachment_id) VALUES (1, 1);
      INSERT INTO "MailFollowerSubtype" (follower_id, subtype_id) VALUES (1, 1);
      SELECT setval(pg_get_serial_sequence('"MailMessageSubtype"', 'id'), 1);
      SELECT setval(pg_get_serial_sequence('"MailMessage"', 'id'), 3);
      SELECT setval(pg_get_serial_sequence('"MailFollower"', 'id'), 2);
      SELECT setval(pg_get_serial_sequence('"MailMail"', 'id'), 1);
    `);
    expect(
      (await client.query('SELECT res_id::text AS id FROM "MailMessage" WHERE id = 1')).rows,
    ).toEqual([{ id: '9007199254740993' }]);
    expect(
      (await client.query('SELECT res_id::text AS id FROM "MailMessage" WHERE id = 2')).rows,
    ).toEqual([{ id: '0' }]);
    expect((await client.query('SELECT res_id FROM "MailMessage" WHERE id = 3')).rows).toEqual([
      { res_id: null },
    ]);
    expect(
      (
        await client.query(
          'SELECT unresolved_paperformat_id::text AS id FROM "ActionReport" WHERE action_id = 3',
        )
      ).rows,
    ).toEqual([{ id: '9007199254740993' }]);

    await rejectSql(
      client,
      'INSERT INTO "MailFollower" (res_model, res_id, partner_id) VALUES ($1, 9007199254740993, 1)',
      '23505',
      ['product.template'],
    );
    await rejectSql(client, 'INSERT INTO "MailMessage" (message_type) VALUES (NULL)', '23502');
    await rejectSql(
      client,
      'INSERT INTO "MailMessage" (message_type, subtype_id) VALUES ($1, 999)',
      '23503',
      ['comment'],
    );
    await rejectSql(client, 'INSERT INTO "MailMail" (mail_message_id) VALUES (999)', '23503');
    await client.query('ROLLBACK');
  });
});

test('mail migration rolls back every new object after a genuine failure', async () => {
  await withHistory('mail_foundation_reject', cutoff, async (client) => {
    await seedBase(client);
    await client.query('CREATE TABLE "MailMessage" (id integer)');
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
            AND table_name IN ('MailMessageSubtype','MailFollower','MailMail','MessageAttachment')
          ORDER BY table_name
        `)
      ).rows,
    ).toEqual([]);
  });
});
