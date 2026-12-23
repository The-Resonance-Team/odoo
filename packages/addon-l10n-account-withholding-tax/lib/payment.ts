/**
 * Pure behavior of the `account.payment` extension and of
 * `account.payment.withholding.line`
 * (models/account_payment.py, models/account_payment_withholding_line.py).
 */

import { needUpdatePlaceholders, updatePlaceholders } from './placeholder';

import type { PlaceholderLineValues, PlaceholderUpdate, SequenceLookup } from './placeholder';
import type { WithholdMode } from './types';

/** `_compute_withholding_amount` (models/account_payment.py:81-84). */
export function computeWithholdingAmount(lines: readonly { readonly amount: number }[]): number {
  return lines.reduce((total, line) => total + line.amount, 0);
}

/** `_compute_withholding_net_amount` (models/account_payment.py:86-89). */
export function computeWithholdingNetAmount(amount: number, withholdingAmount: number): number {
  return amount - withholdingAmount;
}

/** `_compute_withholding_hide_name` (models/account_payment.py:91-94). */
export function computeWithholdingHideName(
  lines: readonly { readonly withholdingSequenceId: number | null }[],
): boolean {
  return !lines.some(
    (line) => line.withholdingSequenceId !== null && line.withholdingSequenceId !== 0,
  );
}

/** Input of `onchangeWithholdingLineIds`. */
export interface WithholdingOnchangeValues {
  readonly displayWithholding: boolean;
  /** The wizard's extra `can_edit_wizard` guard; a payment always can. Defaults to true. */
  readonly canEditWizard?: boolean;
  readonly lines: readonly PlaceholderLineValues[];
  readonly sequenceFor: SequenceLookup;
}

/**
 * `_onchange_withholding_line_ids` (models/account_payment.py:100-113 and
 * wizards/account_payment_register.py:261-275): placeholders are refreshed only
 * when the feature shows and a line's placeholder type changed; otherwise
 * nothing is written. The wizard adds its edit-right condition before this
 * check.
 */
export function onchangeWithholdingLineIds(
  values: WithholdingOnchangeValues,
): readonly PlaceholderUpdate[] | null {
  if (
    !values.displayWithholding ||
    values.canEditWizard === false ||
    !needUpdatePlaceholders(values.lines)
  )
    return null;
  return updatePlaceholders(values.lines, values.sequenceFor);
}

/**
 * `_get_trigger_fields_to_synchronize` (models/account_payment.py:119-122):
 * the payment's generated move is resynchronized when its withholding lines or
 * mode change, after the fields `account` already tracks.
 */
export function getTriggerFieldsToSynchronize(baseFields: readonly string[]): string[] {
  return [...baseFields, 'withholding_line_ids', 'withhold'];
}

/** `_prepare_move_withholding_lines` (models/account_payment.py:124-129). */
export function shouldPrepareMoveWithholdingLines(values: {
  readonly withhold: WithholdMode;
  readonly hasWithholdingLines: boolean;
}): boolean {
  return values.withhold !== 'payment' && values.hasWithholdingLines;
}

/**
 * `_prepare_move_liquidity_lines` (models/account_payment.py:147-155): a
 * withholding-only payment moves no cash, so it has no liquidity line.
 * Returns true when the caller must skip `super()`.
 */
export function shouldSkipLiquidityLines(values: {
  readonly withhold: WithholdMode;
  readonly hasWithholdingLines: boolean;
}): boolean {
  return values.withhold === 'withhold' && values.hasWithholdingLines;
}

/**
 * `_check_payment_method_line_id` (models/account_payment.py:157-159): the
 * payment method's required-account check is skipped for a withholding-only
 * payment, whose method does not move money. Returns true when it applies.
 */
export function checkPaymentMethodLineApplies(withhold: WithholdMode): boolean {
  return withhold !== 'withhold';
}

/**
 * `_generate_journal_entry` split (models/account_payment.py:131-145): regular
 * payments go through the normal path; withholding-only ones create their move
 * directly and are marked paid. Returns the two id lists in input order.
 */
export function partitionWithholdPayments<T extends { readonly withhold: WithholdMode }>(
  payments: readonly T[],
): { readonly withhold: T[]; readonly regular: T[] } {
  return {
    withhold: payments.filter((payment) => payment.withhold === 'withhold'),
    regular: payments.filter((payment) => payment.withhold !== 'withhold'),
  };
}

/** `is_withhold_entry` (models/account_move.py:128-133). */
export function isWithholdEntry(values: {
  readonly moveType: string;
  readonly originPaymentWithhold: WithholdMode | null;
}): boolean {
  return values.moveType === 'entry' && values.originPaymentWithhold === 'withhold';
}

// ---------------------------------------------------------------------------
// account.payment.withholding.line
// ---------------------------------------------------------------------------

/**
 * `_compute_comodel_percentage_paid_factor`
 * (models/account_payment_withholding_line.py:62-82): a withholding-only
 * payment prorates its lines on the amount actually withheld (the payment
 * amount over all invoices' withholding totals, converted to the payment
 * currency); every other payment keeps factor 1.
 */
export function computePaymentPaidFactor(values: {
  readonly withhold: WithholdMode;
  readonly amount: number;
  /** Sum of the invoices' withholding totals converted to the payment currency. */
  readonly totalWithholding: number;
}): number {
  if (values.withhold !== 'withhold') return 1.0;
  return values.totalWithholding ? values.amount / values.totalWithholding : 0.0;
}

/**
 * The liquidity accounts a payment withholding account is checked against
 * (models/account_payment_withholding_line.py:100-112): the journal default
 * account, the method line's payment account, both journal method lines'
 * payment accounts and the outstanding account, as one set of ids.
 */
export function collectLiquidityAccountIds(accountIds: readonly (number | null)[]): number[] {
  const ids: number[] = [];
  for (const id of accountIds) {
    if (id !== null && id !== 0 && !ids.includes(id)) ids.push(id);
  }
  return ids;
}

/**
 * The `assert` of `_prepare_withholding_amls_create_values`
 * (models/account_payment_withholding_line.py:88-94): all lines must belong to
 * one payment. Returns the assertion message or null; Odoo raises AssertionError.
 */
export function checkSinglePayment(paymentIds: readonly number[]): string | null {
  return new Set(paymentIds).size === 1
    ? null
    : 'All withholding lines in self must have the same payment.';
}
