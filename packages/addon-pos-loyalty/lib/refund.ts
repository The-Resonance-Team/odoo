// Pure ports of the pos_loyalty refund reversal of Odoo 20.
// Source: odoo-old/addons/pos_loyalty/models/pos_order.py (pinned
// 67611077d3ee):
//   _get_refund_reversal_points :298-341
//   _get_refund_reversal_cards  :343-355
// and their JS mirror _getRefundReversalPoints in
// static/src/app/models/loyalty_program.js:34-82.
// The history searches and recordset writes stay in the caller.

import type { Ref } from './common';

/** The origin order line a refund line points at. */
export interface RefundOriginLine {
  readonly orderId: bigint;
  readonly qty: number;
  readonly priceSubtotalIncl: number;
}

/** A pos.order.line as the refund reversal reads it. */
export interface RefundLine {
  readonly qty: number;
  readonly priceSubtotalIncl: number;
  readonly isRewardLine: boolean;
  readonly isTipLine: boolean;
  readonly cardId: Ref;
  readonly refundedCardId: Ref;
  /** Only the JS mirror excludes payment-program lines as top-ups. */
  readonly paymentProgramId?: Ref;
  readonly refundedOrderLine: RefundOriginLine | null;
}

/** A line of an origin order, for the reversal base. */
export interface OriginOrderLine {
  readonly orderId: bigint;
  readonly isRewardLine: boolean;
  readonly isTipLine: boolean;
  readonly cardId: Ref;
  readonly priceSubtotalIncl: number;
}

/** A loyalty.history row, reduced to what the reversal reads. */
export interface LoyaltyHistoryRow {
  readonly orderId: bigint;
  readonly programId: bigint;
  readonly cardId: bigint;
  readonly issued: number;
  readonly used: number;
}

/**
 * A top-up line funds a card (gift card or eWallet): the Python backend filters
 * them out through their card ids before the reversal, while the JS mirror
 * also tests the payment program (loyalty_program.js:35-36).
 */
export function isTopupLine(line: {
  readonly paymentProgramId?: Ref;
  readonly cardId: Ref;
  readonly refundedCardId: Ref;
}): boolean {
  return (
    (line.paymentProgramId ?? null) !== null || line.cardId !== null || line.refundedCardId !== null
  );
}

/**
 * _get_refund_reversal_points (pos_order.py:298-341): the points to reverse for
 * one program, proportional to the refunded amount. Each origin order's
 * history for the program is reversed by the ratio of the refunded base
 * (origin line price times the refunded quantity over the origin quantity) to
 * the origin base (its non-reward, non-top-up, non-tip lines). Earned points
 * come back negative (they are spent back) and spent points positive (they are
 * returned), so both fields are negated sums. No eligible refund line means no
 * reversal; an origin order with a zero base is skipped.
 */
export function getRefundReversalPoints(input: {
  readonly programId: bigint;
  readonly refundLines: readonly RefundLine[];
  readonly originOrderLines: readonly OriginOrderLine[];
  readonly history: readonly LoyaltyHistoryRow[];
}): { readonly issued: number; readonly used: number } {
  const lines = input.refundLines.filter(
    (line) =>
      line.refundedOrderLine !== null &&
      !line.isRewardLine &&
      !line.isTipLine &&
      !(line.cardId !== null || line.refundedCardId !== null),
  );
  if (lines.length === 0) {
    return { issued: 0, used: 0 };
  }

  const linesByOrigin = new Map<bigint, RefundLine[]>();
  for (const line of lines) {
    const originOrderId = (line.refundedOrderLine as RefundOriginLine).orderId;
    const group = linesByOrigin.get(originOrderId) ?? [];
    group.push(line);
    linesByOrigin.set(originOrderId, group);
  }

  let reversalIssued = 0;
  let reversalUsed = 0;
  for (const [originOrderId, originRefundLines] of linesByOrigin) {
    const history = input.history.filter(
      (row) => row.orderId === originOrderId && row.programId === input.programId,
    );
    const originBase = input.originOrderLines
      .filter(
        (line) =>
          line.orderId === originOrderId &&
          !line.isRewardLine &&
          line.cardId === null &&
          !line.isTipLine,
      )
      .reduce((sum, line) => sum + line.priceSubtotalIncl, 0);
    if (!originBase) {
      continue;
    }
    let refundedBase = 0;
    for (const line of originRefundLines) {
      const originLine = line.refundedOrderLine as RefundOriginLine;
      if (!originLine.qty) {
        continue;
      }
      refundedBase += originLine.priceSubtotalIncl * (-line.qty / originLine.qty);
    }
    const ratio = refundedBase / originBase;
    reversalIssued -= history.reduce((sum, row) => sum + row.issued, 0) * ratio;
    reversalUsed -= history.reduce((sum, row) => sum + row.used, 0) * ratio;
  }
  return { issued: reversalIssued, used: reversalUsed };
}

/**
 * _get_refund_reversal_cards (pos_order.py:343-355): the cards the origin
 * orders credited for the program, as a deduplicated recordset.
 */
export function getRefundReversalCardIds(input: {
  readonly originOrderIds: readonly bigint[];
  readonly programId: bigint;
  readonly history: readonly LoyaltyHistoryRow[];
}): bigint[] {
  if (input.originOrderIds.length === 0) {
    return [];
  }
  const cardIds: bigint[] = [];
  for (const row of input.history) {
    if (
      input.originOrderIds.includes(row.orderId) &&
      row.programId === input.programId &&
      !cardIds.includes(row.cardId)
    ) {
      cardIds.push(row.cardId);
    }
  }
  return cardIds;
}
