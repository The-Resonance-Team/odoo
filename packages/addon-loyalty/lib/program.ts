// Pure ports of the loyalty.program computes and checks of Odoo 20.
// Source: odoo-old/addons/loyalty/models/loyalty_program.py (pinned
// 67611077d3ee):
//   _check_pricelist_currency                      :194-206
//   _check_date_from_date_to                       :207-215
//   _constrains_reward_ids                         :216-222
//   _compute_total_order_count                     :223-225
//   _compute_coupon_count_display                  :226-234
//   _compute_mail_template_id                      :235-239
//   _inverse_mail_template_id                      :240-257
//   _compute_currency_id                           :258-262
//   _compute_is_nominative                         :272-278
//   _compute_is_payment_program                    :279-283
//   _compute_payment_program_discount_product_id   :284-293
//   _compute_portal_point_name                     :525-531
//   _get_valid_products                            :532-544
//   _unlink_except_active                          :559-563
//   write (active propagation)                     :564-598
// Recordsets, reads and writes stay in the caller; these functions decide the
// values or return the Odoo error message.

import type { Domain } from './domain';
import { isTrueDomain } from './domain';
import type { AppliesOn, ProgramType } from './program-types';
import { PROGRAM_ITEMS_NAME } from './program-types';

/** _compute_is_nominative (loyalty_program.py:272-278). */
export function computeIsNominative(input: {
  readonly programType: ProgramType;
  readonly appliesOn: AppliesOn;
}): boolean {
  return (
    input.appliesOn === 'both' ||
    ((input.programType === 'ewallet' || input.programType === 'loyalty') &&
      input.appliesOn === 'future')
  );
}

/** _compute_is_payment_program (loyalty_program.py:279-283). */
export function computeIsPaymentProgram(programType: ProgramType): boolean {
  return programType === 'gift_card' || programType === 'ewallet';
}

/** _compute_coupon_count_display (loyalty_program.py:226-234): `"%i %s"`. */
export function computeCouponCountDisplay(input: {
  readonly couponCount: number | false | null;
  readonly programType: ProgramType;
}): string {
  return `${Math.trunc(input.couponCount || 0)} ${PROGRAM_ITEMS_NAME[input.programType] || ''}`;
}

/**
 * _compute_payment_program_discount_product_id (loyalty_program.py:284-293):
 * the first reward's discount line product for a payment program, otherwise
 * no product.
 */
export function computePaymentProgramDiscountProductId(input: {
  readonly isPaymentProgram: boolean;
  readonly rewardDiscountLineProductIds: readonly bigint[];
}): bigint | null {
  if (!input.isPaymentProgram) {
    return null;
  }
  return input.rewardDiscountLineProductIds[0] ?? null;
}

/**
 * _compute_mail_template_id (loyalty_program.py:235-239): the first mail
 * template of the communication plans (`[:1]` of the many2one recordset).
 */
export function computeMailTemplateId(
  communicationPlanMailTemplateIds: readonly (bigint | false | null)[],
): bigint | null {
  for (const id of communicationPlanMailTemplateIds) {
    if (id) {
      return id;
    }
  }
  return null;
}

export type MailTemplateInversePlan =
  | { readonly kind: 'clear' }
  | {
      readonly kind: 'create';
      readonly values: { readonly trigger: 'create'; readonly mail_template_id: bigint };
    }
  | {
      readonly kind: 'write';
      readonly values: { readonly trigger: 'create'; readonly mail_template_id: bigint };
    };

/**
 * _inverse_mail_template_id (loyalty_program.py:240-257): only gift cards and
 * eWallets have the simplified template field. Setting no template clears the
 * plans; with no plan one is created; otherwise every plan is written.
 */
export function planMailTemplateInverse(input: {
  readonly programType: ProgramType;
  readonly mailTemplateId: bigint | null;
  readonly communicationPlanCount: number;
}): MailTemplateInversePlan | null {
  if (input.programType !== 'gift_card' && input.programType !== 'ewallet') {
    return null;
  }
  if (!input.mailTemplateId) {
    return { kind: 'clear' };
  }
  const values = { trigger: 'create' as const, mail_template_id: input.mailTemplateId };
  if (input.communicationPlanCount === 0) {
    return { kind: 'create', values };
  }
  return { kind: 'write', values };
}

/** _compute_currency_id (loyalty_program.py:258-262). */
export function computeCurrencyId(input: {
  readonly companyCurrencyId: bigint | null;
  readonly programCurrencyId: bigint | null;
}): bigint | null {
  return input.companyCurrencyId || input.programCurrencyId;
}

/**
 * _compute_portal_point_name (loyalty_program.py:525-531): payment programs
 * show the currency symbol, others keep their value.
 */
export function computePortalPointName(input: {
  readonly programType: ProgramType;
  readonly currencySymbol: string | false | null;
}): string | null {
  if (input.programType !== 'ewallet' && input.programType !== 'gift_card') {
    return null;
  }
  return input.currencySymbol || '';
}

/** _compute_total_order_count (loyalty_program.py:223-225). */
export function computeTotalOrderCount(): number {
  return 0;
}

/** _check_pricelist_currency (loyalty_program.py:194-206). */
export function checkPricelistCurrency(
  pairs: readonly {
    readonly programCurrencyId: bigint | null;
    readonly pricelistCurrencyId: bigint | null;
  }[],
): string | null {
  if (pairs.some((pair) => pair.pricelistCurrencyId !== pair.programCurrencyId)) {
    return "The loyalty program's currency must be the same as all it's pricelists ones.";
  }
  return null;
}

/** _check_date_from_date_to (loyalty_program.py:207-215): ISO dates compare as strings. */
export function checkDateFromDateTo(
  programs: readonly { readonly dateFrom: string | null; readonly dateTo: string | null }[],
): string | null {
  if (
    programs.some(
      (program) => program.dateTo && program.dateFrom && program.dateFrom > program.dateTo,
    )
  ) {
    return "The validity period's start date must be anterior or equal to its end date.";
  }
  return null;
}

/**
 * _constrains_reward_ids (loyalty_program.py:216-222): every program needs a
 * reward. The caller sets `skip` when the write context carries
 * `loyalty_skip_reward_check`.
 */
export function checkRewardIds(
  programs: readonly { readonly rewardCount: number }[],
  skip = false,
): string | null {
  if (skip) {
    return null;
  }
  if (programs.some((program) => program.rewardCount === 0)) {
    return 'A program must have at least one reward.';
  }
  return null;
}

export type ValidProductsPlan =
  | { readonly ruleId: bigint; readonly kind: 'filtered'; readonly domain: Domain }
  | { readonly ruleId: bigint; readonly kind: 'all' }
  | { readonly ruleId: bigint; readonly kind: 'skipped' };

/**
 * _get_valid_products (loyalty_program.py:532-544): per rule, a truthy domain
 * filters the products, a TRUE domain takes them all except for gift cards,
 * and gift-card rules with no constraint are skipped. `filtered_domain` stays
 * in the caller.
 */
export function planValidProducts(
  rules: readonly {
    readonly id: bigint;
    readonly programType: ProgramType;
    readonly domain: Domain;
  }[],
): ValidProductsPlan[] {
  return rules.map((rule) => {
    if (!isTrueDomain(rule.domain)) {
      return { ruleId: rule.id, kind: 'filtered', domain: rule.domain };
    }
    if (rule.programType !== 'gift_card') {
      return { ruleId: rule.id, kind: 'all' };
    }
    return { ruleId: rule.id, kind: 'skipped' };
  });
}

export interface ActivePropagation {
  readonly programId: bigint;
  readonly active: boolean;
  readonly ruleIds: readonly bigint[];
  readonly rewardIds: readonly bigint[];
  readonly communicationPlanIds: readonly bigint[];
  readonly discountLineProductIds: readonly bigint[];
}

/**
 * write (loyalty_program.py:564-598), active branch: the active state
 * propagates to rules, rewards, communication plans and the rewards' discount
 * line products (archived ones included, hence the active_test=False reads).
 */
export function planActivePropagation(
  programs: readonly {
    readonly id: bigint;
    readonly active: boolean;
    readonly ruleIds: readonly bigint[];
    readonly rewardIds: readonly bigint[];
    readonly communicationPlanIds: readonly bigint[];
    readonly rewardDiscountLineProductIds: readonly bigint[];
  }[],
): ActivePropagation[] {
  return programs.map((program) => ({
    programId: program.id,
    active: program.active,
    ruleIds: program.ruleIds,
    rewardIds: program.rewardIds,
    communicationPlanIds: program.communicationPlanIds,
    discountLineProductIds: program.rewardDiscountLineProductIds,
  }));
}

/** _unlink_except_active (loyalty_program.py:559-563). */
export function checkProgramUnlink(
  programs: readonly { readonly active: boolean }[],
): string | null {
  if (programs.some((program) => program.active)) {
    return 'You can not delete a program in an active state';
  }
  return null;
}
