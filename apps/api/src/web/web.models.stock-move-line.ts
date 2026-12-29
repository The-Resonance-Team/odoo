import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import { formatDatetime } from './web.records';
import { stockMoveLineFields } from './web.writes.stock-move-line';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

function toNumber(value: unknown): number | false {
  if (value === null || value === undefined) return false;
  return Number(value);
}

function pair(
  value: { readonly id: bigint; readonly name?: unknown } | null | undefined,
): [number, string] | false {
  return value ? [Number(value.id), resolveTranslatedText(value.name) ?? ''] : false;
}

/**
 * stock.move.line (stock/models/stock_move_line.py), minimal read descriptor
 * for the comodel of stock.picking.move_line_ids, served from the StockMoveLine
 * table. Only the fields needed by the line command surface are projected;
 * reservation, quants, lots and packaging details are not exposed here.
 */
export const stockMoveLineModel: ModelDescriptor = {
  model: 'stock.move.line',
  order: 'result_package_id desc, id',
  fields: stockMoveLineFields,
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.stockMoveLine.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        picking: { select: { id: true, name: true } },
        move: { select: { id: true, reference: true } },
        company: { select: { id: true, name: true } },
        product: { select: { id: true, template: { select: { name: true } } } },
        uom: { select: { id: true, name: true } },
        location: { select: { id: true, name: true, completeName: true } },
        locationDest: { select: { id: true, name: true, completeName: true } },
        package: { select: { id: true, name: true } },
        resultPackage: { select: { id: true, name: true } },
        lot: { select: { id: true, name: true } },
        owner: { select: { id: true, name: true } },
        quantity: true,
        quantityProductUom: true,
        picked: true,
        isEntirePack: true,
        lotName: true,
        date: true,
        state: true,
      },
      orderBy: [{ resultPackageId: 'desc' }, { id: 'asc' }],
    });
    return new Map(
      rows.map((row: (typeof rows)[number]) => {
        const record: OrmRecord = {
          id: Number(row.id),
          picking_id: pair(row.picking),
          move_id: row.move ? [Number(row.move.id), row.move.reference ?? ''] : false,
          company_id: pair(row.company),
          product_id: row.product
            ? [Number(row.product.id), resolveTranslatedText(row.product.template.name) ?? '']
            : false,
          uom_id: pair(row.uom),
          location_id: row.location
            ? [Number(row.location.id), row.location.completeName ?? row.location.name]
            : false,
          location_dest_id: row.locationDest
            ? [Number(row.locationDest.id), row.locationDest.completeName ?? row.locationDest.name]
            : false,
          package_id: pair(row.package),
          result_package_id: pair(row.resultPackage),
          lot_id: pair(row.lot),
          owner_id: pair(row.owner),
          quantity: toNumber(row.quantity),
          quantity_product_uom: toNumber(row.quantityProductUom),
          picked: row.picked ?? false,
          is_entire_pack: row.isEntirePack ?? false,
          lot_name: row.lotName ?? false,
          date: row.date === null || row.date === undefined ? false : formatDatetime(row.date),
          state: row.state ?? false,
        };
        return [row.id, record] as const;
      }),
    );
  },
};
