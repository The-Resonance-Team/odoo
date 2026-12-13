import { describe, expect, test } from 'bun:test';

import type { UnitOfMeasure } from '@odoo/addon-uom';

import { computeCogsQty, computeCogsValue, type PriceUnitMove } from '../price-unit';

// Odoo 20 source: odoo-old/addons/stock_account/models/account_move_line.py.

const unit: UnitOfMeasure = { id: 1n, factor: 1 };
const packOf6: UnitOfMeasure = { id: 2n, factor: 6 };
const digits = 2;

function inMove(overrides: Partial<PriceUnitMove> = {}): PriceUnitMove {
  return {
    productId: 1n,
    value: 100,
    isStorable: true,
    isOut: false,
    quantity: 10,
    uom: unit,
    productUom: unit,
    valuedQtySigned: 10,
    valuedQty: 10,
    ...overrides,
  };
}

describe('computeCogsQty (account_move_line.py:67-72)', () => {
  test('convert the line quantity to the product UoM', () => {
    expect(
      computeCogsQty({
        quantity: 1,
        productUom: packOf6,
        uom: unit,
        moveType: 'out_invoice',
        digits,
      }),
    ).toBe(6);
  });

  test('a customer refund is negative', () => {
    expect(
      computeCogsQty({
        quantity: 2,
        productUom: unit,
        uom: unit,
        moveType: 'out_refund',
        digits,
      }),
    ).toBe(-2);
  });
});

describe('computeCogsValue (account_move_line.py:48-65)', () => {
  const product = { costMethod: 'standard' as const, standardPrice: 10, uom: unit };
  const base = {
    productUom: unit,
    quantity: 2,
    priceUnit: 99,
    moveType: 'out_invoice' as const,
    digits,
  };

  test('without a product the line price unit is kept', () => {
    expect(computeCogsValue(base)).toBe(99);
  });

  test('with a zero line quantity the line price unit is kept', () => {
    expect(computeCogsValue({ ...base, product, quantity: 0 })).toBe(99);
  });

  test('standard and average cost use the product standard price', () => {
    expect(computeCogsValue({ ...base, product })).toBe(10);
    expect(computeCogsValue({ ...base, product: { ...product, costMethod: 'average' } })).toBe(10);
  });

  test('FIFO without moves uses the resolved FIFO unit value', () => {
    // test_stockvaluation.py::test_journal_entry_with_packaging_uom_cogs.
    expect(
      computeCogsValue({
        ...base,
        product: { ...product, costMethod: 'fifo' },
        fifoUnitValue: 7,
      }),
    ).toBe(7);
  });

  test('COGS moves give their own unit price', () => {
    expect(
      computeCogsValue({
        ...base,
        product,
        cogsMoves: [inMove({ value: 100, valuedQtySigned: 10, valuedQty: 10 })],
      }),
    ).toBe(10);
  });

  test('express the result per line UoM', () => {
    // One pack of 6 on the line: 6 product units at 10.
    expect(
      computeCogsValue({
        ...base,
        productUom: packOf6,
        quantity: 1,
        product,
      }),
    ).toBe(10);
  });
});
