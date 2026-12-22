import { prepareProductBaseLine } from '@odoo/addon-account';
import type { ProductBaseLineInput } from '@odoo/addon-account';
import { computeBaseLinesTaxDetails } from '@odoo/pkg-tax';
import type { CompanyInput } from '@odoo/pkg-tax';

/**
 * Privilege discount amounts of an invoice line.
 *
 * Source: l10n_ph_invoice/models/account_move_line.py:17-43,
 * l10n_ph_invoice/models/l10n_ph_discount_privilege_line_mixin.py:81-105 and
 * :153-164, and odoo-old/addons/account/models/account_move.py:1681-1707.
 */

export interface SkipDiscountAmountsInput {
  readonly displayType: string;
  readonly moveIsSaleDocument: boolean;
}

/**
 * `_l10n_ph_skip_discount_amounts` (account_move_line.py:17-19): only product
 * lines of a sale document receive privilege discount amounts.
 */
export function skipDiscountAmounts(input: SkipDiscountAmountsInput): boolean {
  return input.displayType !== 'product' || !input.moveIsSaleDocument;
}

export interface DiscountPriceDetailsInput {
  /** The line as `_prepare_product_base_line_for_taxes_computation` reads it. */
  readonly baseLine: ProductBaseLineInput;
  readonly company: CompanyInput;
  /** The line's stored `price_subtotal` (after its current discount). */
  readonly priceSubtotal: number;
  /** The line's stored `price_total` (after its current discount). */
  readonly priceTotal: number;
}

export interface DiscountPriceDetails {
  /** Gross price subtotal, recomputed with no discount. */
  readonly grossPriceSubtotal: number;
  /** `gross_price_subtotal - price_subtotal`. */
  readonly subtotalPriceDiscount: number;
  /** Gross price total, recomputed with no discount. */
  readonly grossPriceTotal: number;
  /** `gross_price_total - price_total`. */
  readonly totalPriceDiscount: number;
}

/**
 * `_l10n_ph_get_discount_price_details` (account_move_line.py:21-43): the
 * gross amounts are recomputed through the tax engine on a base line without
 * discount, because the stored subtotal/total are rounded and are zero at a
 * 100% discount. `prepareProductBaseLine` ports the base-line preparation and
 * `computeBaseLinesTaxDetails` the raw tax details; the raw totals are read
 * before rounding, exactly like Odoo.
 */
export function discountPriceDetails(input: DiscountPriceDetailsInput): DiscountPriceDetails {
  const [computed] = computeBaseLinesTaxDetails(
    [prepareProductBaseLine({ ...input.baseLine, discount: 0 })],
    input.company,
  );
  const grossPriceSubtotal = computed!.taxDetails.rawTotalExcludedCurrency;
  const grossPriceTotal = computed!.taxDetails.rawTotalIncludedCurrency;
  return {
    grossPriceSubtotal,
    subtotalPriceDiscount: grossPriceSubtotal - input.priceSubtotal,
    grossPriceTotal,
    totalPriceDiscount: grossPriceTotal - input.priceTotal,
  };
}

export interface DiscountAmountsInput {
  readonly skip: boolean;
  readonly subtotalPriceDiscount: number;
  readonly hasPrivilege: boolean;
}

export interface DiscountAmounts {
  readonly regularDiscountAmount: number;
  readonly specialDiscountAmount: number;
}

/**
 * `_compute_l10n_ph_discount_amounts` (mixin:81-105): a privileged line reports
 * the whole subtotal discount as the special discount (booked on the privilege
 * account, VAT excluded); a regular line reports it as the regular discount.
 */
export function computeDiscountAmounts(input: DiscountAmountsInput): DiscountAmounts {
  if (input.skip) return { regularDiscountAmount: 0.0, specialDiscountAmount: 0.0 };
  return input.hasPrivilege
    ? { regularDiscountAmount: 0.0, specialDiscountAmount: input.subtotalPriceDiscount }
    : { regularDiscountAmount: input.subtotalPriceDiscount, specialDiscountAmount: 0.0 };
}

export interface PreviewDiscountAmountInput {
  /** `privilege.discount_amount`; null for an empty privilege recordset. */
  readonly privilegeDiscountAmount: number | null;
  readonly grossPriceSubtotal: number;
}

/**
 * `_l10n_ph_get_preview_discount_amount` (mixin:153-164): gross subtotal times
 * the privilege fraction; an empty privilege yields 0.
 */
export function previewDiscountAmount(input: PreviewDiscountAmountInput): number {
  if (input.privilegeDiscountAmount == null) return 0.0;
  return input.grossPriceSubtotal * input.privilegeDiscountAmount;
}
