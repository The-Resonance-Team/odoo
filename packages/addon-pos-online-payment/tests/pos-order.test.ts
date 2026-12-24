import { describe, expect, test } from 'bun:test';

import {
  checkNextOnlinePaymentAmount,
  filterDraftOrderPaymentCommands,
  getAmountUnpaid,
  getAndSetOnlinePaymentsData,
  getCheckedNextOnlinePaymentAmount,
  onlinePaymentLinesToCleanDomain,
  shouldFilterDraftOrderPayments,
} from '@odoo/addon-pos-online-payment';

import type { OnlinePaymentsDataInput } from '@odoo/addon-pos-online-payment';

// Source: odoo-old/addons/pos_online_payment/models/pos_order.py
// (Odoo 20 @ 67611077d3ee) and its tests/test_frontend.py.
const base = {
  amountTotal: 15.28,
  amountPaid: 10,
  roundedAmountTotal: 15.28,
  rounding: 0.01,
  cashRounding: false,
  onlyRoundCashMethod: false,
};

describe('getAmountUnpaid (pos_order.py:17-22)', () => {
  test('without cash rounding the rounded total is the base', () => {
    expect(getAmountUnpaid(base)).toBe(5.28);
  });

  test('cash rounding limited to cash settles the exact residual', () => {
    // test_online_payment_with_cash_rounding_only_cash_method: total 15.28,
    // cash 10.00 -> 5.28 online, not 5.30.
    expect(
      getAmountUnpaid({
        ...base,
        cashRounding: true,
        onlyRoundCashMethod: true,
        roundedAmountTotal: 15.3,
      }),
    ).toBe(5.28);
  });

  test('cash rounding without the cash-only flag keeps the rounded total', () => {
    expect(
      getAmountUnpaid({
        ...base,
        cashRounding: true,
        onlyRoundCashMethod: false,
        roundedAmountTotal: 15.3,
      }),
    ).toBe(5.3);
  });
});

describe('_check_next_online_payment_amount (pos_order.py:63-70)', () => {
  test('zero and the unpaid amount are the inclusive bounds', () => {
    expect(checkNextOnlinePaymentAmount(0, 5.28, 0.01)).toBe(true);
    expect(checkNextOnlinePaymentAmount(5.28, 5.28, 0.01)).toBe(true);
    expect(checkNextOnlinePaymentAmount(2, 5.28, 0.01)).toBe(true);
  });

  test('negative or above the unpaid amount is refused', () => {
    expect(checkNextOnlinePaymentAmount(-0.01, 5.28, 0.01)).toBe(false);
    expect(checkNextOnlinePaymentAmount(5.29, 5.28, 0.01)).toBe(false);
  });

  test('the bounds are compared at the currency rounding', () => {
    expect(checkNextOnlinePaymentAmount(5.284, 5.28, 0.01)).toBe(true);
    expect(checkNextOnlinePaymentAmount(5.285, 5.28, 0.01)).toBe(false);
  });

  test('the checked amount is the amount or null', () => {
    expect(getCheckedNextOnlinePaymentAmount(2, 5.28, 0.01)).toBe(2);
    expect(getCheckedNextOnlinePaymentAmount(9, 5.28, 0.01)).toBeNull();
  });
});

describe('getAndSetOnlinePaymentsData (pos_order.py:29-61)', () => {
  const input: OnlinePaymentsDataInput = {
    id: 42,
    state: 'draft',
    amountTotal: 10,
    amountPaid: 0,
    roundedAmountTotal: 10,
    rounding: 0.01,
    cashRounding: false,
    onlyRoundCashMethod: false,
    onlinePayments: [],
    modulePosRestaurant: false,
    trustedConfigCount: 0,
  };

  test('a paid or done order returns the paid payload', () => {
    expect(getAndSetOnlinePaymentsData({ ...input, state: 'paid' })).toEqual({
      id: 42,
      paidOrder: true,
    });
    expect(getAndSetOnlinePaymentsData({ ...input, state: 'done' }).paidOrder).toBe(true);
  });

  test('an open order returns its unpaid amount and online payments', () => {
    const result = getAndSetOnlinePaymentsData({
      ...input,
      amountPaid: 4,
      onlinePayments: [{ payment_method_id: 7, amount: 4 }],
    });
    expect(result.paidOrder).toBe(false);
    expect(result.amountUnpaid).toBe(6);
    expect(result.onlinePayments).toEqual([{ payment_method_id: 7, amount: 4 }]);
    expect(result.deleted).toBeUndefined();
  });

  test('a zero next amount on a fresh draft order marks it for deletion', () => {
    expect(getAndSetOnlinePaymentsData({ ...input, nextOnlinePaymentAmount: 0 }).deleted).toBe(
      true,
    );
  });

  test('the deletion needs no online payment, draft, no restaurant and no trusted config', () => {
    const onlinePayment = [{ payment_method_id: 7, amount: 1 }];
    expect(
      getAndSetOnlinePaymentsData({
        ...input,
        nextOnlinePaymentAmount: 0,
        onlinePayments: onlinePayment,
      }).deleted,
    ).toBeUndefined();
    expect(
      getAndSetOnlinePaymentsData({
        ...input,
        state: 'paid',
        nextOnlinePaymentAmount: 0,
      }).paidOrder,
    ).toBe(true);
    expect(
      getAndSetOnlinePaymentsData({
        ...input,
        modulePosRestaurant: true,
        nextOnlinePaymentAmount: 0,
      }).deleted,
    ).toBeUndefined();
    expect(
      getAndSetOnlinePaymentsData({
        ...input,
        trustedConfigCount: 1,
        nextOnlinePaymentAmount: 0,
      }).deleted,
    ).toBeUndefined();
  });

  test('a valid next amount is accepted, an invalid one is not stored', () => {
    expect(
      getAndSetOnlinePaymentsData({ ...input, nextOnlinePaymentAmount: 4 }).nextOnlinePaymentAmount,
    ).toBe(4);
    expect(
      getAndSetOnlinePaymentsData({ ...input, nextOnlinePaymentAmount: 11 })
        .nextOnlinePaymentAmount,
    ).toBeUndefined();
  });

  test('a non-cashier amount (false or absent) leaves the stored amount alone', () => {
    expect(
      getAndSetOnlinePaymentsData({ ...input, nextOnlinePaymentAmount: false })
        .nextOnlinePaymentAmount,
    ).toBeUndefined();
    expect(getAndSetOnlinePaymentsData(input).nextOnlinePaymentAmount).toBeUndefined();
  });
});

describe('_process_order draft payment filter (pos_order.py:72-82)', () => {
  test('only a draft order with an online method is filtered', () => {
    expect(shouldFilterDraftOrderPayments('draft', 1)).toBe(true);
    expect(shouldFilterDraftOrderPayments('draft', 0)).toBe(false);
    expect(shouldFilterDraftOrderPayments('paid', 1)).toBe(false);
    expect(shouldFilterDraftOrderPayments(undefined, 1)).toBe(false);
  });

  test('create and update commands of online methods are dropped', () => {
    const commands = [
      [0, 0, { payment_method_id: 7 }],
      [1, 3, { payment_method_id: 7 }],
      [0, 0, { payment_method_id: 3 }],
      [0, 0, {}],
      [4, 5],
    ];
    expect(filterDraftOrderPaymentCommands(commands, [7])).toEqual([
      [0, 0, { payment_method_id: 3 }],
      [0, 0, {}],
      [4, 5],
    ]);
  });

  test('an absent payment list is an empty list', () => {
    expect(filterDraftOrderPaymentCommands(undefined, [7])).toEqual([]);
  });
});

describe('_clean_payment_lines domain (pos_order.py:24-27)', () => {
  test('online payments without an accounting payment of one order', () => {
    expect(onlinePaymentLinesToCleanDomain(42)).toEqual([
      '&',
      ['pos_order_id', '=', 42],
      ['online_account_payment_id', '=', false],
      ['payment_method_id.type', '=', 'online'],
    ]);
  });
});
