import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

type CategoryNameRow = {
  readonly id: bigint;
  readonly name: unknown;
  readonly parentId: bigint | null;
};

function categoryName(row: CategoryNameRow): string {
  return resolveTranslatedText(row.name) ?? '';
}

/** Complete name from the parent chain (Odoo: parent.complete_name / name). */
function completeNameOf(
  id: bigint,
  byId: ReadonlyMap<bigint, CategoryNameRow>,
  cache: Map<bigint, string>,
): string {
  const cached = cache.get(id);
  if (cached !== undefined) return cached;
  const row = byId.get(id);
  if (row === undefined) {
    cache.set(id, '');
    return '';
  }
  const name = categoryName(row);
  const complete =
    row.parentId === null
      ? name
      : `${completeNameOf(row.parentId, byId, cache)} / ${name}`;
  cache.set(id, complete);
  return complete;
}

/**
 * product.category (product_category.py), served from the ProductCategory table.
 * complete_name/display_name are resolved from the parent chain in memory;
 * product_count and the child_of search semantics are not projected.
 */
export const categoryModel: ModelDescriptor = {
  model: 'product.category',
  order: 'complete_name, id',
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Name', required: true },
    display_name: { type: 'char', string: 'Display Name' },
    complete_name: { type: 'char', string: 'Complete Name' },
    parent_id: { type: 'many2one', string: 'Parent Category', relation: 'product.category' },
    parent_path: { type: 'char', string: 'Parent Path' },
    company_id: { type: 'many2one', string: 'Company', relation: 'res.company' },
  },
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.productCategory.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        name: true,
        parentId: true,
        parentPath: true,
        parent: { select: { id: true, name: true } },
        company: { select: { id: true, name: true } },
      },
      orderBy: { id: 'asc' },
    });
    const all = await prisma.client.productCategory.findMany({
      select: { id: true, name: true, parentId: true },
    });
    const byId = new Map(all.map((row) => [row.id, row]));
    const cache = new Map<bigint, string>();
    return new Map(
      rows.map((row) => {
        const name = resolveTranslatedText(row.name) ?? '';
        const completeName = completeNameOf(row.id, byId, cache);
        const record: OrmRecord = {
          id: Number(row.id),
          name,
          display_name: completeName,
          complete_name: completeName,
          parent_id: row.parent
            ? [Number(row.parent.id), resolveTranslatedText(row.parent.name) ?? '']
            : row.parentId === null
              ? false
              : Number(row.parentId),
          parent_path: row.parentPath ?? false,
          company_id: row.company ? [Number(row.company.id), row.company.name] : false,
        };
        return [row.id, record] as const;
      }),
    );
  },
};
