// Pure port of the POS code application of Odoo 20.
// Source: odoo-old/addons/pos_loyalty/static/src/app/models/pos_order.js
// (pinned 67611077d3ee):
//   applyCode                    :192-244
//   _autoClaimSingleProductReward :246-264
// The model updates (partner, payment programs, applied codes) are returned as
// a plan; the caller performs them.

import type { Ref } from './common';
import { isProgramPricelistValid } from './common';
import type { LoyaltyProgramRef, RewardRef, RuleCodeRef } from './codes';
import { matchCode } from './codes';

export interface ApplyCodeInput {
  readonly code: string;
  readonly cards: readonly {
    readonly id: bigint;
    readonly code: string;
    readonly partnerId: Ref;
    readonly programId: Ref;
  }[];
  readonly rules: readonly RuleCodeRef[];
  readonly programs: ReadonlyMap<bigint, LoyaltyProgramRef>;
  readonly rewards: ReadonlyMap<bigint, RewardRef>;
  readonly appliedCodes: readonly string[];
  readonly partnerId: Ref;
  readonly pricelistId: Ref;
}

export interface ApplyCodePlan {
  readonly success: boolean;
  readonly programId: Ref;
  readonly rejectionMessage: string;
  /** The customer to set on the order, when the card carries one. */
  readonly setPartnerId?: bigint;
  readonly activePaymentProgram?: { readonly rewardId: bigint; readonly cardId: bigint };
  /** The code appended to applied_codes, null when a matched rule has no code. */
  readonly appliedCode?: string | null;
  readonly autoClaimRewardId?: bigint;
}

/**
 * applyCode (pos_order.js:192-244): a card or with-code rule must match the
 * code, it must not already be applied, its program must accept the order
 * pricelist, and a card's customer must match the order's (or is set on it).
 * A payment program card activates its payment, other card programs
 * auto-claim their single product reward, and the code is appended.
 */
export function planApplyCode(input: ApplyCodeInput): ApplyCodePlan {
  const card = input.cards.find((candidate) => candidate.code === input.code) ?? null;
  const rule = card
    ? null
    : (input.rules.find((candidate) => matchCode(candidate, input.code)) ?? null);
  if (!card && !rule) {
    return {
      success: false,
      programId: null,
      rejectionMessage: `That card code is invalid (${input.code}).`,
    };
  }
  const appliedCode = rule ? rule.code : input.code;
  if (appliedCode !== null && input.appliedCodes.includes(appliedCode)) {
    return {
      success: false,
      programId: null,
      rejectionMessage: 'That card code has already been scanned and activated.',
    };
  }
  const program =
    (card && card.programId !== null ? input.programs.get(card.programId) : undefined) ??
    (rule ? input.programs.get(rule.programId) : undefined) ??
    null;
  if (program && !isProgramPricelistValid(program, input.pricelistId)) {
    return {
      success: false,
      programId: null,
      rejectionMessage: 'That card program requires a specific pricelist.',
    };
  }
  let setPartnerId: bigint | undefined;
  if (card && card.partnerId !== null) {
    if (input.partnerId !== null && input.partnerId !== card.partnerId) {
      return {
        success: false,
        programId: null,
        rejectionMessage: 'That card code belongs to someone else.',
      };
    }
    setPartnerId = card.partnerId;
  }
  let activePaymentProgram: { rewardId: bigint; cardId: bigint } | undefined;
  let autoClaimRewardId: bigint | undefined;
  if (card && program?.isPaymentProgram) {
    const rewardId = program.rewardIds[0];
    if (rewardId !== undefined) {
      activePaymentProgram = { rewardId, cardId: card.id };
    }
  }
  if (card && program && !program.isPaymentProgram) {
    autoClaimRewardId = getAutoClaimReward(program, input.rewards) ?? undefined;
  }
  return {
    success: true,
    programId: program?.id ?? null,
    rejectionMessage: '',
    ...(setPartnerId !== undefined ? { setPartnerId } : {}),
    ...(activePaymentProgram ? { activePaymentProgram } : {}),
    appliedCode,
    ...(autoClaimRewardId !== undefined ? { autoClaimRewardId } : {}),
  };
}

/**
 * _autoClaimSingleProductReward (pos_order.js:246-264): a program with one
 * non-multi product reward, not for a future order, claims it automatically.
 */
export function getAutoClaimReward(
  program: LoyaltyProgramRef,
  rewards: ReadonlyMap<bigint, RewardRef>,
): bigint | null {
  if (program.rewardIds.length !== 1) {
    return null;
  }
  const reward = rewards.get(program.rewardIds[0]);
  if (
    !reward ||
    program.appliesOn === 'future' ||
    reward.rewardType !== 'product' ||
    reward.multiProduct
  ) {
    return null;
  }
  return reward.id;
}
