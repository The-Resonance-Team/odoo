import { expect, test } from 'bun:test';
import type { Client } from 'pg';
import { withHistory } from './modern-test-helpers';
import { EXPECTED_MIGRATIONS, assertMigrationInventory, migrationSql } from './migration-history';

// Slice S2 migrations replay on top of the pinned history and the S1 addon migrations.
const cutoff = '20261128440000_modern_stock';
const addonMigrations = EXPECTED_MIGRATIONS.filter(
  (name) => /^t0\d_/.test(name) && !name.endsWith('__odoo_column_names'),
);
const s2Migrations = addonMigrations.filter((name) => !/^t0[0-3]_/.test(name));

async function applyAll(client: Client, names: readonly string[]) {
  await names.reduce(async (prior, name) => {
    await prior;
    await client.query(await migrationSql(name));
  }, Promise.resolve());
}

async function seed(client: Client) {
  await client.query(`
    INSERT INTO "Partner" (id, name) OVERRIDING SYSTEM VALUE VALUES (1, 'User'), (2, 'Company');
    INSERT INTO "Currency" (id, code, symbol) OVERRIDING SYSTEM VALUE VALUES (1, 'USD', '$');
    INSERT INTO "Company" (id, name, partner_id, currency_id) OVERRIDING SYSTEM VALUE VALUES (1, 'Company', 2, 1);
    INSERT INTO "User" (id, login, partner_id, default_company_id) OVERRIDING SYSTEM VALUE VALUES (7, 'u@example.test', 1, 1);
    INSERT INTO "MailMessage" (id, message_type, subject, author_id) OVERRIDING SYSTEM VALUE VALUES (1, 'comment', 'hello', 1);
    INSERT INTO "MailMail" (id, mail_message_id, email_to) OVERRIDING SYSTEM VALUE VALUES (1, 1, 'a@example.test');
    INSERT INTO "MailActivityType" (id, name, delay_unit, delay_from) OVERRIDING SYSTEM VALUE VALUES (1, '{"en_US":"Todo"}', 'days', 'previous_activity');
    INSERT INTO "MailActivity" (id, activity_type_id, date_deadline, user_id) OVERRIDING SYSTEM VALUE VALUES (1, 1, '2026-01-01', 7);
  `);
}

async function snapshot(client: Client) {
  return (
    await client.query(
      `SELECT 'MailMessage' AS t, id, subject AS v FROM "MailMessage"
       UNION ALL SELECT 'MailMail', id, email_to FROM "MailMail"
       UNION ALL SELECT 'MailActivity', id, date_deadline::text FROM "MailActivity"
       UNION ALL SELECT 'Partner', id, name FROM "Partner" ORDER BY 1, 2`,
    )
  ).rows;
}

test('slice S2 migrations keep existing mail rows and add the new columns as NULL', async () => {
  assertMigrationInventory();
  await withHistory('communication_platform_upgrade', cutoff, async (client) => {
    await seed(client);
    await applyAll(
      client,
      addonMigrations.filter((name) => /^t0[0-3]_/.test(name)),
    );
    const before = await snapshot(client);
    await applyAll(client, s2Migrations);
    expect(await snapshot(client)).toEqual(before);
    const added = (
      await client.query(
        `SELECT author_guest_id, email_add_signature, email_layout_xmlid, incoming_email_cc, incoming_email_to,
                mail_server_id, outgoing_email_to, pinned_at, record_alias_domain_id, reply_to_force_new
         FROM "MailMessage" WHERE id = 1`,
      )
    ).rows[0];
    expect(Object.values(added).every((value) => value === null)).toBe(true);
    expect(
      (
        await client.query(
          `SELECT activity_plan_id, activity_template_id, res_name FROM "MailActivity"`,
        )
      ).rows[0],
    ).toEqual({ activity_plan_id: null, activity_template_id: null, res_name: null });
    expect(
      (await client.query(`SELECT fetchmail_server_id FROM "MailMail" WHERE id = 1`)).rows[0],
    ).toEqual({ fetchmail_server_id: null });
    const next = await client.query<{ id: string }>(
      `INSERT INTO "DiscussChannel" (name, channel_type) VALUES ('c', 'channel') RETURNING id::text`,
    );
    expect(next.rows[0]?.id).toBe('1');
  });
}, 30_000);

test('slice S2 migrations replay in pinned tier order and create every table', async () => {
  await withHistory('communication_platform_order', cutoff, async (client) => {
    await seed(client);
    await applyAll(client, addonMigrations);
    const tables = (
      await client.query<{ n: string }>(
        `SELECT count(*)::text AS n FROM information_schema.tables
         WHERE table_schema = current_schema() AND table_type = 'BASE TABLE'`,
      )
    ).rows[0]?.n;
    expect(Number(tables)).toBeGreaterThanOrEqual(57 + 148);
  });
}, 30_000);
