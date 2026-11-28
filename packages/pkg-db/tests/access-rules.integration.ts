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

test('access-rule metadata links canonical model and optional role identities', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const model = await tx.modelMetadata.create({
        data: {
          name: { en_US: 'Product' },
          technicalName: 'product.template',
          order: 'id',
        },
      });
      const role = await tx.role.create({
        data: { name: { en_US: 'Reader' } },
      });
      const rule = await tx.accessRule.create({
        data: {
          name: 'Product read permission',
          active: true,
          modelId: model.id,
          roleId: role.id,
          operation: 'r',
          domain: "[('active', '=', True)]",
          note: '<p>Synthetic metadata</p>',
        },
      });
      expect(rule.id).toBeGreaterThan(0n);
      expect(
        await tx.accessRule.findUniqueOrThrow({
          where: { id: rule.id },
          include: { model: true, role: true },
        }),
      ).toMatchObject({ model: { id: model.id }, role: { id: role.id } });
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('a global access restriction can omit a role', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const model = await tx.modelMetadata.create({
        data: {
          name: { en_US: 'Product' },
          technicalName: 'product.template',
          order: 'id',
        },
      });
      const rule = await tx.accessRule.create({
        data: {
          name: 'Global restriction',
          modelId: model.id,
          operation: 'rud',
        },
      });
      expect(rule.roleId).toBeNull();
      expect(rule.active).toBeNull();
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('model and role deletion cascade their access-rule metadata', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const model = await tx.modelMetadata.create({
        data: {
          name: { en_US: 'Product' },
          technicalName: 'product.template',
          order: 'id',
        },
      });
      const role = await tx.role.create({
        data: { name: { en_US: 'Reader' } },
      });
      const rule = await tx.accessRule.create({
        data: {
          name: 'Permission',
          modelId: model.id,
          roleId: role.id,
          operation: 'r',
        },
      });
      await tx.role.delete({ where: { id: role.id } });
      expect(await tx.accessRule.findUnique({ where: { id: rule.id } })).toBeNull();
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('a stored Python domain is inert metadata, not an evaluated permission', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const model = await tx.modelMetadata.create({
        data: {
          name: { en_US: 'Product' },
          technicalName: 'product.template',
          order: 'id',
        },
      });
      const domain = "[('raise_error_here', '=', True)]";
      const rule = await tx.accessRule.create({
        data: {
          name: 'Unconverted domain',
          modelId: model.id,
          operation: 'r',
          domain,
        },
      });
      expect(rule.domain).toBe(domain);
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});
