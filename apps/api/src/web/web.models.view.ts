import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

/**
 * ir.ui.view as the webclient reads it (ir_ui_view.py): arch is the stored
 * architecture for the served language, resolved from the translated JSON
 * arch_db. Inheritance is applied by the view service, not here.
 */
export const viewModel: ModelDescriptor = {
  model: 'ir.ui.view',
  order: 'priority, name, id',
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'View Name', required: true },
    model: { type: 'char', string: 'Model' },
    key: { type: 'char', string: 'Key' },
    priority: { type: 'integer', string: 'Sequence', required: true },
    type: {
      type: 'selection',
      string: 'View Type',
      selection: [
        ['list', 'List'],
        ['form', 'Form'],
        ['graph', 'Graph'],
        ['pivot', 'Pivot'],
        ['kanban', 'Kanban'],
        ['calendar', 'Calendar'],
        ['search', 'Search'],
        ['qweb', 'QWeb'],
      ],
    },
    arch: { type: 'text', string: 'View Architecture' },
    arch_db: { type: 'text', string: 'Arch Blob' },
    inherit_id: { type: 'many2one', string: 'Inherited View', relation: 'ir.ui.view' },
    mode: {
      type: 'selection',
      string: 'View Mode',
      selection: [
        ['primary', 'Base view'],
        ['extension', 'Extension View'],
      ],
    },
    active: { type: 'boolean', string: 'Active' },
    group_ids: { type: 'many2many', string: 'Groups', relation: 'res.groups' },
  },
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.view.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        name: true,
        modelName: true,
        key: true,
        priority: true,
        type: true,
        archDb: true,
        inheritId: true,
        inherit: { select: { id: true, name: true } },
        mode: true,
        active: true,
        roles: { select: { roleId: true } },
      },
      orderBy: [{ priority: 'asc' }, { name: 'asc' }, { id: 'asc' }],
    });
    return new Map(
      rows.map((row) => {
        const arch = resolveTranslatedText(row.archDb) ?? '';
        const record: OrmRecord = {
          id: Number(row.id),
          name: row.name,
          model: row.modelName ?? false,
          key: row.key ?? false,
          priority: row.priority,
          type: row.type ?? false,
          arch,
          arch_db: arch,
          inherit_id: row.inherit
            ? [Number(row.inherit.id), row.inherit.name]
            : row.inheritId === null
              ? false
              : Number(row.inheritId),
          mode: row.mode,
          active: row.active ?? true,
          group_ids: row.roles.map((role) => Number(role.roleId)),
        };
        return [row.id, record] as const;
      }),
    );
  },
};
