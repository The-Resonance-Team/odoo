import { afterAll, beforeAll, expect, test } from 'bun:test';
import type { Prisma } from '@prisma/client';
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
      listPrice: '12.5',
    },
  });
  const variant = await tx.productVariant.create({
    data: {
      templateId: template.id,
      baseUnitCount: '1',
      listPrice: '12.5',
      standardPriceByCompany: { '1': '10.25' },
    },
  });
  return { unit, template, variant };
}

test('a product template owns canonical variants and its default unit', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const { unit, template, variant } = await catalog(tx);
      expect(template.id).toBeGreaterThan(0n);
      expect(variant.id).toBeGreaterThan(0n);
      const loaded = await tx.productTemplate.findUniqueOrThrow({
        where: { id: template.id },
        include: { variants: true, uom: true },
      });
      expect(loaded.uom.id).toBe(unit.id);
      expect(loaded.variants.map((item) => item.id)).toEqual([variant.id]);
      expect(variant.standardPriceByCompany).toEqual({ '1': '10.25' });
      await tx.productTemplate.delete({ where: { id: template.id } });
      expect(await tx.productVariant.findUnique({ where: { id: variant.id } })).toBeNull();
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('a template requires a unit and a source-compatible numeric base count', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const unit = await tx.unitOfMeasure.create({
        data: { name: { en_US: 'Units' }, relativeFactor: '1' },
      });
      const data = {
        name: { en_US: 'Product' },
        type: 'consu',
        serviceTracking: 'no',
        baseUnitCount: '0.0000000001',
      };
      await expect(
        Promise.resolve(
          tx.productTemplate.create({
            data: {
              ...data,
              uom: { connect: { id: unit.id } },
            },
          }),
        ),
      ).resolves.toMatchObject({
        baseUnitCount: { toString: expect.any(Function) },
      });
      await expect(
        Promise.resolve(
          tx.productTemplate.create({
            data: data as unknown as Prisma.ProductTemplateCreateInput,
          }),
        ),
      ).rejects.toMatchObject({
        name: 'PrismaClientValidationError',
      });
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('a variant must belong to a template', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      await tx.productVariant.create({
        data: { templateId: 999_999_999n, baseUnitCount: '1' },
      });
    }),
  ).rejects.toMatchObject({ code: 'P2003' });
});

test('template and variant packaging units keep distinct canonical records', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const { unit, template, variant } = await catalog(tx);
      const packaging = await tx.unitOfMeasure.create({
        data: {
          name: { en_US: 'Pack' },
          relativeFactor: '6',
          relativeUnitId: unit.id,
        },
      });
      await tx.productTemplateUnit.create({
        data: { templateId: template.id, unitId: packaging.id },
      });
      const productUnit = await tx.productUnit.create({
        data: {
          variantId: variant.id,
          unitId: packaging.id,
          barcode: crypto.randomUUID(),
        },
      });
      expect(productUnit.id).toBeGreaterThan(0n);
      expect(
        await tx.productTemplateUnit.findUniqueOrThrow({
          where: {
            templateId_unitId: {
              templateId: template.id,
              unitId: packaging.id,
            },
          },
        }),
      ).toBeTruthy();
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('packaging barcode is unique and deleting a unit cascades packaging records', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const { unit, variant } = await catalog(tx);
      const packaging = await tx.unitOfMeasure.create({
        data: {
          name: { en_US: 'Pack' },
          relativeFactor: '6',
          relativeUnitId: unit.id,
        },
      });
      const barcode = crypto.randomUUID();
      await tx.productUnit.create({
        data: { variantId: variant.id, unitId: packaging.id, barcode },
      });
      await tx.productUnit.create({
        data: { variantId: variant.id, unitId: packaging.id, barcode },
      });
    }),
  ).rejects.toMatchObject({ code: 'P2002' });
  await expect(
    prisma.$transaction(async (tx) => {
      const { unit, template, variant } = await catalog(tx);
      const packaging = await tx.unitOfMeasure.create({
        data: {
          name: { en_US: 'Pack' },
          relativeFactor: '6',
          relativeUnitId: unit.id,
        },
      });
      await tx.productUnit.create({
        data: {
          variantId: variant.id,
          unitId: packaging.id,
          barcode: crypto.randomUUID(),
        },
      });
      await tx.productTemplateUnit.create({
        data: { templateId: template.id, unitId: packaging.id },
      });
      await tx.unitOfMeasure.delete({ where: { id: packaging.id } });
      expect(await tx.productUnit.count({ where: { variantId: variant.id } })).toBe(0);
      expect(
        await tx.productTemplateUnit.count({
          where: { templateId: template.id },
        }),
      ).toBe(0);
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('active variant combination uniqueness follows the source partial index', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const { template } = await catalog(tx);
      const data = {
        templateId: template.id,
        combinationIndices: '1,2',
        baseUnitCount: '1',
      };
      await tx.productVariant.create({ data: { ...data, active: true } });
      await tx.productVariant.create({ data: { ...data, active: true } });
    }),
  ).rejects.toMatchObject({ code: 'P2002' });
  await expect(
    prisma.$transaction(async (tx) => {
      const { template } = await catalog(tx);
      const data = {
        templateId: template.id,
        combinationIndices: '1,2',
        baseUnitCount: '1',
      };
      await tx.productVariant.create({ data: { ...data, active: true } });
      const archived = await tx.productVariant.create({
        data: { ...data, active: false },
      });
      expect(archived.id).toBeGreaterThan(0n);
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});
