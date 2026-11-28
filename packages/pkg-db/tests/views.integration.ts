import { afterAll, beforeAll, expect, test } from 'bun:test';
import { testDatabaseUrl } from './test-database';
import { user } from './ui-test-helpers';

let prisma: typeof import('@odoo/pkg-db/client').prisma;
const rollback = new Error('roll back UI metadata');

beforeAll(async () => {
  process.env.DATABASE_URL = testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL);
  ({ prisma } = await import('@odoo/pkg-db/client'));
});

afterAll(async () => {
  await prisma?.$disconnect();
});

test('view metadata links inert action views, customizations, roles and paper formats', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const owner = await user(tx);
      const role = await tx.role.create({
        data: { name: { en_US: 'Reader' } },
      });
      const primary = await tx.view.create({
        data: {
          name: 'Product form',
          modelName: 'product.template',
          type: 'form',
          archDb: { en_US: '<form><field name="name"/></form>' },
          roles: { create: { roleId: role.id } },
        },
        include: { roles: true },
      });
      const search = await tx.view.create({
        data: {
          name: 'Product search',
          modelName: 'product.template',
          type: 'search',
          key: 'product.search',
        },
      });
      const extension = await tx.view.create({
        data: {
          name: 'Product extension',
          modelName: 'product.template',
          mode: 'extension',
          inheritId: primary.id,
        },
      });
      const custom = await tx.viewCustom.create({
        data: {
          viewId: primary.id,
          userId: owner.id,
          arch: '<form><field name="name"/></form>',
        },
      });
      const paperFormat = await tx.reportPaperFormat.create({
        data: { name: 'A4', format: 'A4', orientation: 'Portrait', dpi: 90 },
      });
      const windowAction = await tx.action.create({
        data: {
          name: { en_US: 'Products' },
          type: 'ir.actions.act_window',
          bindingType: 'action',
          window: {
            create: {
              modelName: 'product.template',
              context: '{}',
              viewMode: 'list,form',
              view: { connect: { id: primary.id } },
              searchView: { connect: { id: search.id } },
              viewModes: {
                create: [{ viewMode: 'list', view: { connect: { id: primary.id } } }],
              },
            },
          },
        },
        include: {
          window: {
            include: { view: true, searchView: true, viewModes: true },
          },
        },
      });
      const reportAction = await tx.action.create({
        data: {
          name: { en_US: 'Product report' },
          type: 'ir.actions.report',
          bindingType: 'report',
          report: {
            create: {
              modelName: 'product.template',
              reportType: 'qweb-pdf',
              reportName: 'product.report',
              paperFormat: { connect: { id: paperFormat.id } },
            },
          },
        },
        include: { report: true },
      });

      expect(primary.id).toBeGreaterThan(0n);
      expect(primary.roles[0]?.roleId).toBe(role.id);
      expect(extension.inheritId).toBe(primary.id);
      expect(custom.userId).toBe(owner.id);
      expect(windowAction.window?.viewId).toBe(primary.id);
      expect(windowAction.window?.searchViewId).toBe(search.id);
      expect(windowAction.window?.viewModes[0]?.viewId).toBe(primary.id);
      expect(reportAction.report?.paperformatId).toBe(paperFormat.id);

      await tx.reportPaperFormat.delete({ where: { id: paperFormat.id } });
      expect(
        await tx.actionReport.findUniqueOrThrow({
          where: { actionId: reportAction.id },
        }),
      ).toMatchObject({ paperformatId: null });
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});
