import { describe, expect, test } from 'bun:test';

import {
  allocateServiceFeeLines,
  computeComboPrices,
  hasNegativePricedLine,
  isDeliveryFreeOrderTotal,
  planDeliveryFee,
  planServiceFeeComputation,
  planServiceFeePresence,
  splitComboItemsFreeExtra,
} from '../orders';

import type { ComboChildLine, ComboItemInfo } from '../orders';

function comboItem(
  id: number,
  comboId: number,
  basePrice: number,
  qtyFree: number,
  extraPrice = 0,
): ComboItemInfo {
  return {
    id,
    comboId,
    extraPrice,
    combo: { id: comboId, qtyFree, basePrice },
  };
}

function child(
  item: ComboItemInfo,
  qty: number,
  options: { parentQty?: number; priceExtra?: readonly number[] } = {},
): ComboChildLine {
  return {
    qty,
    parentQty: options.parentQty,
    comboItem: item,
    attributeValues: (options.priceExtra ?? []).map((priceExtra) => ({ priceExtra })),
  };
}

describe('computeComboPrices', () => {
  // Odoo tests: test_self_order_combo.py test_combo_price_no_free_items,
  // test_combo_price_free_items_multi_qty, test_combo_price_unit_mulitple_qty.
  test('no free items flows the parent price into extra lines', () => {
    const result = computeComboPrices({
      parentQty: 1,
      parentListPrice: 10,
      children: [child(comboItem(1, 1, 2.2, 0), 1)],
      rounding: 0.01,
    });
    expect(result.parentPriceUnit).toBe(0);
    expect(result.children[0]!.priceUnit).toBeCloseTo(12.2, 5);
    expect(result.children[0]).toMatchObject({ isExtra: true, isFree: false });
  });

  test('free child price is per-unit independent of parent qty', () => {
    const priceFor = (parentQty: number) =>
      computeComboPrices({
        parentQty,
        parentListPrice: 10,
        children: [child(comboItem(1, 1, 2.2, 1), parentQty)],
        rounding: 0.01,
      }).children[0]!.priceUnit;
    expect(priceFor(1)).toBeCloseTo(priceFor(2), 5);
    expect(priceFor(1)).toBeCloseTo(10, 5);
  });

  test('combo with two free slots and an extra line', () => {
    const item = comboItem(1, 1, 2.2, 2);
    const children = [child(item, 3), child(item, 3), child(item, 3)];
    const result = computeComboPrices({
      parentQty: 3,
      parentListPrice: 10,
      children,
      rounding: 0.01,
    });
    expect(result.children[0]!.priceUnit).toBeCloseTo(5, 5);
    expect(result.children[1]!.priceUnit).toBeCloseTo(5, 5);
    expect(result.children[2]!.priceUnit).toBeCloseTo(2.2, 5);
    expect(result.children[0]!.priceUnit).toBe(result.children[1]!.priceUnit);
    const total = result.children.reduce((sum, entry) => sum + entry.priceUnit * 3, 0);
    expect(total).toBeCloseTo((2.2 + 10) * 3, 5);
  });

  test('attribute extras and combo item extra price are added to the share', () => {
    const result = computeComboPrices({
      parentQty: 1,
      parentListPrice: 10,
      children: [child(comboItem(1, 1, 2.2, 1, 3), 1, { priceExtra: [1, 2] })],
      rounding: 0.01,
    });
    expect(result.children[0]!.priceUnit).toBeCloseTo(16, 5);
  });

  test('partial free and extra line ends on the extra computation', () => {
    const item = comboItem(1, 1, 2.5, 1);
    const result = computeComboPrices({
      parentQty: 1,
      parentListPrice: 10,
      children: [child(item, 2)],
      rounding: 0.01,
    });
    expect(result.children[0]).toMatchObject({ isFree: true, isExtra: true });
    expect(result.children[0]!.priceUnit).toBeCloseTo(2.5, 5);
  });
});

describe('splitComboItemsFreeExtra', () => {
  // card_utils.js:125-158 split before computing combo prices.
  test('splits each combo by its qty_free preserving order', () => {
    const item = (id: number, comboId: number, qtyFree: number) => ({
      id,
      qty: 2,
      comboItem: { id, combo: { id: comboId, qtyFree } },
    });
    const result = splitComboItemsFreeExtra([item(1, 10, 1), item(2, 20, 0), item(3, 10, 1)]);
    expect(result.freeItems.map((entry) => [entry.id, entry.qty])).toEqual([[1, 1]]);
    expect(result.extraItems.map((entry) => [entry.id, entry.qty])).toEqual([
      [1, 1],
      [3, 2],
      [2, 2],
    ]);
  });
});

describe('delivery fee plan', () => {
  // test_self_order_controller.py test_free_delivery_threshold_edge_cases,
  // test_delivery_fee_is_applied.
  const lines = [
    { productId: 2, priceSubtotal: 40, priceSubtotalIncl: 48 },
    { productId: 1, priceSubtotal: 999, priceSubtotalIncl: 999 },
  ];
  test('threshold is inclusive and uses the configured tax display', () => {
    expect(isDeliveryFreeOrderTotal(50, 50)).toBe(true);
    expect(isDeliveryFreeOrderTotal(50, 49.99)).toBe(false);
    expect(isDeliveryFreeOrderTotal(0, 100)).toBe(false);
    expect(
      planDeliveryFee({
        deliveryProductId: 1,
        freeDeliveryMinAmount: 50,
        ifaceTaxIncluded: 'subtotal',
        lines,
        existingDeliveryLineIds: [],
      }),
    ).toEqual({ removeDeliveryLines: false, addDeliveryLine: true });
    expect(
      planDeliveryFee({
        deliveryProductId: 1,
        freeDeliveryMinAmount: 48,
        ifaceTaxIncluded: 'total',
        lines,
        existingDeliveryLineIds: [9],
      }),
    ).toEqual({ removeDeliveryLines: true, addDeliveryLine: false });
    expect(
      planDeliveryFee({
        deliveryProductId: false,
        freeDeliveryMinAmount: 50,
        ifaceTaxIncluded: 'total',
        lines,
        existingDeliveryLineIds: [9],
      }),
    ).toEqual({ removeDeliveryLines: false, addDeliveryLine: false });
  });
});

describe('service fee plan', () => {
  // test_self_order_controller.py test_service_fee_* and test_service_fee_product_line_without_service_fee.
  test('presence plan adds, keeps or removes a fee line', () => {
    expect(
      planServiceFeePresence({
        serviceFeeProductId: false,
        serviceFeeEnabled: true,
        existingServiceFeeLineIds: [],
      }),
    ).toBe('none');
    expect(
      planServiceFeePresence({
        serviceFeeProductId: 7,
        serviceFeeEnabled: false,
        existingServiceFeeLineIds: [1],
      }),
    ).toBe('remove');
    expect(
      planServiceFeePresence({
        serviceFeeProductId: 7,
        serviceFeeEnabled: true,
        existingServiceFeeLineIds: [],
      }),
    ).toBe('create');
    expect(
      planServiceFeePresence({
        serviceFeeProductId: 7,
        serviceFeeEnabled: true,
        existingServiceFeeLineIds: [1],
      }),
    ).toBe('none');
  });

  test('computation excludes fee/tip lines and scales percent amounts', () => {
    expect(
      planServiceFeeComputation({
        serviceFeeEnabled: false,
        serviceFeeProductId: 7,
        tipProductId: 8,
        serviceFeeType: 'percent',
        serviceFeeAmount: 10,
        serviceFeeBasedOn: 'pre_discount',
        lines: [],
      }),
    ).toBeNull();
    const plan = planServiceFeeComputation({
      serviceFeeEnabled: true,
      serviceFeeProductId: 7,
      tipProductId: 8,
      serviceFeeType: 'percent',
      serviceFeeAmount: 10,
      serviceFeeBasedOn: 'pre_discount',
      lines: [
        { id: 1, productId: 2 },
        { id: 2, productId: 7 },
        { id: 3, productId: 8 },
        { id: 4, productId: 3 },
      ],
    })!;
    expect(plan).toMatchObject({
      applicableLineIds: [1, 4],
      existingServiceFeeLineIds: [2],
      removeAllServiceFeeLines: false,
      amount: 1000,
      clearDiscounts: true,
      grouping: { product_id: 7 },
    });
    const empty = planServiceFeeComputation({
      serviceFeeEnabled: true,
      serviceFeeProductId: 7,
      tipProductId: 8,
      serviceFeeType: 'fixed',
      serviceFeeAmount: 5,
      serviceFeeBasedOn: 'price',
      lines: [{ id: 2, productId: 7 }],
    })!;
    expect(empty.removeAllServiceFeeLines).toBe(true);
    expect(empty.amount).toBe(5);
    expect(empty.clearDiscounts).toBe(false);
  });

  test('zip_longest allocation updates, creates and unlinks surplus lines', () => {
    const lines = [
      { price_unit: 0.44, tax_ids: [1] },
      { price_unit: 0.46, tax_ids: [2] },
    ];
    expect(
      allocateServiceFeeLines({
        serviceFeeProductId: 7,
        serviceFeeProductName: 'Fee',
        existingServiceFeeLineIds: [10],
        feeBaseLines: lines,
      }),
    ).toEqual({
      updates: [
        { lineId: 10, qty: 1, price_type: 'automatic', price_unit: 0.44, tax_ids: [1] },
        { lineId: null, qty: 1, price_type: 'automatic', price_unit: 0.46, tax_ids: [2] },
      ],
      surplusLineIds: [],
    });
    expect(
      allocateServiceFeeLines({
        serviceFeeProductId: 7,
        serviceFeeProductName: 'Fee',
        existingServiceFeeLineIds: [10, 11],
        feeBaseLines: [lines[0]!],
      }),
    ).toMatchObject({ surplusLineIds: [11] });
    expect(
      allocateServiceFeeLines({
        serviceFeeProductId: 7,
        serviceFeeProductName: 'Fee',
        existingServiceFeeLineIds: [10],
        feeBaseLines: [],
      }),
    ).toEqual({ updates: [], surplusLineIds: [10] });
  });

  test('negative priced lines are rejected at currency rounding', () => {
    expect(hasNegativePricedLine([{ price_subtotal_incl: 0 }], 0.01)).toBe(false);
    expect(hasNegativePricedLine([{ price_subtotal_incl: -1 }], 0.01)).toBe(true);
    expect(
      hasNegativePricedLine([{ price_subtotal_incl: 1 }, { price_subtotal_incl: -1 }], 0.01),
    ).toBe(true);
  });
});
