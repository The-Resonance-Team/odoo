import type { CheckResult, OpaqueId } from './common';

export type SelfOrderMode = 'nothing' | 'qr_code' | 'mobile' | 'kiosk' | string;
export type SelfOrderServiceMode = 'counter' | 'table' | 'each' | string;

export interface SelfOrderOnlinePaymentConfig {
  selfOrderOnlinePaymentMethodId: OpaqueId | false | null;
  selfOrderingMode: SelfOrderMode;
  selfOrderingServiceMode: SelfOrderServiceMode;
}

export interface SelfOrderOnlinePaymentConstraintInput extends SelfOrderOnlinePaymentConfig {
  /**
   * Result of the Odoo check `payment_method._get_online_payment_providers(config.id, error_if_invalid=True)`.
   * True means at least one published provider supports the config currency.
   * Runtime provider lookup is out of scope for this package.
   */
  hasPublishedProviderSupportingCurrency: boolean;
}

export const SELF_ORDER_ONLINE_PAYMENT_CONSTRAINT_ERROR =
  'The online payment method used for self-order in a POS config must have at least one published payment provider supporting the currency of that POS config.';

export function hasSelfOrderOnlinePaymentMethod(
  config: Pick<SelfOrderOnlinePaymentConfig, 'selfOrderOnlinePaymentMethodId'>,
): boolean {
  return !!config.selfOrderOnlinePaymentMethodId;
}

/**
 * Odoo `pos.config._check_self_order_online_payment_method_id`: the constraint
 * applies only for mobile + each with a configured method. In that case the
 * method must have at least one published provider supporting the POS currency.
 */
export function checkSelfOrderOnlinePaymentMethod(
  input: SelfOrderOnlinePaymentConstraintInput,
): CheckResult {
  if (
    input.selfOrderingMode === 'mobile' &&
    input.selfOrderingServiceMode === 'each' &&
    hasSelfOrderOnlinePaymentMethod(input) &&
    !input.hasPublishedProviderSupportingCurrency
  ) {
    return { ok: false, reason: SELF_ORDER_ONLINE_PAYMENT_CONSTRAINT_ERROR };
  }
  return { ok: true };
}

export interface HasValidSelfPaymentMethodInput {
  superHasValidSelfPaymentMethod: boolean;
  selfOrderingMode: SelfOrderMode;
  selfOrderOnlinePaymentMethodId: OpaqueId | false | null;
}

/**
 * Odoo `pos.config.has_valid_self_payment_method`: on mobile, a configured
 * self-order online payment method is also a valid self payment method.
 */
export function hasValidSelfPaymentMethod(input: HasValidSelfPaymentMethodInput): boolean {
  if (input.selfOrderingMode === 'mobile') {
    return input.superHasValidSelfPaymentMethod || !!input.selfOrderOnlinePaymentMethodId;
  }
  return input.superHasValidSelfPaymentMethod;
}

export const SELF_ORDER_CONFIG_FIELDS = ['self_order_online_payment_method_id'] as const;
