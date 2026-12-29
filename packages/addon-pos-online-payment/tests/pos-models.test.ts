import { describe, expect, test } from 'bun:test';

import {
  canBeAdjusted,
  canDeletePaymentLine,
  filterSerializedPaymentCommands,
  isCustomerRequired,
  paymentCurrency,
  paymentsRequireCustomer,
  unsyncedOnlinePaymentUuids,
} from '@odoo/addon-pos-online-payment';

// Source: odoo-old/addons/pos_online_payment/static/src/app/models/
// {pos_order,pos_payment}.js (Odoo 20 @ 67611077d3ee).
describe('serializeForORM online filter (pos_order.js:6-19)', () => {
  const payments = [
    { uuid: 'a', isSynced: false, paymentMethodType: 'online' },
    { uuid: 'b', isSynced: true, paymentMethodType: 'online' },
    { uuid: 'c', isSynced: false, paymentMethodType: 'cash' },
  ];

  test('only unsynced online lines are selected', () => {
    expect(unsyncedOnlinePaymentUuids(payments)).toEqual(['a']);
  });

  test('commands ending on a selected uuid are dropped', () => {
    const commands = [
      [0, 0, { uuid: 'a' }],
      [0, 0, { uuid: 'b' }],
      [4, 1],
    ];
    expect(filterSerializedPaymentCommands(commands, ['a'])).toEqual([
      [0, 0, { uuid: 'b' }],
      [4, 1],
    ]);
  });

  test('nothing to drop leaves a copy, an absent list stays undefined', () => {
    const commands = [[0, 0, { uuid: 'b' }]];
    expect(filterSerializedPaymentCommands(commands, [])).toEqual(commands);
    expect(filterSerializedPaymentCommands(undefined, ['a'])).toBeUndefined();
  });

  test('a command without a uuid is kept', () => {
    expect(filterSerializedPaymentCommands([[4, 1]], ['a'])).toEqual([[4, 1]]);
  });
});

describe('paymentsRequireCustomer / isCustomerRequired (pos_order.js:20-30)', () => {
  test('an online line whose provider requires a customer', () => {
    expect(
      paymentsRequireCustomer([
        {
          uuid: 'a',
          isSynced: true,
          paymentMethodType: 'online',
          paymentMethodCustomerRequired: true,
        },
      ]),
    ).toBe(true);
    expect(
      paymentsRequireCustomer([
        {
          uuid: 'a',
          isSynced: true,
          paymentMethodType: 'online',
          paymentMethodCustomerRequired: false,
        },
      ]),
    ).toBe(false);
    expect(
      paymentsRequireCustomer([
        {
          uuid: 'a',
          isSynced: true,
          paymentMethodType: 'cash',
          paymentMethodCustomerRequired: true,
        },
      ]),
    ).toBe(false);
    expect(paymentsRequireCustomer(undefined)).toBe(false);
  });

  test('the base requirement wins, then a missing partner with a requiring line', () => {
    expect(isCustomerRequired(true, 1, [])).toBe(true);
    expect(
      isCustomerRequired(false, null, [
        {
          uuid: 'a',
          isSynced: true,
          paymentMethodType: 'online',
          paymentMethodCustomerRequired: true,
        },
      ]),
    ).toBe(true);
    expect(
      isCustomerRequired(false, 1, [
        {
          uuid: 'a',
          isSynced: true,
          paymentMethodType: 'online',
          paymentMethodCustomerRequired: true,
        },
      ]),
    ).toBe(false);
    expect(isCustomerRequired(false, null, [])).toBe(false);
  });
});

describe('delete button (payment_lines.xml, payment_lines.test.js)', () => {
  test('hidden with an online accounting payment, shown without', () => {
    expect(canDeletePaymentLine(1)).toBe(false);
    expect(canDeletePaymentLine(false)).toBe(true);
    expect(canDeletePaymentLine(0)).toBe(true);
    expect(canDeletePaymentLine(null)).toBe(true);
    expect(canDeletePaymentLine(undefined)).toBe(true);
  });
});

describe('canBeAdjusted / currency (pos_payment.js:6-19)', () => {
  test('an online line is never adjusted', () => {
    expect(canBeAdjusted('online', true)).toBe(false);
    expect(canBeAdjusted('cash', true)).toBe(true);
    expect(canBeAdjusted(undefined, false)).toBe(false);
  });

  test('an online line shows the config currency', () => {
    expect(paymentCurrency('online', 'config', 'base')).toBe('config');
    expect(paymentCurrency('cash', 'config', 'base')).toBe('base');
  });
});
