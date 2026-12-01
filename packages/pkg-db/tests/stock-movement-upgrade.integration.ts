import { expect, test } from 'bun:test';
import { Client } from 'pg';
import { testDatabaseUrl } from './test-database';
import {
  assertMigrationInventory,
  historyThrough,
  migrationSql,
} from '@odoo/pkg-db/migration-fixture';

const cutoff = '20261128370000_base_stock_package_quant';
const migration = '20261128380000_base_stock_movement';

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
    const names = historyThrough(cutoff);
    const scripts = await Promise.all(names.map((name) => migrationSql(name)));
    await scripts.reduce(async (prior, sql) => {
      await prior;
      await client.query(sql);
    }, Promise.resolve());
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
        UNION ALL SELECT 'StockWarehouse', to_jsonb(record)::text FROM "StockWarehouse" AS record
        UNION ALL SELECT 'StockPackage', to_jsonb(record)::text FROM "StockPackage" AS record
        UNION ALL SELECT 'StockQuant', to_jsonb(record)::text FROM "StockQuant" AS record
        UNION ALL SELECT 'UtmTagRel', to_jsonb(record)::text FROM "UtmTagRel" AS record
        UNION ALL SELECT 'SalesTeam', to_jsonb(record)::text FROM "SalesTeam" AS record
        UNION ALL SELECT 'MailActivity', to_jsonb(record)::text FROM "MailActivity" AS record
        UNION ALL SELECT 'ActionReport', to_jsonb(record)::text FROM "ActionReport" AS record
      ) AS result ORDER BY table_name, value
    `)
  ).rows;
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
    INSERT INTO "StockLocation" (id, name, usage, company_id) VALUES (11, 'View', 'view', 1), (22, 'Stock', 'internal', 1), (33, 'Customer', 'customer', 1);
    INSERT INTO "StockLot" (id, name, product_id, company_id) VALUES (22, 'LOT-22', 22, 1);
    INSERT INTO "StockWarehouse" (id, name, code, company_id, view_location_id, lot_stock_id, reception_steps, delivery_steps)
    VALUES (1, 'West', 'W', 1, 11, 22, 'one_step', 'one_step');
    INSERT INTO "StockPackageType" (id, name, package_use) VALUES (22, 'Box', 'reusable');
    INSERT INTO "StockPackage" (id, name, location_id, company_id) VALUES (22, 'PKG-22', 22, 1);
    INSERT INTO "StockQuant" (id, product_id, location_id, package_id, company_id, quantity, reserved_quantity, in_date)
    VALUES (22, 22, 22, 22, 1, '-3.25', '0.125', '2026-12-01');
  `);
}

test('migration helper inventory fails closed on missing or unexpected migrations', () => {
  assertMigrationInventory();
  expect(historyThrough(cutoff)).toHaveLength(28);
});

test('movement migration preserves populated history, links and unresolved references', async () => {
  await withSchema('movement_upgrade', async (client) => {
    await seedBase(client);
    const before = await snapshot(client);
    await client.query(await migrationSql(migration));
    expect(await snapshot(client)).toEqual(before);
    expect(
      (
        await client.query(`
        SELECT conname, pg_get_constraintdef(oid) AS definition
        FROM pg_constraint WHERE connamespace = current_schema()::regnamespace
          AND conname = 'stock_picking_name_uniq' AND contype = 'u'
      `)
      ).rows,
    ).toEqual([
      {
        conname: 'stock_picking_name_uniq',
        definition: 'UNIQUE (name, company_id)',
      },
    ]);

    await client.query('BEGIN');
    await client.query(`
      INSERT INTO "StockPickingType" (id, name, code, move_type, create_backorder, reservation_method, company_id, default_location_src_id, default_location_dest_id)
      VALUES (22, '{"en_US":"Outgoing"}', 'OUT', 'direct', 'never', 'at_confirm', 1, 22, 33);
      INSERT INTO "StockPicking" (id, name, move_type, location_id, location_dest_id, picking_type_id, company_id)
      VALUES (22, 'PICK-22', 'direct', 22, 33, 22, 1);
      INSERT INTO "StockPicking" (id, name, move_type, location_id, location_dest_id, picking_type_id, company_id, return_id, backorder_id)
      VALUES (33, 'RET-33', 'direct', 33, 22, 22, 1, 22, 22);
      INSERT INTO "StockMove" (id, product_id, uom_id, location_id, location_dest_id, company_id, picking_id, date, product_uom_qty, procure_method)
      VALUES (22, 22, 1, 22, 33, 1, 22, '2026-12-01', '-1.250000000000000000000000000001', 'make_to_stock'),
             (33, 22, 1, 33, 22, 1, 33, '2026-12-01', '1.25', 'make_to_stock');
      INSERT INTO "StockMoveMoveRel" (move_orig_id, move_dest_id) VALUES (22, 33), (33, 22);
      INSERT INTO "StockMoveLine" (id, picking_id, move_id, company_id, product_id, uom_id, location_id, location_dest_id, quantity_product_uom)
      VALUES (22, 22, 22, 1, 22, 1, 22, 33, '-2.5'), (33, 22, 33, 1, 22, 1, 33, 22, '2.5');
      -- Odoo physical order: consume_line_id = produced line (33),
      -- produce_line_id = consumed line (22).
      INSERT INTO "StockMoveLineConsumeRel" (consume_line_id, produce_line_id) VALUES (33, 22);
    `);
    expect(
      (await client.query('SELECT product_uom_qty::text AS qty FROM "StockMove" WHERE id = 22'))
        .rows,
    ).toEqual([{ qty: '-1.250000000000000000000000000001' }]);
    expect(
      (
        await client.query(`
        SELECT r.move_orig_id::text AS orig, r.move_dest_id::text AS dest
        FROM "StockMoveMoveRel" r ORDER BY r.move_orig_id
      `)
      ).rows,
    ).toEqual([
      { orig: '22', dest: '33' },
      { orig: '33', dest: '22' },
    ]);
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

test('movement migration rolls back after a genuine failure', async () => {
  await withSchema('movement_reject', async (client) => {
    await seedBase(client);
    await client.query('CREATE TABLE "StockPicking" (id integer)');
    const before = await snapshot(client);
    await expect(client.query(await migrationSql(migration))).rejects.toThrow(/already exists/);
    await client.query('ROLLBACK');
    expect(await snapshot(client)).toEqual(before);
    expect(
      (
        await client.query(`
        SELECT table_name FROM information_schema.tables
        WHERE table_schema = current_schema()
          AND table_name IN ('StockPickingType','StockMove','StockMoveLine')
        ORDER BY table_name
      `)
      ).rows,
    ).toEqual([]);
  });
});
