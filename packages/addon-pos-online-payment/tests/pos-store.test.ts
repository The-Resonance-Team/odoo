import { describe, expect, test } from 'bun:test';

import {
  planOnlinePaymentsSync,
  shouldSyncOrderBeforeValidation,
} from '@odoo/addon-pos-online-payment';

import type { PosStoreOrder } from '@odoo/addon-pos-online-payment';

// Source: odoo-old/addons/pos_online_payment/static/src/app/services/
// pos_store.js and static/src/overrides/pos_overrides/services/pos_store.js
// (Odoo 20 @ 67611077d3ee).
const order: PosStoreOrder = {
  id: 42,
  paymentLines: [
    {
      uuid: 'placeholder',
      paymentMethodId: 7,
      paymentMethodType: 'online',
      amount: 5,
      isSynced: false,
    },
    {
      uuid: 'done-1',
      paymentMethodId: 7,
      paymentMethodType: 'online',
      amount: 5,
      isSynced: true,
      status: 'done',
    },
    {
      uuid: 'waiting-1',
      paymentMethodId: 7,
      paymentMethodType: 'online',
      amount: 3,
      isSynced: true,
      status: 'waiting',
    },
    { uuid: 'cash-1', paymentMethodId: 3, paymentMethodType: 'cash', amount: 2, isSynced: true },
  ],
};

describe('processOnlinePaymentsDataFromServer (pos_store.js:45-137)', () => {
  test('no server data is ignored', () => {
    expect(planOnlinePaymentsSync(order, null, 0.01)).toBeNull();
    expect(planOnlinePaymentsSync(order, undefined, 0.01)).toBeNull();
  });

  test('a paid order deletes the unsynced online placeholders and resolves paid', () => {
    const plan = planOnlinePaymentsSync(order, { id: 42, paid_order: { id: 42 } }, 0.01);
    expect(plan?.kind).toBe('paid');
    expect(plan?.opData.isPaid).toBe(true);
    expect(plan?.deleteLineUuids).toEqual(['placeholder']);
    expect(plan?.resolveResolvers).toBe('paid');
  });

  test('a deleted order deletes every online line', () => {
    const plan = planOnlinePaymentsSync(order, { id: 42, deleted: true }, 0.01);
    expect(plan?.kind).toBe('deleted');
    expect(plan?.deleteLineUuids).toEqual(['placeholder', 'done-1', 'waiting-1']);
    expect(plan?.resolveResolvers).toBe('none');
  });

  test('a server payment matching a done line updates it without resolving', () => {
    const plan = planOnlinePaymentsSync(
      order,
      { id: 42, online_payments: [{ payment_method_id: 7, amount: 5 }] },
      0.01,
    );
    expect(plan?.deleteLineUuids).toEqual(['placeholder']);
    expect(plan?.updateLines).toEqual([{ uuid: 'done-1', amount: 5, status: 'done' }]);
    expect(plan?.resolveResolvers).toBe('none');
    expect(plan?.opData.modified_payment_lines).toBeUndefined();
  });

  test('a server payment with no local match creates a done line and resolves', () => {
    const plan = planOnlinePaymentsSync(
      order,
      { id: 42, online_payments: [{ payment_method_id: 7, amount: 8 }] },
      0.01,
    );
    expect(plan?.createLines).toEqual([{ paymentMethodId: 7, amount: 8, status: 'done' }]);
    expect(plan?.resolveResolvers).toBe('done');
    expect(plan?.opData.modified_payment_lines).toBe(true);
  });

  test('a matched waiting line becomes done and resolves', () => {
    const plan = planOnlinePaymentsSync(
      order,
      { id: 42, online_payments: [{ payment_method_id: 7, amount: 3 }] },
      0.01,
    );
    expect(plan?.updateLines).toEqual([{ uuid: 'waiting-1', amount: 3, status: 'done' }]);
    expect(plan?.resolveResolvers).toBe('done');
  });

  test('a done line missing on the server is only removed from the view', () => {
    const plan = planOnlinePaymentsSync(order, { id: 42, online_payments: [] }, 0.01);
    expect(plan?.missingDoneLineUuids).toEqual(['done-1']);
    expect(plan?.deleteLineUuids).toEqual([]);
    expect(plan?.opData.modified_payment_lines).toBe(true);
    expect(plan?.resolveResolvers).toBe('done');
  });

  test('a missing waiting line is not reported', () => {
    const plan = planOnlinePaymentsSync(
      { id: 42, paymentLines: [order.paymentLines[2]] },
      { id: 42, online_payments: [] },
      0.01,
    );
    expect(plan?.missingDoneLineUuids).toEqual([]);
    expect(plan?.resolveResolvers).toBe('none');
  });

  test('the amount match is done at the currency rounding', () => {
    const plan = planOnlinePaymentsSync(
      { id: 42, paymentLines: [order.paymentLines[1]] },
      { id: 42, online_payments: [{ payment_method_id: 7, amount: 5.004 }] },
      0.01,
    );
    expect(plan?.updateLines).toHaveLength(1);
    expect(plan?.createLines).toHaveLength(0);
  });

  test('a different order id is flagged but still processed', () => {
    const plan = planOnlinePaymentsSync(order, { id: 43, online_payments: [] }, 0.01);
    expect(plan?.wrongOrder).toBe(true);
    expect(plan?.opData.isPaid).toBe(false);
  });
});

describe('validateOrder override (overrides/pos_store.js:6-20)', () => {
  test('an unsynced order with an online method is synced first', () => {
    expect(
      shouldSyncOrderBeforeValidation({
        isSynced: false,
        fastPaymentMethodType: 'online',
        paymentMethodTypes: [],
      }),
    ).toBe(true);
    expect(
      shouldSyncOrderBeforeValidation({
        isSynced: false,
        paymentMethodTypes: ['cash', 'online'],
      }),
    ).toBe(true);
  });

  test('synced or without online method it is not', () => {
    expect(
      shouldSyncOrderBeforeValidation({
        isSynced: true,
        fastPaymentMethodType: 'online',
        paymentMethodTypes: ['online'],
      }),
    ).toBe(false);
    expect(
      shouldSyncOrderBeforeValidation({
        isSynced: false,
        fastPaymentMethodType: 'cash',
        paymentMethodTypes: ['cash'],
      }),
    ).toBe(false);
  });
});
