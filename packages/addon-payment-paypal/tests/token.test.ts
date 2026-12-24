import { describe, expect, test } from 'bun:test';

import { getDisplayNamePadding } from '@odoo/addon-payment-paypal';

describe('payment_token._build_display_name padding', () => {
  test('PayPal wallet tokens are never padded', () => {
    expect(
      getDisplayNamePadding({
        providerCode: 'paypal',
        paymentMethodCode: 'paypal',
        shouldPad: true,
      }),
    ).toBe(false);
    expect(
      getDisplayNamePadding({
        providerCode: 'paypal',
        paymentMethodCode: 'card',
        shouldPad: true,
      }),
    ).toBe(true);
  });

  test('other providers keep the caller padding', () => {
    expect(
      getDisplayNamePadding({
        providerCode: 'stripe',
        paymentMethodCode: 'card',
        shouldPad: false,
      }),
    ).toBe(false);
    expect(
      getDisplayNamePadding({
        providerCode: 'stripe',
        paymentMethodCode: 'card',
        shouldPad: true,
      }),
    ).toBe(true);
  });
});
