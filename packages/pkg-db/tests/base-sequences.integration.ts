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

test('record sequence metadata retains canonical company and date-range identities', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const partner = await tx.partner.create({
        data: { name: 'Company partner' },
      });
      const currency = await tx.currency.create({
        data: { code: crypto.randomUUID(), symbol: '$' },
      });
      const company = await tx.company.create({
        data: {
          name: crypto.randomUUID(),
          partnerId: partner.id,
          currencyId: currency.id,
        },
      });
      const sequence = await tx.recordSequence.create({
        data: {
          name: 'Product sequence',
          code: 'product.sequence',
          implementation: 'standard',
          companyId: company.id,
          numberNext: 1,
          numberIncrement: 1,
          padding: 5,
          useDateRange: true,
        },
      });
      const range = await tx.recordSequenceDateRange.create({
        data: {
          sequenceId: sequence.id,
          dateFrom: new Date('2026-01-01T00:00:00Z'),
          dateTo: new Date('2026-12-31T00:00:00Z'),
          numberNext: 1,
        },
      });
      expect(sequence.id).toBeGreaterThan(0n);
      expect(range.id).toBeGreaterThan(0n);
      expect(range.numberNext).toBe(1);
      await tx.recordSequence.delete({ where: { id: sequence.id } });
      expect(
        await tx.recordSequenceDateRange.findUnique({
          where: { id: range.id },
        }),
      ).toBeNull();
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('sequence date ranges are unique per sequence and dates', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const sequence = await tx.recordSequence.create({
        data: {
          name: 'Sequence',
          implementation: 'no_gap',
          numberNext: 1,
          numberIncrement: 1,
          padding: 0,
        },
      });
      const data = {
        sequenceId: sequence.id,
        dateFrom: new Date('2026-01-01T00:00:00Z'),
        dateTo: new Date('2026-12-31T00:00:00Z'),
        numberNext: 1,
      };
      await tx.recordSequenceDateRange.create({ data });
      await tx.recordSequenceDateRange.create({ data });
    }),
  ).rejects.toMatchObject({ code: 'P2002' });
});

test('partner product pricelists retain canonical partner, company and pricelist identities', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const partner = await tx.partner.create({ data: { name: 'Customer' } });
      const companyPartner = await tx.partner.create({
        data: { name: 'Company partner' },
      });
      const currency = await tx.currency.create({
        data: { code: crypto.randomUUID(), symbol: '$' },
      });
      const company = await tx.company.create({
        data: {
          name: crypto.randomUUID(),
          partnerId: companyPartner.id,
          currencyId: currency.id,
        },
      });
      const pricelist = await tx.productPricelist.create({
        data: {
          name: { en_US: 'Retail' },
          currencyId: currency.id,
          companyId: company.id,
        },
      });
      const assignment = await tx.partnerProductPricelist.create({
        data: {
          partnerId: partner.id,
          companyId: company.id,
          pricelistId: pricelist.id,
        },
      });
      expect(assignment.id).toBeGreaterThan(0n);
      expect(
        await tx.partnerProductPricelist.findUniqueOrThrow({
          where: { id: assignment.id },
          include: { partner: true, company: true, pricelist: true },
        }),
      ).toMatchObject({
        partner: { id: partner.id },
        company: { id: company.id },
        pricelist: { id: pricelist.id },
      });
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('partner product pricelist scope is unique and pricelist deletion clears the optional link', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const partner = await tx.partner.create({ data: { name: 'Customer' } });
      const companyPartner = await tx.partner.create({
        data: { name: 'Company partner' },
      });
      const currency = await tx.currency.create({
        data: { code: crypto.randomUUID(), symbol: '$' },
      });
      const company = await tx.company.create({
        data: {
          name: crypto.randomUUID(),
          partnerId: companyPartner.id,
          currencyId: currency.id,
        },
      });
      const pricelist = await tx.productPricelist.create({
        data: { name: { en_US: 'Retail' }, currencyId: currency.id },
      });
      const data = {
        partnerId: partner.id,
        companyId: company.id,
        pricelistId: pricelist.id,
      };
      await tx.partnerProductPricelist.create({ data });
      await expect(
        Promise.resolve(tx.partnerProductPricelist.create({ data })),
      ).rejects.toMatchObject({
        code: 'P2002',
      });
      throw rollback;
    }),
  ).rejects.toBe(rollback);
  await expect(
    prisma.$transaction(async (tx) => {
      const partner = await tx.partner.create({ data: { name: 'Customer' } });
      const companyPartner = await tx.partner.create({
        data: { name: 'Company partner' },
      });
      const currency = await tx.currency.create({
        data: { code: crypto.randomUUID(), symbol: '$' },
      });
      const company = await tx.company.create({
        data: {
          name: crypto.randomUUID(),
          partnerId: companyPartner.id,
          currencyId: currency.id,
        },
      });
      const pricelist = await tx.productPricelist.create({
        data: { name: { en_US: 'Retail' }, currencyId: currency.id },
      });
      const assignment = await tx.partnerProductPricelist.create({
        data: {
          partnerId: partner.id,
          companyId: company.id,
          pricelistId: pricelist.id,
        },
      });
      await tx.productPricelist.delete({ where: { id: pricelist.id } });
      expect(
        (
          await tx.partnerProductPricelist.findUniqueOrThrow({
            where: { id: assignment.id },
          })
        ).pricelistId,
      ).toBeNull();
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});
