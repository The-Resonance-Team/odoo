/**
 * Sale-order-line hooks of the Philippine discount-privilege bridge.
 *
 * Source: l10n_ph_sale/models/sale_order_line.py:11-70 and the sale core
 * helpers in odoo-old/addons/sale/models/sale_order_line.py:2251-2283.
 */

/** The values `_is_product_line` reads from a `sale.order.line`. */
export interface ProductLineState {
  /** `display_type`: '' for a product line, 'line_section' or 'line_note'. */
  readonly displayType: string;
  /** `_is_delivery()`: true for a delivery line. */
  readonly isDelivery: boolean;
  /** The `is_downpayment` field value. */
  readonly isDownpayment: boolean;
  /** `_is_discount_line()`: the product is the company sale-discount product. */
  readonly isDiscountLine: boolean;
}

/**
 * `_is_product_line` (sale_order_line.py:2251-2263) with `_is_delivery`
 * (:2265-2268), `_is_downpayment` (:2270-2273) and `_is_discount_line`
 * (:2275-2278): a product line is not a section/note, combo sub-line,
 * delivery, down payment or global-discount line. The caller resolves the
 * model-specific flags.
 */
export function isProductLine(line: ProductLineState): boolean {
  const isDownpayment = line.isDownpayment && !line.displayType;
  return !line.displayType && !line.isDelivery && !isDownpayment && !line.isDiscountLine;
}

/**
 * `_l10n_ph_skip_discount_amounts` (sale_order_line.py:17-19): section and
 * note lines never receive privilege discount amounts.
 */
export function skipDiscountAmounts(displayType: string): boolean {
  return Boolean(displayType);
}

export interface DiscountPriceDetailsInput {
  /** Gross price subtotal, recomputed by the tax engine with no discount. */
  readonly grossPriceSubtotal: number;
  /** Gross price total, recomputed by the tax engine with no discount. */
  readonly grossPriceTotal: number;
  /** The line's stored `price_subtotal` (after its current discount). */
  readonly priceSubtotal: number;
  /** The line's stored `price_total` (after its current discount). */
  readonly priceTotal: number;
}

export interface DiscountPriceDetails {
  readonly grossPriceSubtotal: number;
  readonly subtotalPriceDiscount: number;
  readonly grossPriceTotal: number;
  readonly totalPriceDiscount: number;
}

/**
 * `_l10n_ph_get_discount_price_details` (sale_order_line.py:21-42): Odoo
 * returns `(gross_subtotal, gross_subtotal - price_subtotal, gross_total,
 * gross_total - price_total)`. The gross amounts are recomputed on a base
 * line with `discount=0` (lines 30-36); that tax-engine step is the account
 * layer's (addon-account / pkg-tax), so the caller passes its result in.
 */
export function discountPriceDetails(input: DiscountPriceDetailsInput): DiscountPriceDetails {
  return {
    grossPriceSubtotal: input.grossPriceSubtotal,
    subtotalPriceDiscount: input.grossPriceSubtotal - input.priceSubtotal,
    grossPriceTotal: input.grossPriceTotal,
    totalPriceDiscount: input.grossPriceTotal - input.priceTotal,
  };
}

/** Odoo `Command.set(ids)` for a x2many field: the `(6, 0, ids)` tuple. */
export type TaxIdsSetCommand = readonly [6, 0, readonly number[]];

export interface InvoiceLinePrivilegeSource {
  /** `l10n_ph_discount_privilege_id.id`, or null for an empty recordset. */
  readonly privilegeId: number | null;
  /** `l10n_ph_original_tax_ids.ids`. */
  readonly originalTaxIds: readonly number[];
  readonly originalPriceUnit: number;
  readonly originalDiscount: number;
}

/** The `_prepare_invoice_line` values that carry a privilege to the invoice. */
export interface InvoiceLinePrivilegeValues {
  readonly l10n_ph_discount_privilege_id: number;
  readonly l10n_ph_original_tax_ids: readonly [TaxIdsSetCommand];
  readonly l10n_ph_original_price_unit: number;
  readonly l10n_ph_original_discount: number;
}

/**
 * `_prepare_invoice_line` (sale_order_line.py:57-70): a privileged line
 * propagates the privilege and its original taxes, price unit and discount to
 * the invoice line, the taxes wrapped in `Command.set`. Returns null when the
 * line has no privilege, in which case Odoo leaves the prepared values
 * untouched.
 */
export function invoiceLinePrivilegeValues(
  source: InvoiceLinePrivilegeSource,
): InvoiceLinePrivilegeValues | null {
  if (source.privilegeId == null) return null;
  return {
    l10n_ph_discount_privilege_id: source.privilegeId,
    l10n_ph_original_tax_ids: [[6, 0, [...source.originalTaxIds]]],
    l10n_ph_original_price_unit: source.originalPriceUnit,
    l10n_ph_original_discount: source.originalDiscount,
  };
}
