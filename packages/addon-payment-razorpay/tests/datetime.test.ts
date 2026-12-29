import { describe, expect, test } from 'bun:test';

import { tokenExpireAt } from '@odoo/addon-payment-razorpay';

// payment_transaction.py:149-152: mktime((today + relativedelta(years=10)).timetuple()).
describe('tokenExpireAt', () => {
  test('adds ten years in local time and drops milliseconds', () => {
    const now = new Date(2024, 0, 15, 10, 30, 15, 123);
    expect(tokenExpireAt(now)).toBe(Math.floor(new Date(2034, 0, 15, 10, 30, 15).getTime() / 1000));
  });

  test('clamps a leap day to February 28 like relativedelta', () => {
    const now = new Date(2024, 1, 29, 8, 0, 0);
    expect(tokenExpireAt(now)).toBe(Math.floor(new Date(2034, 1, 28, 8, 0, 0).getTime() / 1000));
  });
});
