import { afterAll, beforeAll, expect, test } from 'bun:test';
import { testDatabaseUrl } from './test-database';

let prisma: typeof import('@odoo/pkg-db/client').prisma;
const rollback = new Error('roll back test data');
const targetRecordId = 9_007_199_254_740_993n;

beforeAll(async () => {
  process.env.DATABASE_URL = testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL);
  ({ prisma } = await import('@odoo/pkg-db/client'));
});

afterAll(async () => {
  await prisma?.$disconnect();
});

async function model(
  tx: import('@prisma/client').Prisma.TransactionClient,
  name = 'product.template',
) {
  return tx.modelMetadata.create({
    data: { name: { en_US: name }, technicalName: name, order: 'id' },
  });
}

test('canonical actions keep one identity across window, URL, client, server and report facets', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const metadata = await model(tx);
      const windowAction = await tx.action.create({
        data: {
          name: { en_US: 'Products' },
          type: 'ir.actions.act_window',
          bindingType: 'action',
          bindingModelId: metadata.id,
          window: {
            create: {
              modelName: metadata.technicalName,
              context: '{}',
              recordId: targetRecordId,
              viewMode: 'list,form',
            },
          },
        },
        include: { window: true },
      });
      const urlAction = await tx.action.create({
        data: {
          name: { en_US: 'Docs' },
          type: 'ir.actions.act_url',
          bindingType: 'action',
          url: { create: { url: 'https://example.com', target: 'new' } },
        },
        include: { url: true },
      });
      const clientAction = await tx.action.create({
        data: {
          name: { en_US: 'Client' },
          type: 'ir.actions.client',
          bindingType: 'action',
          client: {
            create: {
              tag: 'example',
              context: '{}',
              paramsStore: '{"safe":true}',
            },
          },
        },
        include: { client: true },
      });
      const serverAction = await tx.action.create({
        data: {
          name: { en_US: 'Server' },
          type: 'ir.actions.server',
          bindingType: 'action',
          server: {
            create: {
              modelId: metadata.id,
              usage: 'ir_actions_server',
              state: 'code',
              code: 'raise RuntimeError()',
            },
          },
        },
        include: { server: true },
      });
      const reportAction = await tx.action.create({
        data: {
          name: { en_US: 'Report' },
          type: 'ir.actions.report',
          bindingType: 'report',
          report: {
            create: {
              modelName: metadata.technicalName,
              reportType: 'qweb-pdf',
              reportName: 'example.report',
            },
          },
        },
        include: { report: true },
      });
      const actions = [windowAction, urlAction, clientAction, serverAction, reportAction];
      expect(new Set(actions.map((action) => action.id)).size).toBe(5);
      expect(actions.every((action) => action.id > 0n)).toBe(true);
      expect(windowAction.window?.actionId).toBe(windowAction.id);
      expect(windowAction.window?.recordId).toBe(targetRecordId);
      expect(urlAction.url?.actionId).toBe(urlAction.id);
      expect(clientAction.client?.actionId).toBe(clientAction.id);
      expect(serverAction.server?.actionId).toBe(serverAction.id);
      expect(reportAction.report?.actionId).toBe(reportAction.id);
      expect(serverAction.server?.code).toBe('raise RuntimeError()');
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('window actions retain unique view modes and canonical role links', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const metadata = await model(tx);
      const role = await tx.role.create({
        data: { name: { en_US: 'Reader' } },
      });
      const action = await tx.action.create({
        data: {
          name: { en_US: 'Products' },
          type: 'ir.actions.act_window',
          bindingType: 'action',
          window: {
            create: {
              modelName: metadata.technicalName,
              context: '{}',
              viewMode: 'list,form',
              viewModes: {
                create: [
                  { viewMode: 'list', sequence: 1 },
                  { viewMode: 'form', sequence: 2 },
                ],
              },
              roles: { create: { roleId: role.id } },
            },
          },
        },
        include: { window: { include: { viewModes: true, roles: true } } },
      });
      const unlinked = await tx.actionWindowView.create({
        data: { actionId: null, viewMode: 'form' },
      });
      expect(unlinked.actionId).toBeNull();
      expect(action.window?.viewModes.map(({ actionId }) => actionId)).toEqual([
        action.window?.actionId ?? null,
        action.window?.actionId ?? null,
      ]);
      expect(action.window?.viewModes).toHaveLength(2);
      expect(action.window?.roles[0]?.roleId).toBe(role.id);
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('server action metadata stays inert and retains model, field and sequence links', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const metadata = await model(tx);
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
      const sequence = await tx.recordSequence.create({
        data: {
          name: 'Sequence',
          implementation: 'standard',
          numberNext: 1,
          numberIncrement: 1,
          padding: 0,
        },
      });
      const action = await tx.action.create({
        data: {
          name: { en_US: 'Server' },
          type: 'ir.actions.server',
          bindingType: 'action',
          server: {
            create: {
              modelId: metadata.id,
              usage: 'ir_actions_server',
              state: 'object_write',
              updateFieldId: field.id,
              sequenceId: sequence.id,
              value: 'unknown_variable()',
            },
          },
        },
        include: {
          server: { include: { updateField: true, recordSequence: true } },
        },
      });
      expect(action.server?.value).toBe('unknown_variable()');
      expect(action.server?.updateField?.id).toBe(field.id);
      expect(action.server?.recordSequence?.id).toBe(sequence.id);
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('a subtype cannot reference a missing canonical action', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      await tx.actionUrl.create({
        data: {
          action: { connect: { id: 999_999_999n } },
          url: 'https://example.com',
          target: 'new',
        },
      });
    }),
  ).rejects.toMatchObject({ name: 'PrismaClientKnownRequestError' });
});

test('known subtype cardinality and type matching remain application/import invariants', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const action = await tx.action.create({
        data: {
          name: { en_US: 'Unknown' },
          type: 'future.action',
          bindingType: 'action',
        },
      });
      expect(action.id).toBeGreaterThan(0n);
      await tx.actionUrl.create({
        data: {
          action: { connect: { id: action.id } },
          url: 'https://example.com',
          target: 'new',
        },
      });
      await tx.actionClient.create({
        data: {
          action: { connect: { id: action.id } },
          tag: 'example',
          context: '{}',
        },
      });
      const loaded = await tx.action.findUniqueOrThrow({
        where: { id: action.id },
        include: { url: true, client: true },
      });
      expect(loaded.type).toBe('future.action');
      expect(loaded.url).toBeTruthy();
      expect(loaded.client).toBeTruthy();
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('deleting a canonical action cascades its facet and dependent metadata', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const metadata = await model(tx);
      const action = await tx.action.create({
        data: {
          name: { en_US: 'Server' },
          type: 'ir.actions.server',
          bindingType: 'action',
          server: {
            create: {
              modelId: metadata.id,
              usage: 'ir_actions_server',
              state: 'code',
              code: 'pass',
              history: { create: [{ code: 'pass' }] },
            },
          },
        },
      });
      await tx.action.delete({ where: { id: action.id } });
      expect(await tx.actionServer.findUnique({ where: { actionId: action.id } })).toBeNull();
      expect(await tx.actionServerHistory.count()).toBe(0);
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});
