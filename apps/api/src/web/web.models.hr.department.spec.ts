import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const departmentRow = (overrides: Record<string, unknown> = {}) => ({
  id: 1n,
  name: { en_US: 'Engineering' },
  active: true,
  color: 2,
  note: 'Builds things',
  parentId: null,
  company: { id: 10n, name: 'Acme' },
  parent: null,
  manager: { id: 50n, name: 'Alice' },
  hrDepartmentParents: [{ id: 2n }],
  ...overrides,
});

// Odoo 20: hr.department reads through the generic web model surface.
describe('hr.department adapter', () => {
  test('read projects department fields and computes complete_name', async () => {
    const prisma = prismaWith({ hrDepartment: { findMany: async () => [departmentRow()] } });

    expect(
      await callModel(prisma, {
        model: 'hr.department',
        method: 'read',
        args: [
          [1],
          [
            'name',
            'complete_name',
            'display_name',
            'company_id',
            'manager_id',
            'child_ids',
            'active',
            'note',
          ],
        ],
      }),
    ).toEqual([
      {
        id: 1,
        name: 'Engineering',
        complete_name: 'Engineering',
        display_name: 'Engineering',
        company_id: [10, 'Acme'],
        manager_id: [50, 'Alice'],
        child_ids: [2],
        active: true,
        note: 'Builds things',
      },
    ]);
  });

  test('complete_name walks the parent chain when ancestors are outside the loaded set', async () => {
    const calls: unknown[] = [];
    const all = [
      departmentRow({
        id: 3n,
        name: { en_US: 'Backend' },
        parentId: 2n,
        parent: { id: 2n, name: { en_US: 'R&D' } },
        manager: null,
        hrDepartmentParents: [],
      }),
      departmentRow({
        id: 2n,
        name: { en_US: 'R&D' },
        parentId: 1n,
        parent: { id: 1n, name: { en_US: 'Engineering' } },
        manager: null,
        hrDepartmentParents: [{ id: 3n }],
      }),
      departmentRow({
        id: 1n,
        name: { en_US: 'Engineering' },
        parentId: null,
        parent: null,
        manager: null,
        hrDepartmentParents: [{ id: 2n }],
      }),
    ];
    const prisma = prismaWith({
      hrDepartment: {
        findMany: async (args: { where?: { id?: { in?: bigint[] } } }) => {
          calls.push(args);
          const ids = args.where?.id?.in;
          if (ids === undefined) return all;
          return all.filter((row) => ids.includes(row.id as bigint));
        },
      },
    });

    const records = (await callModel(prisma, {
      model: 'hr.department',
      method: 'read',
      args: [[3], ['complete_name', 'parent_id']],
    })) as Record<string, unknown>[];

    expect(records).toEqual([
      {
        id: 3,
        complete_name: 'Engineering / R&D / Backend',
        parent_id: [2, 'R&D'],
      },
    ]);
    // First call loads the requested row; subsequent calls fetch missing ancestors.
    expect(calls.length).toBeGreaterThanOrEqual(2);
  });

  test('search_read filters by name and returns projected fields', async () => {
    const prisma = prismaWith({
      hrDepartment: {
        findMany: async () => [
          departmentRow({ id: 1n, name: { en_US: 'Engineering' } }),
          departmentRow({ id: 2n, name: { en_US: 'HR' }, manager: null, hrDepartmentParents: [] }),
        ],
      },
    });

    const records = (await callModel(prisma, {
      model: 'hr.department',
      method: 'search_read',
      args: [],
      kwargs: { domain: [['name', '=', 'HR']], fields: ['name'] },
    })) as Record<string, unknown>[];

    expect(records).toEqual([{ id: 2, name: 'HR' }]);
  });
});
