import { expect, test } from 'bun:test';
import { inRolledBackTransaction, sqlState } from './modern-test-helpers';

const identityTables = [
  'MailMessageSubtype',
  'MailMessage',
  'MailFollower',
  'MailMail',
  'MailRole',
  'MailActivityType',
  'MailActivity',
  'MailNotification',
];

const activityType = (extra: string) =>
  `INSERT INTO "MailActivityType" (name, delay_unit, delay_from${extra ? ', ' + extra.split('=')[0] : ''})
   VALUES ('{"en_US":"T"}', 'days', 'current_date'${extra ? ', ' + extra.split('=')[1] : ''})`;

test('mail id columns are GENERATED ALWAYS AS IDENTITY', async () => {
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
      await sqlState(client, `INSERT INTO "MailRole" (id, name) VALUES (990001, 'plain')`),
    ).toBe('428C9');
    expect(
      await sqlState(
        client,
        `INSERT INTO "MailRole" (id, name) OVERRIDING SYSTEM VALUE VALUES (990001, 'forced')`,
      ),
    ).toBeNull();
  });
});

test('mail timestamps are timestamptz and round-trip UTC', async () => {
  await inRolledBackTransaction(async (client) => {
    const naive = (
      await client.query(
        `SELECT table_name, column_name FROM information_schema.columns
         WHERE table_schema = current_schema()
           AND table_name IN ('MailMessageSubtype', 'MailMessage', 'MailFollower', 'MailMail',
                              'MailRole', 'MailActivityType', 'MailActivity', 'MailNotification')
           AND data_type = 'timestamp without time zone'`,
      )
    ).rows;
    expect(naive).toEqual([]);
    await client.query(`SET LOCAL TIME ZONE 'America/New_York'`);
    await client.query(
      `INSERT INTO "MailMessage" (message_type, date) VALUES ('comment', '2026-03-01T12:00:00Z')`,
    );
    const row = (
      await client.query<{ utc: string }>(
        `SELECT to_char(date AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS') AS utc FROM "MailMessage"`,
      )
    ).rows[0];
    expect(row?.utc).toBe('2026-03-01T12:00:00');
  });
});

test('closed mail selections reject unknown values', async () => {
  await inRolledBackTransaction(async (client) => {
    expect(
      await sqlState(
        client,
        `INSERT INTO "MailActivityType" (name, delay_unit, delay_from)
         VALUES ('{"en_US":"T"}', 'years', 'current_date')`,
      ),
    ).toBe('23514');
    expect(
      await sqlState(
        client,
        `INSERT INTO "MailActivityType" (name, delay_unit, delay_from)
         VALUES ('{"en_US":"T"}', 'days', 'tomorrow')`,
      ),
    ).toBe('23514');
    expect(await sqlState(client, activityType("decoration_type='info'"))).toBe('23514');
    expect(await sqlState(client, activityType("kpi_provider_visibility='some'"))).toBe('23514');
    expect(await sqlState(client, activityType("decoration_type='danger'"))).toBeNull();
    const message = (
      await client.query<{ id: string }>(
        `INSERT INTO "MailMessage" (message_type) VALUES ('comment') RETURNING id::text`,
      )
    ).rows[0]!.id;
    expect(
      await sqlState(
        client,
        `INSERT INTO "MailNotification" (mail_message_id, notification_type, notification_status, mail_email_address)
         VALUES (${message}, 'email', 'delivered', 'a@example.test')`,
      ),
    ).toBe('23514');
    expect(
      await sqlState(
        client,
        `INSERT INTO "MailNotification" (mail_message_id, notification_type, notification_status, mail_email_address)
         VALUES (${message}, 'email', 'sent', 'a@example.test')`,
      ),
    ).toBeNull();
    expect(
      await sqlState(
        client,
        `INSERT INTO "MailMail" (mail_message_id, failure_type) VALUES (${message}, 'mail_unknown')`,
      ),
    ).toBe('23514');
  });
});

test('open mail selections stay unconstrained', async () => {
  await inRolledBackTransaction(async (client) => {
    const message = (
      await client.query<{ id: string }>(
        `INSERT INTO "MailMessage" (message_type, model) VALUES ('snailmail', 'any.model') RETURNING id::text`,
      )
    ).rows[0]!.id;
    const statements = [
      `INSERT INTO "MailNotification" (mail_message_id, notification_type, failure_type, mail_email_address)
       VALUES (${message}, 'sms', 'sms_credit', 'a@example.test')`,
      `INSERT INTO "MailMail" (mail_message_id, state) VALUES (${message}, 'custom_state')`,
      `INSERT INTO "MailActivityType" (name, delay_unit, delay_from, category, res_model)
       VALUES ('{"en_US":"M"}', 'days', 'current_date', 'meeting', 'calendar.event')`,
      `INSERT INTO "MailActivity" (res_model, res_id, date_deadline, technical_usage)
       VALUES ('res.partner', 1, '2026-03-01', 'hr_expiring_contract')`,
    ];
    const states = await statements.reduce<Promise<(string | null)[]>>(
      async (prior, sql) => [...(await prior), await sqlState(client, sql)],
      Promise.resolve([]),
    );
    expect(states).toEqual(statements.map(() => null));
  });
});

test('translated mail columns must be language dictionaries or NULL', async () => {
  await inRolledBackTransaction(async (client) => {
    expect(
      await sqlState(client, `INSERT INTO "MailMessageSubtype" (name) VALUES ('"Plain"'::jsonb)`),
    ).toBe('23514');
    expect(
      await sqlState(
        client,
        `INSERT INTO "MailMessageSubtype" (name, description)
         VALUES ('{"en_US":"S"}', '[]'::jsonb)`,
      ),
    ).toBe('23514');
    expect(
      await sqlState(
        client,
        `INSERT INTO "MailMessageSubtype" (name, description) VALUES ('{"en_US":"S"}', NULL)`,
      ),
    ).toBeNull();
    expect(
      await sqlState(
        client,
        `INSERT INTO "MailActivityType" (name, delay_unit, delay_from, default_note)
         VALUES ('{"en_US":"T"}', 'days', 'current_date', '"note"'::jsonb)`,
      ),
    ).toBe('23514');
  });
});

test('redundant mail indexes are dropped and missing foreign-key indexes exist', async () => {
  await inRolledBackTransaction(async (client) => {
    const names = (
      await client.query<{ indexname: string }>(
        `SELECT indexname FROM pg_indexes WHERE schemaname = current_schema()`,
      )
    ).rows.map((row) => row.indexname);
    for (const dropped of [
      'mail_message_model_res_id_idx',
      'mail_followers__res_model_index',
      'mail_notification__res_partner_id_index',
    ]) {
      expect(names).not.toContain(dropped);
    }
    for (const kept of [
      'mail_message_model_res_id_id_idx',
      'mail_followers_mail_followers_res_partner_res_model_id_uniq',
      'mail_notification_res_partner_id_is_read_notification__e5e0b7fb',
      'MailMessage_record_company_id_idx',
      'MailActivityType_suggested_next_type_id_idx',
      'MailActivityType_default_user_id_idx',
      'MailActivityType_default_role_id_idx',
      'MailNotification_author_id_idx',
    ]) {
      expect(names).toContain(kept);
    }
  });
});
