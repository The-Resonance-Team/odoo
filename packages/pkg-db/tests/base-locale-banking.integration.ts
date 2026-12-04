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

function language() {
  const id = crypto.randomUUID();
  return {
    name: `Name ${id}`,
    code: `code_${id}`,
    isoCode: 'en_US',
    urlCode: `url_${id}`,
    direction: 'ltr',
    dateFormat: '%m/%d/%Y',
    timeFormat: '%H:%M:%S',
    weekStart: '7',
    grouping: '[3,0]',
    decimalPoint: '.',
    thousandsSeparator: ',',
    active: true,
  };
}

async function country(tx: Prisma.TransactionClient, code: string) {
  return tx.country.create({
    data: {
      code,
      name: { en_US: crypto.randomUUID() },
      postalRequirement: 'optional',
    },
  });
}

test('language stores locale formatting with a generated BigInt ID', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const data = language();
      const created = await tx.language.create({ data });
      expect(created.id).toBeGreaterThan(0n);
      expect(await tx.language.findUnique({ where: { id: created.id } })).toMatchObject(data);
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test.each(['name', 'code', 'urlCode'] as const)('language %s must be unique', async (field) => {
  await expect(
    prisma.$transaction(async (tx) => {
      const first = language();
      const second = { ...language(), [field]: first[field] };
      await tx.language.create({ data: first });
      await tx.language.create({ data: second });
    }),
  ).rejects.toMatchObject({ code: 'P2002' });
});

test('country group membership joins canonical countries and cascades on either side', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const first = await country(tx, 'Q1');
      const second = await country(tx, 'Q2');
      const group = await tx.countryGroup.create({
        data: { name: { en_US: 'Example group' }, code: crypto.randomUUID() },
      });
      await tx.countryGroupMember.createMany({
        data: [
          { countryId: first.id, groupId: group.id },
          { countryId: second.id, groupId: group.id },
        ],
      });
      const loaded = await tx.countryGroup.findUniqueOrThrow({
        where: { id: group.id },
        include: { countries: { include: { country: true } } },
      });
      expect(loaded.id).toBeGreaterThan(0n);
      expect(loaded.countries.map((member) => member.country.id)).toEqual(
        expect.arrayContaining([first.id, second.id]),
      );
      expect(loaded.countries).toHaveLength(2);
      await tx.country.delete({ where: { id: first.id } });
      expect(await tx.countryGroupMember.count({ where: { groupId: group.id } })).toBe(1);
      await tx.countryGroup.delete({ where: { id: group.id } });
      expect(await tx.countryGroupMember.count({ where: { countryId: second.id } })).toBe(0);
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('country group membership cannot be duplicated', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const record = await country(tx, 'Q3');
      const group = await tx.countryGroup.create({
        data: { name: { en_US: 'Group' } },
      });
      const data = { countryId: record.id, groupId: group.id };
      await tx.countryGroupMember.create({ data });
      await tx.countryGroupMember.create({ data });
    }),
  ).rejects.toMatchObject({ code: 'P2002' });
});

test('country group membership rejects a missing country', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const group = await tx.countryGroup.create({
        data: { name: { en_US: 'Group' } },
      });
      await tx.countryGroupMember.create({
        data: { groupId: group.id, countryId: 999_999_999n },
      });
    }),
  ).rejects.toMatchObject({ code: 'P2003' });
});

test('country group codes are unique when present', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const code = crypto.randomUUID();
      await tx.countryGroup.create({
        data: { name: { en_US: 'First' }, code },
      });
      await tx.countryGroup.create({
        data: { name: { en_US: 'Second' }, code },
      });
    }),
  ).rejects.toMatchObject({ code: 'P2002' });
});

test('partner bank accounts retain canonical partner and company references', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const location = await country(tx, 'Q4');
      const region = await tx.countryRegion.create({
        data: { countryId: location.id, name: 'Region', code: 'RG' },
      });
      const partner = await tx.partner.create({
        data: { name: 'Account holder' },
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
      const label = await tx.clearingLabel.create({
        data: { name: 'Routing', countryId: location.id },
      });
      const account = await tx.partnerBankAccount.create({
        data: {
          partnerId: partner.id,
          companyId: company.id,
          countryId: location.id,
          regionId: region.id,
          clearingLabelId: label.id,
          accountNumber: 'Test account 01',
          sanitizedAccountNumber: 'TESTACCOUNT01',
          bankBic: 'TESTBIC',
          clearingNumber: '123456',
          allowOutgoingPayment: false,
        },
        include: { partner: true, company: true, country: true, region: true },
      });
      expect(label.id).toBeGreaterThan(0n);
      expect(account.id).toBeGreaterThan(0n);
      expect(account.partner.id).toBe(partner.id);
      expect(account.company?.id).toBe(company.id);
      expect(account.country?.id).toBe(location.id);
      expect(account.region?.id).toBe(region.id);
      expect(account.sanitizedAccountNumber).toBe('TESTACCOUNT01');
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('deleting a location clears optional bank account and clearing label references', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const location = await country(tx, 'Q5');
      const region = await tx.countryRegion.create({
        data: { countryId: location.id, name: 'Region', code: 'RG' },
      });
      const partner = await tx.partner.create({
        data: { name: 'Account holder' },
      });
      const label = await tx.clearingLabel.create({
        data: { name: 'Routing', countryId: location.id },
      });
      const account = await tx.partnerBankAccount.create({
        data: {
          partnerId: partner.id,
          clearingLabelId: label.id,
          countryId: location.id,
          regionId: region.id,
          accountNumber: 'Test account 06',
        },
      });
      await tx.countryRegion.delete({ where: { id: region.id } });
      await tx.country.delete({ where: { id: location.id } });
      expect(
        await tx.partnerBankAccount.findUniqueOrThrow({
          where: { id: account.id },
        }),
      ).toMatchObject({ countryId: null, regionId: null });
      expect(
        (await tx.clearingLabel.findUniqueOrThrow({ where: { id: label.id } })).countryId,
      ).toBe(null);
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('a normalized bank account number is unique per partner', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const partner = await tx.partner.create({
        data: { name: 'Account holder' },
      });
      const label = await tx.clearingLabel.create({
        data: { name: 'Routing' },
      });
      const data = {
        partnerId: partner.id,
        clearingLabelId: label.id,
        accountNumber: 'Test account 02',
        sanitizedAccountNumber: 'TESTACCOUNT02',
      };
      await tx.partnerBankAccount.create({ data });
      await tx.partnerBankAccount.create({
        data: { ...data, accountNumber: 'Test account 03' },
      });
    }),
  ).rejects.toMatchObject({ code: 'P2002' });
});

test('nullable normalized bank numbers remain nullable and a partner deletion cascades', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const partner = await tx.partner.create({
        data: { name: 'Account holder' },
      });
      const label = await tx.clearingLabel.create({
        data: { name: 'Routing' },
      });
      const data = {
        partnerId: partner.id,
        clearingLabelId: label.id,
        accountNumber: 'Test account 04',
      };
      await tx.partnerBankAccount.create({ data });
      await tx.partnerBankAccount.create({ data });
      expect(await tx.partnerBankAccount.count({ where: { partnerId: partner.id } })).toBe(2);
      await tx.partner.delete({ where: { id: partner.id } });
      expect(
        await tx.partnerBankAccount.count({
          where: { clearingLabelId: label.id },
        }),
      ).toBe(0);
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('a clearing label in use cannot be deleted', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const partner = await tx.partner.create({
        data: { name: 'Account holder' },
      });
      const label = await tx.clearingLabel.create({
        data: { name: 'Routing' },
      });
      await tx.partnerBankAccount.create({
        data: {
          partnerId: partner.id,
          clearingLabelId: label.id,
          accountNumber: 'Test account 05',
        },
      });
      await tx.clearingLabel.delete({ where: { id: label.id } });
    }),
  ).rejects.toMatchObject({ code: 'P2003' });
});
