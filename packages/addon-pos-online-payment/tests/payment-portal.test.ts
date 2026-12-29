import { describe, expect, test } from 'bun:test';

import {
  decidePayPage,
  effectiveExitRoute,
  getAmountToPay,
  intersectAllowedProviders,
  isValidAmount,
  landingRoute,
  newUrlParams,
  ORDER_CANCELLED,
  orderAccessError,
  payRoute,
  SESSION_NOT_OPENED,
  sessionOpenError,
  urlEncodeParams,
} from '@odoo/addon-pos-online-payment';

// Source: odoo-old/addons/pos_online_payment/controllers/payment_portal.py
// (Odoo 20 @ 67611077d3ee).
describe('_check_order_access / _ensure_session_open (payment_portal.py:14-29)', () => {
  test('a cancelled order is refused', () => {
    expect(orderAccessError('cancel')).toBe(ORDER_CANCELLED);
    expect(orderAccessError('draft')).toBeNull();
    expect(orderAccessError('paid')).toBeNull();
  });

  test('a closed session is refused', () => {
    expect(sessionOpenError('closed')).toBe(SESSION_NOT_OPENED);
    expect(sessionOpenError('opened')).toBeNull();
  });
});

describe('_is_valid_amount (payment_portal.py:55-57)', () => {
  test('a positive amount at the currency rounding', () => {
    expect(isValidAmount(0.01, 0.01)).toBe(true);
    expect(isValidAmount(0.004, 0.01)).toBe(false);
    expect(isValidAmount(0, 0.01)).toBe(false);
    expect(isValidAmount(-1, 0.01)).toBe(false);
    expect(isValidAmount(null, 0.01)).toBe(false);
    expect(isValidAmount(undefined, 0.01)).toBe(false);
  });
});

describe('_get_amount_to_pay (payment_portal.py:37-53)', () => {
  const base = {
    state: 'draft',
    orderAmountUnpaid: 10,
    processingTransactionAmounts: [] as number[],
    nextOnlinePaymentAmount: null as number | null,
    rounding: 0.01,
  };

  test('a paid order has nothing to pay', () => {
    expect(getAmountToPay({ ...base, state: 'paid' })).toBe(0);
    expect(getAmountToPay({ ...base, state: 'done' })).toBe(0);
  });

  test('without a next amount it is the unpaid amount', () => {
    expect(getAmountToPay(base)).toBe(10);
  });

  test('transactions being processed are subtracted', () => {
    expect(getAmountToPay({ ...base, processingTransactionAmounts: [3, 2] })).toBe(5);
  });

  test('a valid next amount caps it, the smaller of the two wins', () => {
    expect(getAmountToPay({ ...base, nextOnlinePaymentAmount: 4 })).toBe(4);
    expect(
      getAmountToPay({ ...base, nextOnlinePaymentAmount: 8, processingTransactionAmounts: [3] }),
    ).toBe(7);
    expect(getAmountToPay({ ...base, nextOnlinePaymentAmount: 2 })).toBe(2);
  });

  test('an invalid next amount is ignored', () => {
    expect(getAmountToPay({ ...base, nextOnlinePaymentAmount: 11 })).toBe(10);
    expect(getAmountToPay({ ...base, nextOnlinePaymentAmount: 0 })).toBe(10);
  });
});

describe('URL helpers (payment_portal.py:69-87)', () => {
  test('params keep access_token then exit_route', () => {
    expect(newUrlParams('tok')).toEqual({ access_token: 'tok' });
    expect(newUrlParams('tok', '/back')).toEqual({ access_token: 'tok', exit_route: '/back' });
    expect(newUrlParams('tok', '')).toEqual({ access_token: 'tok' });
  });

  test('form encoding like url_encode', () => {
    expect(urlEncodeParams({ a: 'x y', b: '&=' })).toBe('a=x+y&b=%26%3D');
  });

  test('the pay route', () => {
    expect(payRoute(42, 'tok')).toBe('/pos/pay/42?access_token=tok');
    expect(payRoute(42, 'tok', '/exit')).toBe('/pos/pay/42?access_token=tok&exit_route=%2Fexit');
  });

  test('the landing route adds tx_id last', () => {
    expect(landingRoute(42, 'tok')).toBe('/pos/pay/confirmation/42?access_token=tok');
    expect(landingRoute(42, 'tok', '/exit', 9)).toBe(
      '/pos/pay/confirmation/42?access_token=tok&exit_route=%2Fexit&tx_id=9',
    );
  });
});

describe('pos_order_pay rendering decisions (payment_portal.py:90-164)', () => {
  test('a kiosk order drops the exit route', () => {
    expect(effectiveExitRoute('kiosk', '/exit')).toBeNull();
    expect(effectiveExitRoute('mobile', '/exit')).toBe('/exit');
    expect(effectiveExitRoute('mobile', undefined)).toBeNull();
  });

  test('an inactive currency renders without it', () => {
    expect(
      decidePayPage({ currencyActive: false, currencyId: 1, amountToPay: 5, rounding: 0.01 }),
    ).toEqual({ redirectRoute: null, currency: false, amount: false });
  });

  test('an invalid amount redirects to the exit route when there is one', () => {
    expect(
      decidePayPage({
        currencyActive: true,
        currencyId: 1,
        amountToPay: 0,
        exitRoute: '/exit',
        rounding: 0.01,
      }),
    ).toEqual({ redirectRoute: '/exit', currency: 1, amount: false });
  });

  test('an invalid amount without exit route renders with amount false', () => {
    expect(
      decidePayPage({ currencyActive: true, currencyId: 1, amountToPay: 0, rounding: 0.01 }),
    ).toEqual({ redirectRoute: null, currency: 1, amount: false });
  });

  test('a valid amount is rendered', () => {
    expect(
      decidePayPage({ currencyActive: true, currencyId: 1, amountToPay: 5, rounding: 0.01 }),
    ).toEqual({ redirectRoute: null, currency: 1, amount: 5 });
  });
});

describe('_get_allowed_providers_sudo intersection (payment_portal.py:59-67)', () => {
  test('keeps the available order and only configured providers', () => {
    expect(intersectAllowedProviders([3, 1, 2], [2, 3])).toEqual([3, 2]);
    expect(intersectAllowedProviders([], [2])).toEqual([]);
  });
});
