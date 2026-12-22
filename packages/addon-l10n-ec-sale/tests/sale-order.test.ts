import { describe, expect, test } from 'bun:test';

import { invoiceSriPaymentFromTransactions, prepareInvoiceSriPaymentValues } from '../index';

describe('_prepare_invoice SRI payment', () => {
  // l10n_ec_sale/models/sale_order.py:14-18
  test('copies the payment method for an Ecuadorian company', () => {
    expect(prepareInvoiceSriPaymentValues('EC', 7n)).toEqual({ l10n_ec_sri_payment_id: 7n });
  });

  // tests/test_l10n_ec_account_sale.py:58-66
  test('the invoice receives the sale order payment method', () => {
    const saleOrderSriPaymentId = 9n;
    const invoiceValues = prepareInvoiceSriPaymentValues('EC', saleOrderSriPaymentId);
    expect(invoiceValues.l10n_ec_sri_payment_id).toBe(saleOrderSriPaymentId);
  });

  test('writes the key as empty when the sale order has no payment method', () => {
    expect(prepareInvoiceSriPaymentValues('EC', null)).toEqual({ l10n_ec_sri_payment_id: null });
  });

  test('writes nothing for another company fiscal country', () => {
    expect(prepareInvoiceSriPaymentValues('US', 7n)).toEqual({});
    expect(prepareInvoiceSriPaymentValues(null, 7n)).toEqual({});
    expect(prepareInvoiceSriPaymentValues(undefined, 7n)).toEqual({});
  });
});

describe('_create_invoices SRI payment propagation', () => {
  // l10n_ec_sale/models/sale_order.py:20-29
  test('propagates a single distinct payment method across transactions', () => {
    expect(invoiceSriPaymentFromTransactions([5n])).toBe(5n);
    expect(invoiceSriPaymentFromTransactions([5n, 5n])).toBe(5n);
    expect(invoiceSriPaymentFromTransactions([null, 5n])).toBe(5n);
  });

  test('leaves the invoice unchanged without exactly one distinct value', () => {
    expect(invoiceSriPaymentFromTransactions([])).toBeNull();
    expect(invoiceSriPaymentFromTransactions([null])).toBeNull();
    expect(invoiceSriPaymentFromTransactions([5n, 6n])).toBeNull();
  });
});
