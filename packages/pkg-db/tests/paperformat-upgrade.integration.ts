import { expect, test } from 'bun:test';
import { Client } from 'pg';
import { migrationSql } from './migration-history';
import { withHistory } from './modern-test-helpers';
import { testDatabaseUrl } from './test-database';

const migration = '20261128260000_base_ui_report_filter_export';

async function rejectSql(client: Client, sql: string, code: string) {
  await client.query('SAVEPOINT rejected_write');
  await expect(client.query(sql)).rejects.toMatchObject({ code });
  await client.query('ROLLBACK TO SAVEPOINT rejected_write');
  await client.query('RELEASE SAVEPOINT rejected_write');
}

test('paper-format upgrade preserves NULL and legacy IDs without false target resolution', async () => {
  await withHistory(
    'paperformat_upgrade',
    '20261128250000_action_cron_mapping_fixes',
    async (client) => {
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
    },
  );
});

test('paper-format upgrade locks out writes before preserving concurrent legacy IDs', async () => {
  await withHistory(
    'paperformat_race',
    '20261128250000_action_cron_mapping_fixes',
    async (client) => {
      const schema = (await client.query<{ current_schema: string }>('SELECT current_schema()'))
        .rows[0]?.current_schema;
      if (!schema) throw new Error('Missing migration schema');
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
    },
  );
});
