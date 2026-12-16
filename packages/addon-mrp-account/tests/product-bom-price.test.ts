import { describe, expect, test } from 'bun:test';

import type { UnitOfMeasure } from '@odoo/addon-uom';

import type { BomPriceInput } from '../index';
import { computeBomComponentsPrice } from '../index';

// Odoo 20 source: odoo-old/addons/mrp_account/models/product.py:63-106.
// Odoo cases: test_mrp_account.py:394-403 (operation and byproduct shares),
// test_mrp_account.py:242-260 (extra cost per unit) and
// test_mrp_account.py:454-461 (byproduct BoM price).

const unit: UnitOfMeasure = { id: 1n, factor: 1, relativeFactor: 1 };
const dozen: UnitOfMeasure = { id: 2n, factor: 12, relativeFactor: 12 };

function baseInput(overrides: Partial<BomPriceInput>): BomPriceInput {
  return {
    bom: { productQty: 1, type: 'normal', extraCost: 0, uom: unit },
    selfProductId: 1n,
    selfUom: unit,
    operations: [],
    lines: [],
    byproducts: [],
    bomsToRecompute: new Set(),
    byproductBom: false,
    ...overrides,
  };
}

describe('computeBomComponentsPrice (product.py:63-103)', () => {
  test('operation and component costs are reduced by the byproduct shares', () => {
    const price = computeBomComponentsPrice(
      baseInput({
        operations: [{ skipped: false, cost: 321.25 }],
        lines: [
          {
            skipped: false,
            childBomId: null,
            productStandardPrice: 550,
            productUom: unit,
            lineUom: unit,
            productQty: 1,
          },
        ],
        byproducts: [{ productId: 2n, costShare: 13, productQty: 1, uom: unit }],
      }),
    );
    // (550 + 321.25) * (1 - 13%) = 757.9875, rounded to 757.99 in Odoo's test.
    expect(price).toBeCloseTo(757.9875, 10);
  });

  test('the extra cost is per BoM unit and only for a normal BoM', () => {
    const line = {
      skipped: false,
      childBomId: null,
      productStandardPrice: 10,
      productUom: unit,
      lineUom: unit,
      productQty: 10,
    };
    expect(
      computeBomComponentsPrice(
        baseInput({
          bom: { productQty: 10, type: 'normal', extraCost: 5, uom: unit },
          lines: [line],
        }),
      ),
    ).toBe(15);
    expect(
      computeBomComponentsPrice(
        baseInput({
          bom: { productQty: 10, type: 'phantom', extraCost: 5, uom: unit },
          lines: [line],
        }),
      ),
    ).toBe(10);
  });

  test('a byproduct BoM price is the byproduct share of the total', () => {
    const price = computeBomComponentsPrice(
      baseInput({
        byproductBom: true,
        operations: [{ skipped: false, cost: 321.25 }],
        lines: [
          {
            skipped: false,
            childBomId: null,
            productStandardPrice: 550,
            productUom: unit,
            lineUom: unit,
            productQty: 1,
          },
        ],
        byproducts: [
          { productId: 1n, costShare: 1, productQty: 8, uom: unit },
          { productId: 1n, costShare: 12, productQty: 1, uom: dozen },
        ],
      }),
    );
    // 871.25 * 13% over 20 units (8 + 12).
    expect(price).toBeCloseTo(5.663125, 10);
  });

  test('a byproduct BoM without a matching line or quantity is zero', () => {
    expect(
      computeBomComponentsPrice(
        baseInput({
          byproductBom: true,
          byproducts: [{ productId: 2n, costShare: 13, productQty: 1, uom: unit }],
        }),
      ),
    ).toBe(0);
  });

  test('the BoM price is converted from the BoM UoM to the product UoM', () => {
    const price = computeBomComponentsPrice(
      baseInput({
        bom: { productQty: 1, type: 'normal', extraCost: 0, uom: dozen },
        lines: [
          {
            skipped: false,
            childBomId: null,
            productStandardPrice: 120,
            productUom: unit,
            lineUom: unit,
            productQty: 1,
          },
        ],
      }),
    );
    expect(price).toBe(10);
  });

  test('a child BoM in the recompute set is priced recursively', () => {
    const price = computeBomComponentsPrice(
      baseInput({
        bomsToRecompute: new Set([7n]),
        computeChildBomPrice: () => 100,
        lines: [
          {
            skipped: false,
            childBomId: 7n,
            productStandardPrice: 999,
            productUom: unit,
            lineUom: unit,
            productQty: 2,
          },
        ],
      }),
    );
    expect(price).toBe(200);
  });

  test('skipped operations and lines do not contribute', () => {
    expect(
      computeBomComponentsPrice(
        baseInput({
          operations: [{ skipped: true, cost: 100 }],
          lines: [
            {
              skipped: true,
              childBomId: null,
              productStandardPrice: 100,
              productUom: unit,
              lineUom: unit,
              productQty: 1,
            },
          ],
        }),
      ),
    ).toBe(0);
  });

  test('no BoM gives zero', () => {
    expect(computeBomComponentsPrice(baseInput({ bom: null }))).toBe(0);
  });
});
