// Pure ports of the POS frontend line decisions of Odoo 20.
// Source: odoo-old/addons/pos_loyalty/static/src/app/models/ (pinned
// 67611077d3ee):
//   pos_order.js:
//     isSaleDisallowed          :266-278
//     _isItemCountExcludedLine  :280-282
//     getLineDiscountablePrice  :315-323
//   pos_order_line.js:
//     getPaymentProgramBalance  :43-51
//     canBeMergedWith           :103-107
//     isGlobalDiscountApplicable :121-132
//     isServiceFeeApplicable    :134-151
//     isRefund                  :168-169

import type { Ref } from './common';

/**
 * isSaleDisallowed (pos_order.js:266-278): a payment trigger product is how a
 * refund funds a card, so the refund guard does not block it.
 */
export function isSaleDisallowed(input: {
  readonly isPaymentTrigger: boolean;
  readonly baseDisallowed: boolean;
}): boolean {
  return input.isPaymentTrigger ? false : input.baseDisallowed;
}

/** _isItemCountExcludedLine (pos_order.js:280-282): reward lines are not items. */
export function isItemCountExcludedLine(input: {
  readonly baseExcluded: boolean;
  readonly isRewardLine: boolean;
}): boolean {
  return input.baseExcluded || input.isRewardLine;
}

/**
 * getLineDiscountablePrice (pos_order.js:315-323): the price still available to
 * discount, recorded by earlier discounts of the same pass or else the line's
 * full tax-included price (0 when the line is gone).
 */
export function getLineDiscountablePrice(input: {
  readonly uuid: string;
  readonly recordedPrices: ReadonlyMap<string, number>;
  readonly linePriceIncl: number | null;
}): number {
  const recorded = input.recordedPrices.get(input.uuid);
  return recorded !== undefined ? recorded : (input.linePriceIncl ?? 0);
}

/**
 * getPaymentProgramBalance (pos_order_line.js:43-51): the card balance of a
 * payment program reward line, undefined for any other line.
 */
export function getPaymentProgramBalance(input: {
  readonly isRewardLine: boolean;
  readonly cardProgramIsPaymentProgram: boolean;
  readonly cardPoints: number;
}): number | undefined {
  if (!input.isRewardLine || !input.cardProgramIsPaymentProgram) {
    return undefined;
  }
  return input.cardPoints;
}

/**
 * canBeMergedWith (pos_order_line.js:103-107): a trigger-product line funds
 * its own card, so it never merges with another line.
 */
export function canBeMergedWith(input: {
  readonly isPaymentProgramLine: boolean;
  readonly otherIsPaymentProgramLine: boolean;
  readonly baseCanMerge: boolean;
}): boolean {
  if (input.isPaymentProgramLine || input.otherIsPaymentProgramLine) {
    return false;
  }
  return input.baseCanMerge;
}

/**
 * isGlobalDiscountApplicable (pos_order_line.js:121-132): a gift card or
 * eWallet reward line is a payment, never goods, so a global discount does
 * not apply to it; other lines defer to the base decision.
 */
export function isGlobalDiscountApplicable(input: {
  readonly isRewardLine: boolean;
  readonly programType: string | null;
  readonly baseApplicable: boolean;
}): boolean {
  if (
    input.isRewardLine &&
    (input.programType === 'gift_card' || input.programType === 'ewallet')
  ) {
    return false;
  }
  return input.baseApplicable;
}

/**
 * isServiceFeeApplicable (pos_order_line.js:134-151): a payment instrument
 * line pays no service fee; a discount reward joins the fee base only for a
 * percentage taken after discount; other lines defer to the base decision.
 */
export function isServiceFeeApplicable(input: {
  readonly paymentProgramId: Ref;
  readonly isRewardLine: boolean;
  readonly rewardType: string | null;
  readonly serviceFeeType: string | null;
  readonly serviceFeeBasedOn: string | null;
  readonly baseApplicable: boolean;
}): boolean {
  if (input.paymentProgramId !== null) {
    return false;
  }
  if (input.isRewardLine && input.rewardType === 'discount') {
    return input.serviceFeeType === 'percent' && input.serviceFeeBasedOn === 'post_discount';
  }
  return input.baseApplicable;
}

/** isRefund (pos_order_line.js:168-169): a reward line is never a refund. */
export function isRefund(input: {
  readonly baseIsRefund: boolean;
  readonly isRewardLine: boolean;
}): boolean {
  return input.baseIsRefund && !input.isRewardLine;
}
