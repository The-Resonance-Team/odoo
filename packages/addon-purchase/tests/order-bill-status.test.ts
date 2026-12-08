// Odoo 20 source: odoo-old/addons/purchase/models/purchase_order.py:50-68
// (_get_invoiced) and :229-238 (_compute_bill_matched_ratio), with
// purchase/tests/test_purchase_invoice.py:134-311 for the billed/ordered cases.
import { describe, expect, test } from 'bun:test';

import { computePurchaseOrderBillMatchedRatio, computePurchaseOrderInvoiceStatus } from '../index';

import type { PurchaseBillMatchedLine, PurchaseOrderInvoiceLine } from '../index';

const line = (qtyToInvoice: number, overrides: Partial<PurchaseOrderInvoiceLine> = {}) => ({
  qtyToInvoice,
  ...overrides,
});

describe('computePurchaseOrderInvoiceStatus (_get_invoiced, purchase_order.py:51-68)', () => {
  test('a non-confirmed order has no invoice status', () => {
    expect(
      computePurchaseOrderInvoiceStatus({
        state: 'draft',
        precisionDigits: 2,
        lines: [line(5)],
      }),
    ).toBe('no');
  });

  test('a confirmed order with a quantity to invoice is to invoice', () => {
    expect(
      computePurchaseOrderInvoiceStatus({
        state: 'purchase',
        precisionDigits: 2,
        lines: [line(5), line(0)],
      }),
    ).toBe('to invoice');
  });

  test('a negative quantity to invoice (a return) is not zero: to invoice', () => {
    // test_purchase_invoice.py:250-262: a received return leaves qty_to_invoice at -5.
    expect(
      computePurchaseOrderInvoiceStatus({
        state: 'purchase',
        precisionDigits: 2,
        lines: [line(-5)],
      }),
    ).toBe('to invoice');
  });

  test('all lines billed and bills exist: invoiced', () => {
    expect(
      computePurchaseOrderInvoiceStatus({
        state: 'purchase',
        hasInvoices: true,
        precisionDigits: 2,
        lines: [line(0), line(0)],
      }),
    ).toBe('invoiced');
  });

  test('all lines billed without a bill: no', () => {
    expect(
      computePurchaseOrderInvoiceStatus({
        state: 'purchase',
        precisionDigits: 2,
        lines: [line(0)],
      }),
    ).toBe('no');
  });

  test('no product lines and a bill: invoiced (all([]) is true)', () => {
    expect(
      computePurchaseOrderInvoiceStatus({
        state: 'purchase',
        hasInvoices: true,
        precisionDigits: 2,
        lines: [line(5, { displayType: 'line_note' })],
      }),
    ).toBe('invoiced');
  });

  test('display lines are ignored by the status grouping', () => {
    expect(
      computePurchaseOrderInvoiceStatus({
        state: 'purchase',
        precisionDigits: 2,
        lines: [line(5, { displayType: 'line_section' })],
      }),
    ).toBe('no');
  });

  test('a quantity below the Product Unit precision counts as zero', () => {
    expect(
      computePurchaseOrderInvoiceStatus({
        state: 'purchase',
        precisionDigits: 2,
        lines: [line(0.001)],
      }),
    ).toBe('no');
  });

  test('a quantity at the Product Unit precision is not zero', () => {
    expect(
      computePurchaseOrderInvoiceStatus({
        state: 'purchase',
        precisionDigits: 2,
        lines: [line(0.01)],
      }),
    ).toBe('to invoice');
  });
});

const billLine = (overrides: Partial<PurchaseBillMatchedLine> = {}): PurchaseBillMatchedLine => ({
  productQty: 10,
  qtyInvoiced: 0,
  qtyReceived: 0,
  ...overrides,
});

describe('computePurchaseOrderBillMatchedRatio (_compute_bill_matched_ratio, purchase_order.py:230-238)', () => {
  test('an order without product lines has a zero ratio', () => {
    expect(computePurchaseOrderBillMatchedRatio([])).toBe(0);
    expect(computePurchaseOrderBillMatchedRatio([billLine({ displayType: 'line_note' })])).toBe(0);
  });

  test('an ordered-policy line uses the ordered quantity as base', () => {
    expect(
      computePurchaseOrderBillMatchedRatio([
        billLine({ purchaseMethod: 'purchase', productQty: 10, qtyInvoiced: 5 }),
      ]),
    ).toBe(50);
  });

  test('a delivered-policy line uses the received quantity as base', () => {
    expect(
      computePurchaseOrderBillMatchedRatio([
        billLine({ purchaseMethod: 'receive', qtyReceived: 4, qtyInvoiced: 2 }),
      ]),
    ).toBe(50);
  });

  test('a zero base quantity counts as a zero ratio', () => {
    expect(
      computePurchaseOrderBillMatchedRatio([
        billLine({ purchaseMethod: 'purchase', productQty: 0, qtyInvoiced: 5 }),
      ]),
    ).toBe(0);
  });

  test('the ratio is the mean of the line ratios', () => {
    expect(
      computePurchaseOrderBillMatchedRatio([
        billLine({ purchaseMethod: 'purchase', productQty: 10, qtyInvoiced: 5 }),
        billLine({ purchaseMethod: 'purchase', productQty: 10, qtyInvoiced: 10 }),
      ]),
    ).toBe(75);
  });
});
