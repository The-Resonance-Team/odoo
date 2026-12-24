import { describe, expect, test } from 'bun:test';

import type { UnitOfMeasure } from '@odoo/addon-uom';

import {
  applyKitCostShareToBillValue,
  applyMergedCostShare,
  applyPurchaseLineToPhantomValues,
  computeCostRatio,
  computePackagingUomId,
  computeQuantityFromBill,
  type CostRatioInput,
  type KitCostShareFacts,
} from '../index';

// Odoo 20 source: odoo-old/addons/purchase_mrp/models/stock_move.py.
// Odoo cases: test_purchase_mrp_flow.py test_kit_component_packaging_uom_not_converted_po
// (:229-249), test_valuation_with_backorder (:1015-1081);
// test_anglo_saxon_valuation.py nested kit cases (:399-575,697-881).

const unit: UnitOfMeasure = { id: 1n, factor: 1, relativeFactor: 1 };
const kg: UnitOfMeasure = { id: 2n, factor: 1, relativeFactor: 1 };
const gm: UnitOfMeasure = { id: 3n, factor: 0.001, relativeFactor: 0.001 };

const PRODUCT = 40n;
const PURCHASE_PRODUCT = 41n;
const BOM_LINE = 50n;

function costRatioInput(overrides: Partial<CostRatioInput> = {}): CostRatioInput {
  return {
    quantity: 5,
    isPhantomBomLine: true,
    purchaseProductId: PURCHASE_PRODUCT,
    productId: PRODUCT,
    costShare: 25,
    moveUom: unit,
    moveQuantity: 5,
    productUom: unit,
    pickingId: 1n,
    bomLineId: BOM_LINE,
    purchaseLine: null,
    productUnitDigits: 2,
    ...overrides,
  };
}

describe('computePackagingUomId (stock_move.py:13-17)', () => {
  test('a phantom component keeps its own UoM', () => {
    expect(
      computePackagingUomId({ defaultPackagingUomId: 9n, bomLineBomType: 'phantom', uomId: 3n }),
    ).toBe(3n);
  });

  test('other moves keep the computed packaging UoM', () => {
    expect(
      computePackagingUomId({ defaultPackagingUomId: 9n, bomLineBomType: 'normal', uomId: 3n }),
    ).toBe(9n);
    expect(
      computePackagingUomId({ defaultPackagingUomId: null, bomLineBomType: null, uomId: 3n }),
    ).toBeNull();
  });
});

describe('computeCostRatio (stock_move.py:19-44)', () => {
  test('a non-phantom line delegates to super()', () => {
    expect(computeCostRatio(costRatioInput({ isPhantomBomLine: false }))).toBeNull();
  });

  test('a kit move for the purchased product delegates to super()', () => {
    expect(computeCostRatio(costRatioInput({ purchaseProductId: PRODUCT }))).toBeNull();
  });

  test('without a purchase line the share is prorated by quantity only', () => {
    expect(computeCostRatio(costRatioInput())).toBe(0.25);
  });

  test('a zero product UoM quantity delegates to super()', () => {
    expect(computeCostRatio(costRatioInput({ moveQuantity: 0 }))).toBeNull();
  });

  test('active moves of the same line scale the purchased quantity', () => {
    const result = computeCostRatio(
      costRatioInput({
        quantity: 4,
        moveQuantity: 4,
        moveUom: gm,
        productUom: gm,
        costShare: 50,
        purchaseLine: {
          uom: kg,
          productQty: 30,
          productUom: kg,
          moves: [
            {
              state: 'assigned',
              productId: PRODUCT,
              pickingId: 2n,
              bomLineId: BOM_LINE,
              costShare: 50,
              quantity: 6,
              uom: gm,
            },
            // Same picking: excluded.
            {
              state: 'assigned',
              productId: PRODUCT,
              pickingId: 1n,
              bomLineId: BOM_LINE,
              costShare: 50,
              quantity: 100,
              uom: gm,
            },
            // Cancelled: excluded.
            {
              state: 'cancel',
              productId: PRODUCT,
              pickingId: 2n,
              bomLineId: BOM_LINE,
              costShare: 50,
              quantity: 100,
              uom: gm,
            },
            // Another BoM line: excluded.
            {
              state: 'assigned',
              productId: PRODUCT,
              pickingId: 2n,
              bomLineId: 51n,
              costShare: 50,
              quantity: 100,
              uom: gm,
            },
            // Another cost share: excluded (six-digit comparison).
            {
              state: 'assigned',
              productId: PRODUCT,
              pickingId: 2n,
              bomLineId: BOM_LINE,
              costShare: 51,
              quantity: 100,
              uom: gm,
            },
          ],
        },
      }),
    );
    // active quantity = 4 + 6 = 10; unit kit purchase = (4 / 10) * 30 = 12;
    // ratio = 50% * (4 / 4) * 12.
    expect(result).toBeCloseTo(6, 10);
  });
});

describe('bill hooks (stock_move.py:46-56)', () => {
  const kitFacts: KitCostShareFacts = {
    isPhantomBomLine: true,
    purchaseProductId: PURCHASE_PRODUCT,
    productId: PRODUCT,
    costShare: 25,
  };

  test('a kit component bill value is weighted by its cost share', () => {
    expect(applyKitCostShareToBillValue(100, kitFacts)).toBe(25);
    expect(applyKitCostShareToBillValue(100, { ...kitFacts, isPhantomBomLine: false })).toBe(100);
    expect(applyKitCostShareToBillValue(100, { ...kitFacts, purchaseProductId: PRODUCT })).toBe(
      100,
    );
  });

  test('a kit component bill quantity is converted to the product UoM', () => {
    expect(
      computeQuantityFromBill({
        baseQuantity: 1,
        facts: kitFacts,
        amlUom: gm,
        productUom: kg,
        quantity: 1000,
        productUnitDigits: 2,
      }),
    ).toBe(1);
    expect(
      computeQuantityFromBill({
        baseQuantity: 7,
        facts: { ...kitFacts, isPhantomBomLine: false },
        amlUom: gm,
        productUom: kg,
        quantity: 1000,
        productUnitDigits: 2,
      }),
    ).toBe(7);
  });
});

describe('phantom move values and merged fields (stock_move.py:58-68)', () => {
  test('a purchase line is copied into the phantom component values', () => {
    expect(applyPurchaseLineToPhantomValues({ productId: PRODUCT }, 7n)).toEqual({
      productId: PRODUCT,
      purchaseLineId: 7n,
    });
    const unchanged = applyPurchaseLineToPhantomValues({ productId: PRODUCT }, null);
    expect('purchaseLineId' in unchanged).toBe(false);
  });

  test('merged moves sum their cost shares unless merge_extra keeps them', () => {
    expect(applyMergedCostShare({ bomLineId: BOM_LINE }, [20, 20], false)).toEqual({
      bomLineId: BOM_LINE,
      costShare: 40,
    });
    expect(applyMergedCostShare({ bomLineId: BOM_LINE }, [20, 20], true)).toEqual({
      bomLineId: BOM_LINE,
    });
    expect(applyMergedCostShare({}, [], false)).toEqual({ costShare: 0 });
  });
});
