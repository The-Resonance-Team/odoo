// Delivery method selection and delivery-line plans of the website checkout.
// Odoo 20 source: odoo-old/addons/website_sale/models/sale_order.py:
// 461-513, 954-970, 1165-1207, 1411-1425.

import type { OdooDomainTerm } from './odoo-domain';

/** The carrier.rate_shipment values these decisions read. */
export interface DeliveryRate {
  readonly success: boolean;
  readonly price: number;
}

/**
 * _get_delivery_methods domain (sale_order.py:1195-1207): published carriers
 * of the order company, mirroring _check_company_domain (the company or no
 * company at all).
 */
export function buildDeliveryMethodsDomain(companyId?: number | null): OdooDomainTerm[] {
  return [
    ['website_published', '=', true],
    companyId ? ['company_id', 'in', [companyId, false]] : ['company_id', '=', false],
  ];
}

/** _get_delivery_methods filtered(...) half (sale_order.py:1206-1207). */
export function selectDeliveryMethods<T>(
  carriers: readonly T[],
  isAvailable: (carrier: T) => boolean,
): T[] {
  return carriers.filter(isAvailable);
}

/** The writes _set_delivery_method (sale_order.py:1165-1193) plans. */
export interface SetDeliveryMethodPlan {
  readonly removeDeliveryLine: true;
  readonly deliveryLine: { readonly carrierId: number; readonly price: number } | null;
  /** A date to write, null to clear it, undefined to leave it unchanged. */
  readonly commitmentDate: string | null | undefined;
}

/**
 * _set_delivery_method (sale_order.py:1165-1193): the old delivery line is
 * always removed; without a method or deliverable products nothing else
 * happens. A successful rate sets the line, then the commitment date keeps a
 * still-offered choice, falls back to the first offered day, or clears when no
 * day is offered. A failed rate leaves the date untouched.
 */
export function planSetDeliveryMethod(input: {
  readonly deliveryMethodId?: number | null;
  readonly hasDeliverableProducts: boolean;
  readonly rate?: DeliveryRate | null;
  readonly enableDeliveryEstimate: boolean;
  readonly estimatedDeliveryDays: readonly string[];
  readonly commitmentDate?: string | null;
}): SetDeliveryMethodPlan {
  const plan: SetDeliveryMethodPlan = {
    removeDeliveryLine: true,
    deliveryLine: null,
    commitmentDate: undefined,
  };
  if (!input.deliveryMethodId || !input.hasDeliverableProducts) return plan;
  if (!input.rate?.success) return plan;

  const deliveryLine = { carrierId: input.deliveryMethodId, price: input.rate.price };
  if (!input.enableDeliveryEstimate) return { ...plan, deliveryLine };
  if (input.estimatedDeliveryDays.length === 0) {
    return { ...plan, deliveryLine, commitmentDate: null };
  }
  const currentDate = input.commitmentDate ? input.commitmentDate.slice(0, 10) : undefined;
  if (!currentDate || !input.estimatedDeliveryDays.includes(currentDate)) {
    return { ...plan, deliveryLine, commitmentDate: input.estimatedDeliveryDays[0] };
  }
  return { ...plan, deliveryLine };
}

/**
 * _verify_cart_after_update delivery branch (sale_order.py:954-970): services
 * remove the delivery line, a carrier with a failed rate removes it too, and a
 * successful rate updates its price.
 */
export function planVerifyCartAfterUpdate(input: {
  readonly onlyServices: boolean;
  readonly carrierId?: number | null;
  readonly rate?: DeliveryRate | null;
}): { readonly removeDeliveryLine: boolean; readonly deliveryLinePrice?: number } {
  if (input.onlyServices) return { removeDeliveryLine: true };
  if (input.carrierId) {
    if (input.rate?.success) {
      return { removeDeliveryLine: false, deliveryLinePrice: input.rate.price };
    }
    return { removeDeliveryLine: true };
  }
  return { removeDeliveryLine: false };
}

/** _update_address delivery branch condition (sale_order.py:509-513). */
export function shouldRefreshDeliveryMethodOnAddressChange(input: {
  readonly carrierId?: number | null;
  readonly shippingAddressInFnames: boolean;
  readonly hasDeliverableProducts: boolean;
}): boolean {
  return Boolean(input.carrierId) && input.shippingAddressInFnames && input.hasDeliverableProducts;
}

/** The message _update_cart_taxes_and_prices adds (sale_order.py:1424). */
export const PRICES_CHANGED_ALERT = 'Prices have changed. Please review your cart.';

/**
 * _update_cart_taxes_and_prices (sale_order.py:1411-1425): after the tax and
 * price recomputation a carrier is re-rated, and a changed total adds the
 * warning alert. `compareAmounts` is currency-aware (res.currency.compare_amounts).
 */
export function planUpdateCartTaxesAndPrices(input: {
  readonly carrierId?: number | null;
  readonly amountTotal: number;
  readonly initialAmount: number;
  readonly compareAmounts: (left: number, right: number) => number;
}): {
  readonly recomputeDeliveryMethod: boolean;
  readonly priceChanged: boolean;
  readonly alert?: string;
} {
  const priceChanged = input.compareAmounts(input.amountTotal, input.initialAmount) !== 0;
  return {
    recomputeDeliveryMethod: Boolean(input.carrierId),
    priceChanged,
    ...(priceChanged ? { alert: PRICES_CHANGED_ALERT } : {}),
  };
}
