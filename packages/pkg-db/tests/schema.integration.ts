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

async function createCompany(tx: Prisma.TransactionClient) {
  const id = crypto.randomUUID();
  const currency = await tx.currency.create({
    data: { code: id, symbol: '$' },
  });
  const partner = await tx.partner.create({
    data: { name: 'Company partner' },
  });
  const company = await tx.company.create({
    data: { name: id, partnerId: partner.id, currencyId: currency.id },
  });
  return { currency, partner, company };
}

test('a partner can identify a company, address, and multiple users', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const { partner, company } = await createCompany(tx);
      const address = await tx.partner.create({
        data: { type: 'invoice', parentId: partner.id },
      });
      const unknownType = await tx.partner.create({ data: { type: null } });
      const first = await tx.user.create({
        data: {
          login: crypto.randomUUID(),
          partnerId: partner.id,
          defaultCompanyId: company.id,
        },
      });
      const second = await tx.user.create({
        data: {
          login: crypto.randomUUID(),
          partnerId: partner.id,
          defaultCompanyId: company.id,
        },
      });
      await tx.userCompany.createMany({
        data: [
          { userId: first.id, companyId: company.id },
          { userId: second.id, companyId: company.id },
        ],
      });

      const result = await tx.partner.findUniqueOrThrow({
        where: { id: partner.id },
        include: { children: true, companies: true, users: true },
      });
      expect(result.children.map((child) => child.id)).toContain(address.id);
      expect(result.companies.map((item) => item.id)).toContain(company.id);
      expect(result.users.map((user) => user.id)).toEqual(
        expect.arrayContaining([first.id, second.id]),
      );
      expect(result.users).toHaveLength(2);
      expect(address.name).toBeNull();
      expect(unknownType.type).toBeNull();
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('a contact requires a name at the database boundary', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      await tx.partner.create({ data: { type: 'contact' } });
    }),
  ).rejects.toMatchObject({
    code: 'P2039',
    meta: {
      modelName: 'Partner',
      driverAdapterError: {
        cause: {
          originalCode: '23514',
        },
      },
    },
  });
});

test('one global currency rate is allowed per currency and date', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const { currency } = await createCompany(tx);
      const data = {
        currencyId: currency.id,
        effectiveDate: new Date('2026-11-28T00:00:00.000Z'),
        rate: '1.25',
      };
      await tx.currencyRate.create({ data });
      await tx.currencyRate.create({ data });
    }),
  ).rejects.toMatchObject({ code: 'P2002' });
});

test('global and company rates can coexist on the same date', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const { currency, company } = await createCompany(tx);
      const data = {
        currencyId: currency.id,
        effectiveDate: new Date('2026-11-28T00:00:00.000Z'),
        rate: '1.25',
      };
      await tx.currencyRate.create({ data });
      await tx.currencyRate.create({
        data: { ...data, companyId: company.id },
      });
      expect(await tx.currencyRate.count({ where: { currencyId: currency.id } })).toBe(2);
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('currency rates must be positive when present', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const { currency } = await createCompany(tx);
      await tx.currencyRate.create({
        data: {
          currencyId: currency.id,
          effectiveDate: new Date('2026-11-28T00:00:00.000Z'),
          rate: '-1',
        },
      });
    }),
  ).rejects.toMatchObject({
    code: 'P2039',
    meta: {
      modelName: 'CurrencyRate',
      driverAdapterError: {
        cause: {
          originalCode: '23514',
        },
      },
    },
  });
});

test('currency rounding must be positive when present', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      await tx.currency.create({
        data: { code: crypto.randomUUID(), symbol: '$', rounding: '0' },
      });
    }),
  ).rejects.toMatchObject({
    code: 'P2039',
    meta: {
      modelName: 'Currency',
      driverAdapterError: {
        cause: {
          originalCode: '23514',
        },
      },
    },
  });
});

test('a missing individual currency rate can be stored', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const { currency } = await createCompany(tx);
      const rate = await tx.currencyRate.create({
        data: {
          currencyId: currency.id,
          effectiveDate: new Date('2026-11-28T00:00:00.000Z'),
        },
      });
      expect(rate.rate).toBeNull();
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('roles can be assigned and imply another role', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const { partner, company } = await createCompany(tx);
      const user = await tx.user.create({
        data: {
          login: crypto.randomUUID(),
          partnerId: partner.id,
          defaultCompanyId: company.id,
        },
      });
      await tx.userCompany.create({
        data: { userId: user.id, companyId: company.id },
      });
      const member = await tx.role.create({
        data: { name: { en_US: 'Member' } },
      });
      const manager = await tx.role.create({
        data: { name: { en_US: 'Manager' } },
      });
      await tx.userRole.create({
        data: { userId: user.id, roleId: manager.id },
      });
      await tx.roleInheritance.create({
        data: { roleId: manager.id, impliedRoleId: member.id },
      });

      const result = await tx.user.findUniqueOrThrow({
        where: { id: user.id },
        include: {
          roles: { include: { role: { include: { implies: true } } } },
        },
      });
      expect(result.roles[0]?.role.implies[0]?.impliedRoleId).toBe(member.id);
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('partner classifications preserve hierarchy and delete behavior', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const industry = await tx.partnerIndustry.create({
        data: { name: { en_US: 'Trade' } },
      });
      const partner = await tx.partner.create({
        data: { name: 'Partner', industryId: industry.id },
      });
      const root = await tx.partnerCategory.create({
        data: { name: { en_US: 'Root' } },
      });
      const child = await tx.partnerCategory.create({
        data: { name: { en_US: 'Child' }, parentId: root.id },
      });
      const member = await tx.partnerCategoryMember.create({
        data: { categoryId: child.id, partnerId: partner.id },
        include: { category: true, partner: true },
      });
      expect(member.category.parentId).toBe(root.id);
      expect(member.partner.industryId).toBe(industry.id);

      await tx.partnerCategory.delete({ where: { id: root.id } });
      expect(await tx.partnerCategory.findUnique({ where: { id: child.id } })).toBeNull();
      expect(
        await tx.partnerCategoryMember.count({
          where: { partnerId: partner.id },
        }),
      ).toBe(0);
      await tx.partnerIndustry.delete({ where: { id: industry.id } });
      expect(
        (await tx.partner.findUniqueOrThrow({ where: { id: partner.id } })).industryId,
      ).toBeNull();
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('a partner cannot be assigned the same category twice', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const partner = await tx.partner.create({ data: { name: 'Partner' } });
      const category = await tx.partnerCategory.create({
        data: { name: { en_US: 'Tag' } },
      });
      const data = { partnerId: partner.id, categoryId: category.id };
      await tx.partnerCategoryMember.create({ data });
      await tx.partnerCategoryMember.create({ data });
    }),
  ).rejects.toMatchObject({ code: 'P2002' });
});
