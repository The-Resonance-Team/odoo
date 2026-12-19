// Pure ports of the pos.order read_pos_data extras of Odoo 20.
// Source: odoo-old/addons/pos_loyalty/models/pos_order.py (pinned
// 67611077d3ee): read_pos_data :30-76.
// The barcode image, the report rendering and the record reads stay in the
// caller.

import type { Ref } from './common';
import { isNewReceiptCoupon } from './card';

/**
 * read_pos_data barcode decision (pos_order.py:57-63): cards issued by these
 * orders for a future order get a barcode printed on the receipt.
 */
export function getNewCouponCardIds(
  cards: readonly {
    readonly id: bigint;
    readonly sourcePosOrderId: Ref;
    readonly appliesOn: string;
    readonly programType: string;
  }[],
  orderIds: readonly bigint[],
): bigint[] {
  return cards
    .filter((card) =>
      isNewReceiptCoupon({
        sourcePosOrderId: card.sourcePosOrderId,
        orderIds,
        appliesOn: card.appliesOn,
        programType: card.programType,
      }),
    )
    .map((card) => card.id);
}

/**
 * read_pos_data gift-card report decision (pos_order.py:64-72): a gift-card
 * line whose card comes from these orders, with no physical code given, and
 * whose program prints a report, gets that report id.
 */
export function getGiftCardReportByCard(
  lines: readonly {
    readonly cardId: Ref;
    readonly cardSourcePosOrderId: Ref;
    readonly cardProgramType: string;
    readonly programReportId: Ref;
    readonly giftCardValsCode: string | null;
  }[],
  orderIds: readonly bigint[],
): Map<bigint, bigint> {
  const reportByCard = new Map<bigint, bigint>();
  for (const line of lines) {
    if (
      line.cardId !== null &&
      line.cardSourcePosOrderId !== null &&
      orderIds.includes(line.cardSourcePosOrderId) &&
      line.cardProgramType === 'gift_card' &&
      !line.giftCardValsCode &&
      line.programReportId !== null
    ) {
      reportByCard.set(line.cardId, line.programReportId);
    }
  }
  return reportByCard;
}

/**
 * read_pos_data program reload (pos_order.py:73-76): the programs of the
 * reward lines are sent back with fresh counts, as a recordset ordered by id.
 */
export function getRewardProgramIds(
  lines: readonly { readonly isRewardLine: boolean; readonly rewardProgramId: Ref }[],
): bigint[] {
  const ids: bigint[] = [];
  for (const line of lines) {
    if (line.isRewardLine && line.rewardProgramId !== null && !ids.includes(line.rewardProgramId)) {
      ids.push(line.rewardProgramId);
    }
  }
  return ids.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}
