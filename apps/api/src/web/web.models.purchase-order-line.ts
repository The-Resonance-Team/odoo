import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import { purchaseOrderLineFields } from './web.writes.purchase-order';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

function toNumber(value: unknown): number | false {
  if (value === null || value === undefined) return false;
  return Number(value);
}

/**
 * purchase.order.line (purchase/models/purchase_order_line.py), minimal read
 * descriptor for the comodel of purchase.order.order_line, served from the
 * PurchaseOrderLine table. Only the fields needed by the order-line command
 * surface are projected; tax ids and the other stored computes are not exposed.
 */
export const purchaseOrderLineModel: ModelDescriptor = {
  model: 'purchase.order.line',
  order: 'order_id, sequence, id',
  fields: purchaseOrderLineFields,
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.purchaseOrderLine.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        order: { select: { id: true, name: true } },
        product: { select: { id: true, template: { select: { name: true } } } },
        name: true,
        productQty: true,
        priceUnit: true,
        discount: true,
        priceSubtotal: true,
        priceTotal: true,
        sequence: true,
        displayType: true,
      },
      orderBy: [{ orderId: 'asc' }, { sequence: 'asc' }, { id: 'asc' }],
    });
    return new Map(
      rows.map((row: (typeof rows)[number]) => {
        const record: OrmRecord = {
          id: Number(row.id),
          order_id: [Number(row.order.id), row.order.name],
          product_id: row.product
            ? [Number(row.product.id), resolveTranslatedText(row.product.template.name) ?? '']
            : false,
          name: row.name ?? false,
          product_qty: toNumber(row.productQty),
          price_unit: toNumber(row.priceUnit),
          discount: toNumber(row.discount),
          price_subtotal: toNumber(row.priceSubtotal),
          price_total: toNumber(row.priceTotal),
          sequence: toNumber(row.sequence),
          display_type: row.displayType ?? false,
        };
        return [row.id, record] as const;
      }),
    );
  },
};
