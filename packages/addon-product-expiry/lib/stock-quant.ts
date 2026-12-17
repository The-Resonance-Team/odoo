// Pure ports of the product_expiry extensions of stock.quant.
// Source: odoo-old/addons/product_expiry/models/stock_quant.py (pinned
// 67611077d3ee):
//   _get_gs1_barcode              :15-22
//   _get_removal_strategy_order   :24-28
//   _compute_available_quantity  :30-36
//   _set_view_context            :38-42

import { computeAvailableQuantity } from '@odoo/addon-stock';

import { compareOdooDateTimes, formatGs1Date, type OdooDateTime } from './dates';

export interface Gs1BarcodeInput {
  readonly useExpirationDate: boolean;
  readonly expirationDate: OdooDateTime | null;
  readonly useDate: OdooDateTime | null;
  /** The super barcode. */
  readonly barcode: string;
}

/**
 * `_get_gs1_barcode` (:15-22): an expirable quant prefixes the expiration
 * date as AI 17 and the best-before date as AI 15, each 'YYMMDD', expiration
 * first in the final string (it is prepended before the use date).
 */
export function computeGs1Barcode(input: Gs1BarcodeInput): string {
  let barcode = input.barcode;
  if (!input.useExpirationDate) return barcode;
  if (input.expirationDate) barcode = `17${formatGs1Date(input.expirationDate)}${barcode}`;
  if (input.useDate) barcode = `15${formatGs1Date(input.useDate)}${barcode}`;
  return barcode;
}

/** `_get_removal_strategy_order` (:24-28): FEFO removes by removal date, then in date, then id. */
export function computeRemovalStrategyOrder(removalStrategy: string, fallback: string): string {
  if (removalStrategy === 'fefo') return 'removal_date, in_date, id';
  return fallback;
}

export interface QuantAvailableQuantityInput {
  readonly quantity: number;
  readonly reservedQuantity: number;
  readonly useExpirationDate: boolean;
  readonly removalDate: OdooDateTime | null;
  readonly now: OdooDateTime;
}

/**
 * `_compute_available_quantity` (:30-36): the stock available quantity, then
 * an expirable quant whose removal date is reached is no longer fresh and is
 * forced to 0.
 */
export function computeAvailableQuantityWithExpiry(input: QuantAvailableQuantityInput): number {
  const available = computeAvailableQuantity({
    quantity: input.quantity,
    reservedQuantity: input.reservedQuantity,
  });
  if (
    input.useExpirationDate &&
    input.removalDate !== null &&
    compareOdooDateTimes(input.removalDate, input.now) <= 0
  ) {
    return 0;
  }
  return available;
}

/**
 * `_set_view_context` (:38-42): a default product that uses expiration dates
 * opens the quant view with `show_removal_date`.
 */
export function computeQuantViewContext(input: {
  readonly hasDefaultProduct: boolean;
  readonly productUseExpirationDate: boolean;
  readonly context: Readonly<Record<string, unknown>>;
}): Readonly<Record<string, unknown>> {
  if (input.hasDefaultProduct && input.productUseExpirationDate) {
    return { ...input.context, show_removal_date: true };
  }
  return input.context;
}
