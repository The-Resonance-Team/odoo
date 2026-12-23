/**
 * Sale Discounts wizard interplay.
 *
 * Source: l10n_ph_sale/wizard/sale_order_discount.py:9-13.
 */

/** The only line field `_get_discountable_order_lines` reads. */
export interface DiscountableOrderLine {
  /** `l10n_ph_discount_privilege_id` is set. */
  readonly hasDiscountPrivilege: boolean;
}

/**
 * `_get_discountable_order_lines` (:9-13): SC/PWD privileged lines are managed
 * exclusively by the discount-privilege wizard, so the standard Discounts
 * wizard never double-discounts them, per line or globally.
 */
export function discountableOrderLines<T extends DiscountableOrderLine>(
  lines: readonly T[],
): readonly T[] {
  return lines.filter((line) => !line.hasDiscountPrivilege);
}
