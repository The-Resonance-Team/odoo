import { describe, expect, test } from 'bun:test';

import {
  amountPerGuest,
  clampCustomerCount,
  isBooked,
  isDirectSale,
  isDirectSaleCandidate,
  isFilledDirectSale,
  isEmptyOrder,
  isTippedAfterPayment,
} from '../index';

// Odoo sources: models/pos_order.js, models/pos_order.py and the
// pos_order.test.js unit tests of pos_restaurant.

describe('guest count', () => {
  test('amount per guest, 0 guests never divides', () => {
    expect(amountPerGuest(595, 4)).toBe(148.75);
    expect(amountPerGuest(100, 0)).toBe(0);
  });

  test('customer count is at least one', () => {
    expect(clampCustomerCount(0)).toBe(1);
    expect(clampCustomerCount(-3)).toBe(1);
    expect(clampCustomerCount(4)).toBe(4);
  });
});

describe('empty order', () => {
  test('a table order is never empty', () => {
    expect(isEmptyOrder(true, true, true)).toBe(false);
    expect(isEmptyOrder(true, false, true)).toBe(true);
    expect(isEmptyOrder(false, false, false)).toBe(false);
  });
});

describe('direct sale', () => {
  test('candidate: restaurant, no table, draft, not a refund', () => {
    expect(
      isDirectSaleCandidate({
        isRestaurant: true,
        hasTable: false,
        state: 'draft',
        isRefund: false,
      }),
    ).toBe(true);
    expect(
      isDirectSaleCandidate({
        isRestaurant: true,
        hasTable: true,
        state: 'draft',
        isRefund: false,
      }),
    ).toBe(false);
    expect(
      isDirectSaleCandidate({
        isRestaurant: true,
        hasTable: false,
        state: 'paid',
        isRefund: false,
      }),
    ).toBe(false);
    expect(
      isDirectSaleCandidate({
        isRestaurant: true,
        hasTable: false,
        state: 'draft',
        isRefund: true,
      }),
    ).toBe(false);
    expect(
      isDirectSaleCandidate({
        isRestaurant: false,
        hasTable: false,
        state: 'draft',
        isRefund: false,
      }),
    ).toBe(false);
  });

  test('a candidate without a floating name is a direct sale', () => {
    expect(isDirectSale(true, '')).toBe(true);
    expect(isDirectSale(true, undefined)).toBe(true);
    expect(isDirectSale(true, 'John')).toBe(false);
    expect(isDirectSale(false, undefined)).toBe(false);
  });

  test('filled direct sale', () => {
    expect(isFilledDirectSale(true, false)).toBe(true);
    expect(isFilledDirectSale(true, true)).toBe(false);
    expect(isFilledDirectSale(false, false)).toBe(false);
  });

  test('booked: restaurant orders are booked unless direct sales', () => {
    expect(isBooked(false, true, true)).toBe(false);
    expect(isBooked(false, true, false)).toBe(true);
    expect(isBooked(true, true, true)).toBe(true);
    expect(isBooked(true, false, false)).toBe(true);
    expect(isBooked(false, false, false)).toBe(false);
  });
});

describe('isTippedAfterPayment', () => {
  test('paid order with a tip left after payment', () => {
    expect(
      isTippedAfterPayment({
        state: 'paid',
        setTipAfterPayment: true,
        totalDue: 10,
        amountPaid: 9,
      }),
    ).toBe(true);
    expect(
      isTippedAfterPayment({
        state: 'paid',
        setTipAfterPayment: true,
        totalDue: 10,
        amountPaid: 10,
      }),
    ).toBe(false);
    expect(
      isTippedAfterPayment({
        state: 'draft',
        setTipAfterPayment: true,
        totalDue: 10,
        amountPaid: 9,
      }),
    ).toBe(false);
    expect(
      isTippedAfterPayment({
        state: 'paid',
        setTipAfterPayment: false,
        totalDue: 10,
        amountPaid: 9,
      }),
    ).toBe(false);
  });
});
