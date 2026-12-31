import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import { deliveryFraction, overageTemplateFields, saleOverage } from './web.sale-delivery';
import { saleOrderLineFields } from './web.writes.sale-order';
import { lineInvoiceIds } from './web.sale-line-invoice-links';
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

/** Stored Monetary read: null is zero; no currency rounding or recomputation. */
function invoiceAmount(value: unknown, field: string): number {
  if (value === null) return 0;
  const numeric =
    typeof value === 'number' ||
    (typeof value === 'string' && value.trim() !== '') ||
    (typeof value === 'object' &&
      !Array.isArray(value) &&
      typeof (value as { toNumber?: unknown }).toNumber === 'function');
  if (numeric) {
    try {
      const amount = Number(value);
      if (Number.isFinite(amount)) return amount;
    } catch {
      // Malformed Decimal conversion must use the same explicit 400 boundary.
    }
  }
  throw new BadRequestException(`sale.order.line.${field}: invalid stored invoice amount`);
}

/**
 * sale.order.line (sale/models/sale_order_line.py), minimal read descriptor for
 * the comodel of sale.order.order_line, served from the SaleOrderLine table.
 * Projects command fields, editability flags, delivery and invoicing facts;
 * tax ids and other stored computes remain outside this bounded read surface.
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
        saleOrderLineInvoices: {
          select: { invoiceLine: { select: { id: true } } },
          orderBy: [
            { invoiceLine: { date: 'desc' } },
            { invoiceLine: { moveName: 'desc' } },
            { invoiceLine: { id: 'asc' } },
          ],
        },
        order: {
          select: {
            id: true,
            name: true,
            state: true,
            locked: true,
            company: { select: { companySale: { select: { saleInvoicePolicy: true } } } },
          },
        },
        qtyToInvoice: true,
        untaxedAmountInvoiced: true,
        untaxedAmountToInvoice: true,
        invoiceStatus: true,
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
                ...overageTemplateFields,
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
          get invoice_lines() {
            return lineInvoiceIds(row.saleOrderLineInvoices);
          },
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
            return deliveryFraction(row);
          },
          get qty_overage() {
            return saleOverage(row);
          },
          invoice_policy: row.product
            ? (row.product.template.productTemplateSale?.invoicePolicy ?? false)
            : (row.order.company?.companySale?.saleInvoicePolicy ?? false),
          invoice_status: row.invoiceStatus ?? false,
          get qty_to_invoice() {
            return saleQuantity(row.qtyToInvoice, 'sale.order.line');
          },
          get qty_invoiced() {
            return saleQuantity(row.qtyInvoiced, 'sale.order.line');
          },
          get untaxed_amount_invoiced() {
            return invoiceAmount(row.untaxedAmountInvoiced, 'untaxed_amount_invoiced');
          },
          get untaxed_amount_to_invoice() {
            return invoiceAmount(row.untaxedAmountToInvoice, 'untaxed_amount_to_invoice');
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
