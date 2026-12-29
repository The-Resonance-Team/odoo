import { describe, expect, test } from 'bun:test';

import {
  computeAmountToCollect,
  findMixedCurrencyError,
  planActionProceed,
  selectPayOnDeliveryOrderIds,
} from '../index';
import type { PayOnDeliveryPicking } from '../index';

// Odoo 20 source: odoo-old/addons/stock_delivery/wizard/pay_on_delivery.py
// (pinned 67611077d3ee), lines cited per describe. Scenarios mirror
// test_pay_on_delivery.py.

const picking = (overrides: Partial<PayOnDeliveryPicking> = {}): PayOnDeliveryPicking => ({
  pickingId: 1n,
  locationDestUsage: 'customer',
  hasPendingPayOnDeliveryTransaction: true,
  amountUnpaid: 40,
  saleOrderId: 10n,
  ...overrides,
});

describe('selectPayOnDeliveryOrderIds (_compute_order_ids, :15-27)', () => {
  test('customer pickings with a pending COD transaction select their order', () => {
    // test_show_wizard_of_outstanding_payment_on_delivery
    expect(selectPayOnDeliveryOrderIds([picking()])).toEqual([10n]);
  });

  test('orders not using pay on delivery are excluded', () => {
    // test_multiple_orders_exclude_non_pay_on_delivery
    expect(
      selectPayOnDeliveryOrderIds([
        picking({ pickingId: 1n, saleOrderId: 10n }),
        picking({ pickingId: 2n, saleOrderId: 11n, hasPendingPayOnDeliveryTransaction: false }),
      ]),
    ).toEqual([10n]);
  });

  test('several pickings of one order select it once', () => {
    // test_multiple_orders_summed_in_one_wizard
    expect(
      selectPayOnDeliveryOrderIds([picking({ pickingId: 1n }), picking({ pickingId: 2n })]),
    ).toEqual([10n]);
  });
});

describe('findMixedCurrencyError (_compute_order_ids, :20-27)', () => {
  test('one currency is fine', () => {
    expect(findMixedCurrencyError([1n, 1n])).toBeNull();
    expect(findMixedCurrencyError([])).toBeNull();
  });

  test('two different currencies are an error', () => {
    // test_orders_with_mixed_currencies_raises
    expect(findMixedCurrencyError([1n, 2n])).toBe('mixedCurrencies');
  });

  test('an unset currency is not counted', () => {
    expect(findMixedCurrencyError([null, 1n])).toBeNull();
  });
});

describe('computeAmountToCollect (_compute_amount_to_collect, :29-31)', () => {
  test('the unpaid amounts are summed', () => {
    // test_multiple_orders_summed_in_one_wizard
    expect(computeAmountToCollect([40, 60.5])).toBe(100.5);
    expect(computeAmountToCollect([])).toBe(0);
  });
});

describe('planActionProceed (action_proceed, :33-41)', () => {
  test('the pickings are re-validated with the notice skipped', () => {
    expect(planActionProceed([1n, 2n])).toEqual({
      kind: 'validate',
      pickingIds: [1n, 2n],
      context: { skip_pay_on_delivery_notice: true },
    });
  });

  test('without pickings it returns True', () => {
    // :41 return True
    expect(planActionProceed([])).toEqual({ kind: 'true' });
  });
});
