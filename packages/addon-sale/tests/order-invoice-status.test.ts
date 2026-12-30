// Odoo 20 source: odoo-old/addons/sale/models/sale_order.py:865-917
// (_compute_invoice_status), sale_order_line.py:1398-1437 (the line status the
// order groups) and sale/tests/test_sale_order.py:554-594 (discount-only
// invoicing).
import { describe, expect, test } from 'bun:test';

import {
  computeSaleLineBaseInvoiceStatus,
  computeSaleLineQtyToInvoice,
  computeSaleOrderInvoiceStatus,
} from '../index';

import type { SaleOrderInvoiceLine } from '../index';

interface LineFromQuantities {
  readonly ordered: number;
  readonly delivered?: number;
  readonly invoiced?: number;
  readonly policy?: 'order' | 'delivery';
  readonly isDownpayment?: boolean;
  readonly displayType?: string | false;
  readonly canBeInvoicedAlone?: boolean;
}

function lineFromQuantities(input: LineFromQuantities): SaleOrderInvoiceLine {
  const policy = input.policy ?? 'delivery';
  const line = {
    state: 'sale',
    productUomQty: input.ordered,
    qtyDelivered: input.delivered ?? 0,
    qtyInvoiced: input.invoiced ?? 0,
    qtyOverage: 0,
    invoiceOverages: false,
  };
  const qtyToInvoice = computeSaleLineQtyToInvoice({
    ...line,
    displayType: input.displayType ?? false,
    productType: 'consu',
    invoicePolicy: policy,
    linkedLines: [],
  });
  const invoiceStatus = computeSaleLineBaseInvoiceStatus({
    ...line,
    productInvoicePolicy: policy,
    qtyToInvoice,
    digits: 2,
    isDownpayment: input.isDownpayment ?? false,
    untaxedAmountToInvoice: 0,
  });
  return {
    invoiceStatus,
    isDownpayment: input.isDownpayment,
    displayType: input.displayType,
    canBeInvoicedAlone: input.canBeInvoicedAlone,
  };
}

describe('computeSaleOrderInvoiceStatus (_compute_invoice_status, sale_order.py:866-917)', () => {
  test('a draft order has no invoice status', () => {
    expect(
      computeSaleOrderInvoiceStatus({
        state: 'draft',
        lines: [lineFromQuantities({ ordered: 2 })],
      }),
    ).toBe('no');
  });

  test('a delivered but not invoiced line makes the order to invoice', () => {
    expect(
      computeSaleOrderInvoiceStatus({
        state: 'sale',
        lines: [
          lineFromQuantities({ ordered: 2, delivered: 2, invoiced: 0 }),
          lineFromQuantities({ ordered: 1, delivered: 1, invoiced: 0 }),
        ],
      }),
    ).toBe('to invoice');
  });

  test('a partially invoiced line stays to invoice', () => {
    expect(
      computeSaleOrderInvoiceStatus({
        state: 'sale',
        lines: [lineFromQuantities({ ordered: 2, delivered: 2, invoiced: 1 })],
      }),
    ).toBe('to invoice');
  });

  test('all lines invoiced for their delivered quantity: invoiced', () => {
    expect(
      computeSaleOrderInvoiceStatus({
        state: 'sale',
        lines: [
          lineFromQuantities({ ordered: 2, delivered: 2, invoiced: 2 }),
          lineFromQuantities({ ordered: 1, delivered: 1, invoiced: 1 }),
        ],
      }),
    ).toBe('invoiced');
  });

  test('an order-policy line delivered beyond the order shows upselling', () => {
    expect(
      computeSaleOrderInvoiceStatus({
        state: 'sale',
        lines: [lineFromQuantities({ ordered: 2, delivered: 3, invoiced: 2, policy: 'order' })],
      }),
    ).toBe('upselling');
  });

  test('invoiced and upselling lines together are upselling', () => {
    expect(
      computeSaleOrderInvoiceStatus({
        state: 'sale',
        lines: [
          lineFromQuantities({ ordered: 2, delivered: 2, invoiced: 2 }),
          lineFromQuantities({ ordered: 2, delivered: 3, invoiced: 2, policy: 'order' }),
        ],
      }),
    ).toBe('upselling');
  });

  test('only a special discount line to invoice: not invoiceable', () => {
    // test_sale_order.py:554-571: the discount line is to invoice but the SO is not.
    expect(
      computeSaleOrderInvoiceStatus({
        state: 'sale',
        lines: [
          lineFromQuantities({ ordered: 2, delivered: 0, invoiced: 0 }),
          lineFromQuantities({
            ordered: 1,
            delivered: 1,
            invoiced: 0,
            canBeInvoicedAlone: false,
          }),
        ],
      }),
    ).toBe('no');
  });

  test('only the discount line remains to invoice: invoiceable', () => {
    // test_sale_order.py:573-594: everything else is invoiced.
    expect(
      computeSaleOrderInvoiceStatus({
        state: 'sale',
        lines: [
          lineFromQuantities({ ordered: 2, delivered: 2, invoiced: 2 }),
          lineFromQuantities({
            ordered: 1,
            delivered: 1,
            invoiced: 0,
            canBeInvoicedAlone: false,
          }),
        ],
      }),
    ).toBe('to invoice');
  });

  test('closing invoicing forces invoiced', () => {
    expect(
      computeSaleOrderInvoiceStatus({
        state: 'sale',
        invoicingClosed: true,
        lines: [lineFromQuantities({ ordered: 2, delivered: 2, invoiced: 0 })],
      }),
    ).toBe('invoiced');
  });

  test('downpayment and display lines are ignored by the grouping domain', () => {
    expect(
      computeSaleOrderInvoiceStatus({
        state: 'sale',
        lines: [
          lineFromQuantities({ ordered: 1, delivered: 1, invoiced: 0, isDownpayment: true }),
          lineFromQuantities({ ordered: 1, delivered: 1, invoiced: 0, displayType: 'line_note' }),
        ],
      }),
    ).toBe('no');
  });
});

test('unset grouped status is distinct from the selection no', () => {
  const status = (line: SaleOrderInvoiceLine) =>
    computeSaleOrderInvoiceStatus({ state: 'sale', lines: [{ invoiceStatus: false }, line] });
  expect(status({ invoiceStatus: 'invoiced' })).toBe('no');
  expect(status({ invoiceStatus: 'to invoice', canBeInvoicedAlone: false })).toBe('to invoice');
});
