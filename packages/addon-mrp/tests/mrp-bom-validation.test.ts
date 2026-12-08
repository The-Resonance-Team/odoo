import { describe, expect, test } from 'bun:test';

import {
  checkBomLines,
  findInvalidBomLineVariantValueIds,
  findKitOrderpointConflict,
  isBomLineProductQtyValid,
  isBomProductQtyValid,
  isValidBatchSize,
} from '../index';
import type { BomByproductCheck, BomLinesCheckInput } from '../index';

// Odoo 20 source: odoo-old/addons/mrp/models/mrp_bom.py.

const byproduct = (overrides: Partial<BomByproductCheck> = {}): BomByproductCheck => ({
  productId: 100n,
  productTmplId: 2000n,
  costShare: 10,
  productQty: 1,
  ...overrides,
});

const bomInput = (overrides: Partial<BomLinesCheckInput> = {}): BomLinesCheckInput => ({
  productId: null,
  productTmplId: 1000n,
  applyVariantValueIds: [],
  variantValueTemplateIds: new Map(),
  byproducts: [],
  variantProductIds: [1n, 2n],
  productUnitDigits: 2,
  ...overrides,
});

describe('checkBomLines', () => {
  // _check_bom_lines, mrp_bom.py:196-215.
  test('a plain BOM is valid', () => {
    expect(checkBomLines(bomInput())).toBeNull();
  });

  test('variant values cannot coexist with a variant-specific BOM', () => {
    expect(checkBomLines(bomInput({ productId: 1n, applyVariantValueIds: [5n] }))).toEqual({
      code: 'variant-specific-product',
    });
  });

  test('an applied variant value must belong to the BOM template', () => {
    expect(
      checkBomLines(
        bomInput({
          applyVariantValueIds: [5n, 6n],
          variantValueTemplateIds: new Map([
            [5n, 1000n],
            [6n, 2000n],
          ]),
        }),
      ),
    ).toEqual({ code: 'variant-value-template-mismatch', variantValueId: 6n });
  });

  test('a by-product cannot be the BOM product variant', () => {
    expect(
      checkBomLines(bomInput({ productId: 100n, byproducts: [byproduct({ productId: 100n })] })),
    ).toEqual({ code: 'byproduct-same-as-bom-product', byproductProductId: 100n });
  });

  test('a by-product cannot be the BOM template', () => {
    expect(
      checkBomLines(
        bomInput({
          byproducts: [byproduct({ productId: 100n, productTmplId: 1000n })],
        }),
      ),
    ).toEqual({ code: 'byproduct-same-as-bom-product', byproductProductId: 100n });
  });

  test('a by-product cost share cannot be negative', () => {
    // test_byproduct.py:372-408: cost_share < 0 raises.
    expect(checkBomLines(bomInput({ byproducts: [byproduct({ costShare: -10 })] }))).toEqual({
      code: 'byproduct-negative-cost-share',
      byproductProductId: 100n,
    });
  });

  test('the cost share of one variant cannot exceed 100', () => {
    // test_byproduct.py:409-421: 60 + 70 raises for the shared variant.
    const byproducts = [
      byproduct({ productId: 101n, costShare: 60 }),
      byproduct({ productId: 102n, costShare: 70 }),
    ];
    expect(checkBomLines(bomInput({ byproducts }))).toEqual({
      code: 'byproduct-cost-share-exceeds-100',
      variantProductId: 1n,
      totalCostShare: 130,
    });
  });

  test('a total of exactly 100 is valid', () => {
    const byproducts = [
      byproduct({ productId: 101n, costShare: 60 }),
      byproduct({ productId: 102n, costShare: 40 }),
    ];
    expect(checkBomLines(bomInput({ byproducts }))).toBeNull();
  });

  test('optional by-product lines with zero quantity are ignored', () => {
    // test_bom.py:3085-3120: a product_qty of 0 does not count towards 100.
    const byproducts = [
      byproduct({ productId: 101n, costShare: 100 }),
      byproduct({ productId: 102n, costShare: 100, productQty: 0 }),
    ];
    expect(checkBomLines(bomInput({ byproducts }))).toBeNull();
  });

  test('a by-product line not applying to the variant is ignored', () => {
    // test_bom.py:3135-3153: variant-specific lines only count on their variants.
    const byproducts = [
      byproduct({ productId: 101n, costShare: 100, appliesToProductIds: [1n] }),
      byproduct({ productId: 102n, costShare: 100, appliesToProductIds: [2n] }),
    ];
    expect(checkBomLines(bomInput({ byproducts }))).toBeNull();
  });
});

describe('isValidBatchSize', () => {
  // _check_valid_batch_size, mrp_bom.py:391-395.
  test('a disabled batch size is always valid', () => {
    expect(isValidBatchSize({ enableBatchSize: false, batchSize: 0 }, 2)).toBe(true);
  });

  test('an enabled batch size must be positive', () => {
    expect(isValidBatchSize({ enableBatchSize: true, batchSize: 0 }, 2)).toBe(false);
    expect(isValidBatchSize({ enableBatchSize: true, batchSize: -1 }, 2)).toBe(false);
    expect(isValidBatchSize({ enableBatchSize: true, batchSize: 5 }, 2)).toBe(true);
  });

  test('the comparison uses the Product Unit precision', () => {
    // 0.001 rounds to 0.00 at two digits, so it compares equal to zero.
    expect(isValidBatchSize({ enableBatchSize: true, batchSize: 0.001 }, 2)).toBe(false);
    expect(isValidBatchSize({ enableBatchSize: true, batchSize: 0.001 }, 4)).toBe(true);
  });
});

describe('product and quantity checks', () => {
  // _qty_positive, mrp_bom.py:94-97.
  test('the BOM quantity is strictly positive', () => {
    expect(isBomProductQtyValid(1)).toBe(true);
    expect(isBomProductQtyValid(0)).toBe(false);
    expect(isBomProductQtyValid(-1)).toBe(false);
  });

  // _bom_qty_zero, mrp_bom.py:707-710.
  test('a BOM line quantity may be zero but not negative', () => {
    expect(isBomLineProductQtyValid(0)).toBe(true);
    expect(isBomLineProductQtyValid(1)).toBe(true);
    expect(isBomLineProductQtyValid(-1)).toBe(false);
  });

  // check_kit_has_not_orderpoint, mrp_bom.py:384-389.
  test('a non-kit BOM never conflicts with a reordering rule', () => {
    expect(
      findKitOrderpointConflict({
        type: 'normal',
        productId: null,
        variantProductIds: [1n],
        orderpointProductIds: [1n],
      }),
    ).toBeNull();
  });

  test('a kit BOM conflicts with a reordering rule on any variant', () => {
    expect(
      findKitOrderpointConflict({
        type: 'phantom',
        productId: null,
        variantProductIds: [1n, 2n],
        orderpointProductIds: [2n],
      }),
    ).toEqual([2n]);
  });

  test('a kit BOM with a specific variant only checks that variant', () => {
    expect(
      findKitOrderpointConflict({
        type: 'phantom',
        productId: 1n,
        variantProductIds: [1n, 2n],
        orderpointProductIds: [2n],
      }),
    ).toBeNull();
  });

  // _check_bom_product_template_attribute_value_ids, mrp_bom.py:728-737.
  test('selected variant values must be possible for the BOM', () => {
    expect(findInvalidBomLineVariantValueIds([5n, 6n], [5n])).toEqual([6n]);
    expect(findInvalidBomLineVariantValueIds([5n], [5n, 6n])).toEqual([]);
  });
});
