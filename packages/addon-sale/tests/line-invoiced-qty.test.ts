import { describe, expect, test } from 'bun:test';
import {
  computeSaleLineBaseInvoiceStatus,
  computeSaleLineQtyInvoiced,
  computeSaleLineQtyInvoicedAtDate,
  computeSaleLineQtyInvoicedPosted,
  computeSaleLineQtyToInvoice,
  type SaleLineQtyInvoicedAtDateInput,
  type SaleLineQtyInvoicedInput,
  type SaleLineQtyInvoicedPostedInput,
  type SaleLinkedInvoiceLine,
} from '../index';

const unit = { id: 1n, factor: 1 };
const pair = { id: 2n, factor: 2 };
const invoice: SaleLinkedInvoiceLine = {
  moveState: 'posted',
  moveType: 'out_invoice',
  paymentState: null,
  invoiceDate: '2026-12-10',
  quantity: 1,
  balance: -10,
  directionSign: -1,
  uom: unit,
  affectsQtyInvoiced: true,
};
const refund = { ...invoice, moveType: 'out_refund', directionSign: 1, balance: 10 };
const ordinary: SaleLineQtyInvoicedInput = {
  lineUom: unit,
  invoiceLines: [],
  isDownpayment: false,
  currencyRounding: 0.05,
};
const posted: SaleLineQtyInvoicedPostedInput = { lineUom: unit, invoiceLines: [], digits: 2 };
const downpayment = { ...ordinary, isDownpayment: true };
const historical: SaleLineQtyInvoicedAtDateInput = {
  ...ordinary,
  today: '2026-12-11',
  accrualEntryDate: '2026-12-10',
  qtyInvoiced: 99,
};

describe('linked invoice quantities', () => {
  test('ordinary includes drafts, posted requires posting, both admit legacy and respect the hook', () => {
    const cancelled = { ...invoice, moveState: 'cancel', quantity: 64 };
    const invoiceLines = [
      invoice,
      { ...invoice, moveState: 'draft', quantity: 2 },
      cancelled,
      { ...cancelled, paymentState: 'invoicing_legacy', quantity: 4 },
      { ...invoice, moveState: 'draft', paymentState: 'invoicing_legacy', quantity: 8 },
      { ...invoice, affectsQtyInvoiced: false, quantity: 16 },
    ];
    expect(computeSaleLineQtyInvoiced({ ...ordinary, invoiceLines })).toBe(15);
    expect(computeSaleLineQtyInvoicedPosted({ ...posted, invoiceLines })).toBe(13);
  });

  test('ordinary uses customer move types; posted uses the supplied direction for every type', () => {
    const invoiceLines = [
      { ...invoice, quantity: 5.13, directionSign: 1 },
      refund,
      { ...invoice, moveType: 'entry', quantity: 10, directionSign: 1 },
      { ...invoice, moveType: 'in_refund', quantity: 20 },
    ];
    expect(computeSaleLineQtyInvoiced({ ...ordinary, invoiceLines })).toBe(5.13 - 1);
    expect(computeSaleLineQtyInvoicedPosted({ ...posted, invoiceLines })).toBeCloseTo(3.87, 12);
  });

  test('posted rounds UP after each conversion, including same-unit and negative quantities', () => {
    const small = { ...invoice, quantity: 0.001, uom: pair };
    const invoiceLines = [small, small, { ...refund, quantity: -0.001 }];
    expect(computeSaleLineQtyInvoiced({ ...ordinary, invoiceLines })).toBe(0.005);
    expect(computeSaleLineQtyInvoicedPosted({ ...posted, invoiceLines })).toBe(0.03);
    expect(computeSaleLineQtyInvoicedPosted({ ...posted, invoiceLines, digits: 0 })).toBe(3);
  });

  test('missing source passes through; missing target converts to reference without rounding', () => {
    const invoiceLines = [
      { ...invoice, quantity: 0.001, uom: null },
      { ...invoice, quantity: 0.001, uom: pair },
    ];
    expect(computeSaleLineQtyInvoicedPosted({ ...posted, invoiceLines })).toBe(0.001 + 0.01);
    expect(computeSaleLineQtyInvoicedPosted({ ...posted, invoiceLines, lineUom: null })).toBe(
      0.003,
    );
    expect(computeSaleLineQtyInvoiced({ ...ordinary, invoiceLines, lineUom: null })).toBe(0.003);
  });

  test('only the monetary sum compensates for cancellation', () => {
    const invoiceLines = [1e16, 1, -1e16].map((quantity) => ({
      ...invoice,
      quantity,
      balance: quantity,
      uom: null,
    }));
    expect(computeSaleLineQtyInvoiced({ ...downpayment, invoiceLines })).toBe(1);
    expect(computeSaleLineQtyInvoiced({ ...ordinary, invoiceLines })).toBe(0);
    expect(computeSaleLineQtyInvoicedPosted({ ...posted, invoiceLines })).toBe(0);
  });

  test('no qualifying rows means zero', () => {
    for (const invoiceLines of [
      [],
      [{ ...invoice, affectsQtyInvoiced: false }],
      [{ ...invoice, moveState: 'cancel' }],
    ]) {
      expect(computeSaleLineQtyInvoiced({ ...downpayment, invoiceLines })).toBe(0);
      expect(computeSaleLineQtyInvoiced({ ...ordinary, invoiceLines })).toBe(0);
      expect(computeSaleLineQtyInvoicedPosted({ ...posted, invoiceLines })).toBe(0);
    }
  });

  test('down payment hook gates the result but does not filter eligible balances', () => {
    const excluded = { ...refund, affectsQtyInvoiced: false };
    const cancelled = { ...refund, moveState: 'cancel' };
    const input = { ...downpayment, accrualEntryDate: '2026-12-10' };
    const invoiceLines = [
      excluded,
      invoice,
      cancelled,
      { ...invoice, invoiceDate: null },
      { ...invoice, invoiceDate: '2026-12-11' },
    ];
    expect(computeSaleLineQtyInvoiced({ ...input, invoiceLines })).toBe(0);
    expect(computeSaleLineQtyInvoiced({ ...input, invoiceLines: [invoice, cancelled] })).toBe(1);
    expect(
      computeSaleLineQtyInvoiced({
        ...input,
        invoiceLines: [invoice, { ...cancelled, paymentState: 'invoicing_legacy' }],
      }),
    ).toBe(0);
  });

  test('down payments use currency zero after summing, regardless of move type', () => {
    const entry = { ...invoice, moveType: 'entry', balance: 0.024 };
    expect(computeSaleLineQtyInvoiced({ ...downpayment, invoiceLines: [entry] })).toBe(0);
    expect(computeSaleLineQtyInvoiced({ ...downpayment, invoiceLines: [entry, entry] })).toBe(1);
  });

  test('cutoff includes its own day and excludes undated and later invoices', () => {
    const invoiceLines = [
      invoice,
      { ...invoice, invoiceDate: '2026-12-09' },
      { ...invoice, invoiceDate: null },
      { ...invoice, invoiceDate: '2026-12-11' },
    ];
    const input = { ...historical, invoiceLines };
    expect(computeSaleLineQtyInvoiced(input)).toBe(2);
    expect(computeSaleLineQtyInvoicedPosted({ ...input, digits: 2 })).toBe(2);
    expect(computeSaleLineQtyInvoicedAtDate(input)).toBe(2);
    expect(computeSaleLineQtyInvoicedAtDate({ ...input, isDownpayment: true })).toBe(1);
    expect(computeSaleLineQtyInvoiced({ ...ordinary, invoiceLines })).toBe(4);
    expect(
      computeSaleLineQtyInvoicedPosted({ ...posted, invoiceLines, accrualEntryDate: null }),
    ).toBe(4);
  });

  test('only a past date reads links', () => {
    for (const context of [
      {},
      { accrualEntryDate: null },
      { accrualEntryDate: historical.today },
      { accrualEntryDate: '2026-12-12' },
    ]) {
      const input = {
        ...ordinary,
        ...context,
        today: historical.today,
        qtyInvoiced: 99,
        get invoiceLines(): never {
          throw new Error('unexpected link fetch');
        },
      };
      expect(computeSaleLineQtyInvoicedAtDate(input)).toBe(99);
    }
  });

  test('the ordinary result feeds quantity to invoice and base status', () => {
    const line = {
      state: 'sale',
      productUomQty: 3,
      qtyDelivered: 0,
      qtyOverage: 0,
      invoiceOverages: false,
      qtyInvoiced: computeSaleLineQtyInvoiced({
        ...ordinary,
        lineUom: pair,
        invoiceLines: [{ ...invoice, quantity: 6 }],
      }),
    };
    const qtyToInvoice = computeSaleLineQtyToInvoice({
      ...line,
      displayType: null,
      productType: 'service',
      invoicePolicy: 'order',
      linkedLines: [],
    });
    expect(qtyToInvoice).toBe(0);
    expect(
      computeSaleLineBaseInvoiceStatus({
        ...line,
        qtyToInvoice,
        productInvoicePolicy: 'order',
        digits: 2,
        untaxedAmountToInvoice: 0,
        isDownpayment: false,
      }),
    ).toBe('invoiced');
  });
});
