import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

/**
 * uom.uom (uom_uom.py), served from the UnitOfMeasure table. This exposes the
 * stored unit identity and hierarchy; derived factor maintenance and
 * conversion/rounding behavior stay in the addon/domain layer.
 */
export const uomModel: ModelDescriptor = {
  model: 'uom.uom',
  order: 'sequence, id',
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Unit Name', required: true },
    display_name: { type: 'char', string: 'Display Name' },
    sequence: { type: 'integer', string: 'Sequence' },
    relative_factor: { type: 'float', string: 'Contains', required: true },
    active: { type: 'boolean', string: 'Active' },
    relative_uom_id: { type: 'many2one', string: 'Reference Unit', relation: 'uom.uom' },
    related_uom_ids: { type: 'one2many', string: 'Related UoMs', relation: 'uom.uom' },
    factor: { type: 'float', string: 'Absolute Quantity' },
  },
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.unitOfMeasure.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        name: true,
        sequence: true,
        relativeFactor: true,
        factor: true,
        active: true,
        relativeUnitId: true,
        relativeUnit: { select: { id: true, name: true } },
        relatedUnits: { select: { id: true }, orderBy: { id: 'asc' } },
      },
      orderBy: [{ sequence: 'asc' }, { id: 'asc' }],
    });
    return new Map(
      rows.map((row) => {
        const name = resolveTranslatedText(row.name) ?? '';
        const record: OrmRecord = {
          id: Number(row.id),
          name,
          display_name: name,
          sequence: row.sequence ?? 0,
          relative_factor: Number(row.relativeFactor),
          active: row.active ?? true,
          relative_uom_id: row.relativeUnit
            ? [Number(row.relativeUnit.id), resolveTranslatedText(row.relativeUnit.name) ?? '']
            : row.relativeUnitId === null
              ? false
              : Number(row.relativeUnitId),
          related_uom_ids: row.relatedUnits.map((unit) => Number(unit.id)),
          factor: row.factor === null ? false : Number(row.factor),
        };
        return [row.id, record] as const;
      }),
    );
  },
};
