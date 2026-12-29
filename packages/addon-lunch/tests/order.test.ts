import { describe, expect, test } from 'bun:test';

import {
  checkReorder,
  checkToppingQuantities,
  checkWallet,
  computeAvailableToppings,
  computeDisplayAddButton,
  computeDisplayReorderButton,
  computeDisplayToppings,
  computeOrderDeadlinePassed,
  computeOrderProductImages,
  computeOrderTotalPrice,
  planOrderAction,
  planOrderNotify,
  stateAfterAction,
  WALLET_CHECK_MESSAGE,
} from '../index';

// Odoo 20 source: addons/lunch/tests/test_order.py and
// addons/lunch/models/lunch_order.py (pinned 67611077d3ee).

describe('computes', () => {
  test('total price is quantity times product plus toppings', () => {
    expect(
      computeOrderTotalPrice({ quantity: 2, productPrice: 9, toppingPrices: [0.3, 1] }),
    ).toBeCloseTo(20.6);
    expect(computeOrderTotalPrice({ quantity: 1, productPrice: 9, toppingPrices: [] })).toBe(9);
  });

  test('display toppings join the names', () => {
    expect(computeDisplayToppings(['Olives', 'Cheese'])).toBe('Olives + Cheese');
    expect(computeDisplayToppings([])).toBe('');
  });

  test('available toppings are the non-zero counts', () => {
    expect(computeAvailableToppings([0, 2, 1])).toEqual([false, true, true]);
  });

  test('product images fall back to the category', () => {
    expect(
      computeOrderProductImages({
        productImage1920: null,
        categoryImage1920: 'cat',
        productImage128: 'prod',
        categoryImage128: 'cat128',
      }),
    ).toEqual({ image1920: 'cat', image128: 'prod' });
  });

  test('deadline passed follows the supplier on the same date', () => {
    expect(
      computeOrderDeadlinePassed({
        date: '2021-01-28',
        today: '2021-01-29',
        supplierOrderDeadlinePassed: false,
      }),
    ).toBe(true);
    expect(
      computeOrderDeadlinePassed({
        date: '2021-01-29',
        today: '2021-01-29',
        supplierOrderDeadlinePassed: true,
      }),
    ).toBe(true);
    expect(
      computeOrderDeadlinePassed({
        date: '2021-01-29',
        today: '2021-01-29',
        supplierOrderDeadlinePassed: false,
      }),
    ).toBe(false);
    expect(
      computeOrderDeadlinePassed({
        date: '2021-01-30',
        today: '2021-01-29',
        supplierOrderDeadlinePassed: true,
      }),
    ).toBe(false);
  });

  test('reorder shows for confirmed orders of available suppliers', () => {
    const base = { showReorderButton: true, state: 'confirmed', supplierAvailableToday: true };
    expect(computeDisplayReorderButton(base)).toBe(true);
    expect(computeDisplayReorderButton({ ...base, supplierAvailableToday: false })).toBe(false);
    expect(computeDisplayReorderButton({ ...base, state: 'sent' })).toBe(false);
    expect(computeDisplayReorderButton({ ...base, showReorderButton: false })).toBe(false);
  });

  test('add button compares the wallet with the other new orders of the day', () => {
    const order = { userId: 1, date: '2021-01-29', price: 6 };
    const newOrders = [
      { userId: 1, date: '2021-01-29', price: 4 },
      { userId: 2, date: '2021-01-29', price: 100 },
      { userId: 1, date: '2021-01-30', price: 100 },
    ];
    expect(computeDisplayAddButton({ newOrders, walletBalance: 10, order })).toBe(true);
    expect(computeDisplayAddButton({ newOrders, walletBalance: 9, order })).toBe(false);
  });
});

describe('_check_topping_quantity constraint', () => {
  const base = {
    availableToppings: [true, false, false] as const,
    toppingQuantities: ['1', '0_more', '0_more'] as const,
    toppingIdsByCategory: [[1], [], []] as const,
    toppingLabels: ['Extras', 'Beverages', 'Extra Label 3'] as const,
  };

  test('accepts the valid quantities and unavailable categories', () => {
    expect(checkToppingQuantities(base)).toBeNull();
    expect(
      checkToppingQuantities({ ...base, availableToppings: [false, false, false] as const }),
    ).toBeNull();
  });

  test('rejects a wrong count with the quantity message', () => {
    expect(
      checkToppingQuantities({ ...base, toppingIdsByCategory: [[1, 2], [], []] as const }),
    ).toBe('You have to order one and only one Extras');
    expect(
      checkToppingQuantities({
        ...base,
        toppingQuantities: ['1_more', '0_more', '0_more'] as const,
        toppingIdsByCategory: [[], [], []] as const,
      }),
    ).toBe('You should order at least one Extras');
  });
});

describe('action decisions', () => {
  test('order blocks on vendor unavailability before an inactive product', () => {
    expect(planOrderAction({ availableOnDate: false, productActive: false })).toEqual({
      action: 'blocked',
      message: 'The vendor related to this order is not available at the selected date.',
    });
    expect(planOrderAction({ availableOnDate: true, productActive: false })).toEqual({
      action: 'blocked',
      message: 'Product is no longer available.',
    });
    expect(planOrderAction({ availableOnDate: true, productActive: true })).toEqual({
      action: 'order',
      state: 'ordered',
    });
  });

  test('reorder needs the supplier today', () => {
    expect(checkReorder(false)).toBe('The vendor related to this order is not available today.');
    expect(checkReorder(true)).toBeNull();
  });

  test('button actions map to states', () => {
    expect(stateAfterAction('confirm')).toBe('confirmed');
    expect(stateAfterAction('cancel')).toBe('cancelled');
    expect(stateAfterAction('reset')).toBe('ordered');
    expect(stateAfterAction('send')).toBe('sent');
  });

  test('wallet check is the negative-balance message', () => {
    expect(checkWallet(0)).toBeNull();
    expect(checkWallet(-0.01)).toBe(WALLET_CHECK_MESSAGE);
  });
});

describe('action_notify', () => {
  test('drops notified orders, notifies each user once and caches translations', () => {
    const plan = planOrderNotify({
      orders: [
        { id: 1, notified: true, userId: 1, partnerId: 11, companyId: 1, lang: 'en_US' },
        { id: 2, notified: false, userId: 1, partnerId: 11, companyId: 1, lang: 'en_US' },
        { id: 3, notified: false, userId: 2, partnerId: 12, companyId: 1, lang: 'fr_FR' },
        { id: 4, notified: false, userId: 2, partnerId: 12, companyId: 1, lang: 'fr_FR' },
      ],
      translations: {
        '1:en_US': { subject: 'Lunch notification', body: 'Enjoy' },
        '1:fr_FR': { subject: 'Lunch notification', body: 'Bon appétit' },
      },
    });
    expect(plan.orderIds).toEqual([2, 3, 4]);
    expect(plan.notifications).toEqual([
      { userId: 1, partnerId: 11, subject: 'Lunch notification', body: 'Enjoy' },
      { userId: 2, partnerId: 12, subject: 'Lunch notification', body: 'Bon appétit' },
    ]);
  });
});
