import { afterAll, beforeAll, expect, test } from 'bun:test';
import { allowExplicitIds } from './explicit-ids';
import { testDatabaseUrl } from './test-database';
import { user } from './ui-test-helpers';

let prisma: typeof import('@odoo/pkg-db/client').prisma;
const rollback = new Error('roll back stock movement storage');

beforeAll(async () => {
  process.env.DATABASE_URL = testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL);
  ({ prisma } = await import('@odoo/pkg-db/client'));
});

afterAll(async () => {
  await prisma?.$disconnect();
});

test('movement batch reuses canonical identities and preserves link direction with overlapping IDs', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      await allowExplicitIds(tx, [
        'StockLocation',
        'StockLot',
        'StockPackage',
        'StockQuant',
        'StockPickingType',
        'StockPicking',
        'StockMove',
        'StockMoveLine',
      ]);
      const owner = await user(tx);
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
      await tx.$executeRaw`INSERT INTO "ProductVariant" (id, template_id, base_unit_count, list_price)
    OVERRIDING SYSTEM VALUE VALUES (${22n}, ${template.id}, 1, 1)`;
      const product = await tx.productVariant.findUniqueOrThrow({ where: { id: 22n } });
      const source = await tx.stockLocation.create({
        data: {
          id: 22n,
          name: 'Source',
          usage: 'internal',
          companyId: owner.defaultCompanyId,
        },
      });
      const destination = await tx.stockLocation.create({
        data: {
          id: 33n,
          name: 'Destination',
          usage: 'customer',
          companyId: owner.defaultCompanyId,
        },
      });
      const type = await tx.stockPickingType.create({
        data: {
          id: 22n,
          name: { en_US: 'Outgoing' },
          code: 'OUT',
          moveType: 'direct',
          createBackorder: 'never',
          reservationMethod: 'at_confirm',
          companyId: owner.defaultCompanyId,
          defaultLocationSrcId: source.id,
          defaultLocationDestId: destination.id,
        },
      });
      expect(type.active).toBeNull();
      const picking = await tx.stockPicking.create({
        data: {
          id: 22n,
          name: 'PICK-22',
          moveType: 'direct',
          locationId: source.id,
          locationDestId: destination.id,
          pickingTypeId: type.id,
          companyId: owner.defaultCompanyId,
          partnerId: owner.partnerId,
          userId: owner.id,
        },
      });
      const returnPicking = await tx.stockPicking.create({
        data: {
          id: 33n,
          name: 'RET-33',
          moveType: 'direct',
          returnId: picking.id,
          backorderId: picking.id,
          locationId: destination.id,
          locationDestId: source.id,
          pickingTypeId: type.id,
          companyId: null,
        },
      });
      expect(returnPicking.returnId).toBe(22n);
      expect(returnPicking.backorderId).toBe(22n);
      const move = await tx.stockMove.create({
        data: {
          id: 22n,
          productId: product.id,
          uomId: unit.id,
          locationId: source.id,
          locationDestId: destination.id,
          companyId: owner.defaultCompanyId,
          pickingId: picking.id,
          pickingTypeId: type.id,
          date: new Date('2026-12-01T00:00:00Z'),
          productUomQty: '-1.250000000000000000000000000001',
          quantity: '-0.5',
          procureMethod: 'make_to_stock',
        },
      });
      const destMove = await tx.stockMove.create({
        data: {
          id: 33n,
          productId: product.id,
          uomId: unit.id,
          locationId: destination.id,
          locationDestId: source.id,
          companyId: owner.defaultCompanyId,
          date: new Date('2026-12-01T00:00:00Z'),
          productUomQty: '1.25',
          procureMethod: 'make_to_stock',
        },
      });
      expect(move.productUomQty?.toString()).toBe('-1.250000000000000000000000000001');
      await tx.stockMoveMoveRel.create({
        data: { moveOrigId: move.id, moveDestId: destMove.id },
      });
      await tx.stockMoveMoveRel.create({
        data: { moveOrigId: destMove.id, moveDestId: move.id },
      });
      const line = await tx.stockMoveLine.create({
        data: {
          id: 22n,
          pickingId: picking.id,
          moveId: move.id,
          companyId: owner.defaultCompanyId,
          productId: product.id,
          uomId: unit.id,
          locationId: source.id,
          locationDestId: destination.id,
          quantityProductUom: '-2.5',
        },
      });
      const produced = await tx.stockMoveLine.create({
        data: {
          id: 33n,
          pickingId: picking.id,
          moveId: destMove.id,
          companyId: owner.defaultCompanyId,
          productId: product.id,
          uomId: unit.id,
          locationId: destination.id,
          locationDestId: source.id,
          quantityProductUom: '2.5',
        },
      });
      expect(line.quantityProductUom?.toString()).toBe('-2.5');
      await tx.stockMoveLineConsumeRel.create({
        data: { consumed: line.id, produced: produced.id },
      });
      const linkedOrigins = (
        await tx.stockMove.findUnique({
          where: { id: move.id },
          include: { originLinks: true },
        })
      )?.originLinks;
      expect(linkedOrigins?.map((link) => link.moveDestId)).toEqual([33n]);
      const linkedConsume = (
        await tx.stockMoveLine.findUnique({
          where: { id: line.id },
          include: { consumedLinks: true },
        })
      )?.consumedLinks;
      expect(linkedConsume?.map((link) => link.produced)).toEqual([33n]);
      await tx.stockMove.delete({ where: { id: move.id } });
      expect(await tx.stockMoveMoveRel.count()).toBe(0);
      expect((await tx.stockMoveLine.findUnique({ where: { id: line.id } }))?.moveId).toBeNull();
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});
