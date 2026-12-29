import { describe, expect, it } from 'bun:test';

import {
  SALE_ORDER_LINE_POS_SALE_LOYALTY_FIELDS,
  countsForPoints,
  getConvertedQuantityFromSaleOrderLine,
  getPotentialRewards,
  getSaleOrderFields,
  shouldReapplyRewardsAfterSettle,
  shouldSuppressRewardUpdate,
} from '../index';

describe('countsForPoints', () => {
  it('counts a normal line with no sale order origin', () => {
    expect(
      countsForPoints({
        saleOrderOriginId: null,
        comboParentId: null,
        isTipLine: false,
      }),
    ).toBe(true);
  });

  it('does not count a line settling a sale order origin (points already earned on S.O.)', () => {
    // Odoo pos_sale_loyalty/loyalty_rule.py: return not line.sale_order_origin_id and super()
    expect(
      countsForPoints({
        saleOrderOriginId: 42,
        comboParentId: null,
        isTipLine: false,
      }),
    ).toBe(false);
  });

  it('does not count a combo child line even without a sale order origin', () => {
    expect(
      countsForPoints({
        saleOrderOriginId: null,
        comboParentId: 7,
        isTipLine: false,
      }),
    ).toBe(false);
  });

  it('does not count a tip line even without a sale order origin', () => {
    expect(
      countsForPoints({
        saleOrderOriginId: null,
        comboParentId: null,
        isTipLine: true,
      }),
    ).toBe(false);
  });

  it('does not count a line that is both from a sale order origin and a tip', () => {
    expect(
      countsForPoints({
        saleOrderOriginId: 99,
        comboParentId: null,
        isTipLine: true,
      }),
    ).toBe(false);
  });

  it('treats a missing comboParentId as no combo parent', () => {
    expect(countsForPoints({ saleOrderOriginId: null, isTipLine: false })).toBe(true);
  });
});

describe('getConvertedQuantityFromSaleOrderLine', () => {
  it('returns the full sale order quantity for a reward line', () => {
    // pos_sale_loyalty/static/src/overrides/pos_store.js:
    // reward lines use soLine.product_uom_qty, not the converted/invoiced delta.
    expect(
      getConvertedQuantityFromSaleOrderLine(
        { product_uom_qty: 1, qty_invoiced: 0 },
        { rewardId: 55, product_uom_qty: 1 },
      ),
    ).toBe(1);
  });

  it('keeps full reward quantity even when converted line shows invoiced qty', () => {
    expect(
      getConvertedQuantityFromSaleOrderLine(
        { product_uom_qty: 2, qty_invoiced: 1 },
        { rewardId: 'reward-1', product_uom_qty: 2 },
      ),
    ).toBe(2);
  });

  it('delegates to the base pos_sale conversion for non-reward lines', () => {
    // base: convertedLine.product_uom_qty - convertedLine.qty_invoiced
    expect(
      getConvertedQuantityFromSaleOrderLine(
        { product_uom_qty: 5, qty_invoiced: 2 },
        { rewardId: null, product_uom_qty: 5 },
      ),
    ).toBe(3);
  });

  it('returns the full quantity for a non-reward line with nothing invoiced', () => {
    expect(
      getConvertedQuantityFromSaleOrderLine(
        { product_uom_qty: 3, qty_invoiced: 0 },
        { rewardId: null, product_uom_qty: 3 },
      ),
    ).toBe(3);
  });
});

describe('sale order field extension', () => {
  it('appends reward_id after the base pos_sale fields', () => {
    const fields = getSaleOrderFields();
    expect(fields[fields.length - 1]).toBe('reward_id');
    expect(fields).toContain('product_id');
    expect(fields).toContain('is_downpayment');
    expect(fields.length).toBe(SALE_ORDER_LINE_POS_SALE_LOYALTY_FIELDS.length);
  });

  it('exposes the same list as the constant', () => {
    expect(getSaleOrderFields()).toEqual([...SALE_ORDER_LINE_POS_SALE_LOYALTY_FIELDS]);
  });
});

describe('settling sale order loyalty guards', () => {
  it('suppresses reward updates while settling a sale order', () => {
    expect(shouldSuppressRewardUpdate(true)).toBe(true);
    expect(shouldSuppressRewardUpdate(false)).toBe(false);
  });

  it('reapplies rewards once after settle', () => {
    expect(shouldReapplyRewardsAfterSettle()).toBe(true);
  });

  it('hides potential rewards while settling a sale order', () => {
    const rewards = [{ id: 1 }, { id: 2 }];
    expect(getPotentialRewards(true, rewards)).toEqual([]);
  });

  it('keeps potential rewards when not settling a sale order', () => {
    const rewards = [{ id: 1 }, { id: 2 }];
    expect(getPotentialRewards(false, rewards)).toBe(rewards);
  });
});
