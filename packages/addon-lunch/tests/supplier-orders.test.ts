import { describe, expect, test } from 'bun:test';

import {
  applyToppingCategories,
  checkSendAutoEmail,
  computeSupplierButtons,
  planCancelFutureDays,
  planSendOrders,
  planSupplierProductActivation,
  selectCurrentOrders,
  summarizeOrdersForEmail,
} from '../index';

// Odoo 20 source: addons/lunch/tests/test_supplier.py and common.py
// (pinned 67611077d3ee).
describe('supplier form writes', () => {
  test('topping commands get their category, without mutating the input', () => {
    const values = {
      name: 'Pizza Inn',
      topping_ids_2: [[0, 0, { name: 'salt', price: 7 }]],
      topping_ids_3: [[0, 0, { name: 'sugar', price: 10 }]],
    };
    const result = applyToppingCategories(values);
    expect(result.topping_ids_2).toEqual([[0, 0, { name: 'salt', price: 7, topping_category: 2 }]]);
    expect(result.topping_ids_3).toEqual([
      [0, 0, { name: 'sugar', price: 10, topping_category: 3 }],
    ]);
    expect(values.topping_ids_2).toEqual([[0, 0, { name: 'salt', price: 7 }]]);
  });

  test('active suppliers activate their products and inactive ones archive them', () => {
    expect(
      planSupplierProductActivation({
        suppliers: [
          { id: 1, active: true },
          { id: 2, active: false },
        ],
        products: [
          { id: 10, supplierId: 1 },
          { id: 11, supplierId: 2 },
          { id: 12, supplierId: 3 },
        ],
      }),
    ).toEqual({ activate: [10], deactivate: [11] });
  });

  test('removing weekdays cancels future new and ordered orders (write)', () => {
    expect(
      planCancelFutureDays({
        weekdays: ['mon', 'tue'],
        today: '2018-10-29',
        orders: [
          { id: 1, state: 'new', date: '2018-10-29' },
          { id: 2, state: 'ordered', date: '2018-10-30' },
          { id: 3, state: 'sent', date: '2018-10-29' },
          { id: 4, state: 'new', date: '2018-10-28' },
          { id: 5, state: 'new', date: '2018-10-31' },
        ],
      }),
    ).toEqual([1, 2]);
  });
});

describe('order helpers', () => {
  test('buttons come from the grouped counts (test_compute_buttons)', () => {
    const buttons = computeSupplierButtons(
      [
        { supplierId: 1, state: 'ordered', count: 2 },
        { supplierId: 1, state: 'sent', count: 1 },
        { supplierId: 2, state: 'sent', count: 0 },
      ],
      [1, 2],
    );
    expect(buttons.get(1)).toEqual({ showOrderButton: true, showConfirmButton: true });
    expect(buttons.get(2)).toEqual({ showOrderButton: false, showConfirmButton: false });
  });

  test('current orders are today, in state, of available suppliers, user then product', () => {
    expect(
      selectCurrentOrders({
        suppliers: [
          { id: 1, availableToday: true },
          { id: 2, availableToday: false },
        ],
        state: 'ordered',
        today: '2018-10-29',
        orders: [
          { id: 5, supplierId: 1, state: 'ordered', date: '2018-10-29', userId: 2, productId: 3 },
          { id: 6, supplierId: 1, state: 'ordered', date: '2018-10-29', userId: 1, productId: 9 },
          { id: 7, supplierId: 1, state: 'ordered', date: '2018-10-29', userId: 1, productId: 2 },
          { id: 8, supplierId: 2, state: 'ordered', date: '2018-10-29', userId: 1, productId: 1 },
          { id: 9, supplierId: 1, state: 'sent', date: '2018-10-29', userId: 1, productId: 1 },
          { id: 10, supplierId: 1, state: 'ordered', date: '2018-10-28', userId: 1, productId: 1 },
        ],
      }),
    ).toEqual([7, 6, 5]);
  });

  test('the email summary groups lines by site and totals the prices (test_auto_email_send)', () => {
    const summary = summarizeOrdersForEmail({
      supplier: { partnerId: 20, name: 'Pizza Inn', responsibleEmail: 'boss@example.com' },
      orders: [
        {
          productName: 'Pizza',
          note: null,
          quantity: 1,
          price: 9,
          displayToppings: 'Olives',
          userName: 'Ann',
          locationId: 2,
          locationName: 'Farm 2',
          locationAddress: 'B',
          userId: 5,
          companyName: 'Company',
          currencyId: 1,
        },
        {
          productName: 'Tuna Sandwich',
          note: null,
          quantity: 2,
          price: 6,
          displayToppings: '',
          userName: 'Bob',
          locationId: 1,
          locationName: 'Farm 1',
          locationAddress: 'A',
          userId: 3,
          companyName: 'Company',
          currencyId: 1,
        },
        {
          productName: 'Pizza',
          note: 'no cheese',
          quantity: 1,
          price: 9,
          displayToppings: '',
          userName: 'Cid',
          locationId: 1,
          locationName: 'Farm 1',
          locationAddress: 'A',
          userId: 4,
          companyName: 'Company',
          currencyId: 1,
        },
      ],
    });
    if (!summary) throw new Error('expected a summary');
    expect(summary.order).toEqual({
      company_name: 'Company',
      currency_id: 1,
      supplier_id: 20,
      supplier_name: 'Pizza Inn',
      email_from: 'boss@example.com',
      amount_total: 24,
    });
    expect(summary.emailSites).toEqual([
      { name: 'Farm 1', address: 'A' },
      { name: 'Farm 2', address: 'B' },
    ]);
    expect(summary.emailOrders.map((line) => line.product)).toEqual([
      'Tuna Sandwich',
      'Pizza',
      'Pizza',
    ]);
    expect(summary.emailOrders[2]?.site).toBe('Farm 2');
    expect(
      summarizeOrdersForEmail({
        supplier: { partnerId: 20, name: 'Pizza Inn', responsibleEmail: 'boss@example.com' },
        orders: [],
      }),
    ).toBeNull();
  });

  test('send orders splits mail suppliers from the orders to mark sent (action_send_orders)', () => {
    expect(
      planSendOrders({
        suppliers: [
          { id: 1, sendBy: 'mail', availableToday: true },
          { id: 2, sendBy: 'phone', availableToday: true },
          { id: 3, sendBy: 'phone', availableToday: false },
        ],
        today: '2018-10-29',
        orders: [
          { id: 5, supplierId: 1, state: 'ordered', date: '2018-10-29', userId: 1, productId: 1 },
          { id: 6, supplierId: 2, state: 'ordered', date: '2018-10-29', userId: 1, productId: 1 },
          { id: 7, supplierId: 3, state: 'ordered', date: '2018-10-29', userId: 1, productId: 1 },
        ],
      }),
    ).toEqual({ mailSupplierIds: [1], orderIdsToSend: [6] });
  });

  test('sending an email requires an available mail supplier', () => {
    expect(checkSendAutoEmail({ availableToday: false, sendBy: 'phone' })).toBeNull();
    expect(checkSendAutoEmail({ availableToday: true, sendBy: 'phone' })).toBe(
      'Cannot send an email to this supplier!',
    );
    expect(checkSendAutoEmail({ availableToday: true, sendBy: 'mail' })).toBeNull();
  });
});
