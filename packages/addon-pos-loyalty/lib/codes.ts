// Pure ports of the POS frontend loyalty decisions of Odoo 20.
// Source: odoo-old/addons/pos_loyalty/static/src/app/models/pos_order.js
// (pinned 67611077d3ee):
//   isProgramCodeActivated  :33-45
//   isProgramUsageExceeded  :47-54
//   appliedPrograms         :69-95
//   availableRewards        :97-132
// and loyalty_rule.js matchCode (:27-36). The code-application plan lives in
// apply-code.ts and the line decisions in line-decisions.ts.
// The models, searches and writes stay in the caller.

import type { Ref } from './common';
import { isProgramPricelistValid } from './common';

/** A loyalty.program as these decisions read it. */
export interface LoyaltyProgramRef {
  readonly id: bigint;
  readonly trigger: 'auto' | 'with_code' | string;
  readonly appliesOn: string;
  readonly isNominative: boolean;
  readonly isPaymentProgram: boolean;
  readonly pricelistIds: readonly bigint[];
  readonly rewardIds: readonly bigint[];
  readonly limitUsage: boolean;
  readonly totalOrderCount: number;
  readonly maxUsage: number;
}

/** A loyalty.reward as these decisions read it. */
export interface RewardRef {
  readonly id: bigint;
  readonly rewardType: string;
  readonly multiProduct: boolean;
  readonly requiredPoints: number;
}

/** A loyalty.card as these decisions read it. */
export interface CardRef {
  readonly id: bigint;
  readonly code: string;
  readonly partnerId: Ref;
  readonly points: number;
  readonly programId: Ref;
}

/** A loyalty.rule code reference. */
export interface RuleCodeRef {
  readonly code: string | null;
  readonly promoBarcode: string;
  readonly mode: 'auto' | 'with_code' | string;
  readonly programId: bigint;
}

/** matchCode (loyalty_rule.js:27-36): a with-code rule matches its code or generated barcode. */
export function matchCode(rule: RuleCodeRef, code: string): boolean {
  return rule.mode === 'with_code' && (rule.code === code || rule.promoBarcode === code);
}

/**
 * isProgramCodeActivated (pos_order.js:33-45): one of the program's rule
 * codes, or a card code of the program, was applied to the order.
 */
export function isProgramCodeActivated(input: {
  readonly programId: bigint;
  readonly rules: readonly RuleCodeRef[];
  readonly cards: readonly { readonly programId: Ref; readonly code: string }[];
  readonly appliedCodes: readonly string[];
}): boolean {
  const ruleActivated = input.rules
    .filter((rule) => rule.programId === input.programId)
    .some((rule) => rule.code !== null && input.appliedCodes.includes(rule.code));
  const cardActivated = input.cards.some(
    (card) => card.programId === input.programId && input.appliedCodes.includes(card.code),
  );
  return ruleActivated || cardActivated;
}

/** isProgramUsageExceeded (pos_order.js:47-54). */
export function isProgramUsageExceeded(program: {
  readonly limitUsage: boolean;
  readonly totalOrderCount: number;
  readonly maxUsage: number;
}): boolean {
  return program.limitUsage && program.totalOrderCount >= program.maxUsage;
}

export interface AppliedProgramsInput {
  readonly programs: readonly LoyaltyProgramRef[];
  readonly rewards: ReadonlyMap<bigint, RewardRef>;
  readonly rules: readonly RuleCodeRef[];
  readonly cards: readonly { readonly programId: Ref; readonly code: string }[];
  readonly appliedCodes: readonly string[];
  readonly disabledProgramIds: readonly bigint[];
  readonly pricelistId: Ref;
}

/**
 * appliedPrograms (pos_order.js:69-95): the programs applied automatically:
 * auto-triggered, or code-triggered with an activated code (a future-order
 * program then needs the code), non-nominative, non-payment, not disabled,
 * under the usage limit, pricelist-compatible and with exactly one
 * discount reward.
 */
export function getAppliedProgramIds(input: AppliedProgramsInput): bigint[] {
  const ids: bigint[] = [];
  for (const program of input.programs) {
    const codeActivated = isProgramCodeActivated({
      programId: program.id,
      rules: input.rules,
      cards: input.cards,
      appliedCodes: input.appliedCodes,
    });
    const active = program.trigger === 'auto' || (program.trigger === 'with_code' && codeActivated);
    if (
      !active ||
      (program.appliesOn === 'future' && !codeActivated) ||
      program.isNominative ||
      program.isPaymentProgram ||
      input.disabledProgramIds.includes(program.id) ||
      isProgramUsageExceeded(program) ||
      !isProgramPricelistValid(program, input.pricelistId) ||
      program.rewardIds.length !== 1
    ) {
      continue;
    }
    const reward = input.rewards.get(program.rewardIds[0]);
    if (reward?.rewardType !== 'discount') {
      continue;
    }
    ids.push(program.id);
  }
  return ids;
}

/**
 * availableRewards (pos_order.js:97-132): for each program available to the
 * order (activated code, customer for a nominative program, under the usage
 * limit, pricelist-compatible), the rewards whose required points the program
 * points cover and that are not already claimed. The points are computed by
 * the caller from getPoints.
 */
export function getAvailableRewards(input: {
  readonly programs: readonly (LoyaltyProgramRef & { readonly points: number })[];
  readonly rewards: ReadonlyMap<bigint, RewardRef>;
  readonly rules: readonly RuleCodeRef[];
  readonly cards: readonly { readonly programId: Ref; readonly code: string }[];
  readonly appliedCodes: readonly string[];
  readonly appliedRewardIds: ReadonlySet<bigint>;
  readonly partnerId: Ref;
  readonly pricelistId: Ref;
}): { readonly programId: bigint; readonly rewardId: bigint; readonly points: number }[] {
  const available: { programId: bigint; rewardId: bigint; points: number }[] = [];
  for (const program of input.programs) {
    const codeActivated = isProgramCodeActivated({
      programId: program.id,
      rules: input.rules,
      cards: input.cards,
      appliedCodes: input.appliedCodes,
    });
    if (
      (program.trigger === 'with_code' && !codeActivated) ||
      (program.isNominative && input.partnerId === null) ||
      isProgramUsageExceeded(program) ||
      !isProgramPricelistValid(program, input.pricelistId)
    ) {
      continue;
    }
    for (const rewardId of program.rewardIds) {
      const reward = input.rewards.get(rewardId);
      if (
        reward &&
        program.points >= reward.requiredPoints &&
        !input.appliedRewardIds.has(rewardId)
      ) {
        available.push({ programId: program.id, rewardId, points: program.points });
      }
    }
  }
  return available;
}
