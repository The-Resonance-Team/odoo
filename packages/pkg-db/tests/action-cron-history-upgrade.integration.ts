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
];
const correction = '20261128250000_action_cron_mapping_fixes';
const tables = [
  'Action',
  'ActionWindow',
  'ActionWindowView',
  'ActionWindowRole',
  'ActionServer',
  'ActionServerRole',
  'ActionServerHistory',
  'CronJob',
  'CronTrigger',
  'CronProgress',
  'Role',
  'User',
];

async function migrationSql(name: string) {
  return Bun.file(new URL(`../prisma/migrations/${name}/migration.sql`, import.meta.url)).text();
}

async function applyHistory(client: Client, index = 0): Promise<void> {
  if (index === history.length) return;
  await client.query(await migrationSql(history[index] ?? ''));
  await applyHistory(client, index + 1);
}

async function snapshot(client: Client) {
  const sql = tables
    .map(
      (table) =>
        `SELECT '${table}' AS table_name, to_jsonb(record) AS value FROM "${table}" AS record`,
    )
    .join(' UNION ALL ');
  return (await client.query(`SELECT * FROM (${sql}) AS snapshot ORDER BY table_name, value::text`))
    .rows;
}

async function constraints(client: Client) {
  return (
    await client.query<{
      table_name: string;
      conname: string;
      definition: string;
    }>(`
      SELECT conrelid::regclass::text AS table_name, conname,
        pg_get_constraintdef(oid) AS definition
      FROM pg_constraint
      WHERE connamespace = current_schema()::regnamespace
      ORDER BY conrelid::regclass::text, conname
    `)
  ).rows;
}

async function rejectSql(client: Client, sql: string, code: string, values: unknown[] = []) {
  await client.query('SAVEPOINT rejected_write');
  await expect(client.query(sql, values)).rejects.toMatchObject({ code });
  await client.query('ROLLBACK TO SAVEPOINT rejected_write');
  await client.query('RELEASE SAVEPOINT rejected_write');
}

test('real action/cron migration history preserves populated rows through the correction', async () => {
  const client = new Client({
    connectionString: testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL),
  });
  const schema = `action_cron_history_${crypto.randomUUID().replaceAll('-', '')}`;
  let created = false;
  await client.connect();
  try {
    await client.query(`CREATE SCHEMA "${schema}"`);
    created = true;
    await client.query(`SET search_path TO "${schema}", public`);
    await applyHistory(client);
    await client.query(`
      INSERT INTO "Partner" (id, name) VALUES (1, 'User partner'), (2, 'Company partner');
      INSERT INTO "Currency" (id, code, symbol) VALUES (1, 'USD', '$');
      INSERT INTO "Company" (id, name, partner_id, currency_id)
      VALUES (1, 'Company', 2, 1);
      INSERT INTO "User" (id, login, partner_id, default_company_id)
      VALUES (1, 'worker@example.test', 1, 1);
      INSERT INTO "Role" (id, name) VALUES (1, '{"en_US":"Reader"}');
      INSERT INTO "ModelMetadata" (id, name, technical_name, "order")
      VALUES (1, '{"en_US":"Model"}', 'test.model', 'id');

      INSERT INTO "Action" (id, name, type, binding_type)
      VALUES (1, '{"en_US":"Window"}', 'ir.actions.act_window', 'action'),
             (2, '{"en_US":"Server"}', 'ir.actions.server', 'action');
      INSERT INTO "ActionWindow" (action_id, context, record_id, model_name, view_mode)
      VALUES (1, '{}', 2147483647, 'test.model', 'list,form');
      INSERT INTO "ActionWindowView" (action_id, view_mode, sequence)
      VALUES (1, 'list', 1);
      INSERT INTO "ActionWindowRole" (action_id, role_id) VALUES (1, 1);
      INSERT INTO "ActionServer" (action_id, model_id, usage, state, code)
      VALUES (2, 1, 'ir_cron', 'code', 'pass');
      INSERT INTO "ActionServerRole" (action_id, role_id) VALUES (2, 1);
      INSERT INTO "ActionServerHistory" (action_id, code) VALUES (2, 'pass');
      INSERT INTO "CronJob" (id, server_action_id, name, user_id, interval_number, interval_type, next_call)
      VALUES (1, 2, 'Daily', 1, 1, 'days', '2026-12-01 00:00:00');
      INSERT INTO "CronTrigger" (cron_id, call_at) VALUES (1, '2026-12-01 00:00:00');
      INSERT INTO "CronProgress" (cron_id, remaining, done) VALUES (1, 2, 1);
    `);

    const beforeRows = await snapshot(client);
    const beforeConstraints = await constraints(client);
    await client.query(await migrationSql(correction));

    expect(await snapshot(client)).toEqual(beforeRows);
    const droppedNotNull = new Set([
      'ActionWindowView_action_id_not_null',
      'CronJob_name_not_null',
    ]);
    expect(await constraints(client)).toEqual(
      beforeConstraints.filter(({ conname }) => !droppedNotNull.has(conname)),
    );
    expect(
      (
        await client.query(`
          SELECT table_name, column_name, data_type, is_nullable
          FROM information_schema.columns
          WHERE table_schema = current_schema()
            AND ((table_name = 'ActionWindow' AND column_name = 'record_id')
              OR (table_name = 'ActionWindowView' AND column_name = 'action_id')
              OR (table_name = 'CronJob' AND column_name = 'name'))
          ORDER BY table_name
        `)
      ).rows,
    ).toEqual([
      {
        table_name: 'ActionWindow',
        column_name: 'record_id',
        data_type: 'bigint',
        is_nullable: 'YES',
      },
      {
        table_name: 'ActionWindowView',
        column_name: 'action_id',
        data_type: 'bigint',
        is_nullable: 'YES',
      },
      {
        table_name: 'CronJob',
        column_name: 'name',
        data_type: 'text',
        is_nullable: 'YES',
      },
    ]);

    await client.query('BEGIN');
    await client.query(`
      INSERT INTO "Action" (id, name, type, binding_type)
      VALUES (3, '{"en_US":"Large record"}', 'ir.actions.act_window', 'action');
    `);
    await client.query(
      `
      INSERT INTO "ActionWindow" (action_id, context, record_id, model_name, view_mode)
      VALUES (3, '{}', $1::bigint, 'test.model', 'form');
    `,
      ['9007199254740993'],
    );
    expect(
      (
        await client.query(
          'SELECT record_id::text AS record_id FROM "ActionWindow" WHERE action_id = 3',
        )
      ).rows,
    ).toEqual([{ record_id: '9007199254740993' }]);
    await client.query('INSERT INTO "ActionWindowView" (action_id, view_mode) VALUES (NULL, $1)', [
      'form',
    ]);
    await client.query(
      'INSERT INTO "CronJob" (id, server_action_id, name, user_id, interval_number, interval_type, next_call) VALUES (2, 2, NULL, 1, 2, $1, $2)',
      ['hours', '2026-12-02 00:00:00'],
    );
    expect(
      (
        await client.query(
          'SELECT count(*)::int AS count FROM "CronJob" WHERE server_action_id = 2',
        )
      ).rows,
    ).toEqual([{ count: 2 }]);

    await rejectSql(
      client,
      'INSERT INTO "ActionWindowView" (action_id, view_mode) VALUES (1, $1)',
      '23505',
      ['list'],
    );
    await rejectSql(
      client,
      'INSERT INTO "ActionWindowView" (action_id, view_mode) VALUES (999, $1)',
      '23503',
      ['form'],
    );
    await rejectSql(
      client,
      'INSERT INTO "CronJob" (server_action_id, name, user_id, interval_number, interval_type, next_call) VALUES (2, $1, 1, 0, $2, $3)',
      '23514',
      ['invalid', 'days', '2026-12-03 00:00:00'],
    );
    await client.query('SAVEPOINT restricted_delete');
    await expect(client.query('DELETE FROM "ActionServer" WHERE action_id = 2')).rejects.toThrow(
      'RESTRICT',
    );
    await client.query('ROLLBACK TO SAVEPOINT restricted_delete');
    await client.query('RELEASE SAVEPOINT restricted_delete');
    await client.query('ROLLBACK');
  } finally {
    await client.query('ROLLBACK').catch(() => undefined);
    if (created) await client.query(`DROP SCHEMA "${schema}" CASCADE`);
    await client.end();
  }
});
