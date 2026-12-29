import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

/** Odoo's datetime wire format for a Prisma timestamp. */
function odooDateTime(date: Date | null | undefined): string | false {
  return date === null || date === undefined
    ? false
    : date.toISOString().replace('T', ' ').slice(0, 19);
}

/**
 * stock.picking (stock/models/stock_picking.py), minimal read surface served
 * from the StockPicking table. The field set is the header fields the webclient
 * reads for list/form views; writes and computed business methods are out of scope.
 */
export const pickingModel: ModelDescriptor = {
  model: 'stock.picking',
  order: 'priority desc, scheduled_date asc, id desc',
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Reference' },
    display_name: { type: 'char', string: 'Display Name' },
    origin: { type: 'char', string: 'Source Document' },
    state: {
      type: 'selection',
      string: 'Status',
      selection: [
        ['draft', 'Draft'],
        ['waiting', 'Waiting Another Operation'],
        ['confirmed', 'Waiting'],
        ['assigned', 'Ready'],
        ['done', 'Done'],
        ['cancel', 'Cancelled'],
      ],
    },
    move_type: {
      type: 'selection',
      string: 'Shipping Policy',
      selection: [
        ['direct', 'As soon as possible, with back orders'],
        ['one', 'When all products are ready'],
      ],
    },
    priority: {
      type: 'selection',
      string: 'Priority',
      selection: [
        ['0', 'Normal'],
        ['1', 'Urgent'],
      ],
    },
    scheduled_date: { type: 'datetime', string: 'Scheduled Date' },
    date_deadline: { type: 'datetime', string: 'Deadline' },
    date_done: { type: 'datetime', string: 'Date of Transfer' },
    partner_id: { type: 'many2one', string: 'Contact', relation: 'res.partner' },
    company_id: { type: 'many2one', string: 'Company', relation: 'res.company' },
    user_id: { type: 'many2one', string: 'Responsible', relation: 'res.users' },
    picking_type_id: {
      type: 'many2one',
      string: 'Operation Type',
      relation: 'stock.picking.type',
      required: true,
    },
    location_id: {
      type: 'many2one',
      string: 'Source Location',
      relation: 'stock.location',
      required: true,
    },
    location_dest_id: {
      type: 'many2one',
      string: 'Destination Location',
      relation: 'stock.location',
      required: true,
    },
    backorder_id: { type: 'many2one', string: 'Back Order of', relation: 'stock.picking' },
    is_locked: { type: 'boolean', string: 'Is Locked' },
  },
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.stockPicking.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        name: true,
        origin: true,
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
        };
        return [row.id, record] as const;
      }),
    );
  },
};
