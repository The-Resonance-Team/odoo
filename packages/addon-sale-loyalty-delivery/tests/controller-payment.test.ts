// Odoo 20 source: odoo-old/addons/sale_loyalty_delivery/controllers/payment.py:9-19.
import { describe, expect, test } from 'bun:test';

import { getOnSitePaymentLoyaltyError, ON_SITE_PAYMENT_GIFT_CARD_CONFLICT } from '../index';

describe('getOnSitePaymentLoyaltyError (_create_transaction, payment.py:9-19)', () => {
  test('rejects on-site payment when an order uses a gift card or eWallet', () => {
    expect(
      getOnSitePaymentLoyaltyError({
        providerCustomMode: 'on_site',
        payOnDeliveryProviderCodes: ['on_site'],
        orders: [{ couponPointProgramTypes: [] }, { couponPointProgramTypes: ['ewallet'] }],
      }),
    ).toBe(ON_SITE_PAYMENT_GIFT_CARD_CONFLICT);
  });

  test('allows on-site payment without loyalty coupon points', () => {
    expect(
      getOnSitePaymentLoyaltyError({
        providerCustomMode: 'on_site',
        payOnDeliveryProviderCodes: ['on_site'],
        orders: [{ couponPointProgramTypes: ['loyalty'] }],
      }),
    ).toBeNull();
  });

  test('allows gift cards with non-on-site providers', () => {
    expect(
      getOnSitePaymentLoyaltyError({
        providerCustomMode: 'redirect',
        payOnDeliveryProviderCodes: ['on_site'],
        orders: [{ couponPointProgramTypes: ['gift_card'] }],
      }),
    ).toBeNull();
  });
});
