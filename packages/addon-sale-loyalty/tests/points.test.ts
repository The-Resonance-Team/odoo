// Odoo 20 source: sale_loyalty/models/sale_order.py:93-118 (history
// aggregation), :919-955 (point changes and real coupon points), :957-986
// (_add_points_for_coupon) and :1315-1361 (program point sync);
// sale_loyalty/tests/test_program_numbers.py:2299-2349 (non-monetary points
// are not rounded by the currency).
import { describe, expect, test } from 'bun:test';

import {
  aggregatePointsPerCoupon,
  computePointChanges,
  computeRealPointsForCoupon,
  planCouponPointUpdates,
  planProgramPointSync,
} from '../index';

describe('computeRealPointsForCoupon (_get_real_points_for_coupon, sale_order.py:933-955)', () => {
  const base = {
    couponId: 1n,
    couponPoints: 5,
    orderState: 'draft',
    programAppliesOn: 'current',
    couponPointEntries: [{ couponId: 1n, points: 3 }],
    rewardLines: [{ couponId: 1n, pointsCost: 2 }],
    hasMoneyRule: false,
    currencyRounding: 0.01,
  };

  test('a draft order adds its points and removes the reward cost', () => {
    expect(computeRealPointsForCoupon(base)).toBe(6);
  });

  test('a confirmed order uses the card balance only', () => {
    expect(computeRealPointsForCoupon({ ...base, orderState: 'sale' })).toBe(5);
    expect(computeRealPointsForCoupon({ ...base, orderState: 'done' })).toBe(5);
  });

  test('a future-order program does not add this order points but still pays rewards', () => {
    expect(computeRealPointsForCoupon({ ...base, programAppliesOn: 'future' })).toBe(3);
  });

  test('only a money-based program rounds to the currency', () => {
    // test_non_monetary_points_not_rounded_by_currency (test_program_numbers.py:2299-2349).
    const fractional = { ...base, couponPoints: 3.399, couponPointEntries: [], rewardLines: [] };
    expect(computeRealPointsForCoupon(fractional)).toBe(3.399);
    expect(computeRealPointsForCoupon({ ...fractional, hasMoneyRule: true })).toBe(3.4);
    const largeRounding = {
      ...base,
      couponPoints: 1,
      couponPointEntries: [],
      rewardLines: [],
      currencyRounding: 250,
    };
    expect(computeRealPointsForCoupon(largeRounding)).toBe(1);
  });
});

describe('computePointChanges (_get_point_changes, sale_order.py:919-931)', () => {
  test('sums the point entries and subtracts the reward lines per coupon', () => {
    const changes = computePointChanges({
      couponPointEntries: [
        { couponId: 1n, points: 2 },
        { couponId: 1n, points: 3 },
        { couponId: 2n, points: 4 },
      ],
      orderLines: [
        { couponId: 1n, rewardId: 7n, pointsCost: 1 },
        { couponId: 2n, rewardId: null, pointsCost: 5 },
        { couponId: null, rewardId: 8n, pointsCost: 5 },
      ],
    });
    expect(changes.get(1n)).toBe(4);
    expect(changes.get(2n)).toBe(4);
    expect(changes.size).toBe(2);
  });
});

describe('aggregatePointsPerCoupon (_add_loyalty_history_lines, sale_order.py:93-118)', () => {
  test('issued is assigned (last wins) and cost accumulates', () => {
    expect(
      aggregatePointsPerCoupon({
        couponPointEntries: [
          { couponId: 1n, points: 5 },
          { couponId: 1n, points: 7 },
          { couponId: 2n, points: 2 },
        ],
        orderLines: [
          { couponId: 1n, pointsCost: 3 },
          { couponId: 1n, pointsCost: 1 },
        ],
      }),
    ).toEqual([
      { couponId: 1n, issued: 7, cost: 4 },
      { couponId: 2n, issued: 2, cost: 0 },
    ]);
  });
});

describe('planCouponPointUpdates (_add_points_for_coupon, sale_order.py:957-986)', () => {
  test('updates existing entries and creates the remaining coupons', () => {
    expect(
      planCouponPointUpdates({
        existingEntries: [
          { id: 10n, couponId: 1n, points: 1 },
          { id: 11n, couponId: 2n, points: 1 },
        ],
        updates: [
          { couponId: 2n, points: 10 },
          { couponId: 3n, points: 5 },
        ],
      }),
    ).toEqual({ updates: [{ entryId: 11n, points: 10 }], creates: [{ couponId: 3n, points: 5 }] });
  });
});

describe('planProgramPointSync (_update_programs_and_rewards, sale_order.py:1339-1361)', () => {
  test('zero changes are dropped, extra changes create and extra entries unlink', () => {
    expect(
      planProgramPointSync({ entryIds: [10n, 11n], pointChanges: [2, 0, 5], isNominative: false }),
    ).toEqual({
      updates: [
        { entryId: 10n, points: 2 },
        { entryId: 11n, points: 5 },
      ],
      createPoints: [],
      unlinkEntryIds: [],
    });
    expect(
      planProgramPointSync({ entryIds: [10n, 11n], pointChanges: [1], isNominative: false }),
    ).toEqual({
      updates: [{ entryId: 10n, points: 1 }],
      createPoints: [],
      unlinkEntryIds: [11n],
    });
    expect(
      planProgramPointSync({ entryIds: [10n], pointChanges: [1, 2], isNominative: false }),
    ).toEqual({
      updates: [{ entryId: 10n, points: 1 }],
      createPoints: [2],
      unlinkEntryIds: [],
    });
  });

  test('a nominative program keeps a single zero change', () => {
    expect(
      planProgramPointSync({ entryIds: [10n], pointChanges: [0, 0], isNominative: true }),
    ).toEqual({
      updates: [{ entryId: 10n, points: 0 }],
      createPoints: [],
      unlinkEntryIds: [],
    });
    expect(
      planProgramPointSync({ entryIds: [10n], pointChanges: [0], isNominative: false }),
    ).toEqual({
      updates: [],
      createPoints: [],
      unlinkEntryIds: [10n],
    });
  });
});
