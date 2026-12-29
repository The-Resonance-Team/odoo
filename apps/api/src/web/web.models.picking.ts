import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import { pickingFields, pickingWrites } from './web.writes.stock-picking';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

/** Odoo's datetime wire format for a Prisma timestamp. */
function odooDateTime(date: Date | null | undefined): string | false {
  return date === null || date === undefined
    ? false
    : date.toISOString().replace('T', ' ').slice(0, 19);
}

/**
 * stock.picking (stock/models/stock_picking.py), served from the StockPicking
 * table. The header fields and the move_line_ids relation are the fields the
 * webclient reads for list/form views; workflow buttons, reservations and
 * quant/lot effects are out of scope.
 */
export const pickingModel: ModelDescriptor = {
  model: 'stock.picking',
  order: 'priority desc, scheduled_date asc, id desc',
  fields: pickingFields,
  writes: pickingWrites,
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.stockPicking.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        name: true,
        origin: true,
        note: true,
        state: true,
        moveType: true,
        priority: true,
        scheduledDate: true,
        dateDeadline: true,
        dateDone: true,
        isLocked: true,
        partner: { select: { id: true, name: true } },
        company: { select: { id: true, name: true } },
        user: { select: { id: true, login: true, partner: { select: { name: true } } } },
        pickingType: { select: { id: true, name: true } },
        location: { select: { id: true, name: true, completeName: true } },
        locationDest: { select: { id: true, name: true, completeName: true } },
        backorder: { select: { id: true, name: true } },
        moveLines: {
          select: { id: true },
          orderBy: [{ id: 'asc' }],
        },
      },
      orderBy: [{ priority: 'desc' }, { scheduledDate: 'asc' }, { id: 'desc' }],
    });
    return new Map(
      rows.map((row) => {
        const userName = row.user?.partner?.name ?? row.user?.login ?? '';
        const locationName = row.location.completeName ?? row.location.name;
        const locationDestName = row.locationDest.completeName ?? row.locationDest.name;
        const pickingTypeName = resolveTranslatedText(row.pickingType.name) ?? '';
        const record: OrmRecord = {
          id: Number(row.id),
          name: row.name ?? '',
          display_name: row.name ?? '',
          origin: row.origin ?? false,
          note: row.note ?? false,
          state: row.state ?? false,
          move_type: row.moveType,
          priority: row.priority ?? '0',
          scheduled_date: odooDateTime(row.scheduledDate),
          date_deadline: odooDateTime(row.dateDeadline),
          date_done: odooDateTime(row.dateDone),
          partner_id: row.partner ? [Number(row.partner.id), row.partner.name ?? ''] : false,
          company_id: row.company ? [Number(row.company.id), row.company.name] : false,
          user_id: row.user ? [Number(row.user.id), userName] : false,
          picking_type_id: [Number(row.pickingType.id), pickingTypeName],
          location_id: [Number(row.location.id), locationName],
          location_dest_id: [Number(row.locationDest.id), locationDestName],
          backorder_id: row.backorder
            ? [Number(row.backorder.id), row.backorder.name ?? '']
            : false,
          is_locked: row.isLocked ?? false,
          move_line_ids: (row.moveLines ?? []).map((line) => Number(line.id)),
        };
        return [row.id, record] as const;
      }),
    );
  },
};
