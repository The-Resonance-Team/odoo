// Odoo 20 source: odoo-old/addons/pos_sale/models/sale_order.py:166-218
// (read_converted, _convert_qty) and :146-164 (_prepare_qty_invoiced), plus
// tests/test_pos_sale_flow.py:test_settle_order_with_different_uom.
import { describe, expect, test } from 'bun:test';

import {
  convertSaleLineQty,
  getSaleOrderFields,
  prepareQtyInvoiced,
  readConvertedSaleLines,
} from '../index';

import { dozen, unit } from './helpers';

describe('convertSaleLineQty (_convert_qty, :206-218)', () => {
  test('s2p converts the sale line UoM to the product UoM', () => {
    expect(
      convertSaleLineQty({ qty: 1, direction: 's2p', productUom: unit, saleLineUom: dozen }),
    ).toBe(12);
  });

  test('p2s converts the product UoM back to the sale line UoM', () => {
    expect(
      convertSaleLineQty({ qty: 12, direction: 'p2s', productUom: unit, saleLineUom: dozen }),
    ).toBe(1);
  });

  test('both directions are unrounded', () => {
    expect(
      convertSaleLineQty({ qty: 5, direction: 'p2s', productUom: unit, saleLineUom: dozen }),
    ).toBeCloseTo(0.4166667, 6);
  });
});

const readValues = {
  product_id: 7,
  display_name: 'Product A',
  price_unit: 10,
  product_uom_qty: 1,
  tax_ids: [1],
  qty_delivered: 2,
  qty_invoiced: 3,
  discount: 0,
  qty_to_invoice: 4,
  price_total: 11,
  is_downpayment: false,
} as const;

describe('readConvertedSaleLines (read_converted, :169-201)', () => {
  test('a dozen line is read in product units (test_settle_order_with_different_uom)', () => {
    const [line] = readConvertedSaleLines([
      {
        id: 1,
        name: 'Product A',
        values: { ...readValues },
        productUom: unit,
        saleLineUom: dozen,
      },
    ]);
    expect(line!.product_uom_qty).toBe(12);
    expect(line!.qty_delivered).toBe(24);
    expect(line!.qty_invoiced).toBe(36);
    expect(line!.qty_to_invoice).toBe(48);
    expect(line!.price_unit).toBeCloseTo(0.83, 2);
  });

  test('the same UoM is kept as is', () => {
    const [line] = readConvertedSaleLines([
      {
        id: 1,
        name: 'Product A',
        values: { ...readValues },
        productUom: dozen,
        saleLineUom: dozen,
      },
    ]);
    expect(line!.product_uom_qty).toBe(1);
    expect(line!.price_unit).toBe(10);
  });

  test('without product the sale line UoM is the product UoM', () => {
    const [line] = readConvertedSaleLines([
      {
        id: 1,
        name: 'Product A',
        values: { ...readValues },
        productUom: null,
        saleLineUom: dozen,
      },
    ]);
    expect(line!.product_uom_qty).toBe(1);
  });

  test('extra items are merged then converted', () => {
    const [line] = readConvertedSaleLines([
      {
        id: 1,
        name: 'Product A',
        values: { ...readValues },
        productUom: unit,
        saleLineUom: dozen,
        extraItems: { price_unit: 20, customer_note: 'kept' },
      },
    ]);
    expect(line!.price_unit).toBeCloseTo(20 / 12);
    expect(line!.customer_note).toBe('kept');
  });

  test('a note is appended to the previous line customer note', () => {
    const lines = readConvertedSaleLines([
      {
        id: 1,
        name: 'Product A',
        values: { ...readValues },
        productUom: unit,
        saleLineUom: unit,
        extraItems: { customer_note: 'first' },
      },
      {
        id: 2,
        displayType: 'line_note',
        name: 'second',
        values: { ...readValues },
        productUom: unit,
        saleLineUom: unit,
      },
    ]);
    expect(lines).toHaveLength(1);
    expect(lines[0]!.customer_note).toBe('first--second');
  });

  test('a note without a previous line is dropped', () => {
    expect(
      readConvertedSaleLines([
        {
          id: 1,
          displayType: 'line_note',
          name: 'note',
          values: { ...readValues },
          productUom: unit,
          saleLineUom: unit,
        },
      ]),
    ).toEqual([]);
  });

  test('a section is not a note and is dropped', () => {
    expect(
      readConvertedSaleLines([
        {
          id: 1,
          displayType: 'line_section',
          name: 'section',
          values: { ...readValues },
          productUom: unit,
          saleLineUom: unit,
        },
      ]),
    ).toEqual([]);
  });
});

describe('getSaleOrderFields (_get_sale_order_fields, :166-167)', () => {
  test('the field list is Odoo order', () => {
    expect(getSaleOrderFields()).toEqual([
      'product_id',
      'display_name',
      'price_unit',
      'product_uom_qty',
      'tax_ids',
      'qty_delivered',
      'qty_invoiced',
      'discount',
      'qty_to_invoice',
      'price_total',
      'is_downpayment',
    ]);
  });
});

const qtyLine = (
  overrides: Partial<{
    id: number;
    baseQtyInvoiced: number;
    isDownpayment: boolean;
    invoiceLines: { moveType: string; moveState: string; quantity: number }[];
    posLines: { id: number; qty: number; orderState: string }[];
    refundLines: { id: number; qty: number; orderState: string }[];
  }> = {},
) => ({
  id: 1,
  baseQtyInvoiced: 0,
  isDownpayment: false,
  invoiceLines: [],
  posLines: [],
  refundLines: [],
  productUom: unit,
  saleLineUom: dozen,
  ...overrides,
});

describe('prepareQtyInvoiced (_prepare_qty_invoiced, :146-164)', () => {
  test('POS quantities are converted back to the sale line UoM', () => {
    expect(
      prepareQtyInvoiced([
        qtyLine({ baseQtyInvoiced: 0.5, posLines: [{ id: 1, qty: 12, orderState: 'paid' }] }),
      ]),
    ).toEqual([{ lineId: 1, qtyInvoiced: 1.5 }]);
  });

  test('draft and cancelled POS orders are ignored', () => {
    expect(
      prepareQtyInvoiced([
        qtyLine({
          baseQtyInvoiced: 0.5,
          posLines: [
            { id: 1, qty: 12, orderState: 'draft' },
            { id: 2, qty: 12, orderState: 'cancel' },
          ],
        }),
      ]),
    ).toEqual([{ lineId: 1, qtyInvoiced: 0.5 }]);
  });

  test('a down payment with POS lines replaces the super quantity', () => {
    expect(
      prepareQtyInvoiced([
        qtyLine({
          baseQtyInvoiced: 99,
          isDownpayment: true,
          invoiceLines: [
            { moveType: 'out_invoice', moveState: 'posted', quantity: 1 },
            { moveType: 'out_refund', moveState: 'posted', quantity: 0.5 },
            { moveType: 'out_invoice', moveState: 'cancel', quantity: 10 },
          ],
          posLines: [{ id: 1, qty: 12, orderState: 'paid' }],
          refundLines: [{ id: 2, qty: 6, orderState: 'paid' }],
        }),
      ]),
    ).toEqual([{ lineId: 1, qtyInvoiced: 2 }]);
  });

  test('a down payment without POS lines keeps the super quantity', () => {
    expect(
      prepareQtyInvoiced([
        qtyLine({
          baseQtyInvoiced: 99,
          isDownpayment: true,
          invoiceLines: [{ moveType: 'out_invoice', moveState: 'posted', quantity: 1 }],
        }),
      ]),
    ).toEqual([{ lineId: 1, qtyInvoiced: 99 }]);
  });

  test('refund lines are added even when the POS line list is empty', () => {
    expect(
      prepareQtyInvoiced([
        qtyLine({
          isDownpayment: true,
          refundLines: [{ id: 2, qty: 12, orderState: 'paid' }],
        }),
      ]),
    ).toEqual([{ lineId: 1, qtyInvoiced: 1 }]);
  });
});
