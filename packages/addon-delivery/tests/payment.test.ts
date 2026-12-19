// Odoo 20 sources:
//   odoo-old/addons/delivery/models/payment_provider.py
//   odoo-old/addons/delivery/models/payment_transaction.py
//   odoo-old/addons/delivery/tests/test_payment_provider.py
//   odoo-old/addons/delivery/tests/test_payment_transaction.py
import { describe, expect, test } from 'bun:test';

import {
  computeDefaultPaymentMethodCodes,
  filterAvailableProviders,
  filterPendingPayOnDelivery,
  getCashOnDeliveryUnavailabilityReason,
  getPayOnDeliveryMethodCodes,
  getPayOnDeliveryProviderCodes,
  planPostProcess,
  planProviderCopyData,
  shouldCreatePayment,
} from '../index';

describe('payment method and provider codes (payment_method.py:9-11, payment_provider.py:16-21,82-84)', () => {
  test('cash on delivery is the pay-on-delivery code everywhere', () => {
    expect([...getPayOnDeliveryMethodCodes()]).toEqual(['cash_on_delivery']);
    expect([...getPayOnDeliveryProviderCodes()]).toEqual(['cash_on_delivery']);
  });

  test('_get_default_payment_method_codes keeps the delivery default for COD only', () => {
    const superCodes = new Set(['custom']);
    expect([
      ...computeDefaultPaymentMethodCodes({ customMode: 'cash_on_delivery', superCodes }),
    ]).toEqual(['cash_on_delivery']);
    expect([...computeDefaultPaymentMethodCodes({ customMode: 'custom', superCodes })]).toEqual([
      'custom',
    ]);
  });

  test('copy_data marks a COD provider copy live', () => {
    expect(
      planProviderCopyData({
        customMode: 'cash_on_delivery',
        valsList: [{ name: 'a' }, { name: 'b' }],
      }),
    ).toEqual([
      { name: 'a', is_live: true },
      { name: 'b', is_live: true },
    ]);
    const vals = [{ name: 'a' }];
    expect(planProviderCopyData({ customMode: 'custom', valsList: vals })).toBe(vals);
  });
});

describe('_find_available_providers (payment_provider.py:34-80)', () => {
  const base = {
    hasSaleOrder: true,
    allowCashOnDelivery: true,
    amount: 100,
    amountUnpaid: 100,
    currencyRounding: 0.01,
  };

  test('the three refusal reasons, in order', () => {
    expect(getCashOnDeliveryUnavailabilityReason({ ...base, hasSaleOrder: false })).toBe(
      'Cash on delivery is only allowed if a sales order exists',
    );
    expect(getCashOnDeliveryUnavailabilityReason({ ...base, allowCashOnDelivery: false })).toBe(
      'Cash on delivery not allowed by selected delivery method',
    );
    expect(getCashOnDeliveryUnavailabilityReason({ ...base, amount: 99.99 })).toBe(
      'Cash on delivery not allowed to pay less than the order remaining balance',
    );
    expect(getCashOnDeliveryUnavailabilityReason(base)).toBeNull();
  });

  test('amounts are compared at the currency rounding', () => {
    // 99.996 rounds to 100.00, so it is not less than the remaining balance.
    expect(getCashOnDeliveryUnavailabilityReason({ ...base, amount: 99.996 })).toBeNull();
  });

  test('the COD providers are filtered and reported with the reason', () => {
    const providers = [
      { id: 1n, customMode: 'cash_on_delivery' },
      { id: 2n, customMode: 'custom' },
    ];
    const filtered = filterAvailableProviders({ providers, reason: 'no' });
    expect(filtered.availableProviders).toEqual([{ id: 2n, customMode: 'custom' }]);
    expect(filtered.excludedProviders).toEqual([{ id: 1n, customMode: 'cash_on_delivery' }]);
    expect(filtered.report).toEqual({ available: false, reason: 'no' });
    expect(filterAvailableProviders({ providers, reason: null })).toEqual({
      availableProviders: providers,
      excludedProviders: [],
      report: null,
    });
  });
});

describe('payment transactions (payment_transaction.py:10-37)', () => {
  test('_filtered_pending_pay_on_delivery keeps pending COD transactions', () => {
    const transactions = [
      { id: 1n, paymentMethodCode: 'cash_on_delivery', state: 'pending' },
      { id: 2n, paymentMethodCode: 'cash_on_delivery', state: 'done' },
      { id: 3n, paymentMethodCode: 'custom', state: 'pending' },
    ];
    expect(filterPendingPayOnDelivery(transactions).map((t) => t.id)).toEqual([1n]);
  });

  test('_should_create_payment is deferred for pending Pay on Delivery', () => {
    expect(shouldCreatePayment(true, 0)).toBe(true);
    expect(shouldCreatePayment(true, 1)).toBe(false);
    expect(shouldCreatePayment(false, 0)).toBe(false);
  });

  test('_post_process confirms the draft/sent orders of pending COD transactions', () => {
    const transactions = [
      { paymentMethodCode: 'cash_on_delivery', state: 'pending', saleOrderIds: [1n, 2n] },
      { paymentMethodCode: 'cash_on_delivery', state: 'done', saleOrderIds: [3n] },
      { paymentMethodCode: 'custom', state: 'pending', saleOrderIds: [4n] },
    ];
    const orders = [
      { id: 1n, state: 'draft' },
      { id: 2n, state: 'sale' },
      { id: 3n, state: 'sent' },
      { id: 4n, state: 'draft' },
    ];
    expect(planPostProcess({ transactions, orders })).toEqual([1n]);
  });
});
