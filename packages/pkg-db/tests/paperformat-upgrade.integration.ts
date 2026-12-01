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
];
const migration = '20261128260000_base_ui_report_filter_export';

async function migrationSql(name: string) {
  return Bun.file(new URL(`../prisma/migrations/${name}/migration.sql`, import.meta.url)).text();
}

async function applyHistory(client: Client, index = 0): Promise<void> {
  if (index === history.length) return;
  await client.query(await migrationSql(history[index] ?? ''));
  await applyHistory(client, index + 1);
}

async function withSchema(prefix: string, run: (client: Client, schema: string) => Promise<void>) {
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
    await run(client, schema);
  } finally {
    await client.query('ROLLBACK').catch(() => undefined);
    if (created) await client.query(`DROP SCHEMA "${schema}" CASCADE`);
    await client.end();
  }
}

async function rejectSql(client: Client, sql: string, code: string) {
  await client.query('SAVEPOINT rejected_write');
  await expect(client.query(sql)).rejects.toMatchObject({ code });
  await client.query('ROLLBACK TO SAVEPOINT rejected_write');
  await client.query('RELEASE SAVEPOINT rejected_write');
}

test('paper-format upgrade preserves NULL and legacy IDs without false target resolution', async () => {
  await withSchema('paperformat_upgrade', async (client) => {
    await client.query(`
      INSERT INTO "Action" (id, name, type, binding_type) VALUES
        (1, '{"en_US":"Null"}', 'ir.actions.report', 'report'),
        (2, '{"en_US":"Legacy"}', 'ir.actions.report', 'report'),
        (3, '{"en_US":"Large"}', 'ir.actions.report', 'report');
      INSERT INTO "ActionReport" (action_id, model_name, report_type, report_name, paperformat_id) VALUES
        (1, 'product.template', 'qweb-pdf', 'report.null', NULL),
        (2, 'product.template', 'qweb-pdf', 'report.legacy', 42),
        (3, 'product.template', 'qweb-pdf', 'report.large', 9007199254740993);
    `);
    await client.query(await migrationSql(migration));
    expect(
      (
        await client.query(`
          SELECT action_id, paperformat_id::text AS paperformat_id,
            unresolved_paperformat_id::text AS unresolved_paperformat_id
          FROM "ActionReport" ORDER BY action_id
        `)
      ).rows,
    ).toEqual([
      { action_id: '1', paperformat_id: null, unresolved_paperformat_id: null },
      { action_id: '2', paperformat_id: null, unresolved_paperformat_id: '42' },
      {
        action_id: '3',
        paperformat_id: null,
        unresolved_paperformat_id: '9007199254740993',
      },
    ]);
    expect(
      (await client.query('SELECT count(*)::int AS count FROM "ReportPaperFormat"')).rows,
    ).toEqual([{ count: 0 }]);

    await client.query('BEGIN');
    await client.query('INSERT INTO "ReportPaperFormat" (id, name, dpi) VALUES (1, $1, 90)', [
      'A4',
    ]);
    await client.query(
      'UPDATE "ActionReport" SET paperformat_id = 1, unresolved_paperformat_id = NULL WHERE action_id = 2',
    );
    await rejectSql(
      client,
      'UPDATE "ActionReport" SET paperformat_id = 999 WHERE action_id = 1',
      '23503',
    );
    await rejectSql(
      client,
      'UPDATE "ActionReport" SET paperformat_id = 1 WHERE action_id = 3',
      '23514',
    );
    await client.query('DELETE FROM "ReportPaperFormat" WHERE id = 1');
    expect(
      (
        await client.query(`
          SELECT action_id, paperformat_id::text AS paperformat_id,
            unresolved_paperformat_id::text AS unresolved_paperformat_id
          FROM "ActionReport" ORDER BY action_id
        `)
      ).rows,
    ).toEqual([
      { action_id: '1', paperformat_id: null, unresolved_paperformat_id: null },
      { action_id: '2', paperformat_id: null, unresolved_paperformat_id: null },
      {
        action_id: '3',
        paperformat_id: null,
        unresolved_paperformat_id: '9007199254740993',
      },
    ]);
    await client.query('ROLLBACK');
  });
});

test('paper-format upgrade locks out writes before preserving concurrent legacy IDs', async () => {
  await withSchema('paperformat_race', async (client, schema) => {
    const connectionString = testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL);
    const writer = new Client({ connectionString });
    const observer = new Client({ connectionString });
    await writer.connect();
    await observer.connect();
    let migrationQuery: Promise<unknown> | undefined;
    try {
      await writer.query(`SET search_path TO "${schema}", public`);
      await writer.query('BEGIN');
      await writer.query(`
        INSERT INTO "Action" (id, name, type, binding_type)
        VALUES (1, '{"en_US":"Concurrent"}', 'ir.actions.report', 'report');
        INSERT INTO "ActionReport" (action_id, model_name, report_type, report_name, paperformat_id)
        VALUES (1, 'product.template', 'qweb-pdf', 'report.concurrent', 777);
      `);
      const backend = await client.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
      const pid = backend.rows[0]?.pid;
      if (pid === undefined) throw new Error('Missing migration backend PID');
      migrationQuery = client.query(await migrationSql(migration)).then(
        () => undefined,
        (error: unknown) => error,
      );
      const waitForLock = async (attempts: number): Promise<boolean> => {
        if (attempts === 0) return false;
        const activity = await observer.query<{
          wait_event_type: string | null;
        }>('SELECT wait_event_type FROM pg_stat_activity WHERE pid = $1', [pid]);
        if (activity.rows[0]?.wait_event_type === 'Lock') return true;
        await Bun.sleep(10);
        return waitForLock(attempts - 1);
      };
      const waitedForLock = await waitForLock(200);
      await writer.query('COMMIT');
      const error = await migrationQuery;
      expect(waitedForLock).toBe(true);
      expect(error).toBeUndefined();
      expect(
        (
          await client.query(`
            SELECT paperformat_id::text AS paperformat_id,
              unresolved_paperformat_id::text AS unresolved_paperformat_id
            FROM "ActionReport" WHERE action_id = 1
          `)
        ).rows,
      ).toEqual([{ paperformat_id: null, unresolved_paperformat_id: '777' }]);
    } finally {
      await writer.query('ROLLBACK').catch(() => undefined);
      await migrationQuery;
      await writer.end();
      await observer.end();
    }
  });
});
