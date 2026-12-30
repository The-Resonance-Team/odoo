import { describe, expect, test } from 'bun:test';

import { computeSaleLineBaseInvoiceStatus, computeSaleLineQtyToInvoice } from '../index';
import type { SaleLineBaseInvoiceStatusInput, SaleLineQtyToInvoiceInput } from '../index';

const line = {
  state: 'sale',
  productUomQty: 3,
  qtyDelivered: 5,
  qtyInvoiced: 3,
  qtyOverage: 2,
  invoiceOverages: false,
};
const quantity: SaleLineQtyToInvoiceInput = {
  ...line,
  displayType: false,
  productType: 'service',
  invoicePolicy: 'order',
  linkedLines: [],
};

describe('computeSaleLineQtyToInvoice', () => {
  test('only an opted-in, nonzero overage switches ordered quantity to delivery', () => {
    expect(computeSaleLineQtyToInvoice(quantity)).toBe(0);
    const optedIn = { ...quantity, invoiceOverages: true };
    expect(computeSaleLineQtyToInvoice(optedIn)).toBe(2);
    expect(computeSaleLineQtyToInvoice({ ...optedIn, qtyOverage: 0 })).toBe(0);
  });
  test('state and display gates precede combo evaluation', () => {
    const combo = {
      ...quantity,
      productType: 'combo',
      qtyInvoiced: 1,
      linkedLines: [{ isComboItem: true, qtyToInvoice: 1 }],
    };
    for (const state of ['draft', 'cancel', null, false] as const) {
      expect(computeSaleLineQtyToInvoice({ ...combo, state })).toBe(0);
    }
    expect(computeSaleLineQtyToInvoice({ ...combo, displayType: 'line_note' })).toBe(0);
  });

  test('any nonzero combo item enables the parent ordered balance, regardless of policy', () => {
    const combo = { ...quantity, productType: 'combo', invoicePolicy: 'delivery', qtyInvoiced: 1 };
    const linkedLines = [
      { isComboItem: false, qtyToInvoice: 9 },
      { isComboItem: true, qtyToInvoice: 0 },
    ];
    expect(computeSaleLineQtyToInvoice(combo)).toBe(0);
    expect(computeSaleLineQtyToInvoice({ ...combo, linkedLines })).toBe(0);
    expect(
      computeSaleLineQtyToInvoice({
        ...combo,
        linkedLines: [...linkedLines, { isComboItem: true, qtyToInvoice: -1e-10 }],
      }),
    ).toBe(2);
  });

  test('productless lines use the supplied company policy; absent policies use delivery', () => {
    const productless = { ...quantity, productType: null, qtyInvoiced: 0, qtyDelivered: 2 };
    expect(computeSaleLineQtyToInvoice(productless)).toBe(3);
    for (const invoicePolicy of ['delivery', null, false] as const) {
      expect(computeSaleLineQtyToInvoice({ ...productless, invoicePolicy })).toBe(2);
    }
  });

  test('refunds and signed fractions keep the raw balance', () => {
    expect(
      computeSaleLineQtyToInvoice({ ...quantity, qtyDelivered: 2, qtyInvoiced: 5, qtyOverage: 0 }),
    ).toBe(-2);
    expect(
      computeSaleLineQtyToInvoice({ ...quantity, productUomQty: -1.25, qtyInvoiced: -0.5 }),
    ).toBe(-0.75);
    expect(
      computeSaleLineQtyToInvoice({
        ...quantity,
        invoicePolicy: 'delivery',
        qtyDelivered: -0.00001,
        qtyInvoiced: 0,
      }),
    ).toBe(-0.00001);
  });
});
const status: SaleLineBaseInvoiceStatusInput = {
  ...line,
  productInvoicePolicy: 'order',
  digits: 2,
  qtyToInvoice: 0,
  isDownpayment: false,
  untaxedAmountToInvoice: 0,
};
test('upselling takes precedence over fully invoiced unless billing overages', () => {
  expect(computeSaleLineBaseInvoiceStatus(status)).toBe('upselling');
  expect(computeSaleLineBaseInvoiceStatus({ ...status, invoiceOverages: true })).toBe('invoiced');
});

test('state precedes down payment and quantity checks', () => {
  for (const state of ['draft', 'cancel', null, false] as const) {
    expect(
      computeSaleLineBaseInvoiceStatus({ ...status, state, isDownpayment: true, qtyToInvoice: 3 }),
    ).toBe('no');
  }
});

test('only an exactly settled down payment overrides a refund', () => {
  const payment = { ...status, isDownpayment: true, qtyToInvoice: -0.25 };
  expect(computeSaleLineBaseInvoiceStatus(payment)).toBe('invoiced');
  expect(computeSaleLineBaseInvoiceStatus({ ...payment, untaxedAmountToInvoice: -1e-10 })).toBe(
    'to invoice',
  );
});

test('quantity zero uses Product Unit precision before upselling', () => {
  expect(computeSaleLineBaseInvoiceStatus({ ...status, qtyToInvoice: 0.004 })).toBe('upselling');
  expect(computeSaleLineBaseInvoiceStatus({ ...status, qtyToInvoice: 0.004, digits: 3 })).toBe(
    'to invoice',
  );
  expect(computeSaleLineBaseInvoiceStatus({ ...status, qtyToInvoice: -0.005 })).toBe('to invoice');
});

test('compare rounded operands even when their difference rounds to zero', () => {
  expect(
    computeSaleLineBaseInvoiceStatus({ ...status, productUomQty: 0.002, qtyDelivered: 0.006 }),
  ).toBe('upselling');
  expect(
    computeSaleLineBaseInvoiceStatus({
      ...status,
      productUomQty: 0.006,
      qtyInvoiced: 0.002,
      qtyDelivered: 0,
    }),
  ).toBe('no');
});

test('upselling checks the product policy, raw order sign and supplied overage', () => {
  for (const productInvoicePolicy of ['delivery', false, null] as const) {
    expect(computeSaleLineBaseInvoiceStatus({ ...status, productInvoicePolicy })).toBe('invoiced');
  }
  expect(computeSaleLineBaseInvoiceStatus({ ...status, productUomQty: -0.001 })).toBe('invoiced');
  expect(
    computeSaleLineBaseInvoiceStatus({
      ...status,
      productUomQty: 0,
      invoiceOverages: true,
      qtyOverage: 0,
    }),
  ).toBe('upselling');
  expect(
    computeSaleLineBaseInvoiceStatus({ ...status, invoiceOverages: true, qtyOverage: -1e-10 }),
  ).toBe('invoiced');
});
