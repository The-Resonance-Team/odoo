// Odoo 20 source: odoo-old/addons/sale_loyalty_delivery/models/loyalty_reward.py:9-26.
import { describe, expect, test } from 'bun:test';

import {
  computeShippingRewardDescription,
  formatPythonG,
  partitionShippingRewards,
  SHIPPING_REWARD_ONDELETE,
  SHIPPING_REWARD_SELECTION_ADD,
  SHIPPING_REWARD_TYPE,
} from '../index';

describe('shipping reward selection (loyalty_reward.py:9-11)', () => {
  test('exports the shipping selection addition and ondelete policy', () => {
    expect(SHIPPING_REWARD_TYPE).toBe('shipping');
    expect(SHIPPING_REWARD_SELECTION_ADD).toEqual([['shipping', 'Free Shipping']]);
    expect(SHIPPING_REWARD_ONDELETE).toEqual({ shipping: 'set default' });
  });
});

describe('formatPythonG (%g with precision 6)', () => {
  test('keeps up to 6 significant digits without trailing zeros', () => {
    expect(formatPythonG(20)).toBe('20');
    expect(formatPythonG(1234.56789)).toBe('1234.57');
    expect(formatPythonG(0.0001234567)).toBe('0.000123457');
    expect(formatPythonG(0)).toBe('0');
  });

  test('uses scientific notation outside the general-format exponent range', () => {
    expect(formatPythonG(1e6)).toBe('1e+06');
    expect(formatPythonG(0.00001)).toBe('1e-05');
  });
});

describe('computeShippingRewardDescription (_compute_description, loyalty_reward.py:13-26)', () => {
  test('plain free shipping without a maximum', () => {
    expect(computeShippingRewardDescription({ discountMaxAmount: 0 })).toBe('Free shipping');
    expect(computeShippingRewardDescription({ discountMaxAmount: null })).toBe('Free shipping');
  });

  test('formats the maximum with the symbol after the amount', () => {
    expect(
      computeShippingRewardDescription({
        discountMaxAmount: 20,
        currency: { position: 'after', symbol: '€' },
      }),
    ).toBe('Free shipping (Max 20 €)');
  });

  test('formats the maximum with the symbol before the amount', () => {
    expect(
      computeShippingRewardDescription({
        discountMaxAmount: 12.5,
        currency: { position: 'before', symbol: '$' },
      }),
    ).toBe('Free shipping (Max $ 12.5)');
  });

  test('handles a missing currency like an empty recordset', () => {
    expect(computeShippingRewardDescription({ discountMaxAmount: 15, currency: null })).toBe(
      'Free shipping (Max 15 )',
    );
  });
});

describe('partitionShippingRewards (_compute_description filter, loyalty_reward.py:14-15)', () => {
  test('splits shipping rewards from rewards handled by super()', () => {
    const rewards = [
      { id: 1, rewardType: 'discount' },
      { id: 2, rewardType: 'shipping' },
      { id: 3, rewardType: 'product' },
    ];
    expect(partitionShippingRewards(rewards)).toEqual({
      shipping: [{ id: 2, rewardType: 'shipping' }],
      other: [
        { id: 1, rewardType: 'discount' },
        { id: 3, rewardType: 'product' },
      ],
    });
  });
});
