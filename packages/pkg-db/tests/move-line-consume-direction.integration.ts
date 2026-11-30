import { afterAll, beforeAll, expect, test } from 'bun:test';
import { allowExplicitIds } from './explicit-ids';
import { testDatabaseUrl } from './test-database';
import { user } from './ui-test-helpers';

let prisma: typeof import('@odoo/pkg-db/client').prisma;
const rollback = new Error('roll back direction regression');

beforeAll(async () => {
  process.env.DATABASE_URL = testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL);
  ({ prisma } = await import('@odoo/pkg-db/client'));
});

afterAll(async () => {
  await prisma?.$disconnect();
});

test('one-way consume link follows Odoo physical direction', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      await allowExplicitIds(tx, ['StockMoveLine']);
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
      const product = await tx.productVariant.create({
        data: { templateId: template.id, baseUnitCount: '1', listPrice: '1' },
      });
      const source = await tx.stockLocation.create({
        data: {
          name: 'Direction source',
          usage: 'internal',
          companyId: owner.defaultCompanyId,
        },
      });
      const destination = await tx.stockLocation.create({
        data: {
          name: 'Direction dest',
          usage: 'customer',
          companyId: owner.defaultCompanyId,
        },
      });
      const base = {
        companyId: owner.defaultCompanyId,
        productId: product.id,
        uomId: unit.id,
        locationId: source.id,
        locationDestId: destination.id,
      };
      const consumed = await tx.stockMoveLine.create({
        data: { ...base, id: 11n, quantity: '1' },
      });
      const produced = await tx.stockMoveLine.create({
        data: { ...base, id: 22n, quantity: '2' },
      });
      expect(consumed.id).toBe(11n);
      expect(produced.id).toBe(22n);

      // Semantic target API: produced is the finished line, consumed the raw one.
      await tx.stockMoveLineConsumeRel.create({
        data: { produced: produced.id, consumed: consumed.id },
      });
      const physical = await tx.$queryRaw<
        Array<{ consume_line_id: bigint; produce_line_id: bigint }>
      >`
        SELECT consume_line_id, produce_line_id FROM "StockMoveLineConsumeRel"
        WHERE consume_line_id = 22 OR produce_line_id = 11
      `;
      // Odoo source: consume_line_id holds the produced line; produce_line_id
      // holds the consumed line.
      expect(physical).toEqual([{ consume_line_id: 22n, produce_line_id: 11n }]);
      const viaProduced = await tx.stockMoveLine.findUnique({
        where: { id: produced.id },
        include: { producedLinks: { include: { consumedLine: true } } },
      });
      expect(viaProduced?.producedLinks.map((link) => link.consumed)).toEqual([11n]);
      expect(viaProduced?.producedLinks[0]?.consumedLine.id).toBe(11n);
      const viaConsumed = await tx.stockMoveLine.findUnique({
        where: { id: consumed.id },
        include: { consumedLinks: { include: { producedLine: true } } },
      });
      expect(viaConsumed?.consumedLinks.map((link) => link.produced)).toEqual([22n]);
      expect(viaConsumed?.consumedLinks[0]?.producedLine.id).toBe(22n);
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});
