// Pure port of Odoo 20 pos_online_payment/models/pos_config.py.
// The recordset, the demo data creation and the journal/method creation stay
// with the caller.

import { PosOnlinePaymentError } from './errors';
import {
  filterOnlinePaymentProvidersForConfig,
  ONLINE_PAYMENT_METHOD_TYPE,
} from './pos-payment-method';

import type { OnlinePaymentProvider } from './pos-payment-method';

export const TOO_MANY_ONLINE_PAYMENT_METHODS =
  'A POS config cannot have more than one online payment method.';
export const NO_ONLINE_PAYMENT_PROVIDER =
  'To use an online payment method in a POS config, it must have at least one published payment provider supporting the currency of that POS config.';

export interface PosConfigOnlinePaymentMethod {
  type: string;
  /** `_get_online_payment_providers(config.id)`: configured providers or all published ones. */
  providers: readonly OnlinePaymentProvider[];
}

export interface PosConfigOnlinePaymentCheck {
  currencyId: number;
  paymentMethods: readonly PosConfigOnlinePaymentMethod[];
}

/**
 * `_check_online_payment_methods` (`pos_config.py:11-22`): at most one online
 * method per config and each must have at least one published provider that
 * supports the config currency. Throws the ValidationError message.
 */
export function checkOnlinePaymentMethods(config: PosConfigOnlinePaymentCheck): void {
  let onlineCount = 0;
  for (const paymentMethod of config.paymentMethods) {
    if (paymentMethod.type !== ONLINE_PAYMENT_METHOD_TYPE) continue;
    onlineCount += 1;
    if (onlineCount > 1) {
      throw new PosOnlinePaymentError('validation', TOO_MANY_ONLINE_PAYMENT_METHODS);
    }
    const validProviders = filterOnlinePaymentProvidersForConfig(
      paymentMethod.providers,
      config.currencyId,
      true,
    );
    if (validProviders.length === 0) {
      throw new PosOnlinePaymentError('validation', NO_ONLINE_PAYMENT_PROVIDER);
    }
  }
}

/**
 * `_get_cashier_online_payment_method` (`pos_config.py:24-26`): the first
 * online method of the config, or null.
 */
export function firstOnlinePaymentMethod(
  paymentMethods: readonly { type: string }[],
): { type: string } | null {
  return (
    paymentMethods.find((paymentMethod) => paymentMethod.type === ONLINE_PAYMENT_METHOD_TYPE) ??
    null
  );
}
