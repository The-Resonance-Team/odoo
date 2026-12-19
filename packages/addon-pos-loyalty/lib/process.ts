// Pure ports of the pos.order loyalty processing of Odoo 20.
// Source: odoo-old/addons/pos_loyalty/models/pos_order.py (pinned
// 67611077d3ee):
//   _process_loyalty            :78-261 (the card and point decisions)
//   _get_loyalty_cards_to_credit :357-386
// The reward-cost allocation lives in reward-allocation.ts and the
// read_pos_data payload extras in read-pos-data.ts. The ORM searches, writes,
// locks and history creation stay in the caller.

import type { Ref } from './common';

/** is_topup_line selection in _process_loyalty (pos_order.py:120-126). */
export function isTopupLineForPrograms(
  line: {
    readonly isRewardLine: boolean;
    readonly isTipLine: boolean;
    readonly programId: Ref;
    readonly refundedCardProgramId: Ref;
  },
  programIds: readonly bigint[],
): boolean {
  return (
    !line.isRewardLine &&
    !line.isTipLine &&
    ((line.programId !== null && programIds.includes(line.programId)) ||
      (line.refundedCardProgramId !== null && programIds.includes(line.refundedCardProgramId)))
  );
}

/**
 * Top-up points in _process_loyalty (pos_order.py:138-158): a refund of a
 * top-up line debits the card by what the origin line credited, prorated by
 * the refunded quantity (0 when the origin quantity is 0); otherwise the
 * program's points for this line are used. Selling a gift card that already
 * holds points sets its source order but awards nothing.
 */
export function computeTopupPoints(input: {
  readonly isRefund: boolean;
  readonly lineQty: number;
  readonly originLine: { readonly qty: number } | null;
  readonly originLinePoints: number;
  readonly lineProgramPoints: number;
  readonly card: {
    readonly programType: string;
    readonly sourcePosOrderId: Ref;
    readonly points: number;
  };
}): { readonly pointsIssued: number; readonly setSourceOrder: boolean } {
  let pointsIssued: number;
  if (input.isRefund && input.originLine) {
    pointsIssued = input.originLine.qty
      ? input.originLinePoints * (input.lineQty / input.originLine.qty)
      : 0;
    pointsIssued = pointsIssued || 0;
  } else {
    pointsIssued = input.lineProgramPoints;
  }
  let setSourceOrder = false;
  if (input.card.programType === 'gift_card' && input.card.sourcePosOrderId === null) {
    setSourceOrder = true;
    if (input.card.points) {
      pointsIssued = 0;
    }
  }
  return { pointsIssued, setSourceOrder };
}

/**
 * Usage-limit guard in _process_loyalty (pos_order.py:180-187):
 * total_order_count already includes this order when it carries a reward
 * line, so that count is subtracted before comparing with max_usage: the
 * order reaching the cap is still credited and later ones are skipped.
 */
export function shouldSkipProgramForUsage(input: {
  readonly limitUsage: boolean;
  readonly totalOrderCount: number;
  readonly maxUsage: number;
  readonly hasRewardLines: boolean;
}): boolean {
  if (!input.limitUsage) {
    return false;
  }
  const priorUsage = input.totalOrderCount - (input.hasRewardLines ? 1 : 0);
  return priorUsage >= input.maxUsage;
}

/**
 * The continue of _process_loyalty (pos_order.py:163-179): a current-order
 * program with no reward line and no refund is skipped, and so is a program
 * with nothing issued, nothing reversed and no reward line.
 */
export function shouldProcessProgram(input: {
  readonly appliesOn: string;
  readonly hasRewardLines: boolean;
  readonly isRefund: boolean;
  readonly pointsIssued: number;
  readonly reversalUsed: number;
}): boolean {
  if (input.appliesOn === 'current' && !input.hasRewardLines && !input.isRefund) {
    return false;
  }
  return Boolean(input.pointsIssued || input.reversalUsed || input.hasRewardLines);
}

/**
 * _get_loyalty_cards_to_credit (pos_order.py:357-386): reward lines already
 * reference the cards they spend from; otherwise a nominative program reuses
 * the customer's card and creates one when missing, while other programs get
 * one card per order, carrying the order's customer and source order.
 */
export type CardsToCreditPlan =
  | { readonly kind: 'reward-cards'; readonly cardIds: readonly bigint[] }
  | { readonly kind: 'existing'; readonly cardId: bigint }
  | {
      readonly kind: 'create';
      readonly values: {
        readonly program_id: bigint;
        readonly partner_id: Ref;
        readonly points: 0;
        readonly expiration_date: string | false;
        readonly source_pos_order_id: bigint;
      };
    }
  | { readonly kind: 'none' };

export function planCardsToCredit(input: {
  readonly rewardLineCardIds: readonly bigint[];
  readonly program: {
    readonly id: bigint;
    readonly isNominative: boolean;
    readonly dateTo: string | null;
  };
  readonly partnerId: Ref;
  readonly existingPartnerCardId: Ref;
  readonly orderId: bigint;
}): CardsToCreditPlan {
  if (input.rewardLineCardIds.length > 0) {
    return { kind: 'reward-cards', cardIds: input.rewardLineCardIds };
  }
  if (input.program.isNominative) {
    if (input.partnerId === null) {
      return { kind: 'none' };
    }
    if (input.existingPartnerCardId !== null) {
      return { kind: 'existing', cardId: input.existingPartnerCardId };
    }
  }
  return {
    kind: 'create',
    values: {
      program_id: input.program.id,
      partner_id: input.partnerId,
      points: 0,
      expiration_date: input.program.dateTo || false,
      source_pos_order_id: input.orderId,
    },
  };
}

/**
 * Movement creation order in _process_loyalty (pos_order.py:244-261): the
 * awarding lines must exist before the consuming ones draw on them, so the
 * movements are grouped by sign (positive first) rather than by origin. A
 * refund flips each sign, hence grouping by sign and not by direction.
 */
export function groupHistoryMovements(
  movements: readonly { readonly cardId: bigint; readonly points: number }[],
): {
  readonly awarding: boolean;
  readonly movements: readonly { readonly cardId: bigint; readonly points: number }[];
}[] {
  return [true, false].map((awarding) => ({
    awarding,
    movements: movements.filter(
      (movement) => movement.points !== 0 && movement.points > 0 === awarding,
    ),
  }));
}

/** The cards to send a creation communication for (pos_order.py:256-260). */
export function getNewCardsToCommunicate(
  cards: readonly { readonly id: bigint; readonly sourcePosOrderId: Ref }[],
  orderId: bigint,
): bigint[] {
  return cards.filter((card) => card.sourcePosOrderId === orderId).map((card) => card.id);
}
