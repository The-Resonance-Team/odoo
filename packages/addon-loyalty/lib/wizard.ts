// Pure ports of the loyalty generate wizard of Odoo 20.
// Source: odoo-old/addons/loyalty/wizard/loyalty_generate_wizard.py (pinned
// 67611077d3ee):
//   _get_partners               :42-51
//   _compute_confirmation_message :53-65
//   _compute_coupon_qty         :66-73
//   _compute_will_send_mail     :74-81
//   _get_coupon_values          :82-89
//   generate_coupons            :90-116 (validation and values only)
// The partner search, the card/history creation and the mail sending stay in
// the caller.

import type { Domain } from './domain';
import { orDomains, TRUE_DOMAIN } from './domain';
import { formatI, formatPythonFloat } from './python-format';

export type WizardMode = 'anonymous' | 'selected';

export type PartnersPlan =
  | { readonly kind: 'all' }
  | { readonly kind: 'search'; readonly domain: Domain };

/**
 * _get_partners (loyalty_generate_wizard.py:42-51): only the selected mode
 * searches; customers and customer tags are ORed, and no criterion means all
 * partners. The search itself stays in the caller.
 */
export function getPartnersPlan(input: {
  readonly mode: WizardMode;
  readonly customerIds: readonly bigint[];
  readonly customerTagIds: readonly bigint[];
}): PartnersPlan {
  if (input.mode !== 'selected') {
    return { kind: 'all' };
  }
  const domains: Domain[] = [];
  if (input.customerIds.length > 0) {
    domains.push([['id', 'in', input.customerIds]]);
  }
  if (input.customerTagIds.length > 0) {
    domains.push([['category_id', 'in', input.customerTagIds]]);
  }
  return { kind: 'search', domain: domains.length > 0 ? orDomains(domains) : TRUE_DOMAIN };
}

/**
 * _compute_coupon_qty (loyalty_generate_wizard.py:66-73): the selected
 * partners' count, otherwise the stored quantity (zero when unset).
 */
export function computeCouponQty(input: {
  readonly mode: WizardMode;
  readonly selectedPartnerCount: number;
  readonly couponQty: number;
}): number {
  return input.mode === 'selected' ? input.selectedPartnerCount : input.couponQty || 0;
}

/**
 * _compute_will_send_mail (loyalty_generate_wizard.py:74-81): only selected
 * customers receive the creation communication.
 */
export function computeWillSendMail(input: {
  readonly mode: WizardMode;
  readonly communicationPlanTriggers: readonly string[];
}): boolean {
  return input.mode === 'selected' && input.communicationPlanTriggers.includes('create');
}

/**
 * _get_coupon_values (loyalty_generate_wizard.py:82-89): a coupon for the
 * program, with the expiry and, for selected customers, the partner.
 */
export function getCouponValues(input: {
  readonly programId: bigint;
  readonly validUntil: string | null;
  readonly mode: WizardMode;
  readonly partnerId: bigint | null;
}): {
  readonly program_id: bigint;
  readonly expiration_date: string | null;
  readonly partner_id: bigint | false;
} {
  return {
    program_id: input.programId,
    expiration_date: input.validUntil,
    partner_id: input.mode === 'selected' ? (input.partnerId ?? false) : false,
  };
}

/**
 * _compute_confirmation_message (loyalty_generate_wizard.py:53-65):
 * `"You're about to generate %(program_type)s with a value of %(value)s for
 * %(customer_number)i customers"`. The program type label is the caller's
 * (selection labels), the value keeps Python's float text and the customer
 * number is an integer.
 */
export function computeConfirmationMessage(input: {
  readonly programTypeLabel: string;
  readonly pointsGranted: number;
  readonly couponQty: number;
}): string {
  return `You're about to generate ${input.programTypeLabel} with a value of ${formatPythonFloat(
    input.pointsGranted,
  )} for ${formatI(input.couponQty)} customers`;
}

export type BalanceUpdatePlan =
  | { readonly kind: 'error'; readonly message: string }
  | { readonly kind: 'adjust'; readonly difference: number; readonly description: string };

/**
 * loyalty.card.update.balance action_update_card_point
 * (loyalty_card_update_balance.py:16-23): a negative or unchanged balance is
 * refused; otherwise the difference is recorded with the description, or the
 * default gift text.
 */
export function planBalanceUpdate(input: {
  readonly oldBalance: number;
  readonly newBalance: number;
  readonly description: string | null;
}): BalanceUpdatePlan {
  if (input.oldBalance === input.newBalance || input.newBalance < 0) {
    return {
      kind: 'error',
      message: 'New Balance should be positive and different then old balance.',
    };
  }
  return {
    kind: 'adjust',
    difference: input.newBalance - input.oldBalance,
    description: input.description || 'Gift for customer',
  };
}

/**
 * generate_coupons (loyalty_generate_wizard.py:90-116) validation: a program
 * is required and the quantity must be positive.
 */
export function validateGenerateCoupons(
  wizards: readonly { readonly programId: bigint | null; readonly couponQty: number }[],
): string | null {
  if (wizards.some((wizard) => wizard.programId === null)) {
    return 'Can not generate coupon, no program is set.';
  }
  if (wizards.some((wizard) => wizard.couponQty <= 0)) {
    return 'Invalid quantity.';
  }
  return null;
}
