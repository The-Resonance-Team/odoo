// Pure validation decision of
// odoo-old/addons/sale_loyalty_delivery/controllers/payment.py:9-19.

import { LOYALTY_PAYMENT_PROGRAM_TYPES } from './payment-provider';

export const ON_SITE_PAYMENT_GIFT_CARD_CONFLICT =
  'Cannot process payment: Gift cards and eWallets are not compatible with on site payment';

export interface OnSitePaymentOrder {
  /** program_type of the coupon behind each coupon_point_ids record on the order. */
  readonly couponPointProgramTypes: readonly string[];
}

export interface OnSitePaymentCompatibilityInput {
  readonly providerCustomMode: string;
  readonly payOnDeliveryProviderCodes: readonly string[];
  readonly orders: readonly OnSitePaymentOrder[];
}

/**
 * _create_transaction: the ValidationError message when an on-site payment
 * provider is used with a gift card or eWallet; null means compatible.
 */
export function getOnSitePaymentLoyaltyError(
  input: OnSitePaymentCompatibilityInput,
): string | null {
  const onSite = input.payOnDeliveryProviderCodes.includes(input.providerCustomMode);
  if (
    onSite &&
    input.orders.some((order) =>
      order.couponPointProgramTypes.some((type) => LOYALTY_PAYMENT_PROGRAM_TYPES.includes(type)),
    )
  ) {
    return ON_SITE_PAYMENT_GIFT_CARD_CONFLICT;
  }
  return null;
}
