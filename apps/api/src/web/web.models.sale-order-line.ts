import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import { saleOrderLineFields } from './web.writes.sale-order';
import {
  saleDownpayment,
  saleQuantity,
  saleProductFacts,
  saleOwnerFacts,
  saleOwnerState,
  saleProductUpdatable,
} from './web.sale-editability';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

function toNumber(value: unknown): number | false {
  if (value === null || value === undefined) return false;
  return Number(value);
}

function finiteDelivery(value: number): number {
  if (!Number.isFinite(value)) {
    throw new BadRequestException('sale.order.line: nonfinite delivery result');
  }
  return value;
}

/**
 * sale.order.line (sale/models/sale_order_line.py), minimal read descriptor for
 * the comodel of sale.order.order_line, served from the SaleOrderLine table.
 * Projects command fields, editability flags, delivery progress and their inputs;
 * tax ids and the other stored computes are not exposed here.
 */
export const saleOrderLineModel: ModelDescriptor = {
  model: 'sale.order.line',
  order: 'sequence, id',
  fields: saleOrderLineFields,
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.saleOrderLine.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        order: { select: { id: true, name: true, state: true, locked: true } },
        isDownpayment: true,
        qtyInvoiced: true,
        qtyDelivered: true,
        qtyDeliveredMethod: true,
        product: {
          select: {
            id: true,
            template: {
              select: {
                name: true,
                type: true,
                productTemplateSale: { select: { invoicePolicy: true } },
              },
            },
          },
        },
        name: true,
        productUomQty: true,
        priceUnit: true,
        discount: true,
        priceSubtotal: true,
        priceTotal: true,
        sequence: true,
        displayType: true,
      },
      orderBy: [{ sequence: 'asc' }, { id: 'asc' }],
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
          get product_uom_qty() {
            return toNumber(row.productUomQty);
          },
          price_unit: toNumber(row.priceUnit),
          discount: toNumber(row.discount),
          price_subtotal: toNumber(row.priceSubtotal),
          price_total: toNumber(row.priceTotal),
          sequence: toNumber(row.sequence),
          display_type: row.displayType ?? false,
          // Validate only when projected: unrelated reads keep their existing boundary.
          // Getters close over this load's stored snapshot, never caller context or a cache.
          get is_downpayment() {
            return saleDownpayment(row.isDownpayment, 'sale.order.line');
          },
          get qty_delivered() {
            return saleQuantity(row.qtyDelivered, 'sale.order.line');
          },
          qty_delivered_method: row.qtyDeliveredMethod ?? false,
          get qty_delivered_percent() {
            const ordered = saleQuantity(row.productUomQty, 'sale.order.line');
            if (ordered === 0) return 1;
            return finiteDelivery(saleQuantity(row.qtyDelivered, 'sale.order.line') / ordered);
          },
          get qty_overage() {
            const template = row.product?.template;
            if (
              template?.type !== 'service' ||
              template.productTemplateSale?.invoicePolicy !== 'order'
            ) {
              return 0;
            }
            const delivered = saleQuantity(row.qtyDelivered, 'sale.order.line');
            const ordered = saleQuantity(row.productUomQty, 'sale.order.line');
            return Math.max(finiteDelivery(delivered - ordered), 0);
          },
          get qty_invoiced() {
            return saleQuantity(row.qtyInvoiced, 'sale.order.line');
          },
          get product_updatable() {
            return saleProductUpdatable(
              saleProductFacts(row, 'sale.order.line'),
              saleOwnerFacts(row.order, row.id, 'sale.order.line'),
            );
          },
          get product_uom_readonly() {
            const state = saleOwnerState(row.order, row.id, 'sale.order.line');
            return state === 'sale' || state === 'cancel';
          },
        };
        return [row.id, record] as const;
      }),
    );
  },
};
