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

test('external identifiers are unique by module and name and can target nullable records', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const created = await tx.externalIdentifier.create({
        data: {
          module: 'product',
          name: 'product_template',
          modelName: 'product.template',
        },
      });
      expect(created.id).toBeGreaterThan(0n);
      expect(created.recordId).toBeNull();
      throw rollback;
    }),
  ).rejects.toBe(rollback);
  await expect(
    prisma.$transaction(async (tx) => {
      await tx.externalIdentifier.create({
        data: { module: 'test', name: 'invalid name', modelName: 'test.model' },
      });
    }),
  ).rejects.toMatchObject({
    code: 'P2039',
    meta: { driverAdapterError: { cause: { originalCode: '23514' } } },
  });
  await expect(
    prisma.$transaction(async (tx) => {
      const data = {
        module: 'test',
        name: 'duplicate',
        modelName: 'test.model',
      };
      await tx.externalIdentifier.create({ data });
      await tx.externalIdentifier.create({ data });
    }),
  ).rejects.toMatchObject({ code: 'P2002' });
});

test('configuration parameters retain stringified nullable values and unique keys', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const created = await tx.configurationParameter.create({
        data: { key: 'test.key', value: null },
      });
      expect(created.id).toBeGreaterThan(0n);
      expect(created.value).toBeNull();
      throw rollback;
    }),
  ).rejects.toBe(rollback);
  await expect(
    prisma.$transaction(async (tx) => {
      await tx.configurationParameter.create({
        data: { key: 'test.duplicate', value: '1' },
      });
      await tx.configurationParameter.create({
        data: { key: 'test.duplicate', value: '2' },
      });
    }),
  ).rejects.toMatchObject({ code: 'P2002' });
});
