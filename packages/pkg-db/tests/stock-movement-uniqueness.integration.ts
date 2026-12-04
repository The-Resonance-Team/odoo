import { afterAll, beforeAll, expect, test } from 'bun:test';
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
test('picking name uniqueness keeps NULL company distinct and delete rules match source', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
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
      const source = await tx.stockLocation.create({
        data: { name: 'A', usage: 'internal' },
      });
      const dest = await tx.stockLocation.create({
        data: { name: 'B', usage: 'customer' },
      });
      const type = await tx.stockPickingType.create({
        data: {
          name: { en_US: 'T' },
          code: 'T',
          moveType: 'direct',
          createBackorder: 'never',
          reservationMethod: 'at_confirm',
          companyId: owner.defaultCompanyId,
          defaultLocationSrcId: source.id,
          defaultLocationDestId: dest.id,
        },
      });
      await tx.stockPicking.create({
        data: {
          name: 'DUP',
          moveType: 'direct',
          locationId: source.id,
          locationDestId: dest.id,
          pickingTypeId: type.id,
          companyId: null,
        },
      });
      await tx.stockPicking.create({
        data: {
          name: 'DUP',
          moveType: 'direct',
          locationId: source.id,
          locationDestId: dest.id,
          pickingTypeId: type.id,
          companyId: null,
        },
      });
      expect(await tx.stockPicking.count({ where: { name: 'DUP' } })).toBe(2);
      await tx.stockPicking.create({
        data: {
          name: 'DUP',
          moveType: 'direct',
          locationId: source.id,
          locationDestId: dest.id,
          pickingTypeId: type.id,
          companyId: owner.defaultCompanyId,
        },
      });
      await tx.productVariant.create({
        data: { templateId: template.id, baseUnitCount: '1', listPrice: '1' },
      });
      throw rollback;
    }),
  ).rejects.toBe(rollback);

  await expect(
    prisma.$transaction(async (tx) => {
      const owner = await user(tx);
      const source = await tx.stockLocation.create({
        data: { name: 'A', usage: 'internal' },
      });
      const dest = await tx.stockLocation.create({
        data: { name: 'B', usage: 'customer' },
      });
      const type = await tx.stockPickingType.create({
        data: {
          name: { en_US: 'T' },
          code: 'T',
          moveType: 'direct',
          createBackorder: 'never',
          reservationMethod: 'at_confirm',
          companyId: owner.defaultCompanyId,
          defaultLocationSrcId: source.id,
          defaultLocationDestId: dest.id,
        },
      });
      await tx.stockPicking.create({
        data: {
          name: 'DUP',
          moveType: 'direct',
          locationId: source.id,
          locationDestId: dest.id,
          pickingTypeId: type.id,
          companyId: owner.defaultCompanyId,
        },
      });
      await tx.stockPicking.create({
        data: {
          name: 'DUP',
          moveType: 'direct',
          locationId: source.id,
          locationDestId: dest.id,
          pickingTypeId: type.id,
          companyId: owner.defaultCompanyId,
        },
      });
    }),
  ).rejects.toMatchObject({ code: 'P2002' });
});
