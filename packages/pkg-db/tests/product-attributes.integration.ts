import { afterAll, beforeAll, expect, test } from 'bun:test';
import type { Prisma } from '@prisma/client';
import { connectTestClient, disconnectTestClient } from './test-client';
import type { TestPrisma } from './test-client';

let prisma: TestPrisma;
const rollback = new Error('roll back test data');

beforeAll(async () => {
  prisma = connectTestClient();
});

afterAll(async () => {
  await disconnectTestClient(prisma);
});

async function catalog(tx: Prisma.TransactionClient) {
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
    },
  });
  const variant = await tx.productVariant.create({
    data: { templateId: template.id, baseUnitCount: '1' },
  });
  return { template, variant };
}

test('attribute values, template values, and variant combinations retain separate identities', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const { template, variant } = await catalog(tx);
      const attribute = await tx.productAttribute.create({
        data: {
          name: { en_US: 'Size' },
          createVariant: 'always',
          displayType: 'radio',
        },
      });
      const value = await tx.productAttributeValue.create({
        data: {
          attributeId: attribute.id,
          name: { en_US: 'Large' },
          defaultExtraPrice: 2.25,
        },
      });
      expect(value.defaultExtraPrice).toBe(2.25);
      const line = await tx.productTemplateAttributeLine.create({
        data: { templateId: template.id, attributeId: attribute.id },
      });
      await tx.productAttributeLineValue.create({
        data: { lineId: line.id, valueId: value.id },
      });
      const templateValue = await tx.productTemplateAttributeValue.create({
        data: {
          lineId: line.id,
          valueId: value.id,
          templateId: template.id,
          attributeId: attribute.id,
          priceExtra: '2.25',
        },
      });
      await tx.productVariantAttributeValue.create({
        data: { variantId: variant.id, valueId: templateValue.id },
      });
      expect(templateValue.id).toBeGreaterThan(0n);
      expect(
        await tx.productVariantAttributeValue.findUniqueOrThrow({
          where: {
            variantId_valueId: {
              variantId: variant.id,
              valueId: templateValue.id,
            },
          },
        }),
      ).toBeTruthy();
      throw rollback;
    }),
  ).rejects.toBe(rollback);
  await expect(
    prisma.$transaction(async (tx) => {
      const { template } = await catalog(tx);
      const attribute = await tx.productAttribute.create({
        data: {
          name: { en_US: 'Size' },
          createVariant: 'always',
          displayType: 'radio',
        },
      });
      await tx.productTemplateAttributeLine.create({
        data: { templateId: template.id, attributeId: attribute.id },
      });
      await tx.productAttribute.delete({ where: { id: attribute.id } });
    }),
  ).rejects.toMatchObject({ code: 'P2003' });
});

test('multi-display attributes must use the no-variant source check', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      await tx.productAttribute.create({
        data: {
          name: { en_US: 'Invalid' },
          createVariant: 'always',
          displayType: 'multi',
        },
      });
    }),
  ).rejects.toMatchObject({
    code: 'P2039',
    meta: {
      modelName: 'ProductAttribute',
      driverAdapterError: { cause: { originalCode: '23514' } },
    },
  });
  await expect(
    prisma.$transaction(async (tx) => {
      const attribute = await tx.productAttribute.create({
        data: {
          name: { en_US: 'Valid' },
          createVariant: 'no_variant',
          displayType: 'multi',
        },
      });
      expect(attribute.displayType).toBe('multi');
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});
