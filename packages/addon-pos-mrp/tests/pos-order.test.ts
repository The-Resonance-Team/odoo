import { describe, expect, test } from 'bun:test';

import { computeKitAngloSaxonPriceUnit, computeQtyPerKit } from '../index';
import type { KitAngloSaxonPriceInput } from '../index';

import { dozen, makeBom, makeBomLine, unit } from './fixtures';

// Odoo 20 source: odoo-old/addons/pos_mrp/models/pos_order.py:10-21.
// Odoo cases: odoo-old/addons/pos_mrp/tests/test_pos_mrp_flow.py.

const compOne = 201n;

const input = (overrides: Partial<KitAngloSaxonPriceInput>): KitAngloSaxonPriceInput => ({
  productId: 100n,
  quantity: 1,
  uomDigits: 2,
  phantomBom: null,
  resolveComponentPriceUnit: () => 0,
  productUomByProductId: new Map([[compOne, unit]]),
  ...overrides,
});

describe('computeQtyPerKit', () => {
  test('divides by the BoM batch size and the ordered quantity', () => {
    expect(computeQtyPerKit(12, 2, 2)).toBe(3);
  });

  test('a zero ordered quantity divides by one', () => {
    // Python: quantity or 1.
    expect(computeQtyPerKit(10, 2, 0)).toBe(5);
  });

  test('a zero BoM batch size is a division by zero', () => {
    expect(() => computeQtyPerKit(1, 0, 1)).toThrow('division by zero');
  });
});

describe('computeKitAngloSaxonPriceUnit', () => {
  test('without a phantom BoM the caller keeps its super price', () => {
    expect(computeKitAngloSaxonPriceUnit(input({ phantomBom: null }))).toBeNull();
  });

  test('component price is converted from product UoM to BoM line UoM', () => {
    // test_bom_kit_different_uom_invoice_valuation (test_pos_mrp_flow.py:69):
    // 6 units on a BoM making 2 kits, component priced 12000 per dozen and
    // quantity 2. 12000 / 12 * (12 / 2 / 2) = 3000 per kit, 6000 on the
    // invoice line for 2 kits.
    const result = computeKitAngloSaxonPriceUnit(
      input({
        quantity: 2,
        phantomBom: makeBom(1n, [makeBomLine({ id: 11n, productId: compOne, productQty: 6 })], {
          productQty: 2,
        }),
        resolveComponentPriceUnit: () => 12000,
        productUomByProductId: new Map([[compOne, dozen]]),
      }),
    );
    expect(result).toBe(3000);
  });

  test('a BoM line in a bigger UoM multiplies the component price', () => {
    // test_bom_kit_different_uom_invoice_valuation_2 (test_pos_mrp_flow.py:378):
    // one unit of a component priced 1000, consumed as one dozen; the Odoo
    // total_cost is 12000.
    const result = computeKitAngloSaxonPriceUnit(
      input({
        phantomBom: makeBom(1n, [makeBomLine({ id: 11n, productId: compOne, uom: dozen })]),
        resolveComponentPriceUnit: () => 1000,
        productUomByProductId: new Map([[compOne, unit]]),
      }),
    );
    expect(result).toBe(12000);
  });

  test('a component in a bigger UoM divides its price', () => {
    // test_bom_kit_different_uom_invoice_valuation_no_invoice
    // (test_pos_mrp_flow.py:409): 12000 per dozen consumed in units is 1000.
    const result = computeKitAngloSaxonPriceUnit(
      input({
        phantomBom: makeBom(1n, [makeBomLine({ id: 11n, productId: compOne })]),
        resolveComponentPriceUnit: () => 12000,
        productUomByProductId: new Map([[compOne, dozen]]),
      }),
    );
    expect(result).toBe(1000);
  });

  test('the price unit sums every component contribution', () => {
    const compTwo = 202n;
    const result = computeKitAngloSaxonPriceUnit(
      input({
        phantomBom: makeBom(1n, [
          makeBomLine({ id: 11n, productId: compOne }),
          makeBomLine({ id: 12n, productId: compTwo }),
        ]),
        resolveComponentPriceUnit: (productId) => (productId === compOne ? 10 : 20),
        productUomByProductId: new Map([
          [compOne, unit],
          [compTwo, unit],
        ]),
      }),
    );
    expect(result).toBe(30);
  });

  test('a skipped BoM line is not priced', () => {
    let calls = 0;
    const result = computeKitAngloSaxonPriceUnit(
      input({
        phantomBom: makeBom(1n, [
          makeBomLine({ id: 11n, productId: compOne }),
          makeBomLine({ id: 12n, productId: compOne }),
        ]),
        shouldSkipLine: (line) => line.id === 11n,
        resolveComponentPriceUnit: () => {
          calls += 1;
          return 5;
        },
      }),
    );
    expect(calls).toBe(1);
    expect(result).toBe(5);
  });

  test('a component product without a UoM is rejected', () => {
    expect(() =>
      computeKitAngloSaxonPriceUnit(
        input({
          phantomBom: makeBom(1n, [makeBomLine({ id: 11n, productId: compOne })]),
          productUomByProductId: new Map(),
        }),
      ),
    ).toThrow('missing unit of measure for product 201');
  });
});
