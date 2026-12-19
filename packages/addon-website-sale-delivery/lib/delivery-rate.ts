// Delivery rate values of the website delivery controllers.
// Odoo 20 source: odoo-old/addons/website_sale/controllers/delivery.py:100-297

import type { DeliveryRate } from './delivery-method';

/** Tax totals as account.tax compute_all returns them. */
export interface RateTaxTotals {
  readonly totalExcluded: number;
  readonly totalIncluded: number;
}

/**
 * _get_rate tax application (controllers/delivery.py:276-297): only a
 * successful rate with taxes is recomputed; the express checkout flow always
 * keeps the tax-included total, otherwise the website tax display decides.
 * `taxTotals` is null when the (mapped) tax set is empty.
 */
export function applyRateTaxes(input: {
  readonly success: boolean;
  readonly price: number;
  readonly isExpressCheckoutFlow: boolean;
  readonly taxDisplay: string;
  readonly taxTotals?: RateTaxTotals | null;
}): number {
  if (!input.success || !input.taxTotals) return input.price;
  if (!input.isExpressCheckoutFlow && input.taxDisplay === 'tax_excluded') {
    return input.taxTotals.totalExcluded;
  }
  return input.taxTotals.totalIncluded;
}

/** One delivery method as the express checkout reads it. */
export interface ExpressCheckoutMethodFacts {
  readonly id: number;
  /**
   * getattr(dm, `${delivery_type}_use_locations`): undefined when the field
   * does not exist on the carrier.
   */
  readonly useLocations?: boolean | null;
  readonly rate: DeliveryRate;
}

/** One priced delivery method. */
export interface ExpressCheckoutMethodPrice {
  readonly id: number;
  readonly price: number;
}

/**
 * _get_delivery_methods_express_checkout (controllers/delivery.py:238-255):
 * keep the carriers with a successful rate, except those whose delivery type
 * uses pickup locations (express checkout cannot select a location).
 */
export function selectExpressCheckoutDeliveryMethods(
  methods: readonly ExpressCheckoutMethodFacts[],
): ExpressCheckoutMethodPrice[] {
  const selected: ExpressCheckoutMethodPrice[] = [];
  for (const method of methods) {
    if (!method.rate.success) continue;
    // hasattr(dm, fname) and getattr(dm, fname): a missing field is not a skip.
    if (method.useLocations) continue;
    selected.push({ id: method.id, price: method.rate.price });
  }
  return selected;
}

/** One delivery method of the express checkout response. */
export interface PricedDeliveryMethod {
  readonly id: number;
  readonly name: string;
  readonly description: string | false | null;
  readonly minorAmount: number;
}

/**
 * The sorted(... key=minorAmount) of express_checkout_process_delivery_address
 * (controllers/delivery.py:196-209). The sort is stable, like Python's.
 */
export function sortDeliveryMethodsByPrice<T extends { readonly minorAmount: number }>(
  methods: readonly T[],
): T[] {
  return [...methods].sort((left, right) => left.minorAmount - right.minorAmount);
}

/**
 * The cheapest-method preselection (controllers/delivery.py:211-226): the
 * cheapest id when it is not the current carrier and is still an available
 * method; otherwise null.
 */
export function selectCheapestDeliveryMethodId(input: {
  readonly sortedMethodIds: readonly number[];
  readonly currentCarrierId?: number | false | null;
  readonly availableMethodIds: readonly number[];
}): number | null {
  const cheapestId = input.sortedMethodIds[0];
  if (cheapestId === undefined || cheapestId === input.currentCarrierId) return null;
  return input.availableMethodIds.includes(cheapestId) ? cheapestId : null;
}

/** Build the sorted delivery methods payload (controllers/delivery.py:196-209). */
export function buildExpressCheckoutMethods(input: {
  readonly methods: readonly {
    readonly id: number;
    readonly name: string;
    readonly description: string | false | null;
    readonly price: number;
  }[];
  readonly toMinorUnits: (amount: number) => number;
}): PricedDeliveryMethod[] {
  return sortDeliveryMethodsByPrice(
    input.methods.map((method) => ({
      id: method.id,
      name: method.name,
      description: method.description,
      minorAmount: input.toMinorUnits(method.price),
    })),
  );
}

/** The express checkout response (controllers/delivery.py:230-236). */
export function buildExpressCheckoutResponse(input: {
  readonly methods: readonly PricedDeliveryMethod[];
  readonly amountWithoutDelivery: number;
  readonly toMinorUnits: (amount: number) => number;
}): {
  readonly delivery_methods: readonly PricedDeliveryMethod[];
  readonly adjusted_minor_amount: number;
} {
  return {
    delivery_methods: input.methods,
    adjusted_minor_amount: input.toMinorUnits(input.amountWithoutDelivery),
  };
}
