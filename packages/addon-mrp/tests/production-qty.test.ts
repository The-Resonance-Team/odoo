// Odoo 20 source: odoo-old/addons/mrp/models/mrp_production.py:478-485
// (_compute_product_qty). BoM batch sizes come from the mrp test fixtures:
// common.py:166-178 creates bom_1 with product_qty 4.
import { describe, expect, test } from 'bun:test';

import { computeProductQty } from '../index';

describe('computeProductQty (mrp_production.py:478-485)', () => {
  test('a draft production takes the selected BoM batch size', () => {
    expect(
      computeProductQty({
        state: 'draft',
        bomId: 7n,
        originBomId: null,
        bomProductQty: 4,
        productQty: 1,
      }),
    ).toBe(4);
  });

  test('switching to another BoM resets the quantity to its batch size', () => {
    expect(
      computeProductQty({
        state: 'draft',
        bomId: 8n,
        originBomId: 7n,
        bomProductQty: 12,
        productQty: 9,
      }),
    ).toBe(12);
  });

  test('a quantity already tied to the same BoM is kept', () => {
    expect(
      computeProductQty({
        state: 'draft',
        bomId: 7n,
        originBomId: 7n,
        bomProductQty: 4,
        productQty: 9,
      }),
    ).toBe(9);
  });

  test('a draft production without a BoM produces one unit', () => {
    expect(
      computeProductQty({
        state: 'draft',
        bomId: null,
        originBomId: 7n,
        bomProductQty: 4,
        productQty: 9,
      }),
    ).toBe(1);
  });

  test('a non-draft production keeps its quantity', () => {
    for (const state of ['confirmed', 'progress', 'to_close', 'done', 'cancel']) {
      expect(
        computeProductQty({
          state,
          bomId: 8n,
          originBomId: 7n,
          bomProductQty: 12,
          productQty: 9,
        }),
      ).toBe(9);
    }
  });
});
