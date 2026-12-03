import { expect, test } from 'bun:test';
import type { Client } from 'pg';
import { withHistory } from './modern-test-helpers';
import { assertMigrationInventory, migrationSql } from './migration-history';

const cutoff = '20261128430000_modern_sales_utm';
const migration = '20261128440000_modern_stock';

async function seed(client: Client) {
  await client.query(`
    INSERT INTO "Partner" (id, name) OVERRIDING SYSTEM VALUE VALUES (1, 'User'), (2, 'Company');
    INSERT INTO "Currency" (id, code, symbol) OVERRIDING SYSTEM VALUE VALUES (1, 'USD', '$');
    INSERT INTO "Company" (id, name, partner_id, currency_id) OVERRIDING SYSTEM VALUE VALUES (1, 'Company', 2, 1);
    INSERT INTO "User" (id, login, partner_id, default_company_id) OVERRIDING SYSTEM VALUE VALUES (7, 'u@example.test', 1, 1);
    INSERT INTO "UnitOfMeasure" (id, name, relative_factor) OVERRIDING SYSTEM VALUE VALUES (1, '{"en_US":"Units"}', '1');
    INSERT INTO "ProductTemplate" (id, name, type, service_tracking, uom_id, base_unit_count) OVERRIDING SYSTEM VALUE
    VALUES (1, '{"en_US":"Product"}', 'consu', 'no', 1, '1');
    INSERT INTO "ProductVariant" (id, template_id, base_unit_count) OVERRIDING SYSTEM VALUE VALUES (22, 1, '1');
    INSERT INTO "StockStorageCategory" (id, name, allow_new_product, max_weight, company_id, created_at)
    VALUES (5, 'Racks', 'same', '12.5', 1, '2026-03-01 12:00:00');
    INSERT INTO "StockLocation" (id, name, usage, company_id, storage_category_id, parent_path, created_at)
    VALUES (11, 'View', 'view', 1, NULL, '11/', '2026-03-01 12:00:00'),
           (22, 'Stock', 'internal', 1, 5, '11/22/', '2026-03-01 23:30:00'),
           (33, 'Customer', 'customer', 1, NULL, '33/', '2026-03-01 12:00:00');
    INSERT INTO "StockLot" (id, name, product_id, company_id, location_id, created_at)
    VALUES (22, 'LOT-22', 22, 1, 22, '2026-03-01 12:00:00');
    INSERT INTO "StockWarehouse" (id, name, code, company_id, partner_id, view_location_id, lot_stock_id, reception_steps, delivery_steps, created_at)
    VALUES (1, 'West', 'W', 1, 2, 11, 22, 'two_steps', 'pick_ship', '2026-03-01 12:00:00');
    INSERT INTO "StockPackageType" (id, name, package_use, height, created_at)
    VALUES (22, 'Box', 'reusable', 1.5, '2026-03-01 12:00:00');
    INSERT INTO "StockPackage" (id, name, package_type_id, location_id, company_id, shipping_weight, created_at)
    VALUES (22, 'PKG-22', 22, 22, 1, 2.25, '2026-03-01 12:00:00');
    INSERT INTO "StockQuant" (id, product_id, location_id, package_id, company_id, user_id, quantity, reserved_quantity, in_date, created_at)
    VALUES (22, 22, 22, 22, 1, 7, '-3.25', '0.125', '2026-03-01 18:15:00', '2026-03-01 12:00:00');
    INSERT INTO "StockPickingType" (id, name, code, move_type, create_backorder, reservation_method, company_id, default_location_src_id, default_location_dest_id, warehouse_id, created_at)
    VALUES (22, '{"en_US":"Outgoing"}', 'dropship', 'direct', 'never', 'by_date', 1, 22, 33, 1, '2026-03-01 12:00:00');
    INSERT INTO "StockPicking" (id, name, move_type, state, priority, location_id, location_dest_id, picking_type_id, company_id, user_id, scheduled_date, created_at)
    VALUES (22, 'PICK-22', 'one', 'custom_state', '1', 22, 33, 22, 1, 7, '2026-03-02 06:00:00', '2026-03-01 12:00:00');
    INSERT INTO "StockMove" (id, product_id, uom_id, location_id, location_dest_id, company_id, picking_id, picking_type_id, warehouse_id, date, product_uom_qty, procure_method, state, created_at)
    VALUES (22, 22, 1, 22, 33, 1, 22, 22, 1, '2026-03-01 19:00:00', '1.250000000000000000000000000001', 'make_to_order', 'custom_state', '2026-03-01 12:00:00');
    INSERT INTO "StockMoveLine" (id, picking_id, move_id, company_id, product_id, uom_id, package_id, location_id, location_dest_id, quantity_product_uom, date, created_at)
    VALUES (22, 22, 22, 1, 22, 1, 22, 22, 33, '2.5', '2026-03-01 20:00:00', '2026-03-01 12:00:00');
  `);
}

const tables = [
  'StockStorageCategory',
  'StockLocation',
  'StockLot',
  'StockWarehouse',
  'StockPackageType',
  'StockPackage',
  'StockQuant',
  'StockPickingType',
  'StockPicking',
  'StockMove',
  'StockMoveLine',
];

const timestampColumns = ['created_at', 'updated_at', 'in_date', 'scheduled_date', 'date'];

async function snapshot(client: Client) {
  const parts = tables.map(
    (name) =>
      `SELECT '${name}' AS table_name,
         (to_jsonb(record) ${timestampColumns.map((column) => `- '${column}'`).join(' ')})::text AS value
         FROM "${name}" AS record`,
  );
  return (await client.query(`${parts.join(' UNION ALL ')} ORDER BY 1, 2`)).rows;
}

test('stock migration preserves rows, reads naive timestamps as UTC and advances id counters', async () => {
  assertMigrationInventory();
  await withHistory('stock_upgrade', cutoff, async (client) => {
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
    expect(await utc('created_at', 'StockLocation', 22)).toBe('2026-03-01T23:30:00');
    expect(await utc('in_date', 'StockQuant', 22)).toBe('2026-03-01T18:15:00');
    expect(await utc('scheduled_date', 'StockPicking', 22)).toBe('2026-03-02T06:00:00');
    expect(await utc('date', 'StockMove', 22)).toBe('2026-03-01T19:00:00');
    expect(await utc('date', 'StockMoveLine', 22)).toBe('2026-03-01T20:00:00');

    const location = await client.query<{ id: string }>(
      `INSERT INTO "StockLocation" (name, usage) VALUES ('Next', 'transit') RETURNING id::text`,
    );
    expect(BigInt(location.rows[0]!.id)).toBeGreaterThan(33n);
    const quant = await client.query<{ id: string }>(
      `INSERT INTO "StockQuant" (product_id, location_id, reserved_quantity, in_date)
       VALUES (22, 22, 0, now()) RETURNING id::text`,
    );
    expect(BigInt(quant.rows[0]!.id)).toBeGreaterThan(22n);
  });
}, 30_000);

test.each([
  [
    'an unknown location usage',
    `UPDATE "StockLocation" SET usage = 'warehouse' WHERE id = 22`,
    /"StockLocation".usage holds values outside/,
  ],
  [
    'an unknown procure method',
    `UPDATE "StockMove" SET procure_method = 'mts_else_mto' WHERE id = 22`,
    /"StockMove".procure_method holds values outside/,
  ],
  [
    'a translated picking type name that is not a dictionary',
    `UPDATE "StockPickingType" SET name = '"Out"'::jsonb WHERE id = 22`,
    /"StockPickingType".name holds a translated value that is not a JSON object/,
  ],
])('stock migration fails loudly and changes nothing for %s', async (_label, bad, message) => {
  await withHistory('stock_reject', cutoff, async (client) => {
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
           WHERE table_schema = current_schema() AND table_name = 'StockQuant' AND column_name = 'in_date'`,
        )
      ).rows,
    ).toEqual([{ data_type: 'timestamp without time zone' }]);
  });
});
