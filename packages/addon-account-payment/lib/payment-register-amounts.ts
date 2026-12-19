// Pure ports of the amount and installment computes of the Odoo 20 payment
// register. Source: odoo-old/addons/account/wizard/account_payment_register.py
//   _onchange_amount               :737-752
//   _onchange_currency_id         :754-765
//   _onchange_payment_date        :767-772
//   _compute_amount               :774-784
//   _compute_installments_mode    :786-798
//   _compute_early_payment_discount_mode :855-868
//
// Currency comparisons use the target currency's rounding through
// @odoo/pkg-currency (`res.currency.compare_amounts` / `is_zero`).

import { compareCurrencyAmounts, isCurrencyZero } from '@odoo/pkg-currency';

export type InstallmentsMode = 'next' | 'overdue' | 'before_date' | 'full';

// ---------------------------------------------------------------------------
// _compute_amount (account_payment_register.py:774-784)
// ---------------------------------------------------------------------------

export interface RegisterAmountInput {
  readonly currentAmount: number;
  readonly hasJournal: boolean;
  readonly hasCurrency: boolean;
  readonly hasPaymentDate: boolean;
  /** `custom_user_amount`; 0 is falsy like Odoo. */
  readonly customUserAmount: number | null;
  readonly epdApplied: boolean;
  readonly amountByDefault: number;
  readonly unreconciledPaidAmount: number;
}

/**
 * _compute_amount (account_payment_register.py:774-784): without a journal,
 * currency, payment date or with a custom user amount the amount is kept;
 * with an early payment discount it is the default amount; otherwise the
 * default amount minus the unreconciled paid amount, never below zero.
 */
export function computeRegisterAmount(input: RegisterAmountInput): number {
  if (!input.hasJournal || !input.hasCurrency || !input.hasPaymentDate || input.customUserAmount) {
    return input.currentAmount;
  }
  if (input.epdApplied) {
    return input.amountByDefault;
  }
  return Math.max(0.0, input.amountByDefault - input.unreconciledPaidAmount);
}

// ---------------------------------------------------------------------------
// _compute_installments_mode (account_payment_register.py:786-798)
// ---------------------------------------------------------------------------

export interface InstallmentsModeInput {
  readonly currentMode: InstallmentsMode | null;
  readonly hasJournal: boolean;
  readonly hasCurrency: boolean;
  readonly amount: number;
  readonly fullAmount: number;
  readonly amountByDefault: number;
  /** `total_amount_values['installment_mode']`. */
  readonly installmentMode: InstallmentsMode | null;
  /** The wizard currency rounding. */
  readonly rounding: number;
}

/**
 * _compute_installments_mode (account_payment_register.py:786-798): without a
 * journal or currency the mode is kept; the full amount selects 'full', the
 * default amount selects the computed installment mode, anything else 'full'.
 */
export function computeInstallmentsMode(input: InstallmentsModeInput): InstallmentsMode | null {
  if (!input.hasJournal || !input.hasCurrency) {
    return input.currentMode;
  }
  if (compareCurrencyAmounts(input.amount, input.fullAmount, input.rounding) === 0) {
    return 'full';
  }
  if (compareCurrencyAmounts(input.amount, input.amountByDefault, input.rounding) === 0) {
    return input.installmentMode;
  }
  return 'full';
}

// ---------------------------------------------------------------------------
// _compute_early_payment_discount_mode
// (account_payment_register.py:855-868)
// ---------------------------------------------------------------------------

export interface EarlyPaymentDiscountModeInput {
  readonly currentMode: boolean;
  readonly hasJournal: boolean;
  readonly hasCurrency: boolean;
  readonly hasPaymentDate: boolean;
  readonly epdApplied: boolean;
  readonly amount: number;
  readonly amountByDefault: number;
  readonly fullAmount: number;
  readonly rounding: number;
}

/**
 * _compute_early_payment_discount_mode
 * (account_payment_register.py:855-868): without a journal, currency or
 * payment date the mode is kept; otherwise it is on when a discount applies
 * and the amount equals the default or the full amount.
 */
export function computeEarlyPaymentDiscountMode(input: EarlyPaymentDiscountModeInput): boolean {
  if (!input.hasJournal || !input.hasCurrency || !input.hasPaymentDate) {
    return input.currentMode;
  }
  return (
    input.epdApplied &&
    (compareCurrencyAmounts(input.amount, input.amountByDefault, input.rounding) === 0 ||
      compareCurrencyAmounts(input.amount, input.fullAmount, input.rounding) === 0)
  );
}

// ---------------------------------------------------------------------------
// _onchange_amount (account_payment_register.py:737-752)
// ---------------------------------------------------------------------------

export interface OnchangeCustomAmountInput {
  readonly canEditWizard: boolean;
  readonly hasCurrency: boolean;
  readonly currencyId: bigint;
  readonly amount: number;
  readonly amountByDefault: number;
  readonly amountForDifference: number;
  readonly fullAmount: number;
  readonly fullAmountForDifference: number;
  readonly rounding: number;
}

export interface CustomAmountValues {
  readonly customAmount: number | null;
  readonly customCurrencyId: bigint | null;
}

/**
 * _onchange_amount (account_payment_register.py:737-752): when the amount
 * differs from every computed total it is a custom user amount in the wizard
 * currency; otherwise the custom values are cleared. Without an editable
 * wizard or a currency nothing is assigned (null).
 */
export function computeOnchangeCustomAmount(
  input: OnchangeCustomAmountInput,
): CustomAmountValues | null {
  if (!input.canEditWizard || !input.hasCurrency) {
    return null;
  }
  const totals = [
    input.amountByDefault,
    input.amountForDifference,
    input.fullAmount,
    input.fullAmountForDifference,
  ];
  const isCustomUserAmount = totals.every(
    (total) => !isCurrencyZero(input.amount - total, input.rounding),
  );
  return isCustomUserAmount
    ? { customAmount: input.amount, customCurrencyId: input.currencyId }
    : { customAmount: null, customCurrencyId: null };
}

// ---------------------------------------------------------------------------
// _onchange_currency_id (account_payment_register.py:754-765)
// ---------------------------------------------------------------------------

export interface OnchangeCurrencyInput {
  readonly canEditWizard: boolean;
  readonly hasCurrency: boolean;
  readonly hasPaymentDate: boolean;
  readonly customUserAmount: number | null;
  readonly customUserCurrencyId: bigint | null;
  /** `custom_user_currency_id._convert(custom, currency, company, date)`. */
  readonly convert: (amount: number) => number;
}

/**
 * _onchange_currency_id (account_payment_register.py:754-765): a custom user
 * amount is converted to the new currency and becomes the amount; otherwise
 * nothing changes (null).
 */
export function computeOnchangeCurrencyAmount(
  input: OnchangeCurrencyInput,
): { readonly customUserAmount: number; readonly amount: number } | null {
  if (
    !input.canEditWizard ||
    !input.hasCurrency ||
    !input.hasPaymentDate ||
    !input.customUserAmount
  ) {
    return null;
  }
  // res.currency._convert uses `self or to_currency`: an empty custom currency
  // converts from the wizard currency to itself, i.e. keeps the amount.
  const converted =
    input.customUserCurrencyId == null
      ? input.customUserAmount
      : input.convert(input.customUserAmount);
  return { customUserAmount: converted, amount: converted };
}

// ---------------------------------------------------------------------------
// _onchange_payment_date (account_payment_register.py:767-772)
// ---------------------------------------------------------------------------

/**
 * _onchange_payment_date (account_payment_register.py:767-772): with a custom
 * user amount, changing the date restores the amount to it without
 * conversion; otherwise nothing changes (null).
 */
export function computeOnchangePaymentDateAmount(input: {
  readonly canEditWizard: boolean;
  readonly hasCurrency: boolean;
  readonly hasPaymentDate: boolean;
  readonly customUserAmount: number | null;
}): number | null {
  if (
    !input.canEditWizard ||
    !input.hasCurrency ||
    !input.hasPaymentDate ||
    !input.customUserAmount
  ) {
    return null;
  }
  return input.customUserAmount;
}
