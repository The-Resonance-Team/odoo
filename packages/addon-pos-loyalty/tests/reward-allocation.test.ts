import { describe, expect, test } from 'bun:test';

import { allocateRewardCosts } from '../index';
import type { RewardAllocationInput } from '../index';

// Odoo 20 source: pos_loyalty/models/pos_order.py:200-239. Expected values from
// tests/test_pos_loyalty_points.py.

function allocation(overrides: Partial<RewardAllocationInput> = {}): RewardAllocationInput {
  return {
    cardIds: [5n],
    cardPoints: new Map([[5n, 50]]),
    pointsIssued: 100,
    reversalUsed: 0,
    rewardLines: [{ lineId: 1n, rewardId: 1n, cardId: 5n }],
    rewardCost: () => 5,
    program: { id: 10n },
    ...overrides,
  };
}

describe('reward cost allocation (pos_order.py:200-239)', () => {
  test('the client points cost is recomputed and assigned to the first reward line', () => {
    // test_points_cost_recomputed_not_trusted: 50 preloaded + 100 earned - 5 spent.
    const result = allocateRewardCosts(allocation());
    expect(result.lineCosts).toEqual([{ lineId: 1n, pointsCost: 5 }]);
    expect(result.movements).toEqual([
      { cardId: 5n, points: 100 },
      { cardId: 5n, points: -5 },
    ]);
    expect(result.error).toBeNull();
  });

  test('extra lines of the same reward cost zero', () => {
    const result = allocateRewardCosts(
      allocation({
        rewardLines: [
          { lineId: 1n, rewardId: 1n, cardId: 5n },
          { lineId: 2n, rewardId: 1n, cardId: 5n },
        ],
      }),
    );
    expect(result.lineCosts).toEqual([
      { lineId: 1n, pointsCost: 5 },
      { lineId: 2n, pointsCost: 0 },
    ]);
  });

  test('each card computes on its own balance, only the first carrying issued points', () => {
    const result = allocateRewardCosts(
      allocation({
        cardIds: [5n, 6n],
        cardPoints: new Map([
          [5n, 10],
          [6n, 20],
        ]),
        pointsIssued: 7,
        rewardLines: [
          { lineId: 1n, rewardId: 1n, cardId: 5n },
          { lineId: 2n, rewardId: 2n, cardId: 6n },
        ],
        rewardCost: ({ availablePoints }) => Math.min(availablePoints, 5),
      }),
    );
    expect(result.lineCosts).toEqual([
      { lineId: 1n, pointsCost: 5 },
      { lineId: 2n, pointsCost: 5 },
    ]);
    expect(result.movements).toEqual([
      { cardId: 5n, points: 7 },
      { cardId: 5n, points: -5 },
      { cardId: 6n, points: 0 },
      { cardId: 6n, points: -5 },
    ]);
  });

  test('spending more than available is an error, as test_insufficient_balance_raises', () => {
    const result = allocateRewardCosts(
      allocation({
        cardPoints: new Map([[5n, 3]]),
        pointsIssued: 1,
        rewardCost: () => 5,
      }),
    );
    expect(result.error).toEqual({ cardId: 5n, programId: 10n, needed: 5, available: 4 });
  });

  test('a card that moved no points is recorded for a zero history row', () => {
    const result = allocateRewardCosts(
      allocation({ cardPoints: new Map([[5n, 0]]), pointsIssued: 0, rewardLines: [] }),
    );
    expect(result.cardsWithoutMovement).toEqual([5n]);
    expect(result.movements).toEqual([]);
  });
});
