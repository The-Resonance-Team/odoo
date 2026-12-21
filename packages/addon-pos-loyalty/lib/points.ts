// Pure ports of the loyalty.program point decisions of the POS frontend,
// mirrored by the pos_loyalty backend.
// Source: odoo-old/addons/pos_loyalty/static/src/app/models/loyalty_program.js
// (pinned 67611077d3ee):
//   getEarnedPoints    :13-32
//   getAvailablePoints :84-110
//   getSpentPoints     :112-129
//   getPoints          :131-136
//   getNewBalance      :138-145
// The backend mirrors live in pos_order.py and loyalty_program.py.

import type { Ref } from './common';
import { isCardExpired } from './card';
import type { RuleInput, RuleLine, RuleOrderInput } from './rule';
import { getPosOrderPoints, isFulfilled } from './rule';

/** A loyalty.program as the point decisions read it. */
export interface ProgramPointsRef {
  readonly id: bigint;
  readonly programType: string;
  readonly isPaymentProgram: boolean;
  readonly isNominative: boolean;
  readonly appliesOn: string;
  readonly pricelistIds: readonly bigint[];
  readonly ruleIds: readonly RuleInput[];
}

/** A loaded loyalty.card. */
export interface PointsCardRef {
  readonly id: bigint;
  readonly programId: Ref;
  readonly code: string;
  readonly points: number;
  readonly partnerId: Ref;
  readonly expirationDate: string | null;
}

/** A reward line carrying the card it spends from. */
export interface RewardPointsLine extends RuleLine {
  readonly pointsCost: number;
}

export interface PointsInput {
  readonly program: ProgramPointsRef;
  readonly order: RuleOrderInput;
  readonly cards: readonly PointsCardRef[];
  readonly rewardLines: readonly RewardPointsLine[];
  readonly refundReversal: { readonly issued: number; readonly used: number };
  readonly today: string;
}

/**
 * getEarnedPoints (loyalty_program.js:13-32): coupons earn nothing, a refund
 * of a non-payment program reverses the origin points, otherwise the rules
 * are summed.
 */
export function getEarnedPoints(input: PointsInput): number {
  const { program, order, refundReversal } = input;
  if (program.programType === 'coupons') {
    return 0;
  }
  if (order.isRefund && !program.isPaymentProgram) {
    return refundReversal.issued;
  }
  return program.ruleIds.reduce((sum, rule) => sum + getPosOrderPoints(rule, order), 0);
}

/**
 * getAvailablePoints (loyalty_program.js:84-110): a coupon program whose rules
 * are not fulfilled has nothing to spend; otherwise the unexpired cards of the
 * program count when their code was applied or, for a nominative program,
 * when they belong to the order's customer.
 */
export function getAvailablePoints(input: PointsInput): number {
  const { program, order, cards } = input;
  if (
    program.programType === 'coupons' &&
    program.ruleIds.length > 0 &&
    !program.ruleIds.some((rule) => isFulfilled(rule, order))
  ) {
    return 0;
  }
  let points = 0;
  for (const card of cards) {
    if (card.programId !== program.id || isCardExpired(card.expirationDate, input.today)) {
      continue;
    }
    if (
      order.appliedCodes.includes(card.code) ||
      (program.isNominative && card.partnerId === order.partnerId)
    ) {
      points += card.points;
    }
  }
  return points;
}

/**
 * getSpentPoints (loyalty_program.js:112-129): a refund of a non-payment
 * program reverses the origin spending, otherwise the reward lines of the
 * program sum their points cost.
 */
export function getSpentPoints(input: PointsInput): number {
  const { program, order, rewardLines } = input;
  if (order.isRefund && !program.isPaymentProgram) {
    return input.refundReversal.used;
  }
  return rewardLines
    .filter((line) => line.rewardProgramId === program.id)
    .reduce((sum, line) => sum + line.pointsCost, 0);
}

/** getNewBalance (loyalty_program.js:138-145): earned plus available minus spent. */
export function getNewBalance(input: {
  readonly earned: number;
  readonly available: number;
  readonly spent: number;
}): number {
  return input.earned + input.available - input.spent;
}

/**
 * getPoints (loyalty_program.js:131-136): a future-order program can only
 * spend what the cards already hold, others use the new balance.
 */
export function getPoints(input: PointsInput): number {
  const available = getAvailablePoints(input);
  const spent = getSpentPoints(input);
  if (input.program.appliesOn === 'future') {
    return available - spent;
  }
  return getNewBalance({ earned: getEarnedPoints(input), available, spent });
}
