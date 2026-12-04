import { afterAll, beforeAll, expect, test } from 'bun:test';
import { connectTestClient, disconnectTestClient } from './test-client';
import type { TestPrisma } from './test-client';
import { allowExplicitIds } from './explicit-ids';
import { user } from './ui-test-helpers';

let prisma: TestPrisma;
const rollback = new Error('roll back package/quant storage');

beforeAll(async () => {
  prisma = connectTestClient();
});

afterAll(async () => {
  await disconnectTestClient(prisma);
});

async function product(tx: import('@prisma/client').Prisma.TransactionClient, id?: bigint) {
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

test('quant reuses canonical identities and round-trips negative fractional values', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      await allowExplicitIds(tx, [
        'ProductVariant',
        'StockLocation',
        'StockLot',
        'StockPackage',
        'StockQuant',
      ]);
      const owner = await user(tx);
      const variant = await product(tx, 22n);
      const location = await tx.stockLocation.create({
        data: {
          id: 22n,
          name: 'Location',
          usage: 'internal',
          companyId: owner.defaultCompanyId,
        },
      });
      const lot = await tx.stockLot.create({
        data: {
          id: 22n,
          name: 'LOT-22',
          productId: variant.id,
          companyId: owner.defaultCompanyId,
        },
      });
      const type = await tx.stockPackageType.create({
        data: {
          name: 'Box',
          packageUse: 'reusable',
          height: 1.5,
          width: 2,
          packagingLength: 3,
          maxWeight: 10,
          companyId: owner.defaultCompanyId,
        },
      });
      const parent = await tx.stockPackage.create({
        data: {
          id: 22n,
          name: 'PKG-22',
          packageTypeId: type.id,
          locationId: location.id,
          companyId: owner.defaultCompanyId,
        },
      });
      const child = await tx.stockPackage.create({
        data: {
          name: 'PKG-23',
          parentPackageId: parent.id,
          packageDestId: parent.id,
        },
      });
      const q1 = await tx.stockQuant.create({
        data: {
          id: 22n,
          productId: variant.id,
          locationId: location.id,
          lotId: lot.id,
          packageId: parent.id,
          companyId: owner.defaultCompanyId,
          ownerId: owner.partnerId,
          userId: owner.id,
          quantity: '-3.250000000000000000000000000001',
          reservedQuantity: '0.125',
          inventoryQuantity: '-4.75',
          inventoryDiffQuantity: '1.5',
          inDate: new Date('2026-12-01T00:00:00Z'),
        },
      });
      await tx.stockQuant.create({
        data: {
          productId: variant.id,
          locationId: location.id,
          packageId: parent.id,
          quantity: '-3.250000000000000000000000000001',
          reservedQuantity: '0',
          inDate: new Date('2026-12-01T00:00:00Z'),
        },
      });
      expect(q1.quantity?.toString()).toBe('-3.250000000000000000000000000001');
      expect(q1.reservedQuantity.toString()).toBe('0.125');
      expect(q1.inventoryQuantity?.toString()).toBe('-4.75');
      expect(
        await tx.stockQuant.count({
          where: {
            productId: variant.id,
            locationId: location.id,
            packageId: parent.id,
          },
        }),
      ).toBe(2);
      expect(
        (
          await tx.stockPackage.findUnique({
            where: { id: child.id },
            include: { parentPackage: true, packageDest: true },
          })
        )?.parentPackage?.id,
      ).toBe(22n);
      expect((await tx.stockPackage.findUnique({ where: { id: child.id } }))?.packageDestId).toBe(
        22n,
      );
      await tx.stockQuant.deleteMany({ where: { packageId: parent.id } });
      await tx.stockPackage.delete({ where: { id: parent.id } });
      expect(
        (await tx.stockPackage.findUnique({ where: { id: child.id } }))?.parentPackageId,
      ).toBeNull();
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('package type unique barcode and non-negative checks follow source SQL constraints', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      await allowExplicitIds(tx, [
        'ProductVariant',
        'StockLocation',
        'StockLot',
        'StockPackage',
        'StockQuant',
      ]);
      await tx.stockPackageType.create({
        data: { name: 'A', packageUse: 'reusable', barcode: 'BC-PKG' },
      });
      await tx.stockPackageType.create({
        data: { name: 'B', packageUse: 'reusable', barcode: 'BC-PKG' },
      });
    }),
  ).rejects.toMatchObject({ code: 'P2002' });

  await expect(
    prisma.$transaction(async (tx) => {
      await allowExplicitIds(tx, [
        'ProductVariant',
        'StockLocation',
        'StockLot',
        'StockPackage',
        'StockQuant',
      ]);
      await tx.stockPackageType.create({
        data: { name: 'C', packageUse: 'reusable', height: -1 },
      });
    }),
  ).rejects.toThrow();

  await expect(
    prisma.$transaction(async (tx) => {
      await allowExplicitIds(tx, [
        'ProductVariant',
        'StockLocation',
        'StockLot',
        'StockPackage',
        'StockQuant',
      ]);
      const created = await tx.stockPackageType.create({
        data: { name: 'D', packageUse: 'reusable', baseWeight: -1 },
      });
      expect(created.baseWeight).toBe(-1);
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('package/quant catalog matches source constraints, types, indexes and delete rules', async () => {
  const constraints = await prisma.$queryRaw<Array<{ conname: string; definition: string }>>`
    SELECT conname, pg_get_constraintdef(oid) AS definition
    FROM pg_constraint
    WHERE connamespace = current_schema()::regnamespace
      AND conname IN ('stock_package_type_barcode_uniq','stock_package_type_positive_height','stock_package_type_positive_width','stock_package_type_positive_length','stock_package_type_positive_max_weight')
    ORDER BY conname
  `;
  expect(constraints.map((row) => row.conname)).toEqual([
    'stock_package_type_barcode_uniq',
    'stock_package_type_positive_height',
    'stock_package_type_positive_length',
    'stock_package_type_positive_max_weight',
    'stock_package_type_positive_width',
  ]);
  const types = await prisma.$queryRaw<
    Array<{ table_name: string; column_name: string; data_type: string }>
  >`
    SELECT table_name, column_name, data_type FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND ((table_name = 'StockQuant' AND column_name IN ('quantity','reserved_quantity','inventory_quantity'))
        OR (table_name = 'StockPackageType' AND column_name = 'height'))
    ORDER BY table_name, column_name
  `;
  expect(types).toEqual([
    {
      table_name: 'StockPackageType',
      column_name: 'height',
      data_type: 'double precision',
    },
    {
      table_name: 'StockQuant',
      column_name: 'inventory_quantity',
      data_type: 'numeric',
    },
    { table_name: 'StockQuant', column_name: 'quantity', data_type: 'numeric' },
    {
      table_name: 'StockQuant',
      column_name: 'reserved_quantity',
      data_type: 'numeric',
    },
  ]);
  const quantUniques = await prisma.$queryRaw<Array<{ count: bigint }>>`
    SELECT count(*)::bigint AS count FROM pg_constraint
    WHERE connamespace = current_schema()::regnamespace
      AND contype = 'u' AND conrelid = '"StockQuant"'::regclass
  `;
  expect(quantUniques[0]?.count).toBe(0n); // no UNIQUE constraints; PK is contype 'p'
  const quantFks = await prisma.$queryRaw<
    Array<{ column_name: string; target: string; rule: string }>
  >`
    SELECT a.attname AS column_name, cl.relname AS target, c.confdeltype::text AS rule
    FROM pg_constraint c
    JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
    JOIN pg_class cl ON cl.oid = c.confrelid
    WHERE c.connamespace = current_schema()::regnamespace
      AND c.conrelid = '"StockQuant"'::regclass AND c.contype = 'f'
    ORDER BY a.attname
  `;
  expect(quantFks).toEqual([
    { column_name: 'company_id', target: 'Company', rule: 'n' },
    { column_name: 'location_id', target: 'StockLocation', rule: 'r' },
    { column_name: 'lot_id', target: 'StockLot', rule: 'r' },
    { column_name: 'owner_id', target: 'Partner', rule: 'n' },
    { column_name: 'package_id', target: 'StockPackage', rule: 'r' },
    { column_name: 'product_id', target: 'ProductVariant', rule: 'r' },
    { column_name: 'user_id', target: 'User', rule: 'n' },
  ]);
  const packageTrigram = await prisma.$queryRaw<Array<{ indexname: string }>>`
    SELECT indexname FROM pg_indexes
    WHERE schemaname = current_schema() AND tablename = 'StockPackage' AND indexdef ILIKE '%gin_trgm_ops%'
  `;
  expect(packageTrigram).toEqual([{ indexname: 'stock_package_name_index' }]);
});
