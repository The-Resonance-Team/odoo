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
  '20261128270000_base_embedded_actions_defaults',
  '20261128280000_base_mail_foundation',
  '20261128290000_base_mail_notification_activity',
  '20261128300000_mail_activity_checkpoint_repair',
  '20261128310000_base_sales_team',
  '20261128320000_sales_team_tag_unique_constraint',
  '20261128330000_base_utm',
  '20261128340000_utm_semantic_join_columns',
  '20261128350000_base_stock',
];
const migration = '20261128360000_base_stock_warehouse';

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
        SELECT 'StockLocation' AS table_name, (to_jsonb(record) - 'warehouse_id' - 'storage_category_id')::text AS value FROM "StockLocation" AS record
        UNION ALL SELECT 'StockLot', to_jsonb(record)::text FROM "StockLot" AS record
        UNION ALL SELECT 'StockLotPartner', to_jsonb(record)::text FROM "StockLotPartner" AS record
        UNION ALL SELECT 'User', to_jsonb(record)::text FROM "User" AS record
        UNION ALL SELECT 'UtmTagRel', to_jsonb(record)::text FROM "UtmTagRel" AS record
        UNION ALL SELECT 'SalesTeam', to_jsonb(record)::text FROM "SalesTeam" AS record
        UNION ALL SELECT 'MailActivity', to_jsonb(record)::text FROM "MailActivity" AS record
        UNION ALL SELECT 'ActionReport', to_jsonb(record)::text FROM "ActionReport" AS record
      ) AS result ORDER BY table_name, value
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
    INSERT INTO "User" (id, login, partner_id, default_company_id) VALUES (1, 'u@example.test', 1, 1);
    INSERT INTO "Action" (id, name, type, binding_type) VALUES (1, '{"en_US":"Report"}', 'ir.actions.report', 'report');
    INSERT INTO "ActionReport" (action_id, model_name, report_type, report_name, unresolved_paperformat_id)
    VALUES (1, 'product.template', 'qweb-pdf', 'report.product', 9007199254740993);
    INSERT INTO "SalesTeam" (id, name) VALUES (1, '{"en_US":"Team"}');
    INSERT INTO "MailRole" (id, name) VALUES (1, 'Support');
    INSERT INTO "MailActivityType" (id, name, delay_unit, delay_from) VALUES (1, '{"en_US":"Call"}', 'days', 'current_date');
    INSERT INTO "MailActivity" (id, user_id, role_id, date_deadline) VALUES (1, 1, 1, '2026-12-01');
    INSERT INTO "UtmStage" (id, name) VALUES (1, '{"en_US":"Stage"}');
    INSERT INTO "UtmCampaign" (id, name, title, user_id, stage_id) VALUES (11, 'c11', '{"en_US":"C11"}', 1, 1);
    INSERT INTO "UtmTag" (id, name) VALUES (22, '{"en_US":"T22"}');
    INSERT INTO "UtmTagRel" (campaign_id, tag_id) VALUES (11, 22);
    INSERT INTO "UnitOfMeasure" (id, name, relative_factor) VALUES (1, '{"en_US":"Units"}', '1');
    INSERT INTO "ProductTemplate" (id, name, type, service_tracking, uom_id, base_unit_count)
    VALUES (1, '{"en_US":"Product"}', 'consu', 'no', 1, '1');
    INSERT INTO "ProductVariant" (id, template_id, base_unit_count) VALUES (22, 1, '1');
    INSERT INTO "StockLocation" (id, name, usage, company_id) VALUES (11, 'View', 'view', 1), (22, 'Stock', 'internal', 1);
    INSERT INTO "StockLot" (id, name, product_id, company_id, location_id) VALUES (22, 'LOT-22', 22, 1, 22);
    INSERT INTO "StockLotPartner" (stock_lot_id, res_partner_id) VALUES (22, 1);
  `);
}

test('warehouse migration preserves populated history and adds only NULL links', async () => {
  await withSchema('warehouse_upgrade', async (client) => {
    await seedBase(client);
    const before = await snapshot(client);
    await client.query(await migrationSql(migration));
    expect(await snapshot(client)).toEqual(before);
    expect(
      (
        await client.query(
          'SELECT warehouse_id, storage_category_id FROM "StockLocation" ORDER BY id',
        )
      ).rows,
    ).toEqual([
      { warehouse_id: null, storage_category_id: null },
      { warehouse_id: null, storage_category_id: null },
    ]);
    expect(
      (
        await client.query(`
        SELECT conname, pg_get_constraintdef(oid) AS definition
        FROM pg_constraint WHERE connamespace = current_schema()::regnamespace
          AND conname IN ('stock_warehouse_warehouse_name_uniq','stock_warehouse_warehouse_code_uniq','stock_storage_category_positive_max_weight')
        ORDER BY conname
      `)
      ).rows,
    ).toEqual([
      {
        conname: 'stock_storage_category_positive_max_weight',
        definition: 'CHECK ((max_weight >= (0)::numeric))',
      },
      {
        conname: 'stock_warehouse_warehouse_code_uniq',
        definition: 'UNIQUE (code, company_id)',
      },
      {
        conname: 'stock_warehouse_warehouse_name_uniq',
        definition: 'UNIQUE (name, company_id)',
      },
    ]);

    await client.query('BEGIN');
    await client.query(`
      INSERT INTO "StockStorageCategory" (id, name, allow_new_product, max_weight) VALUES (1, 'Shelf', 'mixed', 10);
      INSERT INTO "StockWarehouse" (id, name, code, company_id, partner_id, view_location_id, lot_stock_id, reception_steps, delivery_steps)
      VALUES (1, 'West', 'W', 1, 1, 11, 22, 'one_step', 'one_step');
      UPDATE "StockLocation" SET warehouse_id = 1, storage_category_id = 1 WHERE id = 22;
    `);
    expect(
      (
        await client.query(`
        SELECT l.id::text AS id, w.code, c.name
        FROM "StockLocation" l JOIN "StockWarehouse" w ON w.id = l.warehouse_id
        JOIN "StockStorageCategory" c ON c.id = l.storage_category_id WHERE l.id = 22
      `)
      ).rows,
    ).toEqual([{ id: '22', code: 'W', name: 'Shelf' }]);
    await rejectSql(
      client,
      'INSERT INTO "StockWarehouse" (id, name, code, company_id, view_location_id, lot_stock_id, reception_steps, delivery_steps) VALUES (2, $1, $2, 1, 11, 22, $3, $3)',
      '23505',
      ['West', 'W2', 'one_step'],
    );
    await rejectSql(
      client,
      'INSERT INTO "StockStorageCategory" (id, name, allow_new_product, max_weight) VALUES (2, $1, $2, -1)',
      '23514',
      ['Bad', 'mixed'],
    );
    await client.query('DELETE FROM "StockWarehouse" WHERE id = 1');
    expect(
      (await client.query('SELECT warehouse_id FROM "StockLocation" WHERE id = 22')).rows,
    ).toEqual([{ warehouse_id: null }]);
    expect(
      (
        await client.query(
          'SELECT campaign_id::text AS campaign_id, tag_id::text AS tag_id FROM "UtmTagRel"',
        )
      ).rows,
    ).toEqual([{ campaign_id: '11', tag_id: '22' }]);
    expect(
      (
        await client.query(
          'SELECT unresolved_paperformat_id::text AS id FROM "ActionReport" WHERE action_id = 1',
        )
      ).rows,
    ).toEqual([{ id: '9007199254740993' }]);
    await client.query('ROLLBACK');
  });
});

test('warehouse migration rolls back after a genuine failure', async () => {
  await withSchema('warehouse_reject', async (client) => {
    await seedBase(client);
    await client.query('CREATE TABLE "StockWarehouse" (id integer)');
    const before = await snapshot(client);
    await expect(client.query(await migrationSql(migration))).rejects.toThrow(/already exists/);
    await client.query('ROLLBACK');
    expect(await snapshot(client)).toEqual(before);
    expect(
      (
        await client.query(`
        SELECT column_name FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'StockLocation'
          AND column_name IN ('warehouse_id','storage_category_id')
      `)
      ).rows,
    ).toEqual([]);
  });
});
