// Pure ports of the pos_sale extensions on sale.order.line
// (odoo-old/addons/pos_sale/models/sale_order.py:121-253, pinned 67611077d3ee).
// UoM conversion is @odoo/addon-uom; invoice and POS line relations are
// resolved by the caller.

import { computePrice, computeQuantity } from '@odoo/addon-uom';

import type { UnitOfMeasure } from '@odoo/addon-uom';
import type { Id } from './types';

/** `_convert_qty` (:206-218): `s2p` is sale line UoM -> product UoM, `p2s` the reverse. */
export type SaleLineQtyDirection = 's2p' | 'p2s';

export function convertSaleLineQty(input: {
  readonly qty: number;
  readonly direction: SaleLineQtyDirection;
  /** `sale_line.product_id.uom_id`. */
  readonly productUom: UnitOfMeasure;
  /** `sale_line.product_uom_id`. */
  readonly saleLineUom: UnitOfMeasure;
}): number {
  // Both branches call _compute_quantity(qty, uom, False): round=False.
  if (input.direction === 's2p') {
    return computeQuantity(input.saleLineUom, input.qty, input.productUom, { round: false });
  }
  return computeQuantity(input.productUom, input.qty, input.saleLineUom, { round: false });
}

/** `_get_sale_order_fields` (:166-167), in Odoo's order. */
export const SALE_ORDER_LINE_FIELDS = [
  'product_id',
  'display_name',
  'price_unit',
  'product_uom_qty',
  'tax_ids',
  'qty_delivered',
  'qty_invoiced',
  'discount',
  'qty_to_invoice',
  'price_total',
  'is_downpayment',
] as const;

export function getSaleOrderFields(): string[] {
  return [...SALE_ORDER_LINE_FIELDS];
}

/** The read values `read_converted` converts; other fields pass through. */
export interface SaleLineReadValues {
  readonly product_uom_qty: number;
  readonly qty_delivered: number;
  readonly qty_invoiced: number;
  readonly qty_to_invoice: number;
  readonly price_unit: number;
  readonly [field: string]: unknown;
}

export interface SaleLineConvertInput {
  readonly id: Id;
  /** `display_type`; a note is appended to the previous line. */
  readonly displayType?: string | false | null;
  readonly name: string;
  /** `sale_line.read(_get_sale_order_fields())[0]`. */
  readonly values: SaleLineReadValues;
  /** `sale_line.product_id.uom_id`; null when there is no product. */
  readonly productUom: UnitOfMeasure | null;
  /** `sale_line.product_uom_id`. */
  readonly saleLineUom: UnitOfMeasure;
  /** `_get_read_converted_extra_items(sale_line)`, merged into the item. */
  readonly extraItems?: Readonly<Record<string, unknown>>;
}

/** The mutable read item `read_converted` builds and converts in place. */
export interface ConvertedSaleLine {
  readonly id: Id;
  product_uom_qty: number;
  qty_delivered: number;
  qty_invoiced: number;
  qty_to_invoice: number;
  price_unit: number;
  customer_note?: string;
  readonly [field: string]: unknown;
}

/**
 * `read_converted` (:169-201): product lines are read in the sale line UoM and
 * converted to the product UoM (quantities with `s2p`, price unit with
 * `_compute_price`) unless both UoMs are the same; a `line_note` is appended
 * to the previous converted line's `customer_note` joined with `--`. The
 * product UoM falls back to the sale line UoM when there is no product, like
 * `sale_line.product_id.uom_id if sale_line.product_id else
 * sale_line.product_uom_id`.
 */
export function readConvertedSaleLines(
  lines: readonly SaleLineConvertInput[],
): ConvertedSaleLine[] {
  const results: ConvertedSaleLine[] = [];
  for (const line of lines) {
    if (!line.displayType) {
      const productUom = line.productUom ?? line.saleLineUom;
      const merged = { ...line.values, ...line.extraItems };
      const item: ConvertedSaleLine = {
        ...merged,
        id: line.id,
        product_uom_qty: merged.product_uom_qty as number,
        qty_delivered: merged.qty_delivered as number,
        qty_invoiced: merged.qty_invoiced as number,
        qty_to_invoice: merged.qty_to_invoice as number,
        price_unit: merged.price_unit as number,
      };
      if (productUom.id !== line.saleLineUom.id) {
        item.product_uom_qty = convertSaleLineQty({
          qty: item.product_uom_qty,
          direction: 's2p',
          productUom,
          saleLineUom: line.saleLineUom,
        });
        item.qty_delivered = convertSaleLineQty({
          qty: item.qty_delivered,
          direction: 's2p',
          productUom,
          saleLineUom: line.saleLineUom,
        });
        item.qty_invoiced = convertSaleLineQty({
          qty: item.qty_invoiced,
          direction: 's2p',
          productUom,
          saleLineUom: line.saleLineUom,
        });
        item.qty_to_invoice = convertSaleLineQty({
          qty: item.qty_to_invoice,
          direction: 's2p',
          productUom,
          saleLineUom: line.saleLineUom,
        });
        item.price_unit = computePrice(item.price_unit, line.saleLineUom, productUom);
      }
      results.push(item);
    } else if (line.displayType === 'line_note' && results.length > 0) {
      const previous = results[results.length - 1]!;
      previous.customer_note = previous.customer_note
        ? `${previous.customer_note}--${line.name}`
        : line.name;
    }
  }
  return results;
}

/** A POS order line as `_prepare_qty_invoiced` reads it (:146-164). */
export interface PosQtyLine {
  readonly id: Id;
  readonly qty: number;
  /** `order_id.state`. */
  readonly orderState: string;
}

/** A sale order line invoice line. */
export interface SaleLineInvoiceLine {
  readonly moveType: string;
  readonly moveState: string;
  readonly quantity: number;
}

export interface SaleLineQtyInvoicedInput {
  readonly id: Id;
  /** The super `_prepare_qty_invoiced` value for this line. */
  readonly baseQtyInvoiced: number;
  /** `sale_line.is_downpayment`. */
  readonly isDownpayment: boolean;
  /** `sale_line._get_invoice_lines()`. */
  readonly invoiceLines: readonly SaleLineInvoiceLine[];
  /** The line's `pos_order_line_ids`. */
  readonly posLines: readonly PosQtyLine[];
  /** The line's `pos_order_line_ids.refund_orderline_ids`. */
  readonly refundLines: readonly PosQtyLine[];
  /** `sale_line.product_id.uom_id`. */
  readonly productUom: UnitOfMeasure;
  /** `sale_line.product_uom_id`. */
  readonly saleLineUom: UnitOfMeasure;
}

export interface SaleLineQtyInvoiced {
  readonly lineId: Id;
  readonly qtyInvoiced: number;
}

/**
 * `_prepare_qty_invoiced` (:146-164). The super value is the base. POS lines and
 * their refunds whose order is neither cancel nor draft are converted from
 * the product UoM back to the sale line UoM (`p2s`) and added. For a down
 * payment with such POS lines the super convention is replaced: the invoiced
 * quantity is the signed invoice quantity itself (out invoice +, other move
 * types -, cancelled moves skipped), because 'sale' would count the
 * deduction alone as invoiced while the POS line is the +1.
 */
export function prepareQtyInvoiced(
  lines: readonly SaleLineQtyInvoicedInput[],
): SaleLineQtyInvoiced[] {
  return lines.map((line) => {
    let qtyInvoiced = line.baseQtyInvoiced;
    const posLines = line.posLines.filter(
      (posLine) => !['cancel', 'draft'].includes(posLine.orderState),
    );
    if (line.isDownpayment && posLines.length > 0) {
      qtyInvoiced = line.invoiceLines
        .filter((invoiceLine) => invoiceLine.moveState !== 'cancel')
        .reduce(
          (total, invoiceLine) =>
            total + (invoiceLine.moveType === 'out_invoice' ? 1 : -1) * invoiceLine.quantity,
          0,
        );
    }
    qtyInvoiced += posLines.reduce(
      (total, posLine) =>
        total +
        convertSaleLineQty({
          qty: posLine.qty,
          direction: 'p2s',
          productUom: line.productUom,
          saleLineUom: line.saleLineUom,
        }),
      0,
    );
    qtyInvoiced += line.refundLines
      .filter((refundLine) => !['cancel', 'draft'].includes(refundLine.orderState))
      .reduce(
        (total, refundLine) =>
          total +
          convertSaleLineQty({
            qty: refundLine.qty,
            direction: 'p2s',
            productUom: line.productUom,
            saleLineUom: line.saleLineUom,
          }),
        0,
      );
    return { lineId: line.id, qtyInvoiced };
  });
}
