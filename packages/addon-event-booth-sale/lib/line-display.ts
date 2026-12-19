// Pure ports of the event booth parts of the sale order line display.
// Source: odoo-old/addons/event_booth_sale/models/sale_order_line.py (pinned
// 67611077d3ee):
//   _get_sale_order_line_multiline_description_sale :91-94
//   _get_display_price                              :96-106
// The contextual pricelist reads and the currency conversion are the
// caller's (sale's _get_pricelist_price_context and _convert_to_sol_currency).

import { getBoothMultilineDescription } from './booth';

export interface MultilineDescriptionSaleInput {
  /** event_id.display_name; Odoo interpolates False when the event is empty. */
  readonly eventDisplayName: string | null;
  /** event_booth_pending_ids mapped to their names. */
  readonly pendingBoothNames: readonly string[];
  /** super()._get_sale_order_line_multiline_description_sale(). */
  readonly fallbackDescription: string;
}

/**
 * `_get_sale_order_line_multiline_description_sale` (sale_order_line.py:91-94):
 * a line with pending booths describes them through
 * _get_booth_multiline_description (event_booth.py:45-49); other lines keep
 * sale's description.
 */
export function getSaleOrderLineMultilineDescriptionSale(
  input: MultilineDescriptionSaleInput,
): string {
  if (input.pendingBoothNames.length === 0) return input.fallbackDescription;
  return getBoothMultilineDescription({
    eventDisplayName: input.eventDisplayName ?? 'False',
    boothNames: input.pendingBoothNames,
  });
}

/** One pending booth, reduced to the two prices the display price reads. */
export interface BoothDisplayPriceBooth {
  /** event.booth.price. */
  readonly price: number;
  /** booth_category_id.price_reduce in the pricelist context. */
  readonly categoryPriceReduce: number;
}

export interface BoothDisplayPriceInput {
  readonly pendingBooths: readonly BoothDisplayPriceBooth[];
  readonly hasEvent: boolean;
  /** pricelist_item_id._show_discount(). */
  readonly showDiscount: boolean;
  /** event_id.company_id.currency_id or env.company.currency_id. */
  readonly companyCurrencyId: bigint;
  /** sale's _convert_to_sol_currency for this line. */
  readonly convertToSolCurrency: (amount: number, currencyId: bigint) => number;
  /** super()._get_display_price(). */
  readonly fallbackPrice: number;
}

/**
 * `_get_display_price` (sale_order_line.py:96-106): a line with pending booths
 * on an event sums the booths' reduced price, or their plain price when the
 * pricelist shows a discount, and converts the total from the event company
 * currency to the order currency; other lines keep sale's price.
 */
export function computeBoothDisplayPrice(input: BoothDisplayPriceInput): number {
  if (input.pendingBooths.length === 0 || !input.hasEvent) return input.fallbackPrice;
  const totalPrice = input.pendingBooths.reduce(
    (total, booth) => total + (input.showDiscount ? booth.price : booth.categoryPriceReduce),
    0,
  );
  return input.convertToSolCurrency(totalPrice, input.companyCurrencyId);
}
