// Pure port of Odoo 20 pos_online_payment/models/pos_payment_method.py.
// The recordset, the searches, the `super()` dispatch and the account.move
// creation/posting stay with the caller.

import { PosOnlinePaymentError } from './errors';

export const ONLINE_PAYMENT_METHOD_TYPE = 'online';

/** The `type` selection entry added by the addon (`pos_payment_method.py:12-15`). */
export const ONLINE_PAYMENT_TYPE_SELECTION = { online: 'Online' } as const;

/** `_get_customer_required_providers_code` (`pos_payment_method.py:139-140`). */
export const CUSTOMER_REQUIRED_PROVIDER_CODES = ['aps', 'flutterwave'] as const;

export const PROVIDER_CURRENCY_ERROR =
  'All payment providers configured for an online payment method must use the same currency as the Sales Journal, or the company currency if that is not set, of the POS config.';

/**
 * `_load_pos_data_read`'s `_customer_required` (`pos_payment_method.py:17-28`):
 * a provider of the online method requires the customer.
 */
export function isCustomerRequiredForOnlinePayment(providerCodes: Iterable<string>): boolean {
  const codes = new Set(providerCodes);
  return CUSTOMER_REQUIRED_PROVIDER_CODES.some((code) => codes.has(code));
}

export interface OnlinePaymentProvider {
  id: number;
  /** The currency of the provider's journal, null when the journal has none. */
  journalCurrencyId?: number | null;
}

/**
 * The provider filter of `_get_online_payment_providers`
 * (`pos_payment_method.py:30-43`): a provider without a journal currency fits
 * any config; otherwise its currency must be the config currency. With
 * `errorIfInvalid`, one invalid provider rejects the whole set.
 */
export function filterOnlinePaymentProvidersForConfig(
  providers: readonly OnlinePaymentProvider[],
  configCurrencyId: number,
  errorIfInvalid = true,
): OnlinePaymentProvider[] {
  const valid = providers.filter(
    (provider) => !provider.journalCurrencyId || provider.journalCurrencyId === configCurrencyId,
  );
  if (errorIfInvalid && valid.length !== providers.length) {
    throw new PosOnlinePaymentError('validation', PROVIDER_CURRENCY_ERROR);
  }
  return valid;
}

export interface OnlinePaymentProvidersInput {
  /** `online_payment_provider_ids` of the method. */
  configuredProviders: readonly OnlinePaymentProvider[];
  /** All published providers, the fallback when none is configured. */
  publishedProviders: readonly OnlinePaymentProvider[];
  /** The config currency; null or undefined skips the currency filter. */
  configCurrencyId?: number | null;
  errorIfInvalid?: boolean;
}

/**
 * `_get_online_payment_providers` (`pos_payment_method.py:30-43`): configured
 * providers win, all published ones are the fallback, then the config
 * currency filter applies.
 */
export function getOnlinePaymentProviders(
  input: OnlinePaymentProvidersInput,
): OnlinePaymentProvider[] {
  const providers =
    input.configuredProviders.length > 0
      ? [...input.configuredProviders]
      : [...input.publishedProviders];
  if (input.configCurrencyId === undefined || input.configCurrencyId === null) {
    return providers;
  }
  return filterOnlinePaymentProvidersForConfig(
    providers,
    input.configCurrencyId,
    input.errorIfInvalid ?? true,
  );
}

/** `_compute_has_an_online_payment_provider` (`pos_payment_method.py:45-51`). */
export function computeHasAnOnlinePaymentProvider(type: string, providerCount: number): boolean {
  return type === ONLINE_PAYMENT_METHOD_TYPE && providerCount > 0;
}

export interface OnlinePaymentMethodLink {
  id: number;
  configIds: readonly number[];
}

export interface PosConfigOnlinePaymentMethods {
  id: number;
  name: string;
  onlinePaymentMethodIds: readonly number[];
}

/**
 * `_check_pos_config_online_payment` (`pos_payment_method.py:53-60`): every
 * config linked to an online method may have no other online method. Returns
 * the offending configs; Odoo raises on the first one.
 */
export function findDuplicateOnlinePaymentConfigs(
  onlinePaymentMethods: readonly OnlinePaymentMethodLink[],
  configs: readonly PosConfigOnlinePaymentMethods[],
): { id: number; name: string }[] {
  const duplicates = new Map<number, { id: number; name: string }>();
  for (const paymentMethod of onlinePaymentMethods) {
    for (const configId of paymentMethod.configIds) {
      const config = configs.find((candidate) => candidate.id === configId);
      if (!config) continue;
      const otherOnlineMethods = config.onlinePaymentMethodIds.filter(
        (id) => id !== paymentMethod.id,
      );
      if (otherOnlineMethods.length > 0) {
        duplicates.set(config.id, { id: config.id, name: config.name });
      }
    }
  }
  return [...duplicates.values()];
}

/** The ValidationError message of a duplicate: `The %s already has one online payment.` */
export function duplicateOnlinePaymentMessage(configName: string): string {
  return `The ${configName} already has one online payment.`;
}
