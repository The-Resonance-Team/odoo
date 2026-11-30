import { afterAll, beforeAll, expect, test } from 'bun:test';
import { testDatabaseUrl } from './test-database';

let prisma: typeof import('@odoo/pkg-db/client').prisma;
const rollback = new Error('roll back test data');

beforeAll(async () => {
  process.env.DATABASE_URL = testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL);
  ({ prisma } = await import('@odoo/pkg-db/client'));
});

afterAll(async () => {
  await prisma?.$disconnect();
});

async function product(tx: import('@prisma/client').Prisma.TransactionClient) {
  const unit = await tx.unitOfMeasure.create({
    data: { name: { en_US: 'Units' }, relativeFactor: '1' },
  });
  const template = await tx.productTemplate.create({
    data: {
      name: { en_US: 'Catalog product' },
      type: 'consu',
      serviceTracking: 'no',
      uom: { connect: { id: unit.id } },
      baseUnitCount: '1',
      listPrice: '12.5',
    },
  });
  const variant = await tx.productVariant.create({
    data: { templateId: template.id, baseUnitCount: '1', listPrice: '12.5' },
  });
  return { template, variant };
}

test('tags, supplier records, pricelists, and combos reference the canonical product identity', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const { template, variant } = await product(tx);
      const partner = await tx.partner.create({ data: { name: 'Vendor' } });
      const currency = await tx.currency.create({
        data: { code: crypto.randomUUID(), symbol: '$' },
      });
      const tag = await tx.productTag.create({
        data: { name: { en_US: 'Featured' } },
      });
      await tx.productTagTemplate.create({
        data: { tagId: tag.id, templateId: template.id },
      });
      await tx.productTagVariant.create({
        data: { tagId: tag.id, variantId: variant.id },
      });
      const supplier = await tx.productSupplierInfo.create({
        data: {
          partnerId: partner.id,
          templateId: template.id,
          variantId: variant.id,
          unitId: template.uomId,
          currencyId: currency.id,
          minQuantity: '2',
          delay: 3,
        },
      });
      const pricelist = await tx.productPricelist.create({
        data: { name: { en_US: 'Retail' }, currencyId: currency.id },
      });
      const item = await tx.productPricelistItem.create({
        data: {
          pricelistId: pricelist.id,
          templateId: template.id,
          variantId: variant.id,
          appliedOn: '0_product_variant',
          base: 'list_price',
          computePrice: 'fixed',
          fixedPrice: '9.99',
        },
      });
      const combo = await tx.productCombo.create({
        data: { name: { en_US: 'Combo' } },
      });
      await tx.productComboTemplate.create({
        data: { comboId: combo.id, templateId: template.id },
      });
      await tx.productComboItem.create({
        data: { comboId: combo.id, variantId: variant.id },
      });
      expect(supplier.id).toBeGreaterThan(0n);
      expect(item.id).toBeGreaterThan(0n);
      expect(combo.id).toBeGreaterThan(0n);
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});
