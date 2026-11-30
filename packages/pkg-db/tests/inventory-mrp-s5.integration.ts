import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { seedBase } from './kernel-platform-helpers';
import { inRolledBackTransaction, sqlState } from './modern-test-helpers';

// Slice S5 (inventory, procurement, manufacturing): the ported tables come from the name map entries of the S5 storage map.
type Entry = { prismaModel: string; sourceMap: string; sidecarOf?: string; columns: string[] };
const nameMap = JSON.parse(
  readFileSync(new URL('../docs/odoo-name-map.json', import.meta.url), 'utf8'),
) as { models: Record<string, Entry> };
const s5 = Object.values(nameMap.models).filter(
  (entry) => entry.sourceMap === 'schema-inventory-mrp-map.md',
);
const sidecars = s5.filter((entry) => entry.sidecarOf).map((entry) => entry.prismaModel);
const ownTables = s5.filter((entry) => !entry.sidecarOf);
const idTables = ownTables.filter((e) => e.columns.includes('id')).map((e) => e.prismaModel);
const linkTables = ownTables.filter((e) => !e.columns.includes('id')).map((e) => e.prismaModel);

// Odoo tables that stay unported: tier 10 and above addons (migration directory names sort as text) and the join
// table that would hold a foreign key to the tax-blocked `account_tax`. They are listed and checked as absent.
const pascal = (name: string) =>
  name
    .split(/[._]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
const deferred = [
  'account_analytic_account_mrp_bom_rel',
  'account_analytic_account_mrp_production_rel',
  'account_analytic_account_mrp_workcenter_rel',
  'mrp_bom_subcontractor',
  'mrp_production_stock_landed_cost_rel',
  'mrp_workorder_mo_analytic_rel',
  'mrp_workorder_wc_analytic_rel',
  'product_product_product_template_rel',
  'product_product_stock_landed_cost_lines_rel',
  'purchase_order_group',
  'purchase_order_stock_picking_rel',
  'purchase_requisition',
  'purchase_requisition_line',
  'stock_landed_cost',
  'stock_landed_cost_lines',
  'stock_landed_cost_stock_picking_rel',
  'stock_move_created_purchase_line_rel',
  'stock_reference_purchase_rel',
  'stock_valuation_adjustment_lines',
  'wip_move_production_rel',
];
const fkDependents = ['account_tax_purchase_order_line_rel'];

test('slice S5 table counts match the storage map', () => {
  expect(idTables.length).toBe(32);
  expect(linkTables.length).toBe(33);
  expect(sidecars.length).toBe(33);
  expect(deferred.length + fkDependents.length).toBe(21);
});

test('slice S5 tables exist, ids are identity and no timestamp is naive', async () => {
  await inRolledBackTransaction(async (client) => {
    const all = [...idTables, ...linkTables, ...sidecars];
    const found = (
      await client.query<{ table_name: string }>(
        `SELECT table_name FROM information_schema.tables
         WHERE table_schema = current_schema() AND table_name = ANY($1)`,
        [all],
      )
    ).rows.map((row) => row.table_name);
    expect(found.sort()).toEqual([...all].sort());
    const identity = (
      await client.query<{ table_name: string; attidentity: string; has_default: boolean }>(
        `SELECT c.relname AS table_name, a.attidentity, a.atthasdef AS has_default
         FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid
         WHERE c.relnamespace = current_schema()::regnamespace AND a.attname = 'id'
           AND c.relname = ANY($1) ORDER BY c.relname`,
        [idTables],
      )
    ).rows;
    expect(identity.map((row) => row.table_name)).toEqual([...idTables].sort());
    expect(identity.filter((row) => row.attidentity !== 'a' || row.has_default)).toEqual([]);
    const naive = (
      await client.query(
        `SELECT table_name, column_name FROM information_schema.columns
         WHERE table_schema = current_schema() AND table_name = ANY($1)
           AND data_type = 'timestamp without time zone'`,
        [all],
      )
    ).rows;
    expect(naive).toEqual([]);
  });
});

test('deferred and FK-dependent tables, and columns that point at the tax tables, are not created', async () => {
  await inRolledBackTransaction(async (client) => {
    const names = [...deferred, ...fkDependents].flatMap((t) => [t, pascal(t)]);
    const found = await client.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = current_schema() AND table_name = ANY($1)`,
      [names],
    );
    expect(found.rows).toEqual([]);
    const columns = await client.query(
      `SELECT table_name, column_name FROM information_schema.columns
       WHERE table_schema = current_schema() AND table_name = 'PurchaseOrder' AND column_name = 'fiscal_position_id'`,
    );
    expect(columns.rows).toEqual([]);
  });
});

test('the CHECK constraints copied from Odoo and the closed selection CHECKs exist', async () => {
  await inRolledBackTransaction(async (client) => {
    const expected = [
      'mrp_bom__qty_positive',
      'mrp_bom_line__bom_qty_zero',
      'mrp_production__qty_positive',
      'mrp_unbuild__qty_positive',
      'mrp_workcenter_capacity__positive_capacity',
      'purchase_order_line__accountable_required_fields',
      'purchase_order_line__non_accountable_null_fields',
      'stock_storage_category_capacity__positive_quantity',
    ];
    const found = (
      await client.query<{ conname: string }>(
        `SELECT conname FROM pg_constraint WHERE contype = 'c' AND conname = ANY($1) ORDER BY conname`,
        [expected],
      )
    ).rows.map((row) => row.conname);
    expect(found).toEqual([...expected].sort());
    const selections = (
      await client.query<{ conname: string }>(
        `SELECT conname FROM pg_constraint WHERE contype = 'c'
         AND conname = ANY($1) ORDER BY conname`,
        [
          [
            'MaintenanceRequest_state_check',
            'MrpProduction_state_check',
            'PurchaseOrder_state_check',
          ],
        ],
      )
    ).rows.map((row) => row.conname);
    expect(selections).toEqual([
      'MaintenanceRequest_state_check',
      'MrpProduction_state_check',
      'PurchaseOrder_state_check',
    ]);
  });
});

test('unique keys of the new tables hold', async () => {
  await inRolledBackTransaction(async (client) => {
    await client.query(`
      INSERT INTO "MrpWorkcenterTag" (id, name) OVERRIDING SYSTEM VALUE VALUES (1, 'A');
      INSERT INTO "StockScrapReasonTag" (id, name) OVERRIDING SYSTEM VALUE VALUES (1, '{"en_US":"Broken"}');
      INSERT INTO "StockStorageCategory" (id, name, allow_new_product) OVERRIDING SYSTEM VALUE VALUES (1, 'Shelf', 'mixed');
      INSERT INTO "StockPackageType" (id, name, package_use) OVERRIDING SYSTEM VALUE VALUES (1, 'Box', 'disposable');
      INSERT INTO "StockStorageCategoryCapacity" (storage_category_id, package_type_id, quantity) VALUES (1, 1, 5);
    `);
    const state = (sql: string) => sqlState(client, sql);
    expect(await state(`INSERT INTO "MrpWorkcenterTag" (name) VALUES ('A')`)).toBe('23505');
    expect(
      await state(`INSERT INTO "StockScrapReasonTag" (name) VALUES ('{"en_US":"Broken"}')`),
    ).toBe('23505');
    expect(
      await state(
        `INSERT INTO "StockStorageCategoryCapacity" (storage_category_id, package_type_id, quantity) VALUES (1, 1, 6)`,
      ),
    ).toBe('23505');
    expect(
      await state(
        `INSERT INTO "StockStorageCategoryCapacity" (storage_category_id, quantity) VALUES (1, 0)`,
      ),
    ).toBe('23514');
  });
});

test('sidecars follow their owner and foreign keys follow the Odoo ondelete rules', async () => {
  await inRolledBackTransaction(async (client) => {
    await seedBase(client);
    await client.query(`
      INSERT INTO "Partner" (id, name) OVERRIDING SYSTEM VALUE VALUES (3, 'Other');
      INSERT INTO "Company" (id, name, partner_id, currency_id) OVERRIDING SYSTEM VALUE VALUES (3, 'Other', 3, 1);
      INSERT INTO "CompanyStock" (company_id, horizon_days, picking_policy) VALUES (3, 7, 'direct');
      INSERT INTO "CompanyPurchase" (company_id) VALUES (3);
    `);
    await client.query(`DELETE FROM "Company" WHERE id = 3`);
    expect(
      (
        await client.query(
          `SELECT (SELECT count(*) FROM "CompanyStock")::int AS stock, (SELECT count(*) FROM "CompanyPurchase")::int AS purchase`,
        )
      ).rows[0],
    ).toEqual({ stock: 0, purchase: 0 });
    await client.query(`
      INSERT INTO "MaintenanceEquipmentCategory" (id, name) OVERRIDING SYSTEM VALUE VALUES (1, '{"en_US":"Computers"}');
      INSERT INTO "MaintenanceEquipment" (id, name, equipment_assign_to, effective_date, category_id)
        OVERRIDING SYSTEM VALUE VALUES (1, '{"en_US":"Laptop"}', 'other', '2026-01-01', 1);
    `);
    // Odoo: category_id is ondelete set null.
    await client.query(`DELETE FROM "MaintenanceEquipmentCategory" WHERE id = 1`);
    expect(
      (await client.query(`SELECT category_id FROM "MaintenanceEquipment" WHERE id = 1`)).rows[0],
    ).toEqual({ category_id: null });
  });
});
