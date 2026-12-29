import type { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

type DepartmentLookup = {
  name: string;
  parentId: bigint | null;
};

/** Walks the parent chain to build Odoo's slash-separated complete_name. */
function completeNameOf(id: bigint, lookup: ReadonlyMap<bigint, DepartmentLookup>): string {
  const parts: string[] = [];
  let current: bigint | null = id;
  const seen = new Set<bigint>();
  while (current !== null && !seen.has(current)) {
    seen.add(current);
    const node = lookup.get(current);
    if (node === undefined) break;
    parts.push(node.name);
    current = node.parentId;
  }
  parts.reverse();
  return parts.join(' / ');
}

async function loadAncestorLookup(
  prisma: PrismaService,
  rows: readonly { id: bigint; name: unknown; parentId: bigint | null }[],
): Promise<Map<bigint, DepartmentLookup>> {
  const lookup = new Map<bigint, DepartmentLookup>();
  for (const row of rows) {
    lookup.set(row.id, {
      name: resolveTranslatedText(row.name) ?? '',
      parentId: row.parentId,
    });
  }

  let frontier = rows
    .map((row) => row.parentId)
    .filter((id): id is bigint => id !== null && !lookup.has(id));
  const queued = new Set<bigint>(frontier);

  while (frontier.length > 0) {
    // eslint-disable-next-line no-await-in-loop -- each batch depends on the previous frontier
    const ancestors = await prisma.client.hrDepartment.findMany({
      where: { id: { in: frontier } },
      select: { id: true, name: true, parentId: true },
    });
    frontier = [];
    for (const ancestor of ancestors) {
      lookup.set(ancestor.id, {
        name: resolveTranslatedText(ancestor.name) ?? '',
        parentId: ancestor.parentId,
      });
      const parentId = ancestor.parentId;
      if (parentId !== null && !lookup.has(parentId) && !queued.has(parentId)) {
        queued.add(parentId);
        frontier.push(parentId);
      }
    }
  }

  return lookup;
}

/**
 * hr.department (hr_department.py), served from the HrDepartment table.
 * complete_name is computed from the parent chain like Odoo's _compute_complete_name.
 */
export const departmentModel: ModelDescriptor = {
  model: 'hr.department',
  order: 'name, id',
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Department Name', required: true },
    complete_name: { type: 'char', string: 'Complete Name' },
    display_name: { type: 'char', string: 'Display Name' },
    active: { type: 'boolean', string: 'Active' },
    company_id: { type: 'many2one', string: 'Company', relation: 'res.company' },
    parent_id: { type: 'many2one', string: 'Parent Department', relation: 'hr.department' },
    child_ids: { type: 'one2many', string: 'Child Departments', relation: 'hr.department' },
    manager_id: { type: 'many2one', string: 'Manager', relation: 'hr.employee' },
    color: { type: 'integer', string: 'Color Index' },
    note: { type: 'text', string: 'Note' },
  },
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.hrDepartment.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        name: true,
        active: true,
        color: true,
        note: true,
        parentId: true,
        company: { select: { id: true, name: true } },
        parent: { select: { id: true, name: true } },
        manager: { select: { id: true, name: true } },
        hrDepartmentParents: { select: { id: true }, orderBy: { id: 'asc' } },
      },
      orderBy: [{ id: 'asc' }],
    });

    const lookup = await loadAncestorLookup(prisma, rows);

    return new Map(
      rows.map((row) => {
        const name = resolveTranslatedText(row.name) ?? '';
        const completeName = completeNameOf(row.id, lookup) || name;
        const record: OrmRecord = {
          id: Number(row.id),
          name,
          complete_name: completeName,
          display_name: completeName,
          active: row.active ?? true,
          company_id: row.company ? [Number(row.company.id), row.company.name] : false,
          parent_id: row.parent
            ? [Number(row.parent.id), resolveTranslatedText(row.parent.name) ?? '']
            : row.parentId === null
              ? false
              : Number(row.parentId),
          child_ids: row.hrDepartmentParents.map((child) => Number(child.id)),
          manager_id: row.manager ? [Number(row.manager.id), row.manager.name ?? ''] : false,
          color: row.color ?? 0,
          note: row.note ?? false,
        };
        return [row.id, record] as const;
      }),
    );
  },
};
