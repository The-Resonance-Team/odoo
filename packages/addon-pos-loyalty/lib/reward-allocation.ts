// Pure port of the reward-cost allocation of pos.order in Odoo 20.
// Source: odoo-old/addons/pos_loyalty/models/pos_order.py (pinned
// 67611077d3ee): _process_loyalty :200-239.
// The writes, the error raising and the history creation stay in the caller.

import { floatCompare } from '@odoo/pkg-currency/float-round';

/** A reward line with the card it spends from. */
export interface RewardAllocationLine {
  readonly lineId: bigint;
  readonly rewardId: bigint;
  readonly cardId: bigint;
}

export interface RewardAllocationInput {
  /** The cards to credit, in the order Odoo's recordset iterates them. */
  readonly cardIds: readonly bigint[];
  readonly cardPoints: ReadonlyMap<bigint, number>;
  readonly pointsIssued: number;
  readonly reversalUsed: number;
  readonly rewardLines: readonly RewardAllocationLine[];
  /** loyalty.reward._get_pos_points_cost, bound to one reward and its lines. */
  readonly rewardCost: (input: {
    readonly rewardId: bigint;
    readonly lines: readonly RewardAllocationLine[];
    readonly availablePoints: number;
  }) => number;
  readonly program: { readonly id: bigint };
}

export interface RewardAllocationResult {
  readonly lineCosts: readonly { readonly lineId: bigint; readonly pointsCost: number }[];
  readonly movements: readonly { readonly cardId: bigint; readonly points: number }[];
  /** Cards that moved no points but still get a zero history row. */
  readonly cardsWithoutMovement: readonly bigint[];
  readonly error: {
    readonly cardId: bigint;
    readonly programId: bigint;
    readonly needed: number;
    readonly available: number;
  } | null;
}

/**
 * The reward-cost loop of _process_loyalty (pos_order.py:200-239): per card,
 * the first card carries the issued points and the reversal, each reward's
 * cost is computed on what is left, the first line of the reward carries the
 * cost and the others zero, and spending more than available is an error. A
 * card that moved points records both its award and its spending; rewards are
 * visited in ascending id order, as Odoo's recordset iteration does.
 */
export function allocateRewardCosts(input: RewardAllocationInput): RewardAllocationResult {
  const lineCosts: { lineId: bigint; pointsCost: number }[] = [];
  const movements: { cardId: bigint; points: number }[] = [];
  const cardsWithoutMovement: bigint[] = [];
  let error: RewardAllocationResult['error'] = null;

  input.cardIds.forEach((cardId, cardIndex) => {
    if (error) {
      return;
    }
    const cardLines = input.rewardLines.filter((line) => line.cardId === cardId);
    const cardIssued = cardIndex === 0 ? input.pointsIssued : 0;
    const availablePoints = (input.cardPoints.get(cardId) ?? 0) + cardIssued;
    let pointsUsed = cardIndex === 0 ? input.reversalUsed : 0;

    const rewardIds = [...new Set(cardLines.map((line) => line.rewardId))].sort((a, b) =>
      a < b ? -1 : a > b ? 1 : 0,
    );
    for (const rewardId of rewardIds) {
      const lines = cardLines.filter((line) => line.rewardId === rewardId);
      const cost = input.rewardCost({
        rewardId,
        lines,
        availablePoints: availablePoints - pointsUsed,
      });
      pointsUsed += cost;
      lines.forEach((line, index) => {
        lineCosts.push({ lineId: line.lineId, pointsCost: index === 0 ? cost : 0 });
      });
    }

    if (
      pointsUsed > 0 &&
      floatCompare(pointsUsed, availablePoints, { precisionRounding: 0.01 }) > 0
    ) {
      error = {
        cardId,
        programId: input.program.id,
        needed: pointsUsed,
        available: availablePoints,
      };
      return;
    }
    if (cardIssued || pointsUsed) {
      movements.push({ cardId, points: cardIssued }, { cardId, points: -pointsUsed });
    } else {
      cardsWithoutMovement.push(cardId);
    }
  });

  return { lineCosts, movements, cardsWithoutMovement, error };
}
