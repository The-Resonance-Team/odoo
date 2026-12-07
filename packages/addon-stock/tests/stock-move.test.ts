import { describe, expect, test } from 'bun:test';

import type { UnitOfMeasure } from '@odoo/addon-uom';

import {
  computeMoveQuantity,
  computeProductAvailability,
  computeQuantityProductUom,
} from '../index';

// Odoo 20 source: odoo-old/addons/stock/models/stock_move.py.
// uom_data.xml reference units: Units (factor 1), Dozens (12), Pack of 6 (6).

const unit: UnitOfMeasure = { id: 1n, factor: 1, relativeFactor: 1 };
const dozen: UnitOfMeasure = { id: 2n, factor: 12, relativeFactor: 12 };
const pack6: UnitOfMeasure = { id: 3n, factor: 6, relativeFactor: 6 };

describe('computeQuantityProductUom (stock_move.py:264-268)', () => {
  test('the same move and product UoM keeps the quantity at the precision', () => {
    // _compute_quantity rounds HALF-UP even when self == to_unit.
    expect(
      computeQuantityProductUom({ quantity: 1.234, uom: unit, productUom: unit, digits: 2 }),
    ).toBe(1.23);
  });

  test('quantity in move UoM becomes quantity in product UoM', () => {
    // 2 dozen in the move UoM is 24 units of the product.
    expect(
      computeQuantityProductUom({ quantity: 2, uom: dozen, productUom: unit, digits: 2 }),
    ).toBe(24);
    expect(
      computeQuantityProductUom({ quantity: 24, uom: unit, productUom: dozen, digits: 2 }),
    ).toBe(2);
  });

  test('the conversion rounds HALF-UP at the Product Unit precision', () => {
    // 1 unit / 12 = 0.08333...; HALF-UP at 2 digits is 0.08, UP would be 0.09.
    expect(
      computeQuantityProductUom({ quantity: 1, uom: unit, productUom: dozen, digits: 2 }),
    ).toBe(0.08);
    // At 0 digits 6/12 = 0.5 rounds HALF-UP to 1 and 1/12 rounds to 0.
    expect(
      computeQuantityProductUom({ quantity: 6, uom: unit, productUom: dozen, digits: 0 }),
    ).toBe(1);
    expect(
      computeQuantityProductUom({ quantity: 1, uom: unit, productUom: dozen, digits: 0 }),
    ).toBe(0);
  });

  test('a zero quantity returns zero before any rounding', () => {
    expect(
      computeQuantityProductUom({ quantity: 0, uom: pack6, productUom: dozen, digits: 2 }),
    ).toBe(0);
  });
});

describe('computeMoveQuantity (_quantity_sml :428-434, _compute_quantity :434-465)', () => {
  test('the onchange branch converts each line and sums them', () => {
    // _quantity_sml: move_line.uom_id._compute_quantity(quantity, move.uom_id, round=False)
    expect(
      computeMoveQuantity({
        persisted: false,
        moveUom: unit,
        lines: [
          { quantity: 1, uom: dozen },
          { quantity: 6, uom: unit },
        ],
      }),
    ).toBe(18);
  });

  test('the compute branch groups lines by UoM before converting', () => {
    // _read_group([...], ['move_id', 'uom_id'], ['quantity:sum'])
    expect(
      computeMoveQuantity({
        moveUom: unit,
        lines: [
          { quantity: 1, uom: dozen },
          { quantity: 2, uom: unit },
          { quantity: 3, uom: unit },
        ],
      }),
    ).toBe(17);
  });

  test('the sum is not rounded to the move UoM precision', () => {
    // round=False keeps 1/12, not the 0.08 a HALF-UP conversion would give.
    expect(computeMoveQuantity({ moveUom: dozen, lines: [{ quantity: 1, uom: unit }] })).toBe(
      1 / 12,
    );
  });

  test('empty and zero lines give zero', () => {
    expect(computeMoveQuantity({ moveUom: dozen, lines: [] })).toBe(0);
    expect(computeMoveQuantity({ moveUom: dozen, lines: [{ quantity: 0, uom: unit }] })).toBe(0);
  });

  test('negative line quantities reduce the sum in both branches', () => {
    const lines = [
      { quantity: -2, uom: unit },
      { quantity: 3, uom: unit },
    ];
    expect(computeMoveQuantity({ persisted: false, moveUom: unit, lines })).toBe(1);
    expect(computeMoveQuantity({ moveUom: unit, lines })).toBe(1);
  });

  test('grouping fixes the float association of the persisted branch', () => {
    const lines = [
      { quantity: 0.1, uom: unit },
      { quantity: 0.2, uom: unit },
    ];
    const grouped = computeMoveQuantity({ moveUom: dozen, lines });
    const perLine = computeMoveQuantity({ persisted: false, moveUom: dozen, lines });
    // Different IEEE-754 association: the SQL group sum is the first.
    expect(grouped).toBe((0.1 + 0.2) / 12);
    expect(perLine).toBe(0.1 / 12 + 0.2 / 12);
    expect(grouped).not.toBe(perLine);
  });
});

describe('computeProductAvailability (stock_move.py:515-527)', () => {
  test('more stock than demanded caps at the move quantity', () => {
    // Odoo test_availability_1 (test_move.py:1825-1843): 150 in stock, 100 demanded.
    expect(
      computeProductAvailability({
        state: 'confirmed',
        productQty: 100,
        hasProduct: true,
        totalAvailability: 150,
      }),
    ).toBe(100);
  });

  test('less stock than demanded caps at the available quantity', () => {
    // Odoo test_availability_2 (test_move.py:1845-1863): 50 in stock, 100 demanded.
    expect(
      computeProductAvailability({
        state: 'confirmed',
        productQty: 100,
        hasProduct: true,
        totalAvailability: 50,
      }),
    ).toBe(50);
  });

  test('reserved quantities reduce availability', () => {
    // _get_available_quantity is sum(quantity) - sum(reserved_quantity)
    // (stock_quant.py:855-860): 10 on hand with 4 reserved leaves 6.
    expect(
      computeProductAvailability({
        state: 'assigned',
        productQty: 10,
        hasProduct: true,
        totalAvailability: 10 - 4,
      }),
    ).toBe(6);
  });

  test('a done move reports the quantity it moved', () => {
    expect(
      computeProductAvailability({
        state: 'done',
        productQty: 25,
        hasProduct: true,
        totalAvailability: 0,
      }),
    ).toBe(25);
  });

  test('a move without product has no availability', () => {
    expect(computeProductAvailability({ state: 'draft', productQty: 7, hasProduct: false })).toBe(
      0,
    );
    // Python min keeps the negative product quantity.
    expect(computeProductAvailability({ state: 'draft', productQty: -5, hasProduct: false })).toBe(
      -5,
    );
  });

  test('a product move needs its total availability resolved first', () => {
    expect(() =>
      computeProductAvailability({ state: 'draft', productQty: 1, hasProduct: true }),
    ).toThrow('total availability is required');
  });
});
