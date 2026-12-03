import { afterAll, beforeAll, expect, test } from 'bun:test';
import { connectTestClient, disconnectTestClient } from './test-client';
import type { TestPrisma } from './test-client';
import { allowExplicitIds } from './explicit-ids';
import { user } from './ui-test-helpers';

let prisma: TestPrisma;
const rollback = new Error('roll back warehouse storage');

beforeAll(async () => {
  prisma = connectTestClient();
});

afterAll(async () => {
  await disconnectTestClient(prisma);
});

test('warehouses reference canonical locations and locations point back losslessly', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      await allowExplicitIds(tx, ['StockLocation']);
      const owner = await user(tx);
      const view = await tx.stockLocation.create({
        data: {
          name: 'View',
          usage: 'view',
          companyId: owner.defaultCompanyId,
        },
      });
      const stock = await tx.stockLocation.create({
        data: {
          id: 22n,
          name: 'Stock',
          usage: 'internal',
          companyId: owner.defaultCompanyId,
          locationId: view.id,
        },
      });
      const category = await tx.stockStorageCategory.create({
        data: {
          name: 'Shelf',
          allowNewProduct: 'mixed',
          maxWeight: '25.5',
          companyId: owner.defaultCompanyId,
        },
      });
      const warehouse = await tx.stockWarehouse.create({
        data: {
          name: 'West',
          code: 'W',
          companyId: owner.defaultCompanyId,
          partnerId: owner.partnerId,
          viewLocationId: view.id,
          lotStockId: stock.id,
          receptionSteps: 'one_step',
          deliverySteps: 'ship_only',
        },
      });
      await tx.stockLocation.update({
        where: { id: stock.id },
        data: { warehouseId: warehouse.id, storageCategoryId: category.id },
      });
      const linked = await tx.stockLocation.findUnique({
        where: { id: stock.id },
        include: { warehouse: true, storageCategory: true },
      });
      expect(linked?.warehouse?.id).toBe(warehouse.id);
      expect(linked?.storageCategory?.name).toBe('Shelf');
      expect(
        (
          await tx.stockWarehouse.findUnique({
            where: { id: warehouse.id },
            include: { stockLocation: true },
          })
        )?.stockLocation.id,
      ).toBe(22n);
      await tx.stockWarehouse.delete({ where: { id: warehouse.id } });
      expect(
        (await tx.stockLocation.findUnique({ where: { id: stock.id } }))?.warehouseId,
      ).toBeNull();
      expect(await tx.stockStorageCategory.count({ where: { id: category.id } })).toBe(1);
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('warehouse unique keys and category weight check follow source SQL constraints', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      await allowExplicitIds(tx, ['StockLocation']);
      const owner = await user(tx);
      const view = await tx.stockLocation.create({
        data: { name: 'V2', usage: 'view' },
      });
      const stock = await tx.stockLocation.create({
        data: { name: 'S2', usage: 'internal' },
      });
      await tx.stockWarehouse.create({
        data: {
          name: 'Dup',
          code: 'D',
          companyId: owner.defaultCompanyId,
          viewLocationId: view.id,
          lotStockId: stock.id,
          receptionSteps: 'one_step',
          deliverySteps: 'ship_only',
        },
      });
      await tx.stockWarehouse.create({
        data: {
          name: 'Dup',
          code: 'OTHER',
          companyId: owner.defaultCompanyId,
          viewLocationId: view.id,
          lotStockId: stock.id,
          receptionSteps: 'one_step',
          deliverySteps: 'ship_only',
        },
      });
    }),
  ).rejects.toMatchObject({ code: 'P2002' });

  await expect(
    prisma.$transaction(async (tx) => {
      await allowExplicitIds(tx, ['StockLocation']);
      await tx.stockStorageCategory.create({
        data: { name: 'Bad', allowNewProduct: 'mixed', maxWeight: '-1' },
      });
    }),
  ).rejects.toThrow();

  await expect(
    prisma.$transaction(async (tx) => {
      await allowExplicitIds(tx, ['StockLocation']);
      const owner = await user(tx);
      const view = await tx.stockLocation.create({
        data: { name: 'V3', usage: 'view' },
      });
      const stock = await tx.stockLocation.create({
        data: { name: 'S3', usage: 'internal' },
      });
      const warehouse = await tx.stockWarehouse.create({
        data: {
          name: 'Guarded',
          code: 'G',
          companyId: owner.defaultCompanyId,
          viewLocationId: view.id,
          lotStockId: stock.id,
          receptionSteps: 'one_step',
          deliverySteps: 'ship_only',
        },
      });
      await tx.stockLocation.delete({ where: { id: view.id } });
      expect(await tx.stockWarehouse.count({ where: { id: warehouse.id } })).toBe(1);
    }),
  ).rejects.toThrow();
});

test('warehouse catalog has named constraints, RESTRICT links and scoped indexes', async () => {
  const constraints = await prisma.$queryRaw<Array<{ conname: string; definition: string }>>`
    SELECT conname, pg_get_constraintdef(oid) AS definition
    FROM pg_constraint
    WHERE connamespace = current_schema()::regnamespace
      AND conname IN ('stock_warehouse_warehouse_name_uniq','stock_warehouse_warehouse_code_uniq','stock_storage_category_positive_max_weight')
    ORDER BY conname
  `;
  expect(constraints).toEqual([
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
  const fks = await prisma.$queryRaw<Array<{ column_name: string; target: string; rule: string }>>`
    SELECT a.attname AS column_name, cl.relname AS target, c.confdeltype::text AS rule
    FROM pg_constraint c
    JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
    JOIN pg_class cl ON cl.oid = c.confrelid
    WHERE c.connamespace = current_schema()::regnamespace
      AND c.conrelid = '"StockWarehouse"'::regclass
      AND a.attname IN ('company_id','view_location_id','lot_stock_id','partner_id')
    ORDER BY a.attname
  `;
  expect(fks).toEqual([
    { column_name: 'company_id', target: 'Company', rule: 'r' },
    { column_name: 'lot_stock_id', target: 'StockLocation', rule: 'r' },
    { column_name: 'partner_id', target: 'Partner', rule: 'n' },
    { column_name: 'view_location_id', target: 'StockLocation', rule: 'r' },
  ]);
  const locationFks = await prisma.$queryRaw<
    Array<{ column_name: string; target: string; rule: string }>
  >`
    SELECT a.attname AS column_name, cl.relname AS target, c.confdeltype::text AS rule
    FROM pg_constraint c
    JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
    JOIN pg_class cl ON cl.oid = c.confrelid
    WHERE c.connamespace = current_schema()::regnamespace
      AND c.conrelid = '"StockLocation"'::regclass
      AND a.attname IN ('warehouse_id','storage_category_id')
    ORDER BY a.attname
  `;
  expect(locationFks).toEqual([
    {
      column_name: 'storage_category_id',
      target: 'StockStorageCategory',
      rule: 'n',
    },
    { column_name: 'warehouse_id', target: 'StockWarehouse', rule: 'n' },
  ]);
  const indexes = await prisma.$queryRaw<Array<{ indexname: string; indexdef: string }>>`
    SELECT indexname, indexdef FROM pg_indexes
    WHERE schemaname = current_schema() AND tablename IN ('StockWarehouse','StockLocation')
      AND indexname IN ('stock_warehouse__view_location_id_index','stock_location__storage_category_id_index')
    ORDER BY indexname
  `;
  expect(indexes).toHaveLength(2);
  expect(
    indexes.some((row) => row.indexdef.includes('WHERE (storage_category_id IS NOT NULL)')),
  ).toBe(true);
});
