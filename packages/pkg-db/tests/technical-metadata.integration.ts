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

test('model and field metadata preserves model-scoped field uniqueness', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const model = await tx.modelMetadata.create({
        data: {
          name: { en_US: 'Catalog product' },
          technicalName: 'product.template',
          order: 'id',
          state: 'base',
        },
      });
      const field = await tx.modelFieldMetadata.create({
        data: {
          modelId: model.id,
          name: 'name',
          technicalModelName: model.technicalName,
          fieldDescription: { en_US: 'Name' },
          fieldType: 'char',
          state: 'base',
          stored: true,
        },
      });
      expect(model.id).toBeGreaterThan(0n);
      expect(field.id).toBeGreaterThan(0n);
      expect(
        await tx.modelMetadata.findUniqueOrThrow({
          where: { id: model.id },
          include: { fields: true },
        }),
      ).toMatchObject({ fields: [{ id: field.id }] });
      throw rollback;
    }),
  ).rejects.toBe(rollback);
  await expect(
    prisma.$transaction(async (tx) => {
      const model = await tx.modelMetadata.create({
        data: {
          name: { en_US: 'Model' },
          technicalName: 'test.model',
          order: 'id',
        },
      });
      const data = {
        modelId: model.id,
        name: 'name',
        technicalModelName: model.technicalName,
        fieldDescription: { en_US: 'Name' },
        fieldType: 'char',
        state: 'base',
      };
      await tx.modelFieldMetadata.create({ data });
      await tx.modelFieldMetadata.create({ data });
    }),
  ).rejects.toMatchObject({ code: 'P2002' });
});

test('field selections retain translated labels and unique field values', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const model = await tx.modelMetadata.create({
        data: {
          name: { en_US: 'Model' },
          technicalName: 'test.selection',
          order: 'id',
        },
      });
      const field = await tx.modelFieldMetadata.create({
        data: {
          modelId: model.id,
          name: 'state',
          technicalModelName: model.technicalName,
          fieldDescription: { en_US: 'State' },
          fieldType: 'selection',
          state: 'base',
        },
      });
      const selection = await tx.modelFieldSelection.create({
        data: {
          fieldId: field.id,
          value: 'draft',
          name: { en_US: 'Draft' },
          sequence: 1,
        },
      });
      expect(selection.id).toBeGreaterThan(0n);
      expect(selection.name).toEqual({ en_US: 'Draft' });
      throw rollback;
    }),
  ).rejects.toBe(rollback);
  await expect(
    prisma.$transaction(async (tx) => {
      const model = await tx.modelMetadata.create({
        data: {
          name: { en_US: 'Model' },
          technicalName: 'test.selection.duplicate',
          order: 'id',
        },
      });
      const field = await tx.modelFieldMetadata.create({
        data: {
          modelId: model.id,
          name: 'state',
          technicalModelName: model.technicalName,
          fieldDescription: { en_US: 'State' },
          fieldType: 'selection',
          state: 'base',
        },
      });
      const data = {
        fieldId: field.id,
        value: 'draft',
        name: { en_US: 'Draft' },
      };
      await tx.modelFieldSelection.create({ data });
      await tx.modelFieldSelection.create({ data });
    }),
  ).rejects.toMatchObject({ code: 'P2002' });
});

test('extension and delegation inheritance retain canonical model and field references', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const parent = await tx.modelMetadata.create({
        data: {
          name: { en_US: 'Partner' },
          technicalName: 'res.partner',
          order: 'id',
        },
      });
      const child = await tx.modelMetadata.create({
        data: {
          name: { en_US: 'User' },
          technicalName: 'res.users',
          order: 'id',
        },
      });
      const partnerField = await tx.modelFieldMetadata.create({
        data: {
          modelId: parent.id,
          name: 'id',
          technicalModelName: parent.technicalName,
          fieldDescription: { en_US: 'ID' },
          fieldType: 'integer',
          state: 'base',
        },
      });
      const inherited = await tx.modelInheritance.create({
        data: {
          modelId: child.id,
          parentId: parent.id,
          parentFieldId: partnerField.id,
        },
      });
      expect(inherited.id).toBeGreaterThan(0n);
      expect(
        await tx.modelInheritance.findUniqueOrThrow({
          where: {
            modelId_parentId: { modelId: child.id, parentId: parent.id },
          },
          include: { parent: true, parentField: true },
        }),
      ).toMatchObject({
        parent: { id: parent.id },
        parentField: { id: partnerField.id },
      });
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('field role links do not grant permissions by storage alone', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const model = await tx.modelMetadata.create({
        data: {
          name: { en_US: 'Model' },
          technicalName: 'test.roles',
          order: 'id',
        },
      });
      const field = await tx.modelFieldMetadata.create({
        data: {
          modelId: model.id,
          name: 'name',
          technicalModelName: model.technicalName,
          fieldDescription: { en_US: 'Name' },
          fieldType: 'char',
          state: 'base',
        },
      });
      const role = await tx.role.create({
        data: { name: { en_US: 'Reader' } },
      });
      const link = await tx.modelFieldRole.create({
        data: { fieldId: field.id, roleId: role.id },
      });
      expect(link.fieldId).toBe(field.id);
      expect(link.roleId).toBe(role.id);
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('source size and manual-name checks are enforced in PostgreSQL', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const model = await tx.modelMetadata.create({
        data: {
          name: { en_US: 'Model' },
          technicalName: 'test.checks',
          order: 'id',
        },
      });
      await tx.modelFieldMetadata.create({
        data: {
          modelId: model.id,
          name: 'name',
          technicalModelName: model.technicalName,
          fieldDescription: { en_US: 'Name' },
          fieldType: 'char',
          state: 'base',
          size: -1,
        },
      });
    }),
  ).rejects.toMatchObject({ code: 'P2039' });
  await expect(
    prisma.$transaction(async (tx) => {
      const model = await tx.modelMetadata.create({
        data: {
          name: { en_US: 'Model' },
          technicalName: 'test.manual',
          order: 'id',
        },
      });
      await tx.modelFieldMetadata.create({
        data: {
          modelId: model.id,
          name: 'custom',
          technicalModelName: model.technicalName,
          fieldDescription: { en_US: 'Custom' },
          fieldType: 'char',
          state: 'manual',
        },
      });
    }),
  ).rejects.toMatchObject({ code: 'P2039' });
});
