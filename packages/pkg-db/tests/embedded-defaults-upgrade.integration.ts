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
  '20261128260000_base_ui_report_filter_export',
];
const migration = '20261128270000_base_embedded_actions_defaults';

async function migrationSql(name: string) {
  return Bun.file(new URL(`../prisma/migrations/${name}/migration.sql`, import.meta.url)).text();
}

async function applyHistory(client: Client, index = 0): Promise<void> {
  if (index === history.length) return;
  await client.query(await migrationSql(history[index] ?? ''));
  await applyHistory(client, index + 1);
}

async function withSchema(prefix: string, run: (client: Client) => Promise<void>) {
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
    await run(client);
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
        SELECT 'SavedFilter' AS table_name,
          to_jsonb(record) - 'embedded_action_id' - 'embedded_parent_record_id' AS value
        FROM "SavedFilter" AS record
        UNION ALL
        SELECT 'ActionReport', to_jsonb(record) FROM "ActionReport" AS record
      ) AS snapshot ORDER BY table_name, value::text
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
  `);
}

test('embedded-action/default migration preserves history and adds canonical scoped storage', async () => {
  await withSchema('embedded_defaults_upgrade', async (client) => {
    await seedBase(client);
    const before = await snapshot(client);
    await client.query(await migrationSql(migration));
    expect(await snapshot(client)).toEqual(before);
    expect(
      (
        await client.query(`
          SELECT table_name, column_name, is_nullable
          FROM information_schema.columns
          WHERE table_schema = current_schema()
            AND table_name = 'SavedFilter'
            AND column_name IN ('embedded_action_id', 'embedded_parent_record_id')
          ORDER BY column_name
        `)
      ).rows,
    ).toEqual([
      {
        table_name: 'SavedFilter',
        column_name: 'embedded_action_id',
        is_nullable: 'YES',
      },
      {
        table_name: 'SavedFilter',
        column_name: 'embedded_parent_record_id',
        is_nullable: 'YES',
      },
    ]);

    await client.query('BEGIN');
    await client.query(`
      INSERT INTO "EmbeddedAction" (id, name, parent_action_id, parent_record_id, parent_model_name, action_id, user_id)
      VALUES (1, '{"en_US":"Embedded"}', 1, 9007199254740993, 'product.template', 2, 1);
      INSERT INTO "EmbeddedActionRole" (embedded_action_id, role_id) VALUES (1, 1);
      UPDATE "SavedFilter" SET embedded_action_id = 1, embedded_parent_record_id = 9007199254740993 WHERE id = 1;
      INSERT INTO "DefaultValue" (id, field_id, user_id, company_id, condition, json_value) VALUES
        (1, 1, NULL, NULL, NULL, '{ "keep": true }'),
        (2, 1, 1, NULL, 'active=1', '"user"'),
        (3, 1, NULL, 1, NULL, '"company"');
    `);
    expect(
      (await client.query('SELECT parent_record_id::text AS id FROM "EmbeddedAction" WHERE id = 1'))
        .rows,
    ).toEqual([{ id: '9007199254740993' }]);
    expect(
      (
        await client.query(
          'SELECT unresolved_paperformat_id::text AS id FROM "ActionReport" WHERE action_id = 3',
        )
      ).rows,
    ).toEqual([{ id: '9007199254740993' }]);
    expect((await client.query('SELECT json_value FROM "DefaultValue" WHERE id = 1')).rows).toEqual(
      [{ json_value: '{ "keep": true }' }],
    );

    await rejectSql(
      client,
      'INSERT INTO "EmbeddedAction" (parent_action_id, parent_model_name) VALUES (1, $1)',
      '23514',
      ['product.template'],
    );
    await rejectSql(
      client,
      'INSERT INTO "EmbeddedAction" (parent_action_id, parent_model_name, action_id, python_method) VALUES (1, $1, 2, $2)',
      '23514',
      ['product.template', 'build_action'],
    );
    await rejectSql(
      client,
      'INSERT INTO "EmbeddedAction" (parent_action_id, parent_model_name, python_method) VALUES (1, $1, $2)',
      '23514',
      ['product.template', 'build_action'],
    );
    await rejectSql(
      client,
      'UPDATE "SavedFilter" SET embedded_action_id = NULL, embedded_parent_record_id = 1 WHERE id = 1',
      '23514',
    );
    await rejectSql(
      client,
      'INSERT INTO "EmbeddedAction" (parent_action_id, parent_model_name, action_id) VALUES (999, $1, 2)',
      '23503',
      ['product.template'],
    );
    await client.query('ROLLBACK');
  });
});

test('embedded-action/default migration rolls back new objects after a genuine failure', async () => {
  await withSchema('embedded_defaults_reject', async (client) => {
    await seedBase(client);
    await client.query(`
      ALTER TABLE "SavedFilter"
        ADD CONSTRAINT "SavedFilter_embedded_action_id_fkey" CHECK (true);
    `);
    const before = await snapshot(client);
    await expect(client.query(await migrationSql(migration))).rejects.toMatchObject({
      code: '42710',
    });
    await client.query('ROLLBACK');
    expect(await snapshot(client)).toEqual(before);
    expect(
      (
        await client.query(`
          SELECT table_name FROM information_schema.tables
          WHERE table_schema = current_schema()
            AND table_name IN ('EmbeddedAction', 'EmbeddedActionRole', 'DefaultValue')
          ORDER BY table_name
        `)
      ).rows,
    ).toEqual([]);
    expect(
      (
        await client.query(`
          SELECT column_name FROM information_schema.columns
          WHERE table_schema = current_schema() AND table_name = 'SavedFilter'
            AND column_name IN ('embedded_action_id', 'embedded_parent_record_id')
        `)
      ).rows,
    ).toEqual([]);
  });
});
