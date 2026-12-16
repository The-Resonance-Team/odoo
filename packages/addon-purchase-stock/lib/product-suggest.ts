// Pure ports of Odoo 20 purchase_stock product suggestion computes.
// Source: odoo-old/addons/purchase_stock/models/product.py
//   _onchange_buy_route             :17-32
//   _compute_suggested_quantity    :44-60
//   _search_suggested_quantity     :62-73 (matching part)
//   _compute_suggest_estimated_price :75-90
//   _compute_quantities_dict       :95-106
//
// The functions take plain values: no recordset, ORM cache, database or
// translation. Rounding comes from @odoo/addon-uom.

import { floatRound } from '@odoo/addon-uom';

export interface BuyRouteWarning {
  readonly title: string;
  readonly message: string;
}

/**
 * _onchange_buy_route (product.py:17-32): a non-purchasable product that still
 * has an active buy route warns. The message is Odoo's English source text; it
 * is not translated here.
 */
export function getBuyRouteWarning(input: {
  readonly purchaseOk: boolean;
  /** self.route_ids._origin. */
  readonly originRouteIds: readonly bigint[];
  /** The route of an active buy rule whose operation type is incoming. */
  readonly buyRouteIds: readonly bigint[];
}): BuyRouteWarning | null {
  if (input.purchaseOk) return null;
  if (!input.buyRouteIds.some((routeId) => input.originRouteIds.includes(routeId))) return null;
  return {
    title: 'Warning!',
    message: 'This product has the "Buy" route checked but is not purchasable.',
  };
}

export interface SuggestedQuantityInput {
  /** context suggest_based_on: 'actual_demand', a period or null. */
  readonly basedOn?: string | null;
  readonly percent: number;
  readonly days: number;
  readonly virtualAvailable: number;
  readonly monthlyDemand: number;
  readonly qtyAvailable: number;
  readonly incomingQty: number;
}

/**
 * _compute_suggested_quantity (product.py:44-60): on actual demand, a
 * negative forecast suggests a share of the gap; on a period, a positive
 * monthly demand suggests the shortfall over the period, minus on hand and
 * incoming. The result is rounded UP to an integer and never negative.
 */
export function computeSuggestedQuantity(input: SuggestedQuantityInput): number {
  const roundUp = (value: number): number =>
    Math.max(floatRound(value, { precisionDigits: 0, roundingMethod: 'UP' }), 0);
  if (input.basedOn === 'actual_demand') {
    if (input.virtualAvailable >= 0) return 0;
    return roundUp((-input.virtualAvailable * input.percent) / 100);
  }
  if (input.basedOn) {
    if (input.monthlyDemand <= 0) return 0;
    const monthlyRatio = input.days / (365.25 / 12);
    const qty =
      (input.monthlyDemand * monthlyRatio * input.percent) / 100 -
      (Math.max(input.qtyAvailable, 0) + Math.max(input.incomingQty, 0));
    return roundUp(qty);
  }
  return 0;
}

/**
 * _search_suggested_quantity (product.py:62-73), matching part: the search
 * returns the products whose suggested quantity matches; 'in' and 'not in' are
 * not implemented (null). The ORM search that feeds the products is out of
 * scope.
 */
export function filterProductsBySuggestedQuantity(
  products: readonly { readonly id: bigint; readonly suggestedQty: number }[],
  operator: string,
  value: number,
): bigint[] | null {
  if (operator === 'in' || operator === 'not in') return null;
  const matches = (actual: number): boolean => {
    switch (operator) {
      case '=':
        return actual === value;
      case '!=':
        return actual !== value;
      case '>':
        return actual > value;
      case '>=':
        return actual >= value;
      case '<':
        return actual < value;
      case '<=':
        return actual <= value;
      default:
        return false;
    }
  };
  return products.filter((product) => matches(product.suggestedQty)).map((product) => product.id);
}

/**
 * _compute_suggest_estimated_price (product.py:75-90): the selected seller's
 * discounted price (or the standard price) times the suggested quantity. The
 * two _select_seller calls are the caller's seller selection.
 */
export function computeSuggestEstimatedPrice(input: {
  readonly suggestedQty: number;
  readonly sellerPriceDiscounted: number | null;
  readonly standardPrice: number;
}): number {
  if (input.suggestedQty <= 0) return 0;
  const price = input.sellerPriceDiscounted ?? input.standardPrice;
  return price * input.suggestedQty;
}

/**
 * _compute_quantities_dict (product.py:95-106): with a suggestion period the
 * forecast horizon is now plus that many days; otherwise the given to_date is
 * kept.
 */
export function adjustToDateForSuggestion(input: {
  readonly hasSuggestBasedOn: boolean;
  readonly hasSuggestDays: boolean;
  readonly suggestDays: number;
  readonly now: Date;
  readonly toDate: Date | null;
}): Date | null {
  if (input.hasSuggestBasedOn && input.hasSuggestDays) {
    return new Date(input.now.getTime() + input.suggestDays * 24 * 60 * 60 * 1000);
  }
  return input.toDate;
}
