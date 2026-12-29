// Expectations ported from odoo-old/addons/sale_stock_margin/tests/test_sale_stock_margin.py
// (post_install tests). Only the pure purchase-price decision and margin
// arithmetic are asserted; ORM, pickings, valuation layers and moves are not.
import { describe, expect, test } from 'bun:test';

import { evaluate } from './fixtures';

describe('test_sale_stock_margin_1..5 (test_sale_stock_margin.py:107-222)', () => {
  test('test_sale_stock_margin_1: FIFO purchase price 35 and margin 15', () => {
    const before = evaluate({
      priceUnit: 50,
      productUomQty: 1,
      qtyDelivered: 0,
      overrides: { costMethod: 'fifo', standardPrice: 35 },
    });
    expect(before).toEqual({ purchasePrice: 35, margin: 15, marginPercent: 0.3 });
    const after = evaluate({
      priceUnit: 50,
      productUomQty: 1,
      qtyDelivered: 1,
      overrides: { costMethod: 'fifo', standardPrice: 35, priceUnitFromDelivery: 35 },
    });
    expect(after.purchasePrice).toBe(35);
    expect(after.margin).toBe(15);
  });

  test('test_sale_stock_margin_2: 19.5 / 61 before, 24.5 / 51 after delivery', () => {
    const before = evaluate({
      priceUnit: 50,
      productUomQty: 2,
      qtyDelivered: 0,
      overrides: { costMethod: 'fifo', standardPrice: 19.5 },
    });
    expect(before.purchasePrice).toBe(19.5);
    expect(before.margin).toBeCloseTo(61, 10);
    const after = evaluate({
      priceUnit: 50,
      productUomQty: 2,
      qtyDelivered: 2,
      overrides: { costMethod: 'fifo', standardPrice: 19.5, priceUnitFromDelivery: 24.5 },
    });
    expect(after.purchasePrice).toBeCloseTo(24.5, 10);
    expect(after.margin).toBeCloseTo(51, 10);
  });

  test('test_sale_stock_margin_3: partial delivery keeps cost 10 and margin 20', () => {
    const after = evaluate({
      priceUnit: 20,
      productUomQty: 2,
      qtyDelivered: 1,
      overrides: { costMethod: 'fifo', standardPrice: 10, priceUnitFromDelivery: 10 },
    });
    expect(after.purchasePrice).toBeCloseTo(10, 10);
    expect(after.margin).toBeCloseTo(20, 10);
  });

  test('test_sale_stock_margin_5: two lines, order margin 58 then 64', () => {
    const line1Before = evaluate({
      priceUnit: 60,
      productUomQty: 2,
      qtyDelivered: 0,
      overrides: { costMethod: 'fifo', standardPrice: 43 },
    });
    const line2Before = evaluate({
      priceUnit: 20,
      productUomQty: 4,
      qtyDelivered: 0,
      overrides: { costMethod: 'fifo', standardPrice: 14 },
    });
    expect(line1Before.purchasePrice).toBeCloseTo(43, 10);
    expect(line2Before.purchasePrice).toBeCloseTo(14, 10);
    expect(line1Before.margin).toBeCloseTo(34, 10);
    expect(line2Before.margin).toBeCloseTo(24, 10);
    expect(line1Before.margin + line2Before.margin).toBeCloseTo(58, 10);

    const line1After = evaluate({
      priceUnit: 60,
      productUomQty: 2,
      qtyDelivered: 2,
      overrides: { costMethod: 'fifo', standardPrice: 43, priceUnitFromDelivery: 43 },
    });
    const line2After = evaluate({
      priceUnit: 20,
      productUomQty: 4,
      qtyDelivered: 3,
      overrides: { costMethod: 'fifo', standardPrice: 17, priceUnitFromDelivery: 11 },
    });
    expect(line1After.purchasePrice).toBeCloseTo(43, 10);
    expect(line2After.purchasePrice).toBeCloseTo(12.5, 10);
    expect(line1After.margin).toBeCloseTo(34, 10);
    expect(line2After.margin).toBeCloseTo(30, 10);
    expect(line1After.margin + line2After.margin).toBeCloseTo(64, 10);
  });

  test('test_sale_stock_margin_6: service keeps manual cost, standard line delegates', () => {
    const lineArgs = {
      productUomQty: 1,
      qtyDelivered: 0,
      overrides: { moveStates: [], costMethod: 'standard' },
    };
    const service = evaluate({
      ...lineArgs,
      priceUnit: 100,
      superPurchasePrice: 50,
      overrides: { ...lineArgs.overrides, standardPrice: 50 },
    });
    const product = evaluate({
      ...lineArgs,
      priceUnit: 80,
      superPurchasePrice: 40,
      overrides: { ...lineArgs.overrides, standardPrice: 40 },
    });
    expect(service.purchasePrice).toBe(50);
    expect(service.margin).toBe(50);
    expect(product.purchasePrice).toBe(40);
    expect(product.margin).toBe(40);
    expect(service.margin + product.margin).toBe(90);

    // After manually setting purchase_price to 100, confirmation delegates.
    const manual = evaluate({
      ...lineArgs,
      priceUnit: 100,
      superPurchasePrice: 100,
      overrides: { ...lineArgs.overrides, standardPrice: 50 },
    });
    expect(manual.purchasePrice).toBe(100);
  });
});
