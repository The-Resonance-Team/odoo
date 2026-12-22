// Payment decisions of Odoo 20 `l10n_latam_check`.
// Source: odoo-old/addons/l10n_latam_check/models/account_payment.py.

import { isLatamCheckPayment } from './payment-methods';
import type { PaymentType } from './types';

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

export interface ChecksAmountInput {
  readonly paymentMethodCode: string | null;
  readonly newCheckAmounts: readonly number[];
  readonly moveCheckAmounts: readonly number[];
}

/**
 * `_compute_l10n_latam_checks_amount` (account_payment.py:38-46 and
 * wizard/account_payment_register.py:19-27): the sum of the new checks for a
 * new-check method, of the moved checks for a move-check method, else zero.
 */
export function computeChecksAmount(input: ChecksAmountInput): number {
  if (isLatamCheckPayment(input.paymentMethodCode, 'new_check')) {
    return sum(input.newCheckAmounts);
  }
  if (isLatamCheckPayment(input.paymentMethodCode, 'move_check')) {
    return sum(input.moveCheckAmounts);
  }
  return 0;
}

/**
 * `_compute_amount` (account_payment.py:48-51): check payments take their
 * amount from the checks. Null means the caller keeps the base amount.
 */
export function computePaymentAmountFromChecks(
  paymentMethodCode: string | null,
  checksAmount: number,
): number | null {
  return isLatamCheckPayment(paymentMethodCode) ? checksAmount : null;
}

/**
 * `_get_latam_checks` (account_payment.py:83-90): which check collection a
 * payment works with; null is Odoo's empty `l10n_latam.check` recordset.
 */
export function latamCheckSource(
  paymentMethodCode: string | null,
): 'new_check' | 'move_check' | null {
  if (isLatamCheckPayment(paymentMethodCode, 'new_check')) return 'new_check';
  if (isLatamCheckPayment(paymentMethodCode, 'move_check')) return 'move_check';
  return null;
}

export interface CheckMoveIdConstraintInput {
  /** `bool(payment.move_id)`. */
  readonly hasMove: boolean;
  readonly paymentMethodCode: string | null;
  /** `bool(payment.outstanding_account_id)`. */
  readonly hasOutstandingAccount: boolean;
}

/**
 * `_check_move_id` (account_payment.py:28-36): a check payment that creates no
 * move needs an outstanding account.
 */
export function checkMoveIdError(input: CheckMoveIdConstraintInput): string | null {
  if (
    !input.hasMove &&
    isLatamCheckPayment(input.paymentMethodCode) &&
    !input.hasOutstandingAccount
  ) {
    return 'A payment with any Third Party Check or Own Check payment methods needs an outstanding account';
  }
  return null;
}

export interface DestinationAccountInput {
  /** The value `super()._compute_destination_account_id()` left. */
  readonly baseDestinationAccountId: bigint | null;
  /** `bool(payment.l10n_latam_move_check_ids)`. */
  readonly hasMoveChecks: boolean;
  readonly partnerId: bigint | null;
  /** `payment.company_id.partner_id.id`. */
  readonly companyPartnerId: bigint | null;
  /** `payment.company_id.transfer_account_id.id`. */
  readonly transferAccountId: bigint | null;
}

/**
 * `_compute_destination_account_id` (account_payment.py:262-268): moving checks
 * to or from the company itself (or with no partner) uses the inter-bank
 * transfer account. Otherwise the base account stays.
 */
export function computeDestinationAccountId(input: DestinationAccountInput): bigint | null {
  if (input.hasMoveChecks && (!input.partnerId || input.partnerId === input.companyPartnerId)) {
    return input.transferAccountId;
  }
  return input.baseDestinationAccountId;
}

/**
 * `_is_latam_check_transfer` (account_payment.py:270-273): no partner and the
 * destination account is the company's transfer account.
 */
export function isLatamCheckTransfer(input: {
  readonly partnerId: bigint | null;
  readonly destinationAccountId: bigint | null;
  readonly transferAccountId: bigint | null;
}): boolean {
  return !input.partnerId && input.destinationAccountId === input.transferAccountId;
}

/** `_get_trigger_fields_to_synchronize` (account_payment.py:220-223): the base trigger fields plus the checks and method line. */
export function triggerFieldsToSynchronize(base: readonly string[]): string[] {
  return [...base, 'l10n_latam_new_check_ids', 'payment_method_line_id'];
}

export interface RelinkChecksInput {
  readonly state: string;
  readonly hasMove: boolean;
  readonly paymentMethodCode: string | null;
  readonly checkOutstandingLineIds: readonly (bigint | null)[];
}

/**
 * `action_post` relink filter (account_payment.py:75-80): a draft payment with a
 * move, an own-check method and at least one check without an outstanding
 * line re-synchronizes its checks before posting.
 */
export function shouldRelinkChecks(input: RelinkChecksInput): boolean {
  return (
    input.state === 'draft' &&
    input.hasMove &&
    input.paymentMethodCode === 'own_checks' &&
    input.checkOutstandingLineIds.some((id) => id === null)
  );
}

/**
 * `action_post` cleanup (account_payment.py:62-70): checks of a method that no
 * longer matches the current check collection are unlinked, unless the
 * `l10n_ar_skip_remove_check` context forbids removing moved checks.
 */
export function shouldRemoveNewChecks(
  hasNewChecks: boolean,
  paymentMethodCode: string | null,
): boolean {
  return hasNewChecks && !isLatamCheckPayment(paymentMethodCode, 'new_check');
}

export function shouldRemoveMoveChecks(input: {
  readonly hasMoveChecks: boolean;
  readonly paymentMethodCode: string | null;
  readonly skipRemoveCheck: boolean;
}): boolean {
  return (
    !input.skipRemoveCheck &&
    input.hasMoveChecks &&
    !isLatamCheckPayment(input.paymentMethodCode, 'move_check')
  );
}

/** `action_post` ValidationError body (account_payment.py:71-74): one bullet per message. */
export function postValidationError(messages: readonly string[]): string | null {
  return messages.length ? messages.map((message) => `* ${message}`).join('\n') : null;
}

export interface PaymentLineRef {
  readonly id: bigint;
  readonly accountType: string;
}

/**
 * `action_void` payment-line filter (l10n_latam_check.py:170-173): the
 * receivable/payable lines that are unreconciled before voiding.
 */
export function voidPaymentLineIds(lines: readonly PaymentLineRef[]): bigint[] {
  return lines
    .filter(
      (line) => line.accountType === 'asset_receivable' || line.accountType === 'liability_payable',
    )
    .map((line) => line.id);
}

/**
 * `action_post` own-check liquidity flag (account_payment.py:226): an outbound
 * own-check payment links each liquidity line back to its check.
 */
export function isOwnCheckOutboundPayment(
  paymentMethodCode: string | null,
  paymentType: PaymentType | string | null,
): boolean {
  return paymentMethodCode === 'own_checks' && paymentType === 'outbound';
}

/**
 * `_prepare_move_liquidity_lines` amount (account_payment.py:240): a check amount
 * is positive on inbound payments and negative on outbound ones.
 */
export function liquidityAmount(
  paymentType: PaymentType | string | null,
  checkAmount: number,
): number {
  return paymentType === 'inbound' ? checkAmount : -checkAmount;
}
