import { describe, expect, test } from 'bun:test';

import {
  checkOnlinePaymentMethods,
  firstOnlinePaymentMethod,
  NO_ONLINE_PAYMENT_PROVIDER,
  PROVIDER_CURRENCY_ERROR,
  TOO_MANY_ONLINE_PAYMENT_METHODS,
} from '@odoo/addon-pos-online-payment';

// Source: odoo-old/addons/pos_online_payment/models/pos_config.py
// (Odoo 20 @ 67611077d3ee).
describe('_check_online_payment_methods (pos_config.py:11-22)', () => {
  const provider = { id: 1, journalCurrencyId: null };

  test('one online method with a provider passes', () => {
    expect(() =>
      checkOnlinePaymentMethods({
        currencyId: 1,
        paymentMethods: [
          { type: 'cash', providers: [] },
          { type: 'online', providers: [provider] },
        ],
      }),
    ).not.toThrow();
  });

  test('two online methods are refused', () => {
    expect(() =>
      checkOnlinePaymentMethods({
        currencyId: 1,
        paymentMethods: [
          { type: 'online', providers: [provider] },
          { type: 'online', providers: [provider] },
        ],
      }),
    ).toThrow(TOO_MANY_ONLINE_PAYMENT_METHODS);
  });

  test('an online method needs a provider for the config currency', () => {
    expect(() =>
      checkOnlinePaymentMethods({
        currencyId: 1,
        paymentMethods: [{ type: 'online', providers: [] }],
      }),
    ).toThrow(NO_ONLINE_PAYMENT_PROVIDER);
  });

  test('a provider in another currency is a currency error', () => {
    expect(() =>
      checkOnlinePaymentMethods({
        currencyId: 1,
        paymentMethods: [{ type: 'online', providers: [{ id: 2, journalCurrencyId: 9 }] }],
      }),
    ).toThrow(PROVIDER_CURRENCY_ERROR);
  });
});

describe('_get_cashier_online_payment_method (pos_config.py:24-26)', () => {
  test('the first online method, or null', () => {
    const online = { type: 'online' };
    expect(firstOnlinePaymentMethod([{ type: 'cash' }, online, { type: 'online' }])).toBe(online);
    expect(firstOnlinePaymentMethod([{ type: 'cash' }])).toBeNull();
  });
});
