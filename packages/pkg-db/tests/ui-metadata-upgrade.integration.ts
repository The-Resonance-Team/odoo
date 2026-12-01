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

async function snapshot(client: Client) {
  return (
    await client.query(`
      SELECT * FROM (
        SELECT 'Action' AS table_name, to_jsonb(record) AS value FROM "Action" AS record
        UNION ALL
        SELECT 'ActionWindow', to_jsonb(record) - 'view_id' - 'search_view_id' FROM "ActionWindow" AS record
        UNION ALL
        SELECT 'ActionWindowView', to_jsonb(record) - 'view_id' FROM "ActionWindowView" AS record
        UNION ALL
        SELECT 'ActionReport', to_jsonb(record) - 'unresolved_paperformat_id' FROM "ActionReport" AS record
      ) AS snapshot
      ORDER BY table_name, value::text
    `)
  ).rows;
}

async function paperFormatTableExists(client: Client) {
  return (
    await client.query(`
      SELECT EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = current_schema() AND table_name = 'ReportPaperFormat'
      ) AS present
    `)
  ).rows;
}

async function rejectSql(client: Client, sql: string, values: unknown[] = []) {
  await client.query('SAVEPOINT rejected_write');
  await expect(client.query(sql, values)).rejects.toMatchObject({
    code: '23514',
  });
  await client.query('ROLLBACK TO SAVEPOINT rejected_write');
  await client.query('RELEASE SAVEPOINT rejected_write');
}

test('UI metadata migration preserves real action rows and adds nullable view/report links', async () => {
  await withSchema('ui_metadata_upgrade', async (client) => {
    await client.query(`
      INSERT INTO "Action" (id, name, type, binding_type)
      VALUES (1, '{"en_US":"Window"}', 'ir.actions.act_window', 'action'),
             (2, '{"en_US":"Report"}', 'ir.actions.report', 'report');
      INSERT INTO "ActionWindow" (action_id, context, model_name, view_mode)
      VALUES (1, '{}', 'product.template', 'list,form');
      INSERT INTO "ActionWindowView" (action_id, view_mode) VALUES (1, 'list');
      INSERT INTO "ActionReport" (action_id, model_name, report_type, report_name, paperformat_id)
      VALUES (2, 'product.template', 'qweb-pdf', 'product.report', NULL);
    `);
    const beforeRows = await snapshot(client);
    await client.query(await migrationSql(migration));
    expect(await snapshot(client)).toEqual(beforeRows);
    expect(await paperFormatTableExists(client)).toEqual([{ present: true }]);
    expect(
      (
        await client.query(`
          SELECT table_name, column_name, is_nullable
          FROM information_schema.columns
          WHERE table_schema = current_schema()
            AND ((table_name = 'ActionWindow' AND column_name IN ('view_id', 'search_view_id'))
              OR (table_name = 'ActionWindowView' AND column_name = 'view_id'))
          ORDER BY table_name, column_name
        `)
      ).rows,
    ).toEqual([
      {
        table_name: 'ActionWindow',
        column_name: 'search_view_id',
        is_nullable: 'YES',
      },
      {
        table_name: 'ActionWindow',
        column_name: 'view_id',
        is_nullable: 'YES',
      },
      {
        table_name: 'ActionWindowView',
        column_name: 'view_id',
        is_nullable: 'YES',
      },
    ]);

    expect(
      (
        await client.query(`
          SELECT i.indpred IS NOT NULL AS partial,
            pg_get_expr(i.indpred, i.indrelid) AS predicate
          FROM pg_index i
          JOIN pg_class c ON c.oid = i.indexrelid
          WHERE c.relnamespace = current_schema()::regnamespace
            AND c.relname = 'View_key_idx'
        `)
      ).rows,
    ).toEqual([{ partial: true, predicate: '(key IS NOT NULL)' }]);

    await client.query('BEGIN');
    await client.query(`
      INSERT INTO "View" (id, name, model_name, type) VALUES
        (1, 'Form', 'product.template', 'form'),
        (2, 'Search', 'product.template', 'search');
      UPDATE "ActionWindow" SET view_id = 1, search_view_id = 2 WHERE action_id = 1;
      UPDATE "ActionWindowView" SET view_id = 1 WHERE action_id = 1;
      INSERT INTO "ReportPaperFormat" (id, name, format, orientation, dpi)
      VALUES (1, 'A4', 'A4', 'Portrait', 90);
      UPDATE "ActionReport" SET paperformat_id = 1 WHERE action_id = 2;
    `);
    expect(
      (
        await client.query(
          'SELECT paperformat_id::text AS paperformat_id FROM "ActionReport" WHERE action_id = 2',
        )
      ).rows,
    ).toEqual([{ paperformat_id: '1' }]);
    await rejectSql(client, 'INSERT INTO "View" (name, mode) VALUES ($1, $1)', ['extension']);
    await rejectSql(client, 'INSERT INTO "View" (name, type) VALUES ($1, $1)', ['qweb']);
    await rejectSql(
      client,
      'INSERT INTO "SavedFilter" (name, model_name, sort) VALUES ($1, $2, $3)',
      ['invalid', 'product.template', '{"name":true}'],
    );
    await client.query('ROLLBACK');
  });
});

test('UI metadata migration rolls back created tables after a genuine failure', async () => {
  await withSchema('ui_metadata_reject', async (client) => {
    await client.query(`
      INSERT INTO "Action" (id, name, type, binding_type)
      VALUES (1, '{"en_US":"Report"}', 'ir.actions.report', 'report');
      INSERT INTO "ActionReport" (action_id, model_name, report_type, report_name, paperformat_id)
      VALUES (1, 'product.template', 'qweb-pdf', 'product.report', 999);
      ALTER TABLE "ActionReport"
        ADD CONSTRAINT "ActionReport_paperformat_id_fkey" CHECK (true);
    `);
    const before = await snapshot(client);
    await expect(client.query(await migrationSql(migration))).rejects.toMatchObject({
      code: '42710',
    });
    await client.query('ROLLBACK');
    expect(await snapshot(client)).toEqual(before);
    expect(await paperFormatTableExists(client)).toEqual([{ present: false }]);
  });
});
