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
  '20261128360000_base_stock_warehouse',
];
const migration = '20261128370000_base_stock_package_quant';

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
        SELECT 'User' AS table_name, to_jsonb(record)::text AS value FROM "User" AS record
        UNION ALL SELECT 'StockLocation', to_jsonb(record)::text FROM "StockLocation" AS record
        UNION ALL SELECT 'StockLot', to_jsonb(record)::text FROM "StockLot" AS record
        UNION ALL SELECT 'StockLotPartner', to_jsonb(record)::text FROM "StockLotPartner" AS record
        UNION ALL SELECT 'StockWarehouse', to_jsonb(record)::text FROM "StockWarehouse" AS record
        UNION ALL SELECT 'StockStorageCategory', to_jsonb(record)::text FROM "StockStorageCategory" AS record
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
    INSERT INTO "StockLot" (id, name, product_id, company_id) VALUES (22, 'LOT-22', 22, 1);
    INSERT INTO "StockLotPartner" (stock_lot_id, res_partner_id) VALUES (22, 1);
    INSERT INTO "StockStorageCategory" (id, name, allow_new_product) VALUES (1, 'Shelf', 'mixed');
    INSERT INTO "StockWarehouse" (id, name, code, company_id, view_location_id, lot_stock_id, reception_steps, delivery_steps)
    VALUES (1, 'West', 'W', 1, 11, 22, 'one_step', 'one_step');
  `);
}

test('package/quant migration preserves history and exact numeric round trips', async () => {
  await withSchema('package_quant_upgrade', async (client) => {
    await seedBase(client);
    const before = await snapshot(client);
    await client.query(await migrationSql(migration));
    expect(await snapshot(client)).toEqual(before);
    expect(
      (
        await client.query(`
        SELECT conname, pg_get_constraintdef(oid) AS definition
        FROM pg_constraint WHERE connamespace = current_schema()::regnamespace
          AND contype IN ('u','c')
          AND (conname LIKE 'stock_package_type_%')
        ORDER BY conname
      `)
      ).rows.map((row) => row.conname),
    ).toEqual([
      'stock_package_type_barcode_uniq',
      'stock_package_type_positive_height',
      'stock_package_type_positive_length',
      'stock_package_type_positive_max_weight',
      'stock_package_type_positive_width',
    ]);

    await client.query('BEGIN');
    await client.query(`
      INSERT INTO "StockPackageType" (id, name, package_use, barcode) VALUES (22, 'Box', 'reusable', 'BC-22');
      INSERT INTO "StockPackage" (id, name, package_type_id, location_id, company_id) VALUES (22, 'PKG-22', 22, 22, 1);
      INSERT INTO "StockQuant" (id, product_id, location_id, lot_id, package_id, company_id, owner_id, user_id, quantity, reserved_quantity, inventory_quantity, in_date)
      VALUES
        (22, 22, 22, 22, 22, 1, 1, 1, '-3.250000000000000000000000000001', '0.125', '-4.75', '2026-12-01'),
        (23, 22, 22, 22, 22, 1, 1, 1, '-3.250000000000000000000000000001', '0', NULL, '2026-12-01');
    `);
    expect(
      (
        await client.query(
          'SELECT quantity::text AS quantity, reserved_quantity::text AS reserved FROM "StockQuant" WHERE id = 22',
        )
      ).rows,
    ).toEqual([{ quantity: '-3.250000000000000000000000000001', reserved: '0.125' }]);
    expect(
      (
        await client.query(
          'SELECT count(*)::bigint AS count FROM "StockQuant" WHERE product_id = 22 AND location_id = 22 AND lot_id = 22 AND package_id = 22',
        )
      ).rows,
    ).toEqual([{ count: '2' }]);
    await rejectSql(
      client,
      'INSERT INTO "StockPackageType" (id, name, package_use, barcode) VALUES (23, $1, $2, $3)',
      '23505',
      ['Duplicate', 'reusable', 'BC-22'],
    );
    await rejectSql(
      client,
      'INSERT INTO "StockPackageType" (id, name, package_use, height) VALUES (24, $1, $2, -1)',
      '23514',
      ['Bad height', 'reusable'],
    );
    await client.query('SAVEPOINT rejected_write');
    await expect(client.query('DELETE FROM "StockPackage" WHERE id = 22')).rejects.toThrow(
      /RESTRICT/,
    );
    await client.query('ROLLBACK TO SAVEPOINT rejected_write');
    await client.query('RELEASE SAVEPOINT rejected_write');
    await client.query('DELETE FROM "StockQuant" WHERE package_id = 22');
    await client.query('DELETE FROM "StockPackage" WHERE id = 22');
    expect((await client.query('SELECT id FROM "StockQuant"')).rows).toEqual([]);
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

test('package/quant migration rolls back every new object after a genuine failure', async () => {
  await withSchema('package_quant_reject', async (client) => {
    await seedBase(client);
    await client.query('CREATE TABLE "StockQuant" (id integer)');
    const before = await snapshot(client);
    await expect(client.query(await migrationSql(migration))).rejects.toThrow(/already exists/);
    await client.query('ROLLBACK');
    expect(await snapshot(client)).toEqual(before);
    expect(
      (
        await client.query(`
        SELECT table_name FROM information_schema.tables
        WHERE table_schema = current_schema()
          AND table_name IN ('StockPackage','StockPackageType')
        ORDER BY table_name
      `)
      ).rows,
    ).toEqual([]);
  });
});
