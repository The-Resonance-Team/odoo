/**
 * Pure behavior of the `account.payment.register` wizard extension
 * (wizards/account_payment_register.py and
 * wizards/account_payment_register_withholding_line.py).
 */

import type { WithholdMode } from './types';

/**
 * `_get_default_withhold` (wizards/account_payment_register.py:71-79): when the
 * documents still have a withholding residual, withhold and pay if a net
 * residual remains, otherwise withhold only; with no residual, pay normally.
 */
export function getDefaultWithhold(
  moves: readonly {
    readonly withholdingResidualAmountCurrency: number;
    readonly withholdingNetResidualAmountCurrency: number;
  }[],
): WithholdMode {
  const withholdingResidual = moves.reduce(
    (total, move) => total + move.withholdingResidualAmountCurrency,
    0,
  );
  const withholdingNetResidual = moves.reduce(
    (total, move) => total + move.withholdingNetResidualAmountCurrency,
    0,
  );
  if (withholdingResidual > 0) return withholdingNetResidual ? 'withhold_pay' : 'withhold';
  return 'payment';
}

/**
 * `_compute_withholding_net_amount`
 * (wizards/account_payment_register.py:85-95): the amount actually paid is the
 * wizard amount minus the withholding lines, except for a withholding-only
 * payment which pays nothing and when the wizard cannot be edited.
 */
export function computeRegisterWithholdingNetAmount(values: {
  readonly canEditWizard: boolean;
  readonly withhold: WithholdMode;
  readonly amount: number;
  readonly lineAmounts: readonly number[];
}): number {
  if (!values.canEditWizard || values.withhold === 'withhold') return 0.0;
  return values.amount - values.lineAmounts.reduce((total, amount) => total + amount, 0);
}

/**
 * `_compute_withholding_outstanding_account_id`
 * (wizards/account_payment_register.py:97-124): the account is cleared for a
 * pure payment, kept when the payment method already has a payment account,
 * and otherwise taken from the latest payment with the same method line that
 * had one. `latestPaymentOutstandingAccountId` is that search's result.
 */
export function computeRegisterOutstandingAccount(values: {
  readonly withhold: WithholdMode;
  readonly withholdingOutstandingAccountId: number | null;
  readonly withholdingPaymentAccountId: number | null;
  readonly latestPaymentOutstandingAccountId: number | null;
}): number | null {
  if (values.withhold === 'payment') return null;
  if (values.withholdingPaymentAccountId) return values.withholdingOutstandingAccountId;
  return values.latestPaymentOutstandingAccountId ?? values.withholdingOutstandingAccountId;
}

/**
 * `_compute_amount`'s withholding part
 * (wizards/account_payment_register.py:192-211): the default amount is the
 * residual to pay (early payment discount applied) or the amount minus what
 * was paid outside the wizard. Withhold-only takes the withholding residual;
 * payment-only removes it from the amount; withhold-and-pay keeps the full
 * amount. Returns null when Odoo leaves the super() amount.
 */
export function computeRegisterAmount(values: {
  readonly canEditWizard: boolean;
  readonly displayWithholding: boolean;
  readonly withhold: WithholdMode;
  readonly amountByDefault: number;
  readonly epdApplied: boolean;
  readonly unreconciledPaidAmount: number;
  readonly withholdingResidual: number;
}): number | null {
  if (!values.canEditWizard || !values.displayWithholding) return null;
  const baseAmount = values.epdApplied
    ? values.amountByDefault
    : Math.max(0.0, values.amountByDefault - values.unreconciledPaidAmount);
  if (values.withhold === 'withhold') return values.withholdingResidual;
  if (values.withhold === 'payment') {
    return values.withholdingResidual > 0
      ? Math.max(0.0, baseAmount - values.withholdingResidual)
      : baseAmount;
  }
  return baseAmount;
}

/**
 * `_compute_show_payment_difference`
 * (wizards/account_payment_register.py:213-228): a payment-only wizard whose
 * difference is exactly the withholding residual hides the difference field
 * (it is the withheld amount, not a difference).
 */
export function shouldHidePaymentDifference(values: {
  readonly withhold: WithholdMode;
  readonly paymentDifference: number;
  readonly withholdingResidual: number;
}): boolean {
  return values.withhold === 'payment' && values.paymentDifference === values.withholdingResidual;
}

/** What `_compute_journal_id` decides for one wizard. */
export type JournalDecision = 'use-general' | 'delegate' | 'keep';

/**
 * `_compute_journal_id` (wizards/account_payment_register.py:230-240):
 * withholding-only uses the first general journal; otherwise a missing or
 * general journal is delegated to the base compute, and any other journal is
 * kept.
 */
export function journalDecision(values: {
  readonly withhold: WithholdMode;
  readonly hasJournal: boolean;
  readonly journalType: string | null;
}): JournalDecision {
  if (values.withhold === 'withhold') return 'use-general';
  if (!values.hasJournal || values.journalType === 'general') return 'delegate';
  return 'keep';
}

/**
 * `_compute_available_journal_ids`
 * (wizards/account_payment_register.py:247-255): withholding-only restricts
 * the available journals to the company's general ones; the others keep the
 * base compute.
 */
export function restrictAvailableJournalsToGeneral(withhold: WithholdMode): boolean {
  return withhold === 'withhold';
}

/**
 * `_create_payment_vals_from_wizard`
 * (wizards/account_payment_register.py:281-305): a negative net amount cannot
 * be paid. Returns Odoo's UserError message or null; no check runs without
 * withholding lines or for a pure payment.
 */
export function checkCreatePaymentValues(values: {
  readonly hasWithholdingLines: boolean;
  readonly withhold: WithholdMode;
  readonly withholdingNetAmount: number;
}): string | null {
  if (!values.hasWithholdingLines || values.withhold === 'payment') return null;
  return values.withholdingNetAmount < 0 ? 'The withholding net amount cannot be negative.' : null;
}

/**
 * The line copy of `_create_payment_vals_from_wizard`
 * (wizards/account_payment_register.py:300-304): the wizard line values minus
 * the wizard-only keys, then created on the payment.
 */
export function withholdingLineCopyValues<T extends Record<string, unknown>>(
  lineValues: T,
): Omit<T, 'payment_register_id' | 'placeholder_value'> {
  const { payment_register_id: _register, placeholder_value: _placeholder, ...rest } = lineValues;
  return rest;
}

/**
 * `_compute_comodel_percentage_paid_factor`
 * (wizards/account_payment_register_withholding_line.py:40-77): the factor
 * prorates the withholding base for installments and partial payments. A
 * withholding-only wizard prorates on the withheld total; otherwise the
 * residual share corrects the ratio (the "full amount" is the residual when
 * paying in several times). Odoo divides by `moves_total_amount` without a
 * guard; a zero total throws here instead of a Python ZeroDivisionError.
 */
export function computeRegisterPaidFactor(values: {
  readonly canEditWizard: boolean;
  readonly withhold: WithholdMode;
  readonly amount: number;
  /** The invoices' withholding totals in the wizard currency (withhold-only). */
  readonly totalWithholding: number;
  /** `_get_total_amounts_to_pay(batches)['full_amount']`. */
  readonly fullAmount: number;
  /** `_get_total_amount_in_wizard_currency()`. */
  readonly movesTotalAmount: number;
}): number {
  if (!values.canEditWizard) return 0.0;
  if (values.withhold === 'withhold') {
    return values.totalWithholding ? values.amount / values.totalWithholding : 0.0;
  }
  if (!values.fullAmount) return 0.0;
  if (values.movesTotalAmount === 0) {
    throw new Error('cannot prorate on a zero total amount (Odoo divides by it)');
  }
  const splitFactor = Math.abs(values.fullAmount / values.movesTotalAmount);
  return Math.abs(values.amount / values.fullAmount) * splitFactor;
}

/** One payment-term line `_get_total_amount_in_wizard_currency` reads. */
export interface WizardPaymentTermLine {
  readonly currencyId: number;
  readonly amountCurrency: number;
  readonly balance: number;
}

/**
 * `_get_total_amount_in_wizard_currency`
 * (wizards/account_payment_register.py:311-339): the total of the first
 * batch's payment-term lines in the wizard currency, a foreign-currency line
 * converted from its amount, otherwise the company-currency balance
 * converted. `convert(amount, from, to)` is `res.currency._convert` without
 * the rounding decision left to the caller.
 */
export function totalAmountInWizardCurrency(values: {
  readonly canEditWizard: boolean;
  readonly lines: readonly WizardPaymentTermLine[];
  readonly wizardCurrencyId: number;
  readonly companyCurrencyId: number;
  readonly convert: (amount: number, fromCurrencyId: number, toCurrencyId: number) => number;
}): number {
  if (!values.canEditWizard) return 0.0;
  let total = 0.0;
  for (const line of values.lines) {
    if (line.currencyId === values.wizardCurrencyId) {
      total += line.amountCurrency;
    } else if (
      line.currencyId !== values.companyCurrencyId &&
      values.wizardCurrencyId === values.companyCurrencyId
    ) {
      total += values.convert(line.amountCurrency, line.currencyId, values.companyCurrencyId);
    } else if (
      line.currencyId === values.companyCurrencyId &&
      values.wizardCurrencyId !== values.companyCurrencyId
    ) {
      total += values.convert(line.balance, values.companyCurrencyId, values.wizardCurrencyId);
    } else {
      total += values.convert(line.balance, values.companyCurrencyId, values.wizardCurrencyId);
    }
  }
  return total;
}

/**
 * `_compute_withholding_line_ids`
 * (wizards/account_payment_register.py:154-181): lines are cleared when the
 * feature is hidden or the wizard cannot be edited, computed once when empty,
 * and left alone afterwards (the user may have edited them).
 */
export function withholdingLinesAction(values: {
  readonly displayWithholding: boolean;
  readonly canEditWizard: boolean;
  readonly hasLines: boolean;
}): 'clear' | 'compute' | 'keep' {
  if (!values.displayWithholding || !values.canEditWizard) return 'clear';
  return values.hasLines ? 'keep' : 'compute';
}

/**
 * The `assert` of `_prepare_withholding_amls_create_values`
 * (wizards/account_payment_register_withholding_line.py:103-109): all lines
 * must belong to one payment register. Returns the assertion message or null.
 */
export function checkSinglePaymentRegister(registerIds: readonly number[]): string | null {
  return new Set(registerIds).size === 1
    ? null
    : 'All withholding lines in self must have the same payment register.';
}
