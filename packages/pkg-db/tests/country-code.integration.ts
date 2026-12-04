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

test('the country code check accepts the Odoo SQL expression through Prisma', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const country = await tx.country.create({
        data: {
          code: '1@',
          name: { en_US: crypto.randomUUID() },
          postalRequirement: 'optional',
          phoneCode: 123,
        },
      });
      expect(country.phoneCode).toBe(123);
      expect(country.postalRequirement).toBe('optional');
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test.each(['a1', 'A'])('a country code must be uppercase and two characters: %s', async (code) => {
  await expect(
    prisma.$transaction(async (tx) => {
      await tx.country.create({
        data: {
          code,
          name: { en_US: crypto.randomUUID() },
          postalRequirement: 'optional',
        },
      });
    }),
  ).rejects.toMatchObject({
    code: 'P2039',
    meta: {
      modelName: 'Country',
      driverAdapterError: { cause: { originalCode: '23514' } },
    },
  });
});
