// Pure ports of the pos.order.line amount, margin, discount and onchange
// computes of Odoo 20.
// Source: odoo-old/addons/point_of_sale/models/pos_order_line.py
//   _is_tip_line             :121-125
//   _compute_amount_line_all :164-182
//   _onchange_qty            :195-211
//   _compute_margin          :241-251
//   _get_discount_amount     :253-258
//   _has_discount            :267-268
//   _get_price_no_discount   :270-284
//
// The functions take plain values: no recordset, ORM or database. Taxes are
// the fiscal-position-mapped taxes (`tax_ids_after_fiscal_position`), which
// the caller resolves with `account.fiscal.position.map_tax`.

import { computeAll } from '@odoo/pkg-tax';
import type { ComputeAllInput, GroupTaxInput, RoundingMethodInput, TaxInput } from '@odoo/pkg-tax';
import { floatCompare, floatIsZero } from '@odoo/pkg-currency/float-round';

import type { OpaqueId } from './common';

/** A line's taxable values, shared by every compute that calls `compute_all`. */
export interface TaxableLine {
  readonly priceUnit: number;
  readonly taxes: readonly (TaxInput | GroupTaxInput)[];
  /** Fields read by `code` taxes; see pkg-tax. */
  readonly product?: ComputeAllInput['product'];
  readonly productUom?: ComputeAllInput['productUom'];
}

export interface OrderLineAmountInput extends TaxableLine {
  readonly quantity: number;
  readonly discount?: number;
  /** `res.currency.rounding` of the order currency. */
  readonly currencyRounding: number;
  /** `company.tax_calculation_rounding_method`. */
  readonly taxRoundingMethod: RoundingMethodInput;
  readonly isRefundOrNegative: boolean;
  readonly specialMode?: ComputeAllInput['specialMode'];
  readonly documentTaxMode?: ComputeAllInput['documentTaxMode'];
}

export interface OrderLineAmounts {
  readonly priceSubtotal: number;
  readonly priceSubtotalIncl: number;
}

/**
 * _compute_amount_line_all: the discounted unit price, the quantity forced
 * negative on a refund or negative order (all lines must be negative there),
 * and the absolute tax totals. `qty` is Odoo's optional override; 0 falls back
 * to the line quantity, like `qty or self.qty`.
 */
export function computeAmountLineAll(
  input: OrderLineAmountInput,
  quantityOverride?: number,
): OrderLineAmounts {
  const quantity = quantityOverride || input.quantity;
  const lineQuantity = input.isRefundOrNegative ? -Math.abs(quantity) : quantity;
  const price = input.priceUnit * (1 - (input.discount ?? 0) / 100);
  const taxes = computeAll({
    priceUnit: price,
    quantity: lineQuantity,
    taxes: input.taxes,
    precisionRounding: input.currencyRounding,
    roundingMethod: input.taxRoundingMethod,
    specialMode: input.specialMode,
    documentTaxMode: input.documentTaxMode,
    product: input.product,
    productUom: input.productUom,
  });
  // Line prices are always positive.
  return {
    priceSubtotal: Math.abs(taxes.totalExcluded),
    priceSubtotalIncl: Math.abs(taxes.totalIncluded),
  };
}

export interface OnchangeAmountsInput extends TaxableLine {
  readonly quantity: number;
  readonly discount?: number;
  readonly currencyRounding: number;
  readonly taxRoundingMethod: RoundingMethodInput;
  /** `self.product_id` is set; without a product Odoo leaves the fields alone. */
  readonly hasProduct: boolean;
  readonly specialMode?: ComputeAllInput['specialMode'];
  readonly documentTaxMode?: ComputeAllInput['documentTaxMode'];
}

/**
 * _onchange_qty: without a product nothing is computed (null, the caller keeps
 * the fields); without taxes both subtotals are the discounted price times the
 * quantity; with taxes they are the raw tax totals (not absolute here).
 */
export function computeOnchangeAmounts(input: OnchangeAmountsInput): OrderLineAmounts | null {
  if (!input.hasProduct) return null;
  const price = input.priceUnit * (1 - (input.discount ?? 0) / 100);
  if (input.taxes.length === 0) {
    const amount = price * input.quantity;
    return { priceSubtotal: amount, priceSubtotalIncl: amount };
  }
  const taxes = computeAll({
    priceUnit: price,
    quantity: input.quantity,
    taxes: input.taxes,
    precisionRounding: input.currencyRounding,
    roundingMethod: input.taxRoundingMethod,
    specialMode: input.specialMode,
    documentTaxMode: input.documentTaxMode,
    product: input.product,
    productUom: input.productUom,
  });
  return { priceSubtotal: taxes.totalExcluded, priceSubtotalIncl: taxes.totalIncluded };
}

export interface TipLineInput {
  readonly ifaceTipproduct: boolean;
  readonly tipProductId: OpaqueId | null;
  readonly productId: OpaqueId | null;
}

/** _is_tip_line: the tip product only counts when the config enables tips. */
export function isTipLine(input: TipLineInput): boolean {
  return (
    input.ifaceTipproduct && input.tipProductId !== null && input.productId === input.tipProductId
  );
}

export interface LineMarginInput {
  readonly priceSubtotal: number;
  readonly totalCost: number;
  readonly isRefundOrNegative: boolean;
  readonly isCombo: boolean;
  /** `res.currency.rounding`. */
  readonly currencyRounding: number;
}

export interface LineMargin {
  readonly margin: number;
  readonly marginPercent: number;
}

/**
 * _compute_margin: a combo line has no margin; otherwise the signed subtotal
 * minus the cost, and the margin over the signed subtotal (0 when the subtotal
 * is zero at the currency rounding).
 */
export function computeLineMargin(input: LineMarginInput): LineMargin {
  if (input.isCombo) return { margin: 0, marginPercent: 0 };
  const sign = input.isRefundOrNegative ? -1 : 1;
  const margin = input.priceSubtotal * sign - input.totalCost;
  const isZero = floatIsZero(input.priceSubtotal, { precisionRounding: input.currencyRounding });
  return {
    margin,
    marginPercent: (!isZero && margin / (input.priceSubtotal * sign)) || 0,
  };
}

export interface DiscountAmountInput extends TaxableLine {
  readonly quantity: number;
  readonly currencyRounding: number;
  readonly taxRoundingMethod: RoundingMethodInput;
  readonly priceSubtotalIncl: number;
  readonly specialMode?: ComputeAllInput['specialMode'];
  readonly documentTaxMode?: ComputeAllInput['documentTaxMode'];
}

/**
 * _get_discount_amount: the tax-included price of the line without its
 * discount minus the stored tax-included subtotal, both as magnitudes, with
 * the line sign reapplied.
 */
export function getDiscountAmount(input: DiscountAmountInput): number {
  const original = computeAll({
    priceUnit: input.priceUnit,
    quantity: input.quantity,
    taxes: input.taxes,
    precisionRounding: input.currencyRounding,
    roundingMethod: input.taxRoundingMethod,
    specialMode: input.specialMode,
    documentTaxMode: input.documentTaxMode,
    product: input.product,
    productUom: input.productUom,
  }).totalIncluded;
  const sign = input.priceUnit * input.quantity < 0 ? -1 : 1;
  return sign * (Math.abs(original) - Math.abs(input.priceSubtotalIncl));
}

/** _has_discount: only a positive discount is a discount. */
export function hasDiscount(discount: number): boolean {
  return discount > 0;
}

export interface PriceNoDiscountInput extends TaxableLine {
  /** The parent line's quantity, used for the line and every combo child. */
  readonly quantity: number;
  readonly currencyRounding: number;
  readonly taxRoundingMethod: RoundingMethodInput;
  readonly ifaceTaxIncluded: 'total' | 'subtotal';
  /** Combo children of the line; empty for a normal line. */
  readonly comboLines?: readonly TaxableLine[];
  readonly specialMode?: ComputeAllInput['specialMode'];
  readonly documentTaxMode?: ComputeAllInput['documentTaxMode'];
}

/**
 * _get_price_no_discount: the line total at its unit price, tax included or
 * excluded as the config displays it. A combo parent sums its children, each
 * at the parent's quantity, like Odoo's nested `get_total`.
 */
export function getPriceNoDiscount(input: PriceNoDiscountInput): number {
  const total = (line: TaxableLine): number => {
    const taxes = computeAll({
      priceUnit: line.priceUnit,
      quantity: input.quantity,
      taxes: line.taxes,
      precisionRounding: input.currencyRounding,
      roundingMethod: input.taxRoundingMethod,
      specialMode: input.specialMode,
      documentTaxMode: input.documentTaxMode,
      product: line.product,
      productUom: line.productUom,
    });
    return input.ifaceTaxIncluded === 'total' ? taxes.totalIncluded : taxes.totalExcluded;
  };
  const comboLines = input.comboLines ?? [];
  if (comboLines.length === 0) return total(input);
  return comboLines.reduce((sum, line) => sum + total(line), 0);
}

export interface RefundQuantityInput {
  /** `refunded_orderline_id.qty`. */
  readonly refundedOrderLineQty: number;
  /** Sum of the other non-cancelled refund lines' quantities (negative). */
  readonly alreadyRefundedQty: number;
  readonly quantity: number;
}

export interface RefundQuantityCheck {
  readonly allowed: boolean;
  /** The quantity left to refund after this one; negative means too much. */
  readonly outstanding: number;
}

/**
 * The check of _onchange_qty: never refund more than the outstanding quantity
 * of the refunded line. Odoo raises ValidationError; the caller does.
 */
export function checkRefundQuantity(input: RefundQuantityInput): RefundQuantityCheck {
  const totalRefunded = Math.abs(input.alreadyRefundedQty) + Math.abs(input.quantity);
  const outstanding = Math.abs(input.refundedOrderLineQty) - totalRefunded;
  return { allowed: outstanding >= 0, outstanding };
}

/** _refunded_qty ordering helper: Odoo's `line.refunded_qty < line.qty`. */
export function isRefundableLine(line: {
  readonly qty: number;
  readonly refundedQty: number;
}): boolean {
  return line.refundedQty < line.qty;
}

/** _compute_refund_qty: the negated quantity of the non-cancelled refund lines. */
export function computeRefundedQty(
  refundLines: readonly { readonly qty: number; readonly orderState: string }[],
): number {
  return -refundLines
    .filter((line) => line.orderState !== 'cancel')
    .reduce((sum, line) => sum + line.qty, 0);
}

/**
 * _compute_has_refundable_lines: any line whose quantity exceeds what was
 * already refunded, compared at the `Product Unit` decimal precision.
 */
export function computeHasRefundableLines(
  lines: readonly { readonly qty: number; readonly refundedQty: number }[],
  productUnitDigits: number,
): boolean {
  return lines.some(
    (line) => floatCompare(line.qty, line.refundedQty, { precisionDigits: productUnitDigits }) > 0,
  );
}
