import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

/**
 * ir.ui.menu as the webclient reads it (ir_ui_menu.py): the Odoo field names
 * over the Menu table, with translated names resolved and the action as the
 * Reference string ('ir.actions.client,1') Odoo stores.
 */
export const menuModel: ModelDescriptor = {
  model: 'ir.ui.menu',
  order: 'sequence, id',
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Menu', required: true },
    parent_id: { type: 'many2one', string: 'Parent Menu', relation: 'ir.ui.menu' },
    child_id: { type: 'one2many', string: 'Child IDs', relation: 'ir.ui.menu' },
    action: { type: 'reference', string: 'Action' },
    web_icon: { type: 'char', string: 'Web Icon File' },
    sequence: { type: 'integer', string: 'Sequence' },
    active: { type: 'boolean', string: 'Active' },
    group_ids: { type: 'many2many', string: 'Groups', relation: 'res.groups' },
  },
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.menu.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        name: true,
        sequence: true,
        active: true,
        webIcon: true,
        actionReference: true,
        parent: { select: { id: true, name: true } },
        children: { select: { id: true }, orderBy: [{ sequence: 'asc' }, { id: 'asc' }] },
        roles: { select: { roleId: true } },
      },
      orderBy: [{ sequence: 'asc' }, { id: 'asc' }],
    });
    return new Map(
      rows.map((row) => {
        const record: OrmRecord = {
          id: Number(row.id),
          name: resolveTranslatedText(row.name) ?? '',
          parent_id: row.parent
            ? [Number(row.parent.id), resolveTranslatedText(row.parent.name) ?? '']
            : false,
          child_id: row.children.map((child) => Number(child.id)),
          action: row.actionReference ?? false,
          web_icon: row.webIcon ?? false,
          sequence: row.sequence ?? 10,
          active: row.active ?? true,
          group_ids: row.roles.map((role) => Number(role.roleId)),
        };
        return [row.id, record] as const;
      }),
    );
  },
};
