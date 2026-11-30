import { expect, test } from 'bun:test';
import type { Client } from 'pg';
import { inRolledBackTransaction, sqlState } from './modern-test-helpers';

const identityTables = [
  'Action',
  'ActionWindowView',
  'ActionServerHistory',
  'ActionTodo',
  'CronJob',
  'CronTrigger',
  'CronProgress',
  'DefaultValue',
  'EmbeddedAction',
  'SavedFilter',
  'ExportTemplate',
  'ExportLine',
  'Menu',
  'View',
  'ViewCustom',
  'ReportPaperFormat',
];

async function action(client: Client) {
  const row = await client.query<{ id: string }>(
    `INSERT INTO "Action" (name, type, binding_type)
     VALUES ('{"en_US":"A"}', 'ir.actions.act_window', 'action') RETURNING id::text`,
  );
  return row.rows[0]!.id;
}

test('UI and action id columns are GENERATED ALWAYS AS IDENTITY', async () => {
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
      await sqlState(client, `INSERT INTO "ExportTemplate" (id, name) VALUES (990001, 'plain')`),
    ).toBe('428C9');
    expect(
      await sqlState(
        client,
        `INSERT INTO "ExportTemplate" (id, name) OVERRIDING SYSTEM VALUE VALUES (990001, 'forced')`,
      ),
    ).toBeNull();
  });
});

test('UI and action timestamps are timestamptz and round-trip UTC', async () => {
  await inRolledBackTransaction(async (client) => {
    const naive = (
      await client.query(
        `SELECT table_name, column_name FROM information_schema.columns
         WHERE table_schema = current_schema() AND table_name = ANY($1)
           AND data_type = 'timestamp without time zone'`,
        [identityTables],
      )
    ).rows;
    expect(naive).toEqual([]);
    await client.query(`SET LOCAL TIME ZONE 'America/New_York'`);
    await client.query(
      `INSERT INTO "ExportTemplate" (name, created_at) VALUES ('tz', '2026-03-01T12:00:00Z')`,
    );
    const row = (
      await client.query<{ utc: string }>(
        `SELECT to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS') AS utc
         FROM "ExportTemplate" WHERE name = 'tz'`,
      )
    ).rows[0];
    expect(row?.utc).toBe('2026-03-01T12:00:00');
  });
});

test('closed UI and action selections reject unknown values', async () => {
  await inRolledBackTransaction(async (client) => {
    expect(
      await sqlState(
        client,
        `INSERT INTO "Action" (name, type, binding_type)
         VALUES ('{"en_US":"A"}', 'ir.actions.act_window', 'menu')`,
      ),
    ).toBe('23514');
    const id = await action(client);
    expect(
      await sqlState(
        client,
        `INSERT INTO "ActionTodo" (action_id, state) VALUES (${id}, 'pending')`,
      ),
    ).toBe('23514');
    expect(
      await sqlState(client, `INSERT INTO "ActionTodo" (action_id, state) VALUES (${id}, 'done')`),
    ).toBeNull();
    expect(
      await sqlState(
        client,
        `INSERT INTO "ActionUrl" (action_id, url, target) VALUES (${id}, '/x', 'popup')`,
      ),
    ).toBe('23514');
    expect(
      await sqlState(
        client,
        `INSERT INTO "ActionWindow" (action_id, context, model_name, view_mode, target)
         VALUES (${id}, '{}', 'res.partner', 'list,form', 'inline')`,
      ),
    ).toBe('23514');
    expect(
      await sqlState(client, `INSERT INTO "View" (name, mode) VALUES ('v', 'secondary')`),
    ).toBe('23514');
    expect(
      await sqlState(
        client,
        `INSERT INTO "ReportPaperFormat" (name, orientation) VALUES ('p', 'Sideways')`,
      ),
    ).toBe('23514');
    expect(
      await sqlState(
        client,
        `INSERT INTO "ReportPaperFormat" (name, orientation) VALUES ('p', 'Landscape')`,
      ),
    ).toBeNull();
  });
});

test('selections that addons extend stay unconstrained', async () => {
  await inRolledBackTransaction(async (client) => {
    const id = await action(client);
    expect(
      await sqlState(
        client,
        `INSERT INTO "View" (name, type, technical_usage) VALUES ('hierarchy', 'hierarchy', 'mass_mailing')`,
      ),
    ).toBeNull();
    expect(
      await sqlState(
        client,
        `INSERT INTO "ActionReport" (action_id, model_name, report_type, report_name)
         VALUES (${id}, 'res.partner', 'qweb-pdf-wkhtmltopdf', 'x.y')`,
      ),
    ).toBeNull();
  });
});

test('translated columns must be language dictionaries or NULL', async () => {
  await inRolledBackTransaction(async (client) => {
    expect(await sqlState(client, `INSERT INTO "Menu" (name) VALUES ('"Plain"'::jsonb)`)).toBe(
      '23514',
    );
    expect(await sqlState(client, `INSERT INTO "Menu" (name) VALUES ('["a"]'::jsonb)`)).toBe(
      '23514',
    );
    expect(
      await sqlState(client, `INSERT INTO "Menu" (name) VALUES ('{"en_US":"Menu"}'::jsonb)`),
    ).toBeNull();
    expect(
      await sqlState(client, `INSERT INTO "View" (name, arch_db) VALUES ('v', '"<form/>"'::jsonb)`),
    ).toBe('23514');
    expect(
      await sqlState(
        client,
        `INSERT INTO "View" (name, arch_db) VALUES ('v', '{"en_US":"<form/>"}'::jsonb)`,
      ),
    ).toBeNull();
    expect(
      await sqlState(
        client,
        `INSERT INTO "Action" (name, type, binding_type, help)
         VALUES ('{"en_US":"A"}', 'ir.actions.act_window', 'action', '[]'::jsonb)`,
      ),
    ).toBe('23514');
    expect(
      await sqlState(
        client,
        `INSERT INTO "Action" (name, type, binding_type, help)
         VALUES ('{"en_US":"A"}', 'ir.actions.act_window', 'action', NULL)`,
      ),
    ).toBeNull();
  });
});

test('redundant indexes are dropped and missing foreign-key indexes exist', async () => {
  await inRolledBackTransaction(async (client) => {
    const names = (
      await client.query<{ indexname: string }>(
        `SELECT indexname FROM pg_indexes WHERE schemaname = current_schema()`,
      )
    ).rows.map((row) => row.indexname);
    expect(names).not.toContain('ActionWindowView_action_id_idx');
    for (const kept of [
      'ActionWindowView_action_id_view_mode_key',
      'SavedFilter_action_id_idx',
      'ViewCustom_view_id_idx',
    ]) {
      expect(names).toContain(kept);
    }
  });
});
