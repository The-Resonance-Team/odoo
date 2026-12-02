import { afterAll, beforeAll, expect, test } from 'bun:test';
import { connectTestClient, disconnectTestClient } from './test-client';
import type { TestPrisma } from './test-client';
import { allowExplicitIds } from './explicit-ids';
import { user } from './ui-test-helpers';

let prisma: TestPrisma;
const rollback = new Error('roll back stock storage');

beforeAll(async () => {
  prisma = connectTestClient();
});

afterAll(async () => {
  await disconnectTestClient(prisma);
});

async function variant(tx: import('@prisma/client').Prisma.TransactionClient, id?: bigint) {
  const unit = await tx.unitOfMeasure.create({
    data: { name: { en_US: 'Units' }, relativeFactor: '1' },
  });
  const template = await tx.productTemplate.create({
    data: {
      name: { en_US: 'Product' },
      type: 'consu',
      serviceTracking: 'no',
      uom: { connect: { id: unit.id } },
      baseUnitCount: '1',
      listPrice: '1',
    },
  });
  return tx.productVariant.create({
    data: { id, templateId: template.id, baseUnitCount: '1', listPrice: '1' },
  });
}

test('stock locations and lots reuse canonical identities with source NULL semantics', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      await allowExplicitIds(tx, ['ProductVariant', 'StockLocation', 'StockLot']);
      const owner = await user(tx);
      const product = await variant(tx, 22n);
      const parent = await tx.stockLocation.create({
        data: {
          id: 11n,
          name: 'Parent',
          usage: 'view',
          companyId: owner.defaultCompanyId,
          parentPath: '11/',
        },
      });
      const child = await tx.stockLocation.create({
        data: {
          id: 22n,
          name: 'Child',
          usage: 'internal',
          locationId: parent.id,
          parentPath: '11/22/',
          companyId: owner.defaultCompanyId,
        },
      });
      expect(child.active).toBeNull();
      expect(child.cyclicInventoryFrequency).toBeNull();
      const lot = await tx.stockLot.create({
        data: {
          id: 22n,
          name: 'LOT-22',
          productId: product.id,
          companyId: owner.defaultCompanyId,
          locationId: child.id,
          note: '<p>inert</p>',
        },
      });
      expect(lot.companyId).toBe(owner.defaultCompanyId);
      expect(lot.locationId).toBe(child.id);
      await tx.stockLotPartner.create({
        data: { stockLotId: lot.id, resPartnerId: owner.partnerId },
      });
      expect(
        (
          await tx.stockLot.findUnique({
            where: { id: lot.id },
            include: { partnerLinks: true, product: true, location: true },
          })
        )?.product.id,
      ).toBe(22n);
      expect(
        (
          await tx.stockLocation.findUnique({
            where: { id: parent.id },
            include: { children: true },
          })
        )?.children[0]?.id,
      ).toBe(22n);
      await tx.stockLocation.delete({ where: { id: child.id } });
      expect((await tx.stockLot.findUnique({ where: { id: lot.id } }))?.locationId).toBeNull();
      expect((await tx.stockLocation.findUnique({ where: { id: parent.id } }))?.id).toBe(11n);
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('barcode/company uniqueness allows NULL company and rejects real duplicates', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      await allowExplicitIds(tx, ['ProductVariant', 'StockLocation', 'StockLot']);
      const owner = await user(tx);
      await tx.stockLocation.create({
        data: { name: 'A', usage: 'internal', barcode: 'BC-1' },
      });
      await tx.stockLocation.create({
        data: {
          name: 'B',
          usage: 'internal',
          barcode: 'BC-1',
          companyId: owner.defaultCompanyId,
        },
      });
      expect(await tx.stockLocation.count({ where: { barcode: 'BC-1' } })).toBe(2);
      throw rollback;
    }),
  ).rejects.toBe(rollback);

  await expect(
    prisma.$transaction(async (tx) => {
      await allowExplicitIds(tx, ['ProductVariant', 'StockLocation', 'StockLot']);
      const owner = await user(tx);
      await tx.stockLocation.create({
        data: {
          name: 'C',
          usage: 'internal',
          barcode: 'BC-2',
          companyId: owner.defaultCompanyId,
        },
      });
      await tx.stockLocation.create({
        data: {
          name: 'D',
          usage: 'internal',
          barcode: 'BC-2',
          companyId: owner.defaultCompanyId,
        },
      });
    }),
  ).rejects.toMatchObject({ code: 'P2002' });
});

test('stock rejects negative inventory frequency and protects products from deletion', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      await allowExplicitIds(tx, ['ProductVariant', 'StockLocation', 'StockLot']);
      await tx.stockLocation.create({
        data: { name: 'Bad', usage: 'internal', cyclicInventoryFrequency: -1 },
      });
    }),
  ).rejects.toThrow();
  await expect(
    prisma.$transaction(async (tx) => {
      await allowExplicitIds(tx, ['ProductVariant', 'StockLocation', 'StockLot']);
      const owner = await user(tx);
      const product = await variant(tx);
      await tx.stockLot.create({
        data: {
          name: 'LOT-1',
          productId: product.id,
          companyId: owner.defaultCompanyId,
        },
      });
      await tx.productVariant.delete({ where: { id: product.id } });
    }),
  ).rejects.toThrow();
});

test('stock catalog has named constraints, semantic FKs and source-backed indexes', async () => {
  const constraints = await prisma.$queryRaw<Array<{ conname: string; definition: string }>>`
    SELECT conname, pg_get_constraintdef(oid) AS definition
    FROM pg_constraint
    WHERE connamespace = current_schema()::regnamespace
      AND conname IN ('stock_location_barcode_company_uniq','stock_location_inventory_freq_nonneg')
    ORDER BY conname
  `;
  expect(constraints).toEqual([
    {
      conname: 'stock_location_barcode_company_uniq',
      definition: 'UNIQUE (barcode, company_id)',
    },
    {
      conname: 'stock_location_inventory_freq_nonneg',
      definition: 'CHECK ((cyclic_inventory_frequency >= 0))',
    },
  ]);
  const fks = await prisma.$queryRaw<Array<{ source: string; target: string; rule: string }>>`
    SELECT cl.relname AS source, dst.relname AS target, c.confdeltype::text AS rule
    FROM pg_constraint c
    JOIN pg_class cl ON cl.oid = c.conrelid
    JOIN pg_class dst ON dst.oid = c.confrelid
    WHERE c.connamespace = current_schema()::regnamespace
      AND cl.relname IN ('StockLot','StockLotPartner') AND c.contype = 'f'
    ORDER BY cl.relname, dst.relname
  `;
  expect(fks).toEqual([
    { source: 'StockLot', target: 'Company', rule: 'n' },
    { source: 'StockLot', target: 'ProductVariant', rule: 'r' },
    { source: 'StockLot', target: 'StockLocation', rule: 'n' },
    { source: 'StockLotPartner', target: 'Partner', rule: 'c' },
    { source: 'StockLotPartner', target: 'StockLot', rule: 'c' },
  ]);
  const indexes = await prisma.$queryRaw<Array<{ indexname: string }>>`
    SELECT indexname FROM pg_indexes
    WHERE schemaname = current_schema() AND tablename IN ('StockLocation','StockLot','StockLotPartner')
      AND indexname IN ('stock_location__company_id_index','stock_location__location_id_index','stock_location__usage_index','stock_location_parent_path_id_idx','stock_lot__company_id_index','stock_lot__product_id_index','res_partner_stock_lot_rel_res_partner_id_stock_lot_id_idx')
    ORDER BY indexname
  `;
  expect(indexes).toHaveLength(7);
  // Scoped to the lot name only: other tables and extensions may legitimately
  // need pg_trgm, and the migration neither requires nor removes that extension.
  const lotNameTrigrams = await prisma.$queryRaw<Array<{ count: bigint }>>`
    SELECT count(*)::bigint AS count FROM pg_indexes
    WHERE schemaname = current_schema() AND tablename = 'StockLot'
      AND indexdef ILIKE '%trgm%'
  `;
  expect(lotNameTrigrams[0]?.count).toBe(0n);
});
