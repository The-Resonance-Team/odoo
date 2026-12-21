// Pure ports of the pos.order.line loyalty extensions of Odoo 20.
// Source: odoo-old/addons/pos_loyalty/models/pos_order_line.py (pinned
// 67611077d3ee):
//   _get_loyalty_program          :31-41
//   _get_loyalty_price            :43-54
//   _has_discount                 :56-57
//   _get_discount_amount_for_report :59-62
// and their JS mirrors in static/src/app/models/pos_order_line.js:10-41.

import type { Ref } from './common';

/** A line as the loyalty price helpers read it. */
export interface LoyaltyPriceLine {
  readonly comboLineIds?: readonly LoyaltyPriceLine[];
  readonly priceSubtotal: number;
  readonly priceSubtotalIncl: number;
}

/**
 * _get_loyalty_price (pos_order_line.py:43-54), mirroring linePriceTaxIncluded
 * and linePriceTaxExcluded (pos_order_line.js:19-41): total of the lines, a
 * combo being priced through its leaf child lines (the combo line itself
 * carries no price). Odoo walks the combo tree level by level: at each level
 * the lines without combo children are priced and the walk descends into the
 * children.
 */
export function getLoyaltyPrice(lines: readonly LoyaltyPriceLine[], taxIncluded = true): number {
  let total = 0;
  let level: readonly LoyaltyPriceLine[] = lines;
  while (level.length > 0) {
    const children: LoyaltyPriceLine[] = [];
    for (const line of level) {
      const combo = line.comboLineIds ?? [];
      if (combo.length === 0) {
        total += taxIncluded ? line.priceSubtotalIncl : line.priceSubtotal;
      } else {
        children.push(...combo);
      }
    }
    level = children;
  }
  return total;
}

/**
 * _get_loyalty_program (pos_order_line.py:31-41), mirroring the
 * payment_program_id getter (pos_order_line.js:10-17): the resolved card's
 * program, or the pending program recorded in gift_card_vals before the card
 * is created server-side.
 */
export function getLoyaltyProgram(input: {
  readonly cardProgramId: Ref;
  readonly giftCardValsProgramId?: Ref;
}): Ref {
  if (input.cardProgramId !== null) {
    return input.cardProgramId;
  }
  return input.giftCardValsProgramId ?? null;
}

/**
 * _has_discount (pos_order_line.py:56-57): a discount reward line always has
 * a discount, on top of the base line decision.
 */
export function hasLoyaltyDiscount(input: {
  readonly baseHasDiscount: boolean;
  readonly isRewardLine: boolean;
  readonly rewardType: string | null;
}): boolean {
  return input.baseHasDiscount || (input.isRewardLine && input.rewardType === 'discount');
}

/**
 * _get_discount_amount_for_report (pos_order_line.py:59-62): a reward line
 * reports its whole tax-included subtotal as the discount, otherwise the
 * base amount stands.
 */
export function getDiscountAmountForReport(input: {
  readonly isRewardLine: boolean;
  readonly priceSubtotalIncl: number;
  readonly baseAmount: number;
}): number {
  return input.isRewardLine ? Math.abs(input.priceSubtotalIncl) : input.baseAmount;
}
