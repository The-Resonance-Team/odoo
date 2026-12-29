import { describe, expect, test } from 'bun:test';

import { computeBomComponentQty } from '../index';

import { dozen, gram, kg, unit } from './fixtures';

// Odoo 20 source: odoo-old/addons/sale_mrp/models/sale_order_line.py:86-103
// (_get_bom_component_qty).

describe('computeBomComponentQty (_get_bom_component_qty)', () => {
  test('components are summed per product in the product UoM', () => {
    let explodedQuantity: number | null = null;
    const components = computeBomComponentQty({
      productUom: kg,
      bomUom: gram,
      uomDigits: 3,
      explode: (bomQuantity) => {
        explodedQuantity = bomQuantity;
        return [
          { productId: 1n, uom: dozen, qty: 1 },
          { productId: 1n, uom: unit, qty: 2 },
          { productId: 2n, uom: gram, qty: 500 },
        ];
      },
      productUomByProduct: new Map([
        [1n, unit],
        [2n, kg],
      ]),
    });
    expect(explodedQuantity).toBe(1000);
    expect(components.get(1n)).toEqual({ qty: 14, uom: unit });
    expect(components.get(2n)).toEqual({ qty: 0.5, uom: kg });
  });

  test('an unknown product UoM is an error', () => {
    expect(() =>
      computeBomComponentQty({
        productUom: unit,
        bomUom: unit,
        uomDigits: 2,
        explode: () => [{ productId: 9n, uom: unit, qty: 1 }],
        productUomByProduct: new Map(),
      }),
    ).toThrow('Unknown product UoM');
  });
});
