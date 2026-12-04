import { expect, test } from 'bun:test';
import type { Client } from 'pg';
import { withHistory } from './modern-test-helpers';
import { assertMigrationInventory, migrationSql } from './migration-history';

const cutoff = '20261128400000_modern_technical_product';
const migration = '20261128410000_modern_ui_actions';

async function seed(client: Client) {
  await client.query(`
    INSERT INTO "Partner" (id, name) OVERRIDING SYSTEM VALUE VALUES (1, 'User'), (2, 'Company');
    INSERT INTO "Currency" (id, code, symbol) OVERRIDING SYSTEM VALUE VALUES (1, 'USD', '$');
    INSERT INTO "Company" (id, name, partner_id, currency_id) OVERRIDING SYSTEM VALUE VALUES (1, 'Company', 2, 1);
    INSERT INTO "User" (id, login, partner_id, default_company_id) OVERRIDING SYSTEM VALUE VALUES (7, 'u@example.test', 1, 1);
    INSERT INTO "ModelMetadata" (id, name, technical_name, "order", state)
    OVERRIDING SYSTEM VALUE VALUES (3, '{"en_US":"Partner"}', 'res.partner', 'id', 'base');
    INSERT INTO "Action" (id, name, type, binding_type, help, created_at)
    VALUES (10, '{"en_US":"Partners"}', 'ir.actions.act_window', 'action', '{"en_US":"<p>Help</p>"}', '2026-03-01 23:30:00'),
           (11, '{"en_US":"Cron"}', 'ir.actions.server', 'action', NULL, NULL);
    INSERT INTO "ActionWindow" (action_id, context, model_name, view_mode, target)
    VALUES (10, '{}', 'res.partner', 'list,form', 'current');
    INSERT INTO "ActionServer" (action_id, model_id, usage, state, evaluation_type)
    VALUES (11, 3, 'ir_cron', 'code', 'value');
    INSERT INTO "ActionTodo" (id, action_id, state) VALUES (12, 10, 'open');
    INSERT INTO "CronJob" (id, server_action_id, user_id, interval_number, interval_type, next_call, last_call, created_at)
    VALUES (13, 11, 7, 1, 'days', '2026-03-02 00:30:00', '2026-03-01 00:30:00', '2026-03-01 12:00:00');
    INSERT INTO "CronTrigger" (id, cron_id, call_at) VALUES (14, 13, '2026-03-01 18:15:00');
    INSERT INTO "Menu" (id, name, created_at) VALUES (15, '{"en_US":"Contacts"}', '2026-03-01 12:00:00');
    INSERT INTO "View" (id, name, type, mode, arch_db, created_at)
    VALUES (16, 'partner.form', 'form', 'primary', '{"en_US":"<form/>"}', '2026-03-01 12:00:00');
    INSERT INTO "ViewCustom" (id, view_id, user_id, arch) VALUES (17, 16, 7, '<form/>');
    INSERT INTO "ReportPaperFormat" (id, name, orientation, created_at)
    VALUES (18, 'A4', 'Portrait', '2026-03-01 12:00:00');
    INSERT INTO "SavedFilter" (id, name, model_name, action_id) VALUES (19, 'Mine', 'res.partner', 10);
    INSERT INTO "ExportTemplate" (id, name) VALUES (20, 'Export');
    INSERT INTO "ExportLine" (id, export_id, name) VALUES (21, 20, 'name');
  `);
}

const tables = [
  'Action',
  'ActionWindow',
  'ActionServer',
  'ActionTodo',
  'CronJob',
  'CronTrigger',
  'Menu',
  'View',
  'ViewCustom',
  'ReportPaperFormat',
  'SavedFilter',
  'ExportTemplate',
  'ExportLine',
];

async function snapshot(client: Client) {
  const parts = tables.map(
    (name) =>
      `SELECT '${name}' AS table_name,
         (to_jsonb(record) - 'created_at' - 'updated_at' - 'next_call' - 'last_call' - 'call_at')::text AS value
         FROM "${name}" AS record`,
  );
  return (await client.query(`${parts.join(' UNION ALL ')} ORDER BY 1, 2`)).rows;
}

test('UI/actions migration preserves rows, reads naive timestamps as UTC and advances id counters', async () => {
  assertMigrationInventory();
  await withHistory('ui_actions_upgrade', cutoff, async (client) => {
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
    expect(await utc('created_at', 'Action', 10)).toBe('2026-03-01T23:30:00');
    expect(await utc('next_call', 'CronJob', 13)).toBe('2026-03-02T00:30:00');
    expect(await utc('last_call', 'CronJob', 13)).toBe('2026-03-01T00:30:00');
    expect(await utc('call_at', 'CronTrigger', 14)).toBe('2026-03-01T18:15:00');

    const inserted = await client.query<{ id: string }>(
      `INSERT INTO "Menu" (name) VALUES ('{"en_US":"New"}') RETURNING id::text`,
    );
    expect(BigInt(inserted.rows[0]!.id)).toBeGreaterThan(15n);
    const created = await client.query<{ id: string }>(
      `INSERT INTO "CronJob" (server_action_id, user_id, interval_number, interval_type, next_call)
       VALUES (11, 7, 1, 'hours', now()) RETURNING id::text`,
    );
    expect(BigInt(created.rows[0]!.id)).toBeGreaterThan(13n);
  });
}, 30_000);

test.each([
  [
    'an unknown cron interval type',
    `UPDATE "CronJob" SET interval_type = 'years' WHERE id = 13`,
    /"CronJob".interval_type holds values outside/,
  ],
  [
    'a translated name that is not a dictionary',
    `UPDATE "Menu" SET name = '"Contacts"'::jsonb WHERE id = 15`,
    /"Menu".name holds a translated value that is not a JSON object/,
  ],
])('UI/actions migration fails loudly and changes nothing for %s', async (_label, bad, message) => {
  await withHistory('ui_actions_reject', cutoff, async (client) => {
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
             WHERE table_schema = current_schema() AND table_name = 'CronJob' AND column_name = 'next_call'`,
        )
      ).rows,
    ).toEqual([{ data_type: 'timestamp without time zone' }]);
  });
});
