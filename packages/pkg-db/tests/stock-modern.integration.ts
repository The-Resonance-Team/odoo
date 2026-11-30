import { expect, test } from 'bun:test';
import type { Client } from 'pg';
import { inRolledBackTransaction, sqlState } from './modern-test-helpers';

const identityTables = [
  'StockLocation',
  'StockLot',
  'StockWarehouse',
  'StockStorageCategory',
  'StockPackageType',
  'StockPackage',
  'StockQuant',
  'StockPickingType',
  'StockPicking',
  'StockMove',
  'StockMoveLine',
];

const scalar = async (client: Client, sql: string) =>
  (await client.query<{ id: string }>(sql)).rows[0]!.id;

async function fixture(client: Client) {
  const partner = await scalar(
    client,
    `INSERT INTO "Partner" (name) VALUES ('P') RETURNING id::text`,
  );
  const currency = await scalar(
    client,
    `INSERT INTO "Currency" (code, symbol) VALUES ('USD', '$') RETURNING id::text`,
  );
  const company = await scalar(
    client,
    `INSERT INTO "Company" (name, partner_id, currency_id)
     VALUES ('C', ${partner}, ${currency}) RETURNING id::text`,
  );
  const view = await scalar(
    client,
    `INSERT INTO "StockLocation" (name, usage, company_id) VALUES ('View', 'view', ${company}) RETURNING id::text`,
  );
  const stock = await scalar(
    client,
    `INSERT INTO "StockLocation" (name, usage, company_id) VALUES ('Stock', 'internal', ${company}) RETURNING id::text`,
  );
  const customer = await scalar(
    client,
    `INSERT INTO "StockLocation" (name, usage, company_id) VALUES ('Cust', 'customer', ${company}) RETURNING id::text`,
  );
  const uom = await scalar(
    client,
    `INSERT INTO "UnitOfMeasure" (name, relative_factor) VALUES ('{"en_US":"Units"}', '1') RETURNING id::text`,
  );
  const template = await scalar(
    client,
    `INSERT INTO "ProductTemplate" (name, type, service_tracking, uom_id, base_unit_count)
     VALUES ('{"en_US":"Product"}', 'consu', 'no', ${uom}, '1') RETURNING id::text`,
  );
  const product = await scalar(
    client,
    `INSERT INTO "ProductVariant" (template_id, base_unit_count) VALUES (${template}, '1') RETURNING id::text`,
  );
  return { company, view, stock, customer, uom, product };
}

const pickingType = (f: { company: string; stock: string; customer: string }) =>
  `INSERT INTO "StockPickingType" (name, code, move_type, create_backorder, reservation_method,
     company_id, default_location_src_id, default_location_dest_id)
   VALUES ('{"en_US":"T"}', 'outgoing', 'direct', 'ask', 'at_confirm', ${f.company}, ${f.stock}, ${f.customer})`;

test('stock id columns are GENERATED ALWAYS AS IDENTITY', async () => {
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
      await sqlState(
        client,
        `INSERT INTO "StockLocation" (id, name, usage) VALUES (990001, 'L', 'view')`,
      ),
    ).toBe('428C9');
    expect(
      await sqlState(
        client,
        `INSERT INTO "StockLocation" (id, name, usage) OVERRIDING SYSTEM VALUE VALUES (990001, 'L', 'view')`,
      ),
    ).toBeNull();
  });
});

test('stock timestamps are timestamptz and round-trip UTC; quantities and dimensions keep their types', async () => {
  await inRolledBackTransaction(async (client) => {
    const naive = (
      await client.query(
        `SELECT table_name, column_name FROM information_schema.columns
         WHERE table_schema = current_schema()
           AND table_name = ANY($1) AND data_type = 'timestamp without time zone'`,
        [identityTables],
      )
    ).rows;
    expect(naive).toEqual([]);
    const types = (
      await client.query<{ key: string; data_type: string }>(
        `SELECT table_name || '.' || column_name AS key, data_type FROM information_schema.columns
         WHERE table_schema = current_schema()
           AND (table_name, column_name) IN (('StockQuant', 'quantity'), ('StockMove', 'product_uom_qty'),
                                             ('StockPackageType', 'height'), ('StockPackage', 'shipping_weight'))
         ORDER BY 1`,
      )
    ).rows;
    expect(types).toEqual([
      { key: 'StockMove.product_uom_qty', data_type: 'numeric' },
      { key: 'StockPackage.shipping_weight', data_type: 'double precision' },
      { key: 'StockPackageType.height', data_type: 'double precision' },
      { key: 'StockQuant.quantity', data_type: 'numeric' },
    ]);
    const f = await fixture(client);
    await client.query(`SET LOCAL TIME ZONE 'America/New_York'`);
    await client.query(
      `INSERT INTO "StockQuant" (product_id, location_id, reserved_quantity, in_date)
       VALUES (${f.product}, ${f.stock}, 0, '2026-03-01T12:00:00Z')`,
    );
    const row = (
      await client.query<{ utc: string }>(
        `SELECT to_char(in_date AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS') AS utc FROM "StockQuant"`,
      )
    ).rows[0];
    expect(row?.utc).toBe('2026-03-01T12:00:00');
  });
});

test('closed stock selections reject unknown values', async () => {
  await inRolledBackTransaction(async (client) => {
    const f = await fixture(client);
    const warehouse = (steps: string) =>
      `INSERT INTO "StockWarehouse" (name, code, company_id, view_location_id, lot_stock_id, reception_steps, delivery_steps)
       VALUES ('W', 'W', ${f.company}, ${f.view}, ${f.stock}, ${steps})`;
    const picking = (moveType: string) =>
      `INSERT INTO "StockPicking" (move_type, location_id, location_dest_id, picking_type_id)
       VALUES ('${moveType}', ${f.stock}, ${f.customer}, (SELECT min(id) FROM "StockPickingType"))`;
    expect(
      await sqlState(client, `INSERT INTO "StockLocation" (name, usage) VALUES ('L', 'warehouse')`),
    ).toBe('23514');
    expect(await sqlState(client, warehouse(`'four_steps', 'ship_only'`))).toBe('23514');
    expect(await sqlState(client, warehouse(`'one_step', 'one_step'`))).toBe('23514');
    expect(await sqlState(client, warehouse(`'two_steps', 'pick_ship'`))).toBeNull();
    expect(
      await sqlState(
        client,
        `INSERT INTO "StockStorageCategory" (name, allow_new_product) VALUES ('S', 'any')`,
      ),
    ).toBe('23514');
    expect(
      await sqlState(
        client,
        `INSERT INTO "StockPackageType" (name, package_use) VALUES ('B', 'permanent')`,
      ),
    ).toBe('23514');
    expect(await sqlState(client, pickingType(f).replace(`'direct'`, `'all'`))).toBe('23514');
    expect(await sqlState(client, pickingType(f).replace(`'ask'`, `'sometimes'`))).toBe('23514');
    expect(await sqlState(client, pickingType(f).replace(`'at_confirm'`, `'asap'`))).toBe('23514');
    expect(await sqlState(client, pickingType(f))).toBeNull();
    expect(await sqlState(client, picking('all'))).toBe('23514');
    expect(await sqlState(client, picking('one'))).toBeNull();
    expect(
      await sqlState(
        client,
        `INSERT INTO "StockMove" (product_id, uom_id, location_id, location_dest_id, company_id, date, product_uom_qty, procure_method)
         VALUES (${f.product}, ${f.uom}, ${f.stock}, ${f.customer}, ${f.company}, '2026-03-01', 1, 'mts_else_mto')`,
      ),
    ).toBe('23514');
  });
});

test('open stock selections stay unconstrained', async () => {
  await inRolledBackTransaction(async (client) => {
    const f = await fixture(client);
    const statements = [
      pickingType(f).replace(`'outgoing'`, `'dropship'`),
      `INSERT INTO "StockPicking" (move_type, state, priority, location_id, location_dest_id, picking_type_id)
       VALUES ('direct', 'custom_state', '9', ${f.stock}, ${f.customer}, (SELECT min(id) FROM "StockPickingType"))`,
      `INSERT INTO "StockMove" (product_id, uom_id, location_id, location_dest_id, company_id, date, product_uom_qty, procure_method, state, priority)
       VALUES (${f.product}, ${f.uom}, ${f.stock}, ${f.customer}, ${f.company}, '2026-03-01', 1, 'make_to_order', 'custom_state', '9')`,
    ];
    const states = await statements.reduce<Promise<(string | null)[]>>(
      async (prior, sql) => [...(await prior), await sqlState(client, sql)],
      Promise.resolve([]),
    );
    expect(states).toEqual(statements.map(() => null));
  });
});

test('picking type names must be language dictionaries', async () => {
  await inRolledBackTransaction(async (client) => {
    const f = await fixture(client);
    expect(await sqlState(client, pickingType(f).replace(`'{"en_US":"T"}'`, `'"T"'::jsonb`))).toBe(
      '23514',
    );
    expect(await sqlState(client, pickingType(f))).toBeNull();
  });
});

test('redundant stock indexes are dropped and missing foreign-key indexes exist', async () => {
  await inRolledBackTransaction(async (client) => {
    const names = (
      await client.query<{ indexname: string }>(
        `SELECT indexname FROM pg_indexes WHERE schemaname = current_schema()`,
      )
    ).rows.map((row) => row.indexname);
    for (const dropped of ['stock_location__parent_path_index', 'stock_move__product_id_index']) {
      expect(names).not.toContain(dropped);
    }
    for (const kept of [
      'stock_location_parent_path_id_idx',
      'stock_move_product_location_index',
      'StockLocation_warehouse_id_idx',
      'StockWarehouse_lot_stock_id_idx',
      'StockPickingType_warehouse_id_idx',
      'StockPicking_location_id_idx',
      'StockMove_uom_id_idx',
      'StockMoveLine_package_id_idx',
      'StockQuant_user_id_idx',
    ]) {
      expect(names).toContain(kept);
    }
  });
});
