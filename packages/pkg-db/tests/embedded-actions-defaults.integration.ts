import { afterAll, beforeAll, expect, test } from 'bun:test';
import { testDatabaseUrl } from './test-database';
import { user } from './ui-test-helpers';

let prisma: typeof import('@odoo/pkg-db/client').prisma;
const rollback = new Error('roll back embedded/default metadata');
const parentRecordId = 9_007_199_254_740_993n;

beforeAll(async () => {
  process.env.DATABASE_URL = testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL);
  ({ prisma } = await import('@odoo/pkg-db/client'));
});

afterAll(async () => {
  await prisma?.$disconnect();
});

async function parentWindow(tx: import('@prisma/client').Prisma.TransactionClient) {
  const action = await tx.action.create({
    data: {
      name: { en_US: 'Parent' },
      type: 'ir.actions.act_window',
      bindingType: 'action',
      window: {
        create: {
          modelName: 'product.template',
          context: '{}',
          viewMode: 'form',
        },
      },
    },
    include: { window: true },
  });
  if (!action.window) throw new Error('Missing parent window');
  return action.window.actionId;
}

test('embedded actions retain canonical links, BigInt parent IDs, filters and default scopes', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const owner = await user(tx);
      const role = await tx.role.create({
        data: { name: { en_US: 'Reader' } },
      });
      const metadata = await tx.modelMetadata.create({
        data: {
          name: { en_US: 'Product' },
          technicalName: 'product.template',
          order: 'id',
        },
      });
      const field = await tx.modelFieldMetadata.create({
        data: {
          modelId: metadata.id,
          name: 'name',
          technicalModelName: metadata.technicalName,
          fieldDescription: { en_US: 'Name' },
          fieldType: 'char',
          state: 'base',
        },
      });
      const windowId = await parentWindow(tx);
      const target = await tx.action.create({
        data: {
          name: { en_US: 'Target' },
          type: 'ir.actions.act_url',
          bindingType: 'action',
          url: { create: { url: 'https://example.com', target: 'new' } },
        },
      });
      const embedded = await tx.embeddedAction.create({
        data: {
          name: { en_US: 'Open target' },
          parentActionId: windowId,
          parentRecordId,
          parentModelName: 'product.template',
          actionId: target.id,
          userId: owner.id,
          roles: { create: { roleId: role.id } },
          filters: {
            create: {
              name: 'Embedded filter',
              modelName: 'product.template',
              embeddedParentRecordId: parentRecordId,
            },
          },
        },
        include: { roles: true, filters: true },
      });
      const globalDefault = await tx.defaultValue.create({
        data: { fieldId: field.id, jsonValue: '{ "keep": true }' },
      });
      await tx.defaultValue.create({
        data: { fieldId: field.id, jsonValue: '{ "keep": true }' },
      });
      const userDefault = await tx.defaultValue.create({
        data: {
          fieldId: field.id,
          userId: owner.id,
          condition: 'active=1',
          jsonValue: '"user"',
        },
      });
      const companyDefault = await tx.defaultValue.create({
        data: {
          fieldId: field.id,
          companyId: owner.defaultCompanyId,
          jsonValue: '"company"',
        },
      });

      expect(embedded.parentActionId).toBe(windowId);
      expect(embedded.parentRecordId).toBe(parentRecordId);
      expect(embedded.actionId).toBe(target.id);
      expect(embedded.roles[0]?.roleId).toBe(role.id);
      expect(embedded.filters[0]?.embeddedActionId).toBe(embedded.id);
      expect(embedded.filters[0]?.embeddedParentRecordId).toBe(parentRecordId);
      expect(globalDefault.jsonValue).toBe('{ "keep": true }');
      expect(userDefault).toMatchObject({
        userId: owner.id,
        condition: 'active=1',
      });
      expect(companyDefault.companyId).toBe(owner.defaultCompanyId);
      expect(
        await tx.defaultValue.count({
          where: { fieldId: field.id, userId: null, companyId: null },
        }),
      ).toBe(2);

      await tx.modelFieldMetadata.delete({ where: { id: field.id } });
      expect(await tx.defaultValue.count({ where: { fieldId: field.id } })).toBe(0);
      await tx.actionWindow.delete({ where: { actionId: windowId } });
      expect(await tx.embeddedAction.count({ where: { id: embedded.id } })).toBe(0);
      expect(
        await tx.savedFilter.count({
          where: { embeddedActionId: embedded.id },
        }),
      ).toBe(0);
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('embedded actions preserve inert Python-method variants and user cascade', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const owner = await user(tx);
      const windowId = await parentWindow(tx);
      const embedded = await tx.embeddedAction.create({
        data: {
          name: { en_US: 'Method action' },
          parentActionId: windowId,
          parentModelName: 'product.template',
          pythonMethod: 'build_action',
          userId: owner.id,
        },
      });
      expect(embedded.actionId).toBeNull();
      expect(embedded.pythonMethod).toBe('build_action');
      await tx.user.delete({ where: { id: owner.id } });
      expect(await tx.embeddedAction.count({ where: { id: embedded.id } })).toBe(0);
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});
