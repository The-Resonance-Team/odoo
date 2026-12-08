// Odoo 20 source: odoo-old/addons/purchase/models/purchase_order_line.py:211-225
// (_compute_qty_invoiced), :261-271 (_prepare_qty_invoiced) and :246-249
// (_compute_qty_to_invoice_raw), with purchase/tests/test_purchase_invoice.py
// for the ordered/delivered cases.
import { describe, expect, test } from 'bun:test';

import { computePurchaseLineQtyInvoiced, computePurchaseLineQtyToInvoiceRaw } from '../index';

import type { PurchaseInvoiceLine } from '../index';

const invoiceLine = (overrides: Partial<PurchaseInvoiceLine> = {}): PurchaseInvoiceLine => ({
  moveState: 'posted',
  moveType: 'in_invoice',
  quantity: 1,
  ...overrides,
});

describe('computePurchaseLineQtyInvoiced (_compute_qty_invoiced, :212-225)', () => {
  test('an ordered-policy line bills the ordered quantity', () => {
    expect(
      computePurchaseLineQtyInvoiced({
        orderState: 'purchase',
        productQty: 10,
        qtyReceived: 4,
        purchaseMethod: 'purchase',
        invoiceLines: [invoiceLine({ quantity: 4 })],
      }),
    ).toEqual({ qtyInvoiced: 4, qtyToInvoice: 6 });
  });

  test('a delivered-policy line bills the received quantity', () => {
    expect(
      computePurchaseLineQtyInvoiced({
        orderState: 'purchase',
        productQty: 10,
        qtyReceived: 5,
        purchaseMethod: 'receive',
        invoiceLines: [invoiceLine({ quantity: 2 })],
      }),
    ).toEqual({ qtyInvoiced: 2, qtyToInvoice: 3 });
  });

  test('a return (in_refund) lowers the billed quantity', () => {
    expect(
      computePurchaseLineQtyInvoiced({
        orderState: 'purchase',
        productQty: 10,
        qtyReceived: 10,
        purchaseMethod: 'purchase',
        invoiceLines: [
          invoiceLine({ quantity: 10 }),
          invoiceLine({ moveType: 'in_refund', quantity: 5 }),
        ],
      }),
    ).toEqual({ qtyInvoiced: 5, qtyToInvoice: 5 });
  });

  test('a cancelled bill is skipped', () => {
    expect(
      computePurchaseLineQtyInvoiced({
        orderState: 'purchase',
        productQty: 10,
        qtyReceived: 0,
        purchaseMethod: 'purchase',
        invoiceLines: [invoiceLine({ moveState: 'cancel', quantity: 5 })],
      }),
    ).toEqual({ qtyInvoiced: 0, qtyToInvoice: 10 });
  });

  test('a cancelled legacy-invoicing bill still counts', () => {
    expect(
      computePurchaseLineQtyInvoiced({
        orderState: 'purchase',
        productQty: 10,
        qtyReceived: 0,
        purchaseMethod: 'purchase',
        invoiceLines: [
          invoiceLine({ moveState: 'cancel', paymentState: 'invoicing_legacy', quantity: 5 }),
        ],
      }),
    ).toEqual({ qtyInvoiced: 5, qtyToInvoice: 5 });
  });

  test('non-bill move types are ignored', () => {
    expect(
      computePurchaseLineQtyInvoiced({
        orderState: 'purchase',
        productQty: 10,
        qtyReceived: 0,
        purchaseMethod: 'purchase',
        invoiceLines: [invoiceLine({ moveType: 'out_invoice', quantity: 5 })],
      }),
    ).toEqual({ qtyInvoiced: 0, qtyToInvoice: 10 });
  });

  test('a non-purchase order has no quantity to invoice but keeps the billed quantity', () => {
    expect(
      computePurchaseLineQtyInvoiced({
        orderState: 'draft',
        productQty: 10,
        qtyReceived: 0,
        purchaseMethod: 'purchase',
        invoiceLines: [invoiceLine({ quantity: 3 })],
      }),
    ).toEqual({ qtyInvoiced: 3, qtyToInvoice: 0 });
  });
});

describe('computePurchaseLineQtyToInvoiceRaw (_compute_qty_to_invoice_raw, :247-249)', () => {
  test('the ordered quantity not billed', () => {
    expect(computePurchaseLineQtyToInvoiceRaw(10, 4)).toBe(6);
  });
});
