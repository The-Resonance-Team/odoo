import { describe, expect, test } from 'bun:test';

import {
  buildCustomerDisplayPayload,
  configPaymentMethods,
  remainingDwellMs,
  shouldUpdateSelectedPaymentLine,
} from '@odoo/addon-pos-online-payment';

// Source: odoo-old/addons/pos_online_payment/static/src/app/screens/
// payment_screen/payment_screen.js, static/src/overrides/pos_overrides/
// services/customer_display_plugin.js and static/src/portal/js/
// payment_status_dwell.js (Odoo 20 @ 67611077d3ee).
describe('configPaymentMethods (payment_screen.js:5-12)', () => {
  const methods = [{ type: 'online' }, { type: 'cash' }];

  test('a paid order can no longer pick an online method', () => {
    expect(configPaymentMethods(methods, 'paid')).toEqual([{ type: 'cash' }]);
  });

  test('otherwise every method stays', () => {
    expect(configPaymentMethods(methods, 'draft')).toEqual(methods);
  });
});

describe('updateSelectedPaymentline guard (payment_screen.js:13-21)', () => {
  test('the selected online line of a paid order is frozen', () => {
    expect(shouldUpdateSelectedPaymentLine('online', 'paid')).toBe(false);
    expect(shouldUpdateSelectedPaymentLine('cash', 'paid')).toBe(true);
    expect(shouldUpdateSelectedPaymentLine('online', 'draft')).toBe(true);
    expect(shouldUpdateSelectedPaymentLine(undefined, 'paid')).toBe(true);
  });
});

describe('_buildDisplayPayload (customer_display_plugin.js:5-10)', () => {
  test('the online payment data is a fresh object', () => {
    expect(buildCustomerDisplayPayload({ total: 1 }, { amount: '1' })).toEqual({
      total: 1,
      onlinePaymentData: { amount: '1' },
    });
    expect(buildCustomerDisplayPayload({ total: 1 }, null)).toEqual({
      total: 1,
      onlinePaymentData: {},
    });
  });
});

describe('redirectToLandingPage dwell (payment_status_dwell.js:9-21)', () => {
  test('waits for the remaining dwell time, never negative', () => {
    expect(remainingDwellMs(1000, 0, 400)).toBe(600);
    expect(remainingDwellMs(1000, 0, 1000)).toBe(0);
    expect(remainingDwellMs(1000, 0, 1500)).toBe(0);
    expect(remainingDwellMs(0, 0, 0)).toBe(0);
  });
});
