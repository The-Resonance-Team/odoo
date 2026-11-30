import { afterAll, beforeAll, expect, test } from 'bun:test';
import { testDatabaseUrl } from './test-database';
import { language, user } from './ui-test-helpers';

let prisma: typeof import('@odoo/pkg-db/client').prisma;
const rollback = new Error('roll back menu/filter/export metadata');

beforeAll(async () => {
  process.env.DATABASE_URL = testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL);
  ({ prisma } = await import('@odoo/pkg-db/client'));
});

afterAll(async () => {
  await prisma?.$disconnect();
});

test('menu, saved-filter and export metadata retain inert references and canonical relations', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const owner = await user(tx);
      const locale = await language(tx);
      const role = await tx.role.create({
        data: { name: { en_US: 'Reader' } },
      });
      const action = await tx.action.create({
        data: {
          name: { en_US: 'Products' },
          type: 'ir.actions.act_window',
          bindingType: 'action',
        },
      });
      const parent = await tx.menu.create({
        data: {
          name: { en_US: 'Products' },
          roles: { create: { roleId: role.id } },
        },
        include: { roles: true },
      });
      const child = await tx.menu.create({
        data: {
          name: { en_US: 'Open products' },
          parentId: parent.id,
          actionReference: 'ir.actions.act_window,42',
        },
      });
      const filter = await tx.savedFilter.create({
        data: {
          name: 'Active products',
          modelName: 'product.template',
          domain: '[("active","=",true)]',
          sort: '["name"]',
          actionId: action.id,
          users: { create: { userId: owner.id } },
        },
        include: { users: true },
      });
      const exportTemplate = await tx.exportTemplate.create({
        data: {
          name: 'Product export',
          resource: 'product.template',
          lines: {
            create: [
              { sequence: 1, name: 'name' },
              { sequence: 2, name: 'default_code' },
            ],
          },
          languages: { create: { languageId: locale.id } },
        },
        include: { lines: true, languages: true },
      });

      expect(parent.roles[0]?.roleId).toBe(role.id);
      expect(child.parentId).toBe(parent.id);
      expect(child.actionReference).toBe('ir.actions.act_window,42');
      expect(filter.actionId).toBe(action.id);
      expect(filter.users[0]?.userId).toBe(owner.id);
      expect(exportTemplate.lines.map(({ name }) => name)).toEqual(['name', 'default_code']);
      expect(exportTemplate.languages[0]?.languageId).toBe(locale.id);

      await tx.action.delete({ where: { id: action.id } });
      expect(await tx.savedFilter.count({ where: { id: filter.id } })).toBe(0);
      await tx.exportTemplate.delete({ where: { id: exportTemplate.id } });
      expect(await tx.exportLine.count({ where: { exportId: exportTemplate.id } })).toBe(0);
      expect(
        await tx.exportLanguage.count({
          where: { exportId: exportTemplate.id },
        }),
      ).toBe(0);
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});
