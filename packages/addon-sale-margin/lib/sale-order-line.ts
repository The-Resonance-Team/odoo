// sale.order.line margin computes (odoo-old/addons/sale_margin/models/
// sale_order_line.py): the precision constant (:7), _compute_purchase_price
// (:43-59), _compute_margin (:61-65), _compute_margin_percent (:67-75), the
// _get_subtotal/_get_product_qty/_get_discount helpers (:111-142) and
// _prepare_template_line_values (:165-170).
//
// The ORM fields, their depends wiring and the writes stay in the caller:
// quantities, subtotals and prices arrive as plain numbers, a UoM as
// addon-uom's UnitOfMeasure, and the currency conversion as a callback
// (sale.order.line._convert_to_sol_currency is not an addon-sale entry point).

import { computePrice, floatRound } from '@odoo/addon-uom';

import type { UnitOfMeasure } from '@odoo/addon-uom';

/** MARGIN_PERCENT_PRECISION (:7): the digits of the stored margin percentage. */
export const MARGIN_PERCENT_PRECISION = 4;

/** The fields the addon adds to sale.order.line (:13-41). */
export const SALE_ORDER_LINE_MARGIN_FIELDS = [
  'margin',
  'margin_percent',
  'purchase_price',
] as const;

export interface MarginLineInput {
  /** price_unit. */
  readonly priceUnit: number;
  /** price_subtotal, the stored tax-excluded total. */
  readonly priceSubtotal: number;
  /** product_uom_qty. */
  readonly productUomQty: number;
  /** qty_delivered. */
  readonly qtyDelivered: number;
}

/**
 * _get_subtotal (:111-121): a line added from a delivery (delivered quantity,
 * no ordered quantity) is valued at price_unit * qty_delivered, else at
 * price_subtotal. Python truthiness: only 0 is false, NaN is true.
 */
export function computeMarginSubtotal(input: MarginLineInput): number {
  if (input.qtyDelivered !== 0 && input.productUomQty === 0) {
    return input.priceUnit * input.qtyDelivered;
  }
  return input.priceSubtotal;
}

/** _get_product_qty (:123-133): the delivered quantity for a delivery line, else product_uom_qty. */
export function computeMarginProductQty(
  input: Pick<MarginLineInput, 'productUomQty' | 'qtyDelivered'>,
): number {
  if (input.qtyDelivered !== 0 && input.productUomQty === 0) {
    return input.qtyDelivered;
  }
  return input.productUomQty;
}

/** _get_discount (:135-142): the multiplier a 100-based discount leaves, 1 - discount / 100. */
export function computeMarginDiscount(discount: number): number {
  return 1 - discount / 100;
}

/** _compute_margin (:61-65): subtotal minus cost times quantity. */
export function computeLineMargin(
  input: MarginLineInput & { readonly purchasePrice: number },
): number {
  const totalCost = input.purchasePrice * computeMarginProductQty(input);
  return computeMarginSubtotal(input) - totalCost;
}

/**
 * _compute_margin_percent (:67-75): the margin over the subtotal rounded to
 * MARGIN_PERCENT_PRECISION, or null (Odoo's None) when the subtotal is zero.
 */
export function computeLineMarginPercent(margin: number, subtotal: number): number | null {
  if (subtotal === 0) return null;
  return floatRound(margin / subtotal, { precisionDigits: MARGIN_PERCENT_PRECISION });
}

export interface PurchasePriceInput {
  /** _is_product_line(): not a section/note, combo sub-line, delivery or down payment. */
  readonly isProductLine: boolean;
  /** product_id.uom_id; null when the line has no product (a product always has a UoM). */
  readonly productUom: UnitOfMeasure | null;
  /** product_uom_id. */
  readonly lineUom: UnitOfMeasure | null;
  /** product_id.standard_price. */
  readonly standardPrice: number;
  /**
   * sale.order.line._convert_to_sol_currency(amount, product.cost_currency_id).
   * Identity when omitted (Odoo returns the amount unchanged for an absent or
   * equal currency); a differing currency converts through pkg-currency.
   */
  readonly convertToSolCurrency?: (amount: number) => number;
}

/**
 * _compute_purchase_price (:43-59): 0 on a non-product line, unchanged (null)
 * on a product line without a product, else the standard price converted to
 * the line UoM and then to the line currency.
 */
export function computeLinePurchasePrice(input: PurchasePriceInput): number | null {
  if (!input.isProductLine) return 0.0;
  if (input.productUom === null) return null;
  const productCost = computePrice(input.standardPrice, input.productUom, input.lineUom);
  return input.convertToSolCurrency ? input.convertToSolCurrency(productCost) : productCost;
}

export interface TemplateLineMarginValuesInput {
  readonly productId: bigint | null;
  readonly purchasePrice: number;
  /** The values returned by the super _prepare_template_line_values. */
  readonly values: Readonly<Record<string, unknown>>;
}

/**
 * _prepare_template_line_values (:165-170): a productless template line keeps
 * its purchase price in the prepared values.
 */
export function withTemplateLinePurchasePrice(
  input: TemplateLineMarginValuesInput,
): Record<string, unknown> {
  if (input.productId !== null) return { ...input.values };
  return { ...input.values, purchase_price: input.purchasePrice };
}
