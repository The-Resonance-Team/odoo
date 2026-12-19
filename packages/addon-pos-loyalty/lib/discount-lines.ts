// Pure port of the pos_loyalty extension of account.move.line in Odoo 20.
// Source: odoo-old/addons/pos_loyalty/models/account_move_line.py (pinned
// 67611077d3ee):
//   _get_discount_lines :9-22
// The recordset searches stay in the caller.

/** A move line as the discount selection reads it. */
export interface MoveLineRef {
  readonly id: bigint;
  readonly moveId: bigint;
  readonly productId: bigint | null;
}

/** A pos.order.line as the discount selection reads it. */
export interface PosDiscountLineRef {
  readonly orderId: bigint;
  readonly productId: bigint | null;
  readonly isRewardLine: boolean;
  readonly rewardType: string | null;
}

/**
 * _get_discount_lines (account_move_line.py:9-22): the base discount lines
 * plus the lines whose product is the discount product of a discount reward
 * line of a POS order on the same move.
 */
export function getDiscountLineIds(input: {
  readonly baseLineIds: readonly bigint[];
  readonly lines: readonly MoveLineRef[];
  readonly posOrderIdsByMove: ReadonlyMap<bigint, readonly bigint[]>;
  readonly posLines: readonly PosDiscountLineRef[];
}): bigint[] {
  const ids = new Set<bigint>(input.baseLineIds);
  for (const line of input.lines) {
    if (ids.has(line.id)) {
      continue;
    }
    const posOrderIds = input.posOrderIdsByMove.get(line.moveId) ?? [];
    if (posOrderIds.length === 0) {
      continue;
    }
    const rewardDiscountProductIds = input.posLines
      .filter(
        (posLine) =>
          posOrderIds.includes(posLine.orderId) &&
          posLine.isRewardLine &&
          posLine.rewardType === 'discount' &&
          posLine.productId !== null,
      )
      .map((posLine) => posLine.productId as bigint);
    if (line.productId !== null && rewardDiscountProductIds.includes(line.productId)) {
      ids.add(line.id);
    }
  }
  return [...ids].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}
