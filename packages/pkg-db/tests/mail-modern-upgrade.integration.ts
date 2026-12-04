import { expect, test } from 'bun:test';
import type { Client } from 'pg';
import { withHistory } from './modern-test-helpers';
import { assertMigrationInventory, migrationSql } from './migration-history';

const cutoff = '20261128410000_modern_ui_actions';
const migration = '20261128420000_modern_mail';

async function seed(client: Client) {
  await client.query(`
    INSERT INTO "Partner" (id, name) OVERRIDING SYSTEM VALUE VALUES (1, 'User'), (2, 'Company');
    INSERT INTO "Currency" (id, code, symbol) OVERRIDING SYSTEM VALUE VALUES (1, 'USD', '$');
    INSERT INTO "Company" (id, name, partner_id, currency_id) OVERRIDING SYSTEM VALUE VALUES (1, 'Company', 2, 1);
    INSERT INTO "User" (id, login, partner_id, default_company_id) OVERRIDING SYSTEM VALUE VALUES (7, 'u@example.test', 1, 1);
    INSERT INTO "MailRole" (id, name, active, created_at) VALUES (2, 'Support', true, '2026-03-01 12:00:00');
    INSERT INTO "MailMessageSubtype" (id, name, description, created_at)
    VALUES (3, '{"en_US":"Note"}', '{"en_US":"Internal note"}', '2026-03-01 12:00:00');
    INSERT INTO "MailActivityType" (id, name, summary, default_note, delay_unit, delay_from, decoration_type, category, created_at)
    VALUES (4, '{"en_US":"Call"}', '{"en_US":"Call back"}', '{"en_US":"<p>x</p>"}', 'weeks', 'previous_activity', 'warning', 'meeting', '2026-03-01 23:30:00');
    INSERT INTO "MailMessage" (id, subject, date, message_type, subtype_id, model, res_id, author_id, mail_activity_type_id, created_at)
    VALUES (5, 'Hello', '2026-03-01 18:15:00', 'snailmail', 3, 'res.partner', 1, 1, 4, '2026-03-01 18:15:00');
    INSERT INTO "MailFollower" (id, res_model, res_id, partner_id) VALUES (6, 'res.partner', 1, 1);
    INSERT INTO "MailMail" (id, mail_message_id, state, failure_type, scheduled_date)
    VALUES (8, 5, 'custom_state', 'mail_smtp', '2026-03-02 06:00:00');
    INSERT INTO "MailNotification" (id, mail_message_id, mail_mail_id, res_partner_id, notification_type, notification_status, failure_type, read_date)
    VALUES (9, 5, 8, 1, 'sms', 'ready', 'sms_credit', '2026-03-01 19:00:00');
    INSERT INTO "MailActivity" (id, res_model, res_id, activity_type_id, user_id, role_id, date_deadline, technical_usage, created_at)
    VALUES (10, 'res.partner', 1, 4, 7, 2, '2026-03-05', 'hr_expiring_contract', '2026-03-01 12:00:00');
  `);
}

const tables = [
  'MailRole',
  'MailMessageSubtype',
  'MailActivityType',
  'MailMessage',
  'MailFollower',
  'MailMail',
  'MailNotification',
  'MailActivity',
];

async function snapshot(client: Client) {
  const parts = tables.map(
    (name) =>
      `SELECT '${name}' AS table_name,
         (to_jsonb(record) - 'created_at' - 'updated_at' - 'date' - 'scheduled_date' - 'read_date')::text AS value
         FROM "${name}" AS record`,
  );
  return (await client.query(`${parts.join(' UNION ALL ')} ORDER BY 1, 2`)).rows;
}

test('mail migration preserves rows, reads naive timestamps as UTC and advances id counters', async () => {
  assertMigrationInventory();
  await withHistory('mail_upgrade', cutoff, async (client) => {
    await seed(client);
    const before = await snapshot(client);
    await client.query(await migrationSql(migration));
    expect(await snapshot(client)).toEqual(before);

    await client.query(`SET TIME ZONE 'Pacific/Auckland'`);
    const utc = (column: string, table: string, id: number) =>
      client
        .query<{ value: string }>(
          `SELECT to_char(${column} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS') AS value
           FROM "${table}" WHERE id = ${id}`,
        )
        .then((result) => result.rows[0]?.value);
    expect(await utc('created_at', 'MailActivityType', 4)).toBe('2026-03-01T23:30:00');
    expect(await utc('date', 'MailMessage', 5)).toBe('2026-03-01T18:15:00');
    expect(await utc('scheduled_date', 'MailMail', 8)).toBe('2026-03-02T06:00:00');
    expect(await utc('read_date', 'MailNotification', 9)).toBe('2026-03-01T19:00:00');

    const inserted = await client.query<{ id: string }>(
      `INSERT INTO "MailMessage" (message_type) VALUES ('comment') RETURNING id::text`,
    );
    expect(BigInt(inserted.rows[0]!.id)).toBeGreaterThan(5n);
    const role = await client.query<{ id: string }>(
      `INSERT INTO "MailRole" (name) VALUES ('Sales') RETURNING id::text`,
    );
    expect(BigInt(role.rows[0]!.id)).toBeGreaterThan(2n);
  });
}, 30_000);

test.each([
  [
    'an unknown notification status',
    `UPDATE "MailNotification" SET notification_status = 'delivered' WHERE id = 9`,
    /"MailNotification".notification_status holds values outside/,
  ],
  [
    'a translated name that is not a dictionary',
    `UPDATE "MailActivityType" SET name = '"Call"'::jsonb WHERE id = 4`,
    /"MailActivityType".name holds a translated value that is not a JSON object/,
  ],
])('mail migration fails loudly and changes nothing for %s', async (_label, bad, message) => {
  await withHistory('mail_reject', cutoff, async (client) => {
    await seed(client);
    await client.query(bad);
    const before = await snapshot(client);
    await expect(client.query(await migrationSql(migration))).rejects.toThrow(message);
    await client.query('ROLLBACK');
    expect(await snapshot(client)).toEqual(before);
    expect(
      (
        await client.query(
          `SELECT data_type FROM information_schema.columns
           WHERE table_schema = current_schema() AND table_name = 'MailMessage' AND column_name = 'date'`,
        )
      ).rows,
    ).toEqual([{ data_type: 'timestamp without time zone' }]);
  });
});
