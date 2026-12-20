// payment.method and payment.provider Pay on site behavior
// (website_sale_collect/models/payment_method.py and payment_provider.py).

import {
  DEFAULT_PAYMENT_METHOD_CODES,
  ON_SITE_CUSTOM_MODE,
  ON_SITE_PROVIDER_CODE,
} from './constants';

/**
 * `_get_pay_on_delivery_method_codes` (payment_method.py:9-11): Pay on site
 * joins the super codes.
 */
export function getPayOnDeliveryMethodCodes(superCodes: Iterable<string>): Set<string> {
  return new Set([...superCodes, 'pay_on_site']);
}

/**
 * `_get_pay_on_delivery_provider_codes` (payment_provider.py:85-89): the
 * on-site custom provider joins the super codes.
 */
export function getPayOnDeliveryProviderCodes(superCodes: Iterable<string>): Set<string> {
  return new Set([...superCodes, ON_SITE_CUSTOM_MODE]);
}

/**
 * `_get_default_payment_method_codes` (payment_provider.py:16-21): an on-site
 * provider defaults to the Pay on site method, every other provider keeps the
 * super codes.
 */
export function getDefaultPaymentMethodCodes(
  customMode: string | false,
  superCodes: Iterable<string>,
): ReadonlySet<string> {
  return customMode === ON_SITE_CUSTOM_MODE ? DEFAULT_PAYMENT_METHOD_CODES : new Set(superCodes);
}

/**
 * `copy_data` (payment_provider.py:23-32): a copy of an on-site provider is
 * live, every other copy keeps the super values. Odoo mutates the super
 * dictionaries; this returns new objects.
 */
export function copyPaymentProviderData<T extends Record<string, unknown>>(
  customMode: string | false,
  valsList: readonly T[],
): T[] {
  if (customMode !== ON_SITE_CUSTOM_MODE) {
    return [...valsList];
  }
  return valsList.map((vals) => ({ ...vals, is_live: true }));
}

/** The provider fields the availability filter reads (payment_provider.py:35-83). */
export interface PaymentProviderRef {
  readonly id: number;
  readonly code: string;
  readonly customMode: string | false;
}

/** The order facts the availability filter needs (payment_provider.py:65-78). */
export interface ProviderAvailabilityConditions {
  readonly orderExists: boolean;
  readonly inStoreDelivery: boolean;
  readonly hasPhysicalProduct: boolean;
  readonly amountBelowRemainingBalance: boolean;
}

/** The report entry `payment_utils.add_to_report` would record (payment_provider.py:80-83). */
export interface ProviderAvailabilityReport {
  readonly providerIds: number[];
  readonly available: false;
  readonly reason: string;
}

/** The filtered providers and the reason the on-site ones were hidden. */
export interface ProviderAvailability {
  readonly availableProviders: PaymentProviderRef[];
  readonly excludedProviders: PaymentProviderRef[];
  readonly reason: string | null;
  readonly report: ProviderAvailabilityReport | null;
}

/**
 * `_find_available_providers` (payment_provider.py:34-83): Pay on site is
 * hidden unless a sales order exists, its delivery method is pick up in store
 * with at least one physical product, and the paid amount covers the remaining
 * balance. The first failing condition is reported, in that order. The
 * currency comparison and the availability report write are the caller's.
 */
export function filterAvailableProviders(
  providers: readonly PaymentProviderRef[],
  conditions: ProviderAvailabilityConditions,
): ProviderAvailability {
  let reason: string | null = null;
  if (!conditions.orderExists) {
    reason = 'In-store is only allowed if a sales order exists';
  } else if (!conditions.inStoreDelivery || !conditions.hasPhysicalProduct) {
    reason = 'No in-store delivery methods available';
  } else if (conditions.amountBelowRemainingBalance) {
    reason = 'In-store not allowed to pay less than the order remaining balance';
  }

  if (reason === null) {
    return {
      availableProviders: [...providers],
      excludedProviders: [],
      reason: null,
      report: null,
    };
  }

  const isOnSite = (provider: PaymentProviderRef): boolean =>
    provider.code === ON_SITE_PROVIDER_CODE && provider.customMode === ON_SITE_CUSTOM_MODE;
  const availableProviders = providers.filter((provider) => !isOnSite(provider));
  const excludedProviders = providers.filter(isOnSite);
  return {
    availableProviders,
    excludedProviders,
    reason,
    report: {
      providerIds: excludedProviders.map((provider) => provider.id),
      available: false,
      reason,
    },
  };
}
